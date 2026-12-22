<?php

namespace Tests\Feature;

use App\Models\BallotImport;
use App\Models\ElectricityConsumer;
use App\Models\Role;
use App\Models\SchemePhase;
use App\Models\SolarApplication;
use App\Models\User;
use App\Services\RbacBootstrapService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use ZipArchive;
use Tests\TestCase;

class BallotManagementTest extends TestCase
{
    use RefreshDatabase;
    private User $admin; private User $applicant; private SchemePhase $phase; private ElectricityConsumer $consumer;

    protected function setUp(): void
    {
        parent::setUp(); RbacBootstrapService::seed(syncRoleDefaults:true);
        Storage::fake('local');
        $this->admin=User::where('email','admin@jobportal.local')->firstOrFail();
        $this->applicant=User::create(['name'=>'Ballot Applicant','email'=>'ballot@example.com','phone'=>'03009998888','password'=>'Password123!','is_active'=>true,'country'=>'Other']);$this->applicant->forceFill(['email_verified_at'=>now()])->save();$this->applicant->assignRole('applicant');
        $this->phase=SchemePhase::create(['name'=>'Ballot Phase','year'=>2026,'is_active'=>true]);
        $this->consumer=ElectricityConsumer::create(['bill_reference_number'=>'99000123456789','consumer_name'=>'Ballot Consumer','mobile_number'=>'03000000000','cnic'=>'3520212345671','disco'=>'TEST','district'=>'Lahore','address'=>'Test','sanctioned_load'=>1.5,'monthly_units'=>100]);
    }

    public function test_csv_preview_and_import_supports_all_results_and_applicant_visibility(): void
    {
        $apps=collect([1,2,3])->map(fn($i)=>$this->application($i));
        $csv="Application Reference,Ballot Result\n{$apps[0]->application_reference},Selected\n{$apps[1]->application_reference},Waiting\n{$apps[2]->application_reference},Rejected\n";
        $preview=$this->actingAs($this->admin,'sanctum')->postJson('/api/admin/ballots/preview',['file'=>UploadedFile::fake()->createWithContent('results.csv',$csv)])->assertOk()->assertJsonPath('data.valid_rows',3)->assertJsonPath('data.invalid_rows',0);
        $this->postJson('/api/admin/ballots/imports/'.$preview->json('data.import_id').'/confirm')->assertOk();
        $this->assertSame(['Selected','Waiting','Rejected'],SolarApplication::orderBy('id')->pluck('ballot_result')->all());
        $this->assertSame(3, SolarApplication::where('status', SolarApplication::STATUS_APPROVED)->count());
        $this->actingAs($this->applicant,'sanctum')->getJson('/api/applications')->assertOk()->assertJsonPath('data.0.ballot_result','Rejected')->assertJsonPath('data.1.ballot_result','Waiting')->assertJsonPath('data.2.ballot_result','Selected');
        $this->assertDatabaseHas('ballot_imports',['original_filename'=>'results.csv','status'=>'Imported','uploaded_by'=>$this->admin->id]);
    }

    public function test_xlsx_upload_imports_selected_result(): void
    {
        $app=$this->application(1);$file=$this->xlsx([['Application Reference','Ballot Result'],[$app->application_reference,'Selected']]);
        $preview=$this->actingAs($this->admin,'sanctum')->postJson('/api/admin/ballots/preview',['file'=>$file])->assertOk()->assertJsonPath('data.valid_rows',1);
        $this->postJson('/api/admin/ballots/imports/'.$preview->json('data.import_id').'/confirm')->assertOk();
        $this->assertDatabaseHas('applications',['id'=>$app->id,'ballot_result'=>'Selected']);
    }

    public function test_invalid_duplicate_and_unknown_references_block_import(): void
    {
        $app=$this->application(1);$csv="Application Reference,Ballot Result\n{$app->application_reference},Winner\n{$app->application_reference},Selected\nSOL-2026-999999,Waiting\n";
        $preview=$this->actingAs($this->admin,'sanctum')->postJson('/api/admin/ballots/preview',['file'=>UploadedFile::fake()->createWithContent('invalid.csv',$csv)])->assertOk()->assertJsonPath('data.invalid_rows',3);
        $this->postJson('/api/admin/ballots/imports/'.$preview->json('data.import_id').'/confirm')->assertUnprocessable();
        $this->assertNull($app->fresh()->ballot_result);
    }

    public function test_missing_columns_and_unauthorized_upload_are_rejected(): void
    {
        $file=UploadedFile::fake()->createWithContent('bad.csv',"Reference,Status\nSOL-2026-001,Selected\n");
        $this->actingAs($this->applicant,'sanctum')->postJson('/api/admin/ballots/preview',['file'=>$file])->assertForbidden();
        $this->actingAs($this->admin,'sanctum')->postJson('/api/admin/ballots/preview',['file'=>UploadedFile::fake()->createWithContent('bad.csv',"Reference,Status\nSOL-2026-001,Selected\n")])->assertUnprocessable()->assertJsonValidationErrors('file');
    }

    public function test_pending_result_and_transaction_rollback_on_stale_preview(): void
    {
        $first=$this->application(1);$second=$this->application(2);
        $this->actingAs($this->applicant,'sanctum')->getJson('/api/applications')->assertOk()->assertJsonPath('data.0.ballot_result',null);
        $csv="Application Reference,Ballot Result\n{$first->application_reference},Selected\n{$second->application_reference},Waiting\n";
        $preview=$this->actingAs($this->admin,'sanctum')->postJson('/api/admin/ballots/preview',['file'=>UploadedFile::fake()->createWithContent('stale.csv',$csv)])->assertOk();
        $import=BallotImport::findOrFail($preview->json('data.import_id'));$rows=$import->preview_rows;$rows[1]['application_reference']='SOL-2026-DOES-NOT-EXIST';$import->update(['preview_rows'=>$rows]);
        $this->postJson("/api/admin/ballots/imports/{$import->id}/confirm")->assertUnprocessable();
        $this->assertNull($first->fresh()->ballot_result);$this->assertNull($second->fresh()->ballot_result);$this->assertSame('Failed',$import->fresh()->status);
    }

    public function test_mixed_status_files_are_blocked_in_csv_and_xlsx(): void
    {
        $approved = $this->application(1);
        $pending = $this->application(2, SolarApplication::STATUS_IN_PROCESS);
        $rejected = $this->application(3, SolarApplication::STATUS_REJECTED);
        $rows = [
            ['Application Reference', 'Ballot Result'],
            [$approved->application_reference, 'Selected'],
            [$pending->application_reference, 'Waiting'],
            [$rejected->application_reference, 'Rejected'],
        ];
        $csv = implode("\n", array_map(fn ($row) => implode(',', $row), $rows));
        $this->actingAs($this->admin, 'sanctum');
        foreach ([UploadedFile::fake()->createWithContent('mixed.csv', $csv), $this->xlsx($rows)] as $file) {
            $preview = $this->postJson('/api/admin/ballots/preview', ['file' => $file])->assertOk()
                ->assertJsonPath('data.valid_rows', 1)->assertJsonPath('data.invalid_rows', 2)
                ->assertJsonPath('data.rows.1.errors.0', 'Only approved applications can participate in the ballot.')
                ->assertJsonPath('data.rows.2.errors.0', 'Only approved applications can participate in the ballot.');
            $this->postJson('/api/admin/ballots/imports/'.$preview->json('data.import_id').'/confirm')->assertUnprocessable();
        }
        $this->assertSame(0, SolarApplication::whereNotNull('ballot_result')->count());
    }

    public function test_status_change_after_preview_rolls_back_the_whole_import(): void
    {
        $first = $this->application(1);
        $second = $this->application(2);
        $csv = "Application Reference,Ballot Result\n{$first->application_reference},Selected\n{$second->application_reference},Waiting\n";
        $preview = $this->actingAs($this->admin, 'sanctum')
            ->postJson('/api/admin/ballots/preview', ['file' => UploadedFile::fake()->createWithContent('status.csv', $csv)])
            ->assertOk()->assertJsonPath('data.valid_rows', 2);
        $second->update(['status' => SolarApplication::STATUS_REJECTED]);
        $this->postJson('/api/admin/ballots/imports/'.$preview->json('data.import_id').'/confirm')->assertUnprocessable()
            ->assertJsonPath('message', 'Row 3: Only approved applications can participate in the ballot. No application results were changed.');
        $this->assertNull($first->fresh()->ballot_result);
        $this->assertNull($second->fresh()->ballot_result);
        $this->assertSame(SolarApplication::STATUS_REJECTED, $second->fresh()->status);
    }

    public function test_corrected_import_replaces_only_included_results_and_preserves_history(): void
    {
        $corrected = $this->application(1);
        $omitted = $this->application(2);
        $this->actingAs($this->admin, 'sanctum');

        $original = $this->postJson('/api/admin/ballots/preview', [
            'file' => UploadedFile::fake()->createWithContent('original.csv',
                "Application Reference,Ballot Result\n{$corrected->application_reference},Selected\n{$omitted->application_reference},Waiting\n"),
        ])->assertOk()->assertJsonPath('data.valid_rows', 2)->json('data.import_id');
        $this->postJson("/api/admin/ballots/imports/{$original}/confirm")->assertOk();

        $replacement = $this->postJson('/api/admin/ballots/preview', [
            'file' => $this->xlsx([['Application Reference', 'Ballot Result'], [$corrected->application_reference, 'Rejected']]),
        ])->assertOk()->assertJsonPath('data.valid_rows', 1)->json('data.import_id');
        $this->assertSame('Selected', $corrected->fresh()->ballot_result);
        $this->postJson("/api/admin/ballots/imports/{$replacement}/confirm")->assertOk();

        $this->assertDatabaseCount('applications', 2);
        $this->assertDatabaseHas('applications', ['id' => $corrected->id, 'status' => 'Approved', 'ballot_result' => 'Rejected']);
        $this->assertDatabaseHas('applications', ['id' => $omitted->id, 'status' => 'Approved', 'ballot_result' => 'Waiting']);
        $this->assertSame('Selected', BallotImport::findOrFail($original)->preview_rows[0]['ballot_result']);
        $this->assertDatabaseHas('ballot_imports', ['id' => $original, 'status' => 'Imported']);
        $this->assertDatabaseHas('ballot_imports', ['id' => $replacement, 'status' => 'Imported']);
    }

    private function application(int $offset, string $status = SolarApplication::STATUS_APPROVED): SolarApplication
    {
        return SolarApplication::create(['user_id'=>$this->applicant->id,'phase_id'=>$this->phase->id,'electricity_consumer_id'=>$this->consumer->id,'bill_reference_number'=>$this->consumer->bill_reference_number.'-'.$offset,'status'=>$status,'undertaking_accepted'=>true,'submitted_at'=>now()]);
    }

    private function xlsx(array $rows): UploadedFile
    {
        $path=tempnam(sys_get_temp_dir(),'ballot-xlsx-');$zip=new ZipArchive();$zip->open($path,ZipArchive::CREATE|ZipArchive::OVERWRITE);
        $xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>';
        foreach($rows as $r=>$values){$xml.='<row r="'.($r+1).'">';foreach($values as $c=>$value){$column=chr(65+$c);$xml.='<c r="'.$column.($r+1).'" t="inlineStr"><is><t>'.htmlspecialchars($value,ENT_XML1).'</t></is></c>';}$xml.='</row>';}$xml.='</sheetData></worksheet>';
        $zip->addFromString('xl/worksheets/sheet1.xml',$xml);$zip->close();$content=file_get_contents($path);unlink($path);return UploadedFile::fake()->createWithContent('results.xlsx',$content);
    }
}
