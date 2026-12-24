<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\CmsPage;
use App\Models\ElectricityConsumer;
use App\Models\EmailLog;
use App\Models\LoginLog;
use App\Models\Permission;
use App\Models\Role;
use App\Models\SchemePhase;
use App\Models\SolarApplication;
use App\Models\User;
use App\Services\RbacBootstrapService;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use RuntimeException;
use Tests\TestCase;

class SystemLoggingTest extends TestCase
{
    use RefreshDatabase;
    private int $districtId;

    protected function setUp(): void
    {
        parent::setUp();
        RbacBootstrapService::seed(syncRoleDefaults: true);
        $provinceId = DB::table('tbl_province')->insertGetId(['name'=>'Punjab','status'=>'Y']);
        $divisionId = DB::table('tbl_division')->insertGetId(['name'=>'Test Division','province_id'=>$provinceId,'created_at'=>time(),'status'=>'Y']);
        $this->districtId = DB::table('tbl_district')->insertGetId(['district_name'=>'Lahore','district_code'=>'LHR','province_id'=>$provinceId,'division_id'=>$divisionId,'active'=>'Y']);
        Mail::mailer('array')->getSymfonyTransport()->flush();
    }

    private function createTestCaptchaChallenge(string $answer = 'log77'): array
    {
        $key = Crypt::encrypt(Hash::make(strtolower($answer)));
        Cache::put('captcha_'.md5($key), strtolower($answer), 300);

        return [
            'captcha' => $answer,
            'captcha_key' => $key,
        ];
    }

    private function createVerifiedUser(string $email = 'user.logs@example.com', string $phone = '03011112233'): User
    {
        $user = User::query()->create([
            'name' => 'Logs Standard User',
            'email' => $email,
            'phone' => $phone,
            'password' => 'Password123!',
            'is_active' => true,
            'country' => 'Other',
            'district_id' => $this->districtId,
        ]);
        $user->forceFill(['email_verified_at' => now()])->save();
        $user->assignRole('applicant');

        return $user;
    }

    public function test_email_logs_track_queued_sent_resend_password_reset_and_failed_retries_without_duplicates(): void
    {
        config(['queue.default' => 'database']);

        // 1. Signup verification queued -> sent
        $this->postJson('/api/register', array_merge([
            'name' => 'Email Log User',
            'email' => 'emaillog@example.com',
            'phone' => '03012223344',
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
            'country' => 'Other',
        ], $this->createTestCaptchaChallenge('eml11')))->assertCreated();

        $signupLog = EmailLog::query()->where('recipient_email', 'emaillog@example.com')->firstOrFail();
        $this->assertSame('signup_verification', $signupLog->email_type);
        $this->assertSame('queued', $signupLog->status);
        $this->assertSame(0, $signupLog->attempts);
        $this->assertNotNull($signupLog->queue_job_id);
        $this->assertNotNull($signupLog->queued_at);
        $this->assertNull($signupLog->sent_at);

        $this->artisan('queue:work', ['connection' => 'database', '--once' => true])->assertExitCode(0);

        $signupLog->refresh();
        $this->assertSame('sent', $signupLog->status);
        $this->assertSame(1, $signupLog->attempts);
        $this->assertNotNull($signupLog->sent_at);
        $this->assertSame(1, EmailLog::query()->where('recipient_email', 'emaillog@example.com')->count());

        // 2. Resend verification queued -> fails all 3 attempts -> retried -> sent without duplicate rows
        $this->postJson('/api/email/verification-notification', [
            'email' => 'emaillog@example.com',
        ])->assertOk();

        $this->assertSame(2, EmailLog::query()->where('recipient_email', 'emaillog@example.com')->count());
        $resendLog = EmailLog::query()
            ->where('recipient_email', 'emaillog@example.com')
            ->where('email_type', 'resend_verification')
            ->firstOrFail();
        $this->assertSame('queued', $resendLog->status);

        $originalCallback = VerifyEmail::$toMailCallback;
        try {
            VerifyEmail::toMailUsing(function (): never {
                throw new RuntimeException('SMTP connection failed for https://secret.example.com/verify?token=abc123');
            });

            for ($attempt = 1; $attempt <= 3; $attempt++) {
                DB::table('jobs')->update(['available_at' => now()->subSecond()->timestamp]);
                $this->artisan('queue:work', ['connection' => 'database', '--once' => true])->assertExitCode(0);
            }
        } finally {
            VerifyEmail::$toMailCallback = $originalCallback;
        }

        // Still only 1 row for resend_verification, now marked failed with sanitized reason
        $this->assertSame(2, EmailLog::query()->where('recipient_email', 'emaillog@example.com')->count());
        $resendLog->refresh();
        $this->assertSame('failed', $resendLog->status);
        $this->assertSame(3, $resendLog->attempts);
        $this->assertNotNull($resendLog->failed_at);
        $this->assertStringContainsString('[URL_REDACTED]', (string) $resendLog->failure_reason);
        $this->assertStringNotContainsString('token=abc123', (string) $resendLog->failure_reason);

        // Retry failed job -> updates same log row to sent
        $this->artisan('queue:retry', ['id' => ['all']])->assertExitCode(0);
        $this->artisan('queue:work', ['connection' => 'database', '--once' => true])->assertExitCode(0);

        $resendLog->refresh();
        $this->assertSame('sent', $resendLog->status);
        $this->assertSame(4, $resendLog->attempts);
        $this->assertNull($resendLog->failure_reason);
        $this->assertNull($resendLog->failed_at);
        $this->assertNotNull($resendLog->sent_at);
        $this->assertSame(2, EmailLog::query()->where('recipient_email', 'emaillog@example.com')->count());

        // 3. Password reset email logged cleanly without leaking reset token
        $this->postJson('/api/forgot-password', array_merge([
            'email' => 'emaillog@example.com',
        ], $this->createTestCaptchaChallenge('eml11')))->assertOk();

        $resetLog = EmailLog::query()
            ->where('recipient_email', 'emaillog@example.com')
            ->where('email_type', 'password_reset')
            ->firstOrFail();
        $this->assertSame('sent', $resetLog->status);
        $this->assertSame(1, $resetLog->attempts);
        $this->assertNotNull($resetLog->sent_at);
    }

    public function test_login_logout_and_failed_login_logs_record_accurately_without_secrets(): void
    {
        $standardUser = $this->createVerifiedUser('authlog.user@example.com', '03013334455');

        // 1. Failed login: wrong password
        $this->withHeaders(['User-Agent' => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0.0.0'])
            ->postJson('/api/login', array_merge([
                'email' => 'authlog.user@example.com',
                'password' => 'WrongPass999!',
            ], $this->createTestCaptchaChallenge('f11')))
            ->assertStatus(422);

        // 2. Failed login: non-existent user
        $this->postJson('/api/login', array_merge([
            'email' => 'ghost@example.com',
            'password' => 'WrongPass999!',
        ], $this->createTestCaptchaChallenge('f22')))->assertStatus(422);

        // 3. Successful user login & logout (logged before token deletion)
        $userLoginRes = $this->withHeaders([
            'User-Agent' => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0.0.0 Safari/537.36',
        ])->postJson('/api/login', array_merge([
            'email' => 'authlog.user@example.com',
            'password' => 'Password123!',
        ], $this->createTestCaptchaChallenge('u11')));

        $userLoginRes->assertOk();
        $userToken = $userLoginRes->json('token');

        $this->app['auth']->forgetGuards();
        $this->withToken($userToken)
            ->postJson('/api/logout')
            ->assertOk();

        // 4. Successful admin login & logout
        $adminLoginRes = $this->postJson('/api/login', array_merge([
            'email' => 'admin@jobportal.local',
            'password' => config('app.admin_default_password'),
        ], $this->createTestCaptchaChallenge('a11')));
        $adminLoginRes->assertOk();
        $adminToken = $adminLoginRes->json('token');

        $this->app['auth']->forgetGuards();
        $this->withToken($adminToken)
            ->postJson('/api/logout')
            ->assertOk();

        $this->assertDatabaseHas('login_logs', [
            'email' => 'authlog.user@example.com',
            'action' => 'failed_login',
            'status' => 'failed',
            'failure_reason' => 'Invalid credentials.',
        ]);

        $this->assertDatabaseHas('login_logs', [
            'user_id' => null,
            'email' => 'ghost@example.com',
            'action' => 'failed_login',
            'status' => 'failed',
        ]);

        $userLoginLog = LoginLog::query()
            ->where('user_id', $standardUser->id)
            ->where('action', 'login')
            ->firstOrFail();
        $this->assertSame('success', $userLoginLog->status);
        $this->assertSame('Chrome on Windows', $userLoginLog->browser_summary);

        $this->assertDatabaseHas('login_logs', [
            'user_id' => $standardUser->id,
            'action' => 'logout',
            'status' => 'success',
        ]);

        $this->assertDatabaseHas('login_logs', [
            'email' => 'admin@jobportal.local',
            'action' => 'admin_login',
            'status' => 'success',
        ]);

        $this->assertDatabaseHas('login_logs', [
            'email' => 'admin@jobportal.local',
            'action' => 'admin_logout',
            'status' => 'success',
        ]);

        // Ensure secrets/passwords/tokens never appear in any login_logs row
        $serialized = json_encode(LoginLog::query()->get()->toArray());
        $this->assertStringNotContainsString('Password123!', $serialized);
        $this->assertStringNotContainsString('WrongPass999!', $serialized);
        $this->assertStringNotContainsString($userToken, $serialized);
        $this->assertStringNotContainsString($adminToken, $serialized);
    }

    public function test_audit_logs_capture_create_update_delete_exclude_secrets_and_ignore_gets(): void
    {
        $admin = User::query()->where('email', 'admin@jobportal.local')->firstOrFail();
        $userRole = Role::query()->where('name', 'applicant')->firstOrFail();
        $adminToken = $admin->createToken('audit-admin')->plainTextToken;

        // Read-only GET requests must not create audit logs
        $initialCount = AuditLog::query()->count();
        $this->withToken($adminToken)->getJson('/api/admin/phases')->assertOk();
        $this->withToken($adminToken)->getJson('/api/admin/users')->assertOk();
        $this->assertSame($initialCount, AuditLog::query()->count());

        // 1. Create, update, and delete a SchemePhase
        $phaseCreateRes = $this->withToken($adminToken)->postJson('/api/admin/phases', [
            'name' => 'Phase Audit Test',
            'name_ur' => 'آڈٹ مرحلہ',
            'year' => 2027,
            'is_active' => true,
        ]);
        $phaseCreateRes->assertCreated();
        $phaseId = $phaseCreateRes->json('data.id');

        $this->withToken($adminToken)->putJson("/api/admin/phases/{$phaseId}", [
            'name' => 'Phase Audit Updated',
            'year' => 2028,
            'is_active' => false,
        ])->assertOk();

        // 2. Create, update (including password exclusion), and delete a User
        $userCreateRes = $this->withToken($adminToken)->postJson('/api/admin/users', [
            'name' => 'Audited User',
            'email' => 'audited.user@example.com',
            'phone' => '03014445566',
            'password' => 'SuperSecret99!',
            'is_active' => true,
            'role_ids' => [$userRole->id],
            'country' => 'Other',
        ]);
        $userCreateRes->assertCreated();
        $auditedUserId = $userCreateRes->json('user.id');

        $this->withToken($adminToken)->putJson("/api/admin/users/{$auditedUserId}", [
            'name' => 'Audited User Renamed',
            'email' => 'audited.user@example.com',
            'phone' => '03014445566',
            'password' => 'UpdatedSecret99!',
            'is_active' => true,
            'role_ids' => [$userRole->id],
            'country' => 'Other',
        ])->assertOk();

        // 3. CMS Page create & publish
        $pageRes = $this->withToken($adminToken)->postJson('/api/admin/cms/pages', [
            'title_en' => 'Audit CMS Page',
            'slug' => 'audit-cms-page',
            'status' => 'draft',
        ])->assertCreated();
        $pageId = $pageRes->json('data.id');

        $this->withToken($adminToken)->patchJson("/api/admin/cms/pages/{$pageId}/publish")->assertOk();

        // 4. SolarApplication submit + admin approve
        $standardUser = $this->createVerifiedUser('applicant.audit@example.com', '03015556677');
        $userToken = $standardUser->createToken('applicant-audit')->plainTextToken;

        $activePhase = SchemePhase::query()->create([
            'name' => 'Active Audit Phase',
            'year' => 2026,
            'is_active' => true,
        ]);
        $consumer = ElectricityConsumer::query()->create([
            'bill_reference_number' => '12114999888777',
            'consumer_name' => 'Audit Consumer',
            'cnic' => '35202-1234567-1',
            'mobile_number' => '03001234567',
            'disco' => 'LESCO',
            'district' => 'Lahore',
            'address' => '10 Mall Road',
            'sanctioned_load' => 1.5,
            'monthly_units' => 140,
            'bill_month' => '2024-06',
            'has_defective_meter' => false,
            'late_payments_count' => 0,
            'has_electricity_theft' => false,
            'has_multiple_meters' => false,
        ]);

        $this->app['auth']->forgetGuards();
        $appRes = $this->withToken($userToken)->postJson('/api/applications', [
            'phase_id' => $activePhase->id,
            'bill_reference_number' => $consumer->bill_reference_number,
            'undertaking_accepted' => true,
        ])->assertCreated();
        $applicationId = $appRes->json('data.id');

        $this->app['auth']->forgetGuards();
        $this->withToken($adminToken)->patchJson("/api/admin/applications/{$applicationId}/status", [
            'status' => SolarApplication::STATUS_APPROVED,
            'admin_remarks' => 'Verified eligible.',
        ])->assertOk();

        // 5. Delete user -> audit logs remain preserved (nullOnDelete)
        $this->withToken($adminToken)->deleteJson("/api/admin/users/{$auditedUserId}")->assertOk();

        // Verify SchemePhase update audit diff
        $phaseUpdateAudit = AuditLog::query()
            ->where('module', 'scheme_phases')
            ->where('subject_id', $phaseId)
            ->where('action', 'updated')
            ->firstOrFail();
        $this->assertSame($admin->id, $phaseUpdateAudit->actor_user_id);
        $this->assertSame('Phase Audit Test', $phaseUpdateAudit->old_values['name']);
        $this->assertSame('Phase Audit Updated', $phaseUpdateAudit->new_values['name']);

        // Verify CMS publish action
        $this->assertDatabaseHas('audit_logs', [
            'module' => 'cms_pages',
            'subject_id' => $pageId,
            'action' => 'published',
        ]);

        // Verify Application approved action
        $this->assertDatabaseHas('audit_logs', [
            'module' => 'applications',
            'subject_id' => $applicationId,
            'action' => 'approved',
        ]);

        // Verify User delete audit log exists and sensitive fields never leaked
        $this->assertDatabaseHas('audit_logs', [
            'module' => 'users',
            'subject_id' => $auditedUserId,
            'action' => 'deleted',
        ]);

        $userUpdateAudit = AuditLog::query()
            ->where('module', 'users')
            ->where('subject_id', $auditedUserId)
            ->where('action', 'updated')
            ->firstOrFail();
        $this->assertTrue($userUpdateAudit->new_values['password_changed'] ?? false);

        $allAuditText = json_encode(AuditLog::query()->get()->toArray());
        $this->assertStringNotContainsString('SuperSecret99!', $allAuditText);
        $this->assertStringNotContainsString('UpdatedSecret99!', $allAuditText);
        $this->assertStringNotContainsString('Password123!', $allAuditText);
        $this->assertArrayNotHasKey('password', $userUpdateAudit->new_values ?? []);
        $this->assertArrayNotHasKey('remember_token', $userUpdateAudit->new_values ?? []);

        // Audit logs cannot be modified or deleted through APIs
        $this->withToken($adminToken)->deleteJson("/api/admin/logs/audit/{$phaseUpdateAudit->id}")->assertStatus(405);
        $this->withToken($adminToken)->putJson("/api/admin/logs/audit/{$phaseUpdateAudit->id}", [])->assertStatus(405);
    }

    public function test_admin_only_log_apis_enforce_authorization_pagination_and_filters(): void
    {
        $standardUser = $this->createVerifiedUser('ordinary.user@example.com', '03016667788');
        $userToken = $standardUser->createToken('ordinary')->plainTextToken;

        // Custom role that has admin:dashboard permission but NOT admin role must still be rejected
        $auditorRole = Role::query()->create([
            'name' => 'viewer',
            'display_name' => 'Viewer',
            'is_system' => false,
        ]);
        $auditorRole->permissions()->attach(Permission::query()->where('name', 'admin:dashboard')->value('id'));
        $customUser = $this->createVerifiedUser('custom.viewer@example.com', '03017778899');
        $customUser->roles()->sync([$auditorRole->id]);
        $customToken = $customUser->createToken('custom')->plainTextToken;

        // Unauthenticated
        $this->getJson('/api/admin/logs/email')->assertUnauthorized();
        $this->getJson('/api/admin/logs/auth')->assertUnauthorized();
        $this->getJson('/api/admin/logs/audit')->assertUnauthorized();

        // Standard user blocked
        $this->withToken($userToken)->getJson('/api/admin/logs/email')->assertForbidden();
        $this->withToken($userToken)->getJson('/api/admin/logs/auth')->assertForbidden();
        $this->withToken($userToken)->getJson('/api/admin/logs/audit')->assertForbidden();

        // Non-admin custom role blocked
        $this->app['auth']->forgetGuards();
        $this->withToken($customToken)->getJson('/api/admin/logs/email')->assertForbidden();

        // Seed sample logs across types
        $admin = User::query()->where('email', 'admin@jobportal.local')->firstOrFail();
        $adminToken = $admin->createToken('admin-logs')->plainTextToken;

        for ($i = 1; $i <= 3; $i++) {
            EmailLog::query()->create([
                'user_id' => $standardUser->id,
                'recipient_email' => "alpha{$i}@example.com",
                'email_type' => $i === 1 ? 'signup_verification' : 'password_reset',
                'status' => $i === 1 ? 'failed' : 'sent',
                'attempts' => 1,
                'failure_reason' => $i === 1 ? 'Simulated bounce' : null,
                'tracking_uuid' => (string) \Illuminate\Support\Str::uuid(),
                'queued_at' => now(),
                'created_at' => now(),
            ]);
        }

        LoginLog::query()->create([
            'user_id' => $standardUser->id,
            'email' => $standardUser->email,
            'user_name' => $standardUser->name,
            'user_role' => 'applicant',
            'action' => 'failed_login',
            'status' => 'failed',
            'failure_reason' => 'Invalid credentials.',
            'ip_address' => '127.0.0.1',
            'browser_summary' => 'Chrome on Windows',
            'created_at' => now(),
        ]);

        // Admin access + filters + pagination
        $this->app['auth']->forgetGuards();
        $emailRes = $this->withToken($adminToken)
            ->getJson('/api/admin/logs/email?status=failed&email_type=signup_verification&search=alpha1&per_page=2')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.recipient_email', 'alpha1@example.com');

        $emailLogId = $emailRes->json('data.0.id');
        $this->assertArrayNotHasKey('tracking_uuid', $emailRes->json('data.0'));

        $this->withToken($adminToken)
            ->getJson("/api/admin/logs/email/{$emailLogId}")
            ->assertOk()
            ->assertJsonPath('data.failure_reason', 'Simulated bounce')
            ->assertJsonPath('data.verification_status', 'verified');

        // Pagination check
        $this->withToken($adminToken)
            ->getJson('/api/admin/logs/email?per_page=2&page=2')
            ->assertOk()
            ->assertJsonPath('meta.current_page', 2)
            ->assertJsonPath('meta.per_page', 2)
            ->assertJsonPath('meta.total', 3);

        // Auth log filter check
        $this->withToken($adminToken)
            ->getJson('/api/admin/logs/auth?action=failed_login&search=ordinary.user')
            ->assertOk()
            ->assertJsonPath('data.0.action', 'failed_login');

        // Audit log filter + detail check
        $auditRes = $this->withToken($adminToken)
            ->getJson('/api/admin/logs/audit?module=roles&per_page=5')
            ->assertOk()
            ->assertJsonStructure(['success', 'data', 'filters' => ['modules', 'actions', 'actors'], 'meta']);

        if ($auditRes->json('meta.total') > 0) {
            $firstAuditId = $auditRes->json('data.0.id');
            $this->withToken($adminToken)
                ->getJson("/api/admin/logs/audit/{$firstAuditId}")
                ->assertOk()
                ->assertJsonPath('data.id', $firstAuditId);
        }

        // Validation on invalid filter values
        $this->withToken($adminToken)
            ->getJson('/api/admin/logs/email?status=invalid_status')
            ->assertStatus(422);

        $this->withToken($adminToken)
            ->getJson('/api/admin/logs/auth?date_from=2026-12-16&date_to=2026-12-01')
            ->assertStatus(422);

        // Deleting user preserves their logs via nullOnDelete
        $standardUser->tokens()->delete();
        $standardUser->roles()->detach();
        $standardUser->delete();

        $this->assertDatabaseHas('email_logs', ['id' => $emailLogId, 'user_id' => null]);
        $this->assertDatabaseHas('login_logs', ['email' => 'ordinary.user@example.com', 'user_id' => null]);
    }
}
