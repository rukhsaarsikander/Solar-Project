<?php

namespace Tests\Feature;

use App\Models\ElectricityConsumer;
use App\Models\Feeder;
use App\Models\Role;
use App\Models\SchemePhase;
use App\Models\SolarApplication;
use App\Models\User;
use App\Models\WapdaDivision;
use App\Models\WapdaSubDivision;
use App\Services\RbacBootstrapService;
use Database\Seeders\SampleWapdaDistributionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class DistributionManagementTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private User $applicant;

    protected function setUp(): void
    {
        parent::setUp();
        RbacBootstrapService::seed(syncRoleDefaults: true);
        $this->admin = User::where('email', 'admin@jobportal.local')->firstOrFail();
        $provinceId = DB::table('tbl_province')->insertGetId(['name'=>'Punjab','status'=>'Y']);
        $divisionId = DB::table('tbl_division')->insertGetId(['name'=>'Applicant Fixture Division','province_id'=>$provinceId,'created_at'=>time(),'status'=>'Y']);
        $districtId = DB::table('tbl_district')->insertGetId(['district_name'=>'Lahore','district_code'=>'LHR','province_id'=>$provinceId,'division_id'=>$divisionId,'active'=>'Y']);
        $this->applicant = User::create(['name'=>'Applicant','email'=>'distribution@example.com','phone'=>'03001234567','password'=>'Password123!','is_active'=>true,'country'=>'Other','district_id'=>$districtId]);
        $this->applicant->forceFill(['email_verified_at'=>now()])->save();
        $this->applicant->assignRole('applicant');
    }

    public function test_location_crud_duplicates_parent_validation_and_delete_restrictions(): void
    {
        $province = $this->actingAs($this->admin,'sanctum')->postJson('/api/admin/locations/provinces',['name'=>'Test Province'])->assertCreated()->json('data');
        $this->postJson('/api/admin/locations/provinces',['name'=>'Test Province'])->assertUnprocessable()->assertJsonValidationErrors('name');
        $division = $this->postJson('/api/admin/locations/divisions',['name'=>'Test Division','province_id'=>$province['id']])->assertCreated()->json('data');
        $this->postJson('/api/admin/locations/divisions',['name'=>'Invalid','province_id'=>999999])->assertUnprocessable()->assertJsonValidationErrors('province_id');
        $district = $this->postJson('/api/admin/locations/districts',['name'=>'Test District','division_id'=>$division['id'],'district_code'=>'TD'])->assertCreated()->json('data');
        $tehsil = $this->postJson('/api/admin/locations/tehsils',['name'=>'Test Tehsil','district_id'=>$district['Id']])->assertCreated()->json('data');
        $this->putJson("/api/admin/locations/tehsils/{$tehsil['id']}",['name'=>'Updated Tehsil','district_id'=>$district['Id']])->assertOk()->assertJsonPath('data.name','Updated Tehsil');
        $this->deleteJson("/api/admin/locations/provinces/{$province['id']}")->assertStatus(409);
        $this->deleteJson("/api/admin/locations/divisions/{$division['id']}")->assertStatus(409);
        $this->deleteJson("/api/admin/locations/districts/{$district['Id']}")->assertStatus(409);
        $this->deleteJson("/api/admin/locations/tehsils/{$tehsil['id']}")->assertOk();
        $this->deleteJson("/api/admin/locations/districts/{$district['Id']}")->assertOk();
    }

    public function test_sample_distribution_seeder_is_idempotent_and_dropdown_hierarchy_is_active(): void
    {
        $this->seed(SampleWapdaDistributionSeeder::class);
        $this->seed(SampleWapdaDistributionSeeder::class);

        $this->assertDatabaseCount('wapda_divisions', 3);
        $this->assertDatabaseCount('wapda_sub_divisions', 6);
        $this->assertDatabaseCount('feeders', 12);

        $division = WapdaDivision::where('code', 'TEST-DIV-01')->firstOrFail();
        $subDivision = WapdaSubDivision::where('wapda_division_id', $division->id)->where('code', 'TEST-SUB-01-01')->firstOrFail();
        $feeder = Feeder::where('wapda_sub_division_id', $subDivision->id)->where('code', 'TEST-FDR-01-01-001')->firstOrFail();

        $this->actingAs($this->applicant, 'sanctum')->getJson('/api/wapda/divisions')->assertOk()->assertJsonCount(3, 'data');
        $this->getJson('/api/wapda/sub-divisions?wapda_division_id='.$division->id)->assertOk()->assertJsonPath('data.0.wapda_division_id', $division->id);
        $this->getJson('/api/wapda/feeders?wapda_sub_division_id='.$subDivision->id)->assertOk()->assertJsonPath('data.0.wapda_sub_division_id', $subDivision->id);

        $feeder->update(['is_active' => false]);
        $this->getJson('/api/wapda/feeders?wapda_sub_division_id='.$subDivision->id)->assertOk()->assertJsonMissing(['id' => $feeder->id]);
    }

    public function test_wapda_crud_validation_and_referenced_delete_restrictions(): void
    {
        $division=$this->actingAs($this->admin,'sanctum')->postJson('/api/admin/wapda/divisions',['name'=>'North','code'=>'N','is_active'=>true])->assertCreated()->json('data');
        $this->postJson('/api/admin/wapda/divisions',['name'=>'North','code'=>'N2','is_active'=>true])->assertUnprocessable()->assertJsonValidationErrors('name');
        $sub=$this->postJson('/api/admin/wapda/sub-divisions',['name'=>'North One','wapda_division_id'=>$division['id'],'is_active'=>true])->assertCreated()->json('data');
        $this->postJson('/api/admin/wapda/sub-divisions',['name'=>'Bad','wapda_division_id'=>999999,'is_active'=>true])->assertUnprocessable()->assertJsonValidationErrors('wapda_division_id');
        $feeder=$this->postJson('/api/admin/wapda/feeders',['name'=>'F-1','wapda_sub_division_id'=>$sub['id'],'is_active'=>true])->assertCreated()->json('data');
        $this->putJson("/api/admin/wapda/feeders/{$feeder['id']}",['name'=>'F-1 Updated','wapda_sub_division_id'=>$sub['id'],'is_active'=>false])->assertOk()->assertJsonPath('data.is_active',false);
        $this->deleteJson("/api/admin/wapda/divisions/{$division['id']}")->assertStatus(409);
        $this->deleteJson("/api/admin/wapda/sub-divisions/{$sub['id']}")->assertStatus(409);
    }

    public function test_consumer_assignment_validates_hierarchy_and_permissions(): void
    {
        [$division,$sub,$feeder]=$this->distribution(); $otherSub=WapdaSubDivision::create(['wapda_division_id'=>$division->id,'name'=>'Other','is_active'=>true]);
        $consumer=$this->consumer();
        $this->actingAs($this->applicant,'sanctum')->getJson('/api/admin/electricity-consumers')->assertForbidden();
        $this->actingAs($this->admin,'sanctum')->putJson("/api/admin/electricity-consumers/{$consumer->id}/feeder",['wapda_division_id'=>$division->id,'wapda_sub_division_id'=>$otherSub->id,'feeder_id'=>$feeder->id])->assertUnprocessable();
        $this->putJson("/api/admin/electricity-consumers/{$consumer->id}/feeder",['wapda_division_id'=>$division->id,'wapda_sub_division_id'=>$sub->id,'feeder_id'=>$feeder->id])->assertOk()->assertJsonPath('data.feeder.id',$feeder->id);
        $this->deleteJson("/api/admin/wapda/feeders/{$feeder->id}")->assertStatus(409);
    }

    public function test_applicant_feeder_verification_covers_match_mismatch_inactive_and_pending(): void
    {
        [$division,$sub,$feeder]=$this->distribution(); $other=Feeder::create(['wapda_sub_division_id'=>$sub->id,'name'=>'Other Feeder','is_active'=>true]);
        $consumer=$this->consumer(['feeder_id'=>$feeder->id]);
        $payload=['bill_reference_number'=>$consumer->bill_reference_number,'wapda_division_id'=>$division->id,'wapda_sub_division_id'=>$sub->id,'feeder_id'=>$feeder->id];
        $this->actingAs($this->applicant,'sanctum')->postJson('/api/electricity-consumers/verify-feeder',$payload)->assertOk()->assertJsonPath('status','Verified');
        $this->postJson('/api/electricity-consumers/verify-feeder',[...$payload,'feeder_id'=>$other->id])->assertUnprocessable()->assertJsonPath('status','Mismatch');
        $feeder->update(['is_active'=>false]);
        $this->postJson('/api/electricity-consumers/verify-feeder',$payload)->assertUnprocessable()->assertJsonPath('status','Rejected');
        $feeder->update(['is_active'=>true]); $consumer->update(['feeder_id'=>null]);
        $this->postJson('/api/electricity-consumers/verify-feeder',$payload)->assertOk()->assertJsonPath('status','Pending');
    }

    public function test_submission_snapshot_manual_approval_rejection_and_rbac(): void
    {
        [$division,$sub,$feeder]=$this->distribution(); $consumer=$this->consumer();
        $phase=SchemePhase::create(['name'=>'Test Phase','year'=>2030,'is_active'=>true]);
        $payload=['phase_id'=>$phase->id,'bill_reference_number'=>$consumer->bill_reference_number,'undertaking_accepted'=>true,'wapda_division_id'=>$division->id,'wapda_sub_division_id'=>$sub->id,'feeder_id'=>$feeder->id];
        $application=$this->actingAs($this->applicant,'sanctum')->postJson('/api/applications',$payload)->assertCreated()->assertJsonPath('data.feeder_verification_status','Pending')->json('data');
        $this->getJson('/api/admin/feeder-verifications')->assertForbidden();
        $this->patchJson("/api/admin/applications/{$application['id']}/feeder-verification",['status'=>'Verified'])->assertForbidden();
        $this->actingAs($this->admin,'sanctum')->getJson('/api/admin/feeder-verifications')->assertOk()->assertJsonPath('data.data.0.id',$application['id']);
        $this->patchJson("/api/admin/applications/{$application['id']}/feeder-verification",['status'=>'Rejected'])->assertUnprocessable()->assertJsonValidationErrors('remarks');
        $this->patchJson("/api/admin/applications/{$application['id']}/feeder-verification",['status'=>'Rejected','remarks'=>'Official record does not match.'])->assertOk()->assertJsonPath('data.feeder_verification_status','Rejected');
        $this->patchJson("/api/admin/applications/{$application['id']}/feeder-verification",['status'=>'Verified','remarks'=>'Confirmed manually.'])->assertOk()->assertJsonPath('data.feeder_verification_status','Verified');
        $consumer->update(['feeder_id'=>null]);
        $this->assertSame($feeder->id,SolarApplication::find($application['id'])->selected_feeder_id);
    }

    private function distribution(): array
    {
        $division=WapdaDivision::create(['name'=>'Test WAPDA '.uniqid(),'is_active'=>true]);
        $sub=WapdaSubDivision::create(['wapda_division_id'=>$division->id,'name'=>'Test Sub '.uniqid(),'is_active'=>true]);
        $feeder=Feeder::create(['wapda_sub_division_id'=>$sub->id,'name'=>'Test Feeder '.uniqid(),'is_active'=>true]);
        return [$division,$sub,$feeder];
    }

    private function consumer(array $extra=[]): ElectricityConsumer
    {
        return ElectricityConsumer::create([...['bill_reference_number'=>(string) random_int(10000000000000,99999999999999),'consumer_name'=>'Test Consumer','mobile_number'=>'03000000000','cnic'=>'3520212345671','disco'=>'TEST','district'=>'Lahore','address'=>'Test address','sanctioned_load'=>1.5,'monthly_units'=>150],...$extra]);
    }
}
