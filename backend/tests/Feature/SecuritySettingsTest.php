<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\SchemePhase;
use App\Models\SecuritySetting;
use App\Models\User;
use App\Services\RbacBootstrapService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SecuritySettingsTest extends TestCase
{
    use RefreshDatabase;

    public function test_captcha_endpoint_uses_saved_challenge_type(): void
    {
        SecuritySetting::create(['id' => 1, 'policy' => ['captcha_type' => 'flat']]);
        $this->mock(\Mews\Captcha\Captcha::class)
            ->shouldReceive('create')->once()->with('flat', true)
            ->andReturn(['key' => 'challenge-key', 'img' => 'image', 'sensitive' => false]);
        $this->getJson('/api/captcha')->assertOk()->assertJsonPath('key', 'challenge-key');
    }

    public function test_generator_requires_permission_and_obeys_configured_policy(): void
    {
        RbacBootstrapService::seed();
        $admin = User::where('email', config('app.admin_default_email'))->firstOrFail();
        $applicant = User::factory()->create(['is_active' => true, 'phone' => '03001119970', 'country' => 'Other']);
        $endpoint = '/api/admin/users/generate-password';
        $this->actingAs($applicant, 'sanctum')->postJson($endpoint)->assertForbidden();
        $this->actingAs($admin, 'sanctum')->postJson($endpoint)->assertForbidden();

        SecuritySetting::create(['id' => 1, 'policy' => [
            'password_generator' => true,
            'password_min_length' => 32,
            'password_complexity' => true,
        ]]);
        $password = $this->postJson($endpoint)->assertOk()->assertHeader('Cache-Control', 'no-store, private')->json('password');
        $this->assertTrue(\Illuminate\Support\Facades\Validator::make(['password' => $password], [
            'password' => [SecuritySetting::passwordRule()],
        ])->passes());
    }

    public function test_api_metadata_logging_and_opt_in_retention(): void
    {
        $settings = SecuritySetting::create(['id' => 1, 'policy' => ['api_logging' => true, 'audit_logging' => false]]);
        $this->getJson('/api/health?token=do-not-log')->assertOk();
        $log = \App\Models\AuditLog::where('module', 'api_requests')->firstOrFail();
        $this->assertSame(['method' => 'GET', 'route' => 'api/health', 'status' => 200], $log->new_values);
        $this->travel(31)->days();
        $this->artisan('security:prune-logs')->assertSuccessful();
        $this->assertDatabaseHas('audit_logs', ['id' => $log->id]);
        $settings->update(['policy' => ['log_retention_days' => 30]]);
        $this->artisan('security:prune-logs')->assertSuccessful();
        $this->assertDatabaseMissing('audit_logs', ['id' => $log->id]);
    }

    public function test_single_session_revokes_previous_token_and_idle_tokens_expire(): void
    {
        SecuritySetting::create(['id' => 1, 'policy' => ['single_session' => true, 'session_timeout_minutes' => 10]]);
        $user = User::factory()->create(['is_active' => true, 'phone' => '03001119968', 'country' => 'Other']);
        $request = \Illuminate\Http\Request::create('/api/login', 'POST');
        $old = \App\Services\SecuritySession::issue($request, $user);
        $current = \App\Services\SecuritySession::issue($request, $user);

        $this->assertNull(\Laravel\Sanctum\PersonalAccessToken::findToken($old));
        $this->withToken($current)->getJson('/api/user')->assertOk();
        $this->travel(11)->minutes();
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/user')->assertUnauthorized();
    }

    public function test_password_history_rejects_previous_password_and_hides_hashes(): void
    {
        SecuritySetting::create(['id' => 1, 'policy' => ['password_history_count' => 2]]);
        $user = User::factory()->create(['is_active' => true, 'phone' => '03001119969', 'country' => 'Other']);
        $this->actingAs($user, 'sanctum')->getJson('/api/user')->assertOk()->assertJsonMissingPath('user.password_history');
        $user->roles()->attach(\App\Models\Role::firstOrCreate(['name' => 'applicant', 'guard_name' => 'web'], ['display_name' => 'Applicant'])->id);
        \App\Services\PasswordHistory::update($user, ['password' => 'First replacement!']);
        $this->assertTrue(\Illuminate\Support\Facades\Hash::check('password', $user->password_history[0]));
        $this->expectException(\Illuminate\Validation\ValidationException::class);
        \App\Services\PasswordHistory::update($user, ['password' => 'password']);
    }

    public function test_audit_and_email_switches_prevent_new_log_entries(): void
    {
        $settings = SecuritySetting::create(['id' => 1, 'policy' => ['audit_logging' => false, 'email_logging' => false]]);
        $this->assertNull(\App\Services\EmailLogService::recordQueued('recipient@example.com', 'test'));
        $this->assertNull(\App\Services\EmailLogService::recordDirectSent('recipient@example.com'));
        $this->assertNull(\App\Services\AuditLogService::recordCustom('test', 'security', User::class, null, null, ['test' => true]));
        $this->assertDatabaseCount('email_logs', 0);
        $this->assertDatabaseCount('audit_logs', 0);

        $settings->update(['policy' => ['audit_logging' => true, 'email_logging' => true]]);
        $this->assertNotNull(\App\Services\EmailLogService::recordQueued('recipient@example.com', 'test'));
        $this->assertNotNull(\App\Services\AuditLogService::recordCustom('test', 'security', User::class, null, null, ['test' => true]));
    }

    public function test_password_policy_and_application_deadline_are_enforced(): void
    {
        RbacBootstrapService::seed();
        SecuritySetting::create(['id' => 1, 'policy' => [
            'password_min_length' => 12,
            'password_complexity' => true,
            'registration_closing_date' => now()->subDay()->toDateString(),
        ]]);
        $user = User::factory()->create(['is_active' => true, 'phone' => '03001119967', 'country' => 'Other']);
        $user->assignRole('applicant');
        $phase = SchemePhase::create(['name' => 'Deadline test', 'year' => 2026, 'is_active' => true]);

        $this->actingAs($user, 'sanctum')->putJson('/api/profile/password', [
            'current_password' => 'password',
            'password' => 'lowercaseonly',
            'password_confirmation' => 'lowercaseonly',
        ])->assertUnprocessable()->assertJsonValidationErrors('password');

        $this->postJson('/api/applications', [
            'phase_id' => $phase->id,
            'bill_reference_number' => '12114123456789',
            'undertaking_accepted' => true,
        ])->assertUnprocessable()
            ->assertJsonPath('message', 'The registration deadline has passed. New applications are closed.');
    }

    public function test_admin_can_save_policy_and_applicant_cannot_access_it(): void
    {
        RbacBootstrapService::seed();
        $endpoint = '/api/admin/security-settings';
        $admin = User::where('email', config('app.admin_default_email'))->firstOrFail();
        $applicant = User::factory()->create(['is_active' => true, 'phone' => '03001119966', 'country' => 'Other']);
        $policy = [
            'max_login_attempts' => 2,
            'lock_minutes' => 10,
            'password_min_length' => 12,
            'password_complexity' => true,
            'registration_closing_date' => null,
            'session_timeout_minutes' => 15,
            'single_session' => false,
            'audit_logging' => true,
            'email_logging' => true,
            'password_history_count' => 0,
            'api_logging' => false,
            'log_retention_days' => null,
            'password_generator' => false,
            'captcha_type' => 'default',
            'trusted_devices_enabled' => true,
            'trusted_device_expiry_days' => 30,
        ];

        $this->actingAs($applicant, 'sanctum')->getJson($endpoint)->assertForbidden();
        $this->putJson($endpoint, $policy)->assertForbidden();
        $this->actingAs($admin, 'sanctum')->putJson($endpoint, $policy)->assertOk()->assertJsonPath('data', $policy);
        $this->getJson($endpoint)->assertOk()->assertJsonPath('data', $policy);
        $this->putJson($endpoint, [...$policy, 'lock_minutes' => -1])->assertUnprocessable();

        config(['captcha.disable' => true]);
        $credentials = ['email' => $admin->email, 'password' => 'incorrect'];
        $this->postJson('/api/login', $credentials)->assertUnprocessable();
        $this->postJson('/api/login', $credentials)->assertUnprocessable();
        $this->postJson('/api/login', ['email' => $admin->email, 'password' => config('app.admin_default_password')])
            ->assertTooManyRequests();
    }
}
