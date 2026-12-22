<?php
namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\SystemLog;
use App\Models\User;
use App\Services\LogRedactionService;
use App\Services\LaravelFileLogImporter;
use App\Services\RbacBootstrapService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DetailedLoggingMonitoringTest extends TestCase
{
    use RefreshDatabase;
    protected function setUp(): void { parent::setUp(); RbacBootstrapService::seed(syncRoleDefaults:true); }

    public function test_structured_system_logs_are_redacted_filterable_detailed_and_exportable(): void
    {
        $admin=User::where('email',config('app.admin_default_email'))->firstOrFail(); Sanctum::actingAs($admin);
        Log::warning('Provider failed token=top-secret', ['module'=>'mail','authorization'=>'Bearer abc.secret','error_code'=>'SMTP_421']);
        $log=SystemLog::latest('id')->firstOrFail();
        $this->assertStringNotContainsString('abc.secret',json_encode($log->context));
        $this->getJson('/api/admin/logs/system?severity=warning&search=SMTP_421')->assertOk()->assertJsonPath('meta.total',1)->assertJsonMissingPath('data.0.stack_trace');
        $this->getJson('/api/admin/logs/system/'.$log->id)->assertOk()->assertJsonStructure(['data'=>['correlation_id','context','stack_trace']]);
        $this->get('/api/admin/logs/export/system')->assertOk()->assertHeader('content-type','text/csv; charset=UTF-8');
    }

    public function test_email_management_is_permission_protected_and_manually_verifying_is_audited(): void
    {
        Notification::fake();
        $user=User::factory()->create(['phone'=>'03001119999','email_verified_at'=>null,'is_active'=>true]);
        Sanctum::actingAs($user); $this->postJson("/api/admin/logs/email/users/{$user->id}/verify",['reason'=>'Identity checked'])->assertForbidden();
        $admin=User::where('email',config('app.admin_default_email'))->firstOrFail(); Sanctum::actingAs($admin);
        $this->postJson("/api/admin/logs/email/users/{$user->id}/resend")->assertOk()->assertJsonPath('message','Verification email was queued. Delivery is not yet confirmed.');
        $this->postJson("/api/admin/logs/email/users/{$user->id}/verify",['reason'=>'Government identity record checked.'])->assertOk();
        $this->assertNotNull($user->fresh()->email_verified_at);
        $this->assertDatabaseHas('audit_logs',['actor_user_id'=>$admin->id,'subject_id'=>$user->id,'action'=>'manually_verified','status'=>'success']);
        $text=json_encode(AuditLog::all()->toArray()); $this->assertStringNotContainsString('token',$text);
    }

    public function test_redactor_removes_nested_secrets_and_signed_parameters(): void
    {
        $clean=LogRedactionService::values(['password'=>'x','nested'=>['access_token'=>'y'],'url'=>'/verify?token=abc&signature=def']);
        $this->assertSame('[REDACTED]',$clean['password']); $this->assertSame('[REDACTED]',$clean['nested']['access_token']);
        $this->assertStringNotContainsString('abc',$clean['url']); $this->assertStringNotContainsString('def',$clean['url']);
    }

    public function test_real_laravel_file_entries_are_imported_once_and_redacted(): void
    {
        $path=tempnam(sys_get_temp_dir(),'solar-log-');
        file_put_contents($path,"[2026-12-22 10:00:00] local.WARNING: Feeder request failed token=private-value {\"module\":\"api\",\"password\":\"hidden\"}\n#0 safe trace\n");
        $importer=app(LaravelFileLogImporter::class);
        $this->assertSame(1,$importer->import($path));
        $this->assertSame(0,$importer->import($path));
        $log=SystemLog::where('module','local')->firstOrFail();
        $serialized=json_encode($log->toArray());
        $this->assertStringNotContainsString('private-value',$serialized);
        $this->assertStringNotContainsString('hidden',$serialized);
        unlink($path);
    }
}
