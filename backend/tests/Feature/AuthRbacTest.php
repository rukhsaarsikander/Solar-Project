<?php

namespace Tests\Feature;

use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use App\Mail\EmailVerificationMail;
use App\Mail\PasswordResetMail;
use App\Notifications\QueuedVerifyEmail;
use App\Services\RbacBootstrapService;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class AuthRbacTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        RbacBootstrapService::seed(syncRoleDefaults: true);
    }

    public function test_rbac_seed_requires_a_private_password_when_creating_the_bootstrap_admin(): void
    {
        $admin = User::query()->where('email', config('app.admin_default_email'))->firstOrFail();
        $admin->roles()->detach();
        $admin->delete();
        config(['app.admin_default_password' => null]);

        $this->expectException(\InvalidArgumentException::class);
        $this->expectExceptionMessage('ADMIN_DEFAULT_PASSWORD');

        RbacBootstrapService::seed(syncRoleDefaults: true);
    }

    private function createTestCaptchaChallenge(string $answer = 'ab12c'): array
    {
        $key = Crypt::encrypt(Hash::make(strtolower($answer)));
        Cache::put('captcha_'.md5($key), strtolower($answer), 300);

        return [
            'captcha' => $answer,
            'captcha_key' => $key,
        ];
    }

    public function test_captcha_endpoint_generates_challenge_and_rejects_invalid_answers(): void
    {
        $captchaRes = $this->getJson('/api/captcha');
        $captchaRes->assertOk()
            ->assertJsonStructure(['success', 'key', 'img', 'sensitive']);

        $key = $captchaRes->json('key');

        $registerRes = $this->postJson('/api/register', [
            'name' => 'Jane Doe',
            'email' => 'jane@example.com',
            'phone' => '03001112233',
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
            'country' => 'Other',
            'captcha' => 'WRONG',
            'captcha_key' => $key,
        ]);

        $registerRes->assertStatus(422)
            ->assertJsonValidationErrors(['captcha']);

        $this->assertDatabaseMissing('users', ['email' => 'jane@example.com']);
    }

    public function test_registration_rejects_non_numeric_or_overlength_phone_numbers(): void
    {
        foreach (['0311123456a', '031112345678'] as $phone) {
            $challenge = $this->createTestCaptchaChallenge();

            $this->postJson('/api/register', array_merge([
                'name' => 'Jane Doe',
                'email' => 'jane@example.com',
                'phone' => $phone,
                'password' => 'Password123!',
                'password_confirmation' => 'Password123!',
                'country' => 'Other',
            ], $challenge))
                ->assertStatus(422)
                ->assertJsonValidationErrors(['phone']);
        }
    }

    public function test_user_can_register_login_and_access_user_dashboard_only(): void
    {
        Notification::fake();

        $challenge = $this->createTestCaptchaChallenge('xyz89');

        $registerRes = $this->postJson('/api/register', array_merge([
            'name' => 'Alice Applicant',
            'email' => 'alice@example.com',
            'phone' => '03111234567',
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
            'country' => 'Other',
            'current_address' => '123 Main Street',
        ], $challenge));

        $registerRes->assertCreated()
            ->assertJsonPath('requires_verification', true)
            ->assertJsonPath('verification_email_queued', true)
            ->assertJsonPath('verification_email_sent', false)
            ->assertJsonPath('user.email', 'alice@example.com')
            ->assertJsonPath('user.email_verified', false)
            ->assertJsonPath('user.role_names.0', 'user')
            ->assertJsonMissingPath('token');

        $alice = User::query()->where('email', 'alice@example.com')->firstOrFail();

        $verificationUrl = null;
        Notification::assertSentTo($alice, QueuedVerifyEmail::class, function (QueuedVerifyEmail $notification) use ($alice, &$verificationUrl): bool {
            $mail = $notification->toMail($alice);
            if (! $mail instanceof EmailVerificationMail) {
                return false;
            }
            $verificationUrl = $mail->verificationUrl;

            return str_contains($verificationUrl, '/verify-email/');
        });
        Notification::assertNotSentTo($alice, VerifyEmail::class);
        $this->assertNotEmpty($verificationUrl);

        // Unverified user cannot sign in
        $unverifiedLoginChallenge = $this->createTestCaptchaChallenge('unv11');
        $this->postJson('/api/login', array_merge([
            'email' => 'alice@example.com',
            'password' => 'Password123!',
        ], $unverifiedLoginChallenge))
            ->assertForbidden()
            ->assertJsonPath('code', 'EMAIL_NOT_VERIFIED');

        // Unverified user cannot access protected endpoints even with a token
        $preVerifyToken = $alice->createToken('pre-verify')->plainTextToken;
        $this->withToken($preVerifyToken)
            ->getJson('/api/dashboard/overview')
            ->assertForbidden();

        // Resend verification email queues another notification
        $this->postJson('/api/email/verification-notification', [
            'email' => 'alice@example.com',
        ])->assertOk()
            ->assertJsonPath('verification_email_queued', true)
            ->assertJsonPath('verification_email_sent', false);

        Notification::assertSentToTimes($alice, QueuedVerifyEmail::class, 2);
        Notification::assertNotSentTo($alice, VerifyEmail::class);

        // Tampered verification URL is rejected
        $parsed = parse_url($verificationUrl);
        $pathParts = explode('/', trim((string) ($parsed['path'] ?? ''), '/'));
        $id = $pathParts[1] ?? $alice->id;
        $hash = $pathParts[2] ?? sha1($alice->email);
        $query = $parsed['query'] ?? '';

        $this->getJson("/api/email/verify/{$id}/{$hash}?expires=9999999999&signature=invalid")
            ->assertForbidden();

        // Valid signed verification URL verifies the account
        $this->getJson("/api/email/verify/{$id}/{$hash}?{$query}")
            ->assertOk()
            ->assertJsonPath('success', true);

        $this->assertTrue($alice->fresh()->hasVerifiedEmail());

        // Verified user can sign in and access user dashboard only
        $verifiedLoginChallenge = $this->createTestCaptchaChallenge('ver22');
        $loginRes = $this->postJson('/api/login', array_merge([
            'email' => 'alice@example.com',
            'password' => 'Password123!',
        ], $verifiedLoginChallenge));

        $loginRes->assertOk()
            ->assertJsonPath('user.email_verified', true)
            ->assertJsonStructure(['token']);

        $token = $loginRes->json('token');

        // User can access user dashboard overview & update profile
        $this->app['auth']->forgetGuards();
        $this->withToken($token)
            ->getJson('/api/dashboard/overview')
            ->assertOk()
            ->assertJsonPath('user.email', 'alice@example.com');

        $this->withToken($token)
            ->putJson('/api/profile', [
                'name' => 'Alice Updated',
                'phone' => '03111234567',
                'country' => 'Canada',
                'current_address' => '456 Maple Ave',
                'permanent_address' => '789 Oak Blvd',
            ])
            ->assertOk()
            ->assertJsonPath('user.name', 'Alice Updated')
            ->assertJsonPath('user.country', 'Canada');

        // User is blocked from admin endpoints
        $this->withToken($token)
            ->getJson('/api/admin/metrics')
            ->assertForbidden();

        $this->withToken($token)
            ->getJson('/api/admin/users')
            ->assertForbidden();
    }

    public function test_admin_seeded_login_and_user_crud_with_self_protection(): void
    {
        $challenge = $this->createTestCaptchaChallenge('adm12');

        $loginRes = $this->postJson('/api/login', array_merge([
            'email' => 'admin@jobportal.local',
            'password' => config('app.admin_default_password'),
        ], $challenge));

        $loginRes->assertOk()
            ->assertJsonPath('user.is_admin', true);

        $adminToken = $loginRes->json('token');
        $adminId = $loginRes->json('user.id');
        $userRole = Role::query()->where('name', 'user')->firstOrFail();

        // Metrics endpoint works
        $this->withToken($adminToken)
            ->getJson('/api/admin/metrics')
            ->assertOk()
            ->assertJsonStructure(['metrics' => ['total_users', 'active_users', 'total_roles', 'total_permissions']]);

        // Create user
        $createRes = $this->withToken($adminToken)
            ->postJson('/api/admin/users', [
                'name' => 'Bob Worker',
                'email' => 'bob@example.com',
                'phone' => '03221112233',
                'password' => 'Secret123!',
                'is_active' => true,
                'role_ids' => [$userRole->id],
                'country' => 'Other',
            ]);

        $createRes->assertCreated()
            ->assertJsonPath('user.email', 'bob@example.com');
        $bobId = $createRes->json('user.id');

        // Toggle Bob disabled
        $this->withToken($adminToken)
            ->patchJson("/api/admin/users/{$bobId}/toggle-status")
            ->assertOk()
            ->assertJsonPath('user.is_active', false);

        // Disabled Bob cannot log in
        $bobChallenge = $this->createTestCaptchaChallenge('bob99');
        $this->postJson('/api/login', array_merge([
            'email' => 'bob@example.com',
            'password' => 'Secret123!',
        ], $bobChallenge))
            ->assertForbidden()
            ->assertJsonPath('code', 'ACCOUNT_DISABLED');

        // Admin cannot self-disable or self-delete
        $this->withToken($adminToken)
            ->patchJson("/api/admin/users/{$adminId}/toggle-status")
            ->assertStatus(422);

        $this->withToken($adminToken)
            ->deleteJson("/api/admin/users/{$adminId}")
            ->assertStatus(422);

        // Admin can delete Bob
        $this->withToken($adminToken)
            ->deleteJson("/api/admin/users/{$bobId}")
            ->assertOk();

        $this->assertDatabaseMissing('users', ['id' => $bobId]);
    }

    public function test_role_and_permission_crud_and_dynamic_permission_updates(): void
    {
        $admin = User::query()->where('email', 'admin@jobportal.local')->firstOrFail();
        $adminToken = $admin->createToken('test-admin')->plainTextToken;

        $standardUser = User::query()->create([
            'name' => 'Sam User',
            'email' => 'sam@example.com',
            'phone' => '03331112233',
            'password' => 'Password123!',
            'is_active' => true,
            'country' => 'Other',
        ]);
        $standardUser->forceFill(['email_verified_at' => now()])->save();
        $userRole = Role::query()->where('name', 'user')->firstOrFail();
        $standardUser->roles()->attach($userRole->id);
        $userToken = $standardUser->createToken('test-user')->plainTextToken;

        // System role cannot be deleted
        $this->withToken($adminToken)
            ->deleteJson("/api/admin/roles/{$userRole->id}")
            ->assertStatus(422);

        // Create custom role
        $roleRes = $this->withToken($adminToken)
            ->postJson('/api/admin/roles', [
                'name' => 'recruiter',
                'display_name' => 'Recruiter',
                'description' => 'Can view users',
                'permission_ids' => [
                    Permission::query()->where('name', 'users:read')->value('id'),
                ],
            ]);
        $roleRes->assertCreated();
        $customRoleId = $roleRes->json('role.id');

        // Create custom permission
        $permRes = $this->withToken($adminToken)
            ->postJson('/api/admin/permissions', [
                'name' => 'jobs:publish',
                'display_name' => 'Publish Jobs',
                'module' => 'jobs',
                'role_ids' => [$customRoleId],
            ]);
        $permRes->assertCreated();
        $customPermId = $permRes->json('permission.id');

        // Initially Sam cannot access /api/admin/users
        $this->app['auth']->forgetGuards();
        $this->withToken($userToken)
            ->getJson('/api/admin/users')
            ->assertForbidden();

        // Dynamically assign users:read to standard user role
        $usersReadPerm = Permission::query()->where('name', 'users:read')->firstOrFail();
        $this->app['auth']->forgetGuards();
        $this->withToken($adminToken)
            ->putJson('/api/admin/permissions/assign', [
                'permission_id' => $usersReadPerm->id,
                'role_ids' => [
                    Role::query()->where('name', 'admin')->value('id'),
                    $userRole->id,
                ],
            ])
            ->assertOk();

        // Sam immediately gains access without re-login!
        $this->app['auth']->forgetGuards();
        $this->withToken($userToken)
            ->getJson('/api/admin/users')
            ->assertOk();

        // Custom role & permission can be deleted cleanly
        $this->app['auth']->forgetGuards();
        $this->withToken($adminToken)->deleteJson("/api/admin/permissions/{$customPermId}")->assertOk();
        $this->withToken($adminToken)->deleteJson("/api/admin/roles/{$customRoleId}")->assertOk();
    }

    public function test_forgot_and_reset_password_flow(): void
    {
        Mail::fake();

        $user = User::query()->create([
            'name' => 'Reset User',
            'email' => 'reset@example.com',
            'phone' => '03441112233',
            'password' => 'OldPassword123!',
            'is_active' => true,
            'country' => 'Other',
        ]);
        $user->forceFill(['email_verified_at' => now()])->save();
        $user->roles()->attach(Role::query()->where('name', 'user')->value('id'));

        $forgotRes = $this->postJson('/api/forgot-password', array_merge([
            'email' => 'reset@example.com',
        ], $this->createTestCaptchaChallenge('fgt11')));

        $forgotRes->assertOk()
            ->assertJsonMissingPath('dev_reset_preview');

        $token = null;
        Mail::assertSent(PasswordResetMail::class, function (PasswordResetMail $mail) use (&$token): bool {
            if (! $mail->hasTo('reset@example.com')) {
                return false;
            }

            parse_str((string) parse_url($mail->resetUrl, PHP_URL_QUERY), $query);
            $token = $query['token'] ?? null;

            return is_string($token) && $token !== ''
                && ($query['email'] ?? null) === 'reset@example.com';
        });
        $this->assertNotEmpty($token);

        $missingEmailRes = $this->postJson('/api/forgot-password', array_merge([
            'email' => 'missing@example.com',
        ], $this->createTestCaptchaChallenge('fgt22')));
        $missingEmailRes->assertOk()
            ->assertJsonPath('message', $forgotRes->json('message'));
        Mail::assertNotSent(
            PasswordResetMail::class,
            fn (PasswordResetMail $mail): bool => $mail->hasTo('missing@example.com')
        );

        // Invalid token fails
        $this->postJson('/api/reset-password', [
            'email' => 'reset@example.com',
            'token' => 'wrong-token',
            'password' => 'NewPassword123!',
            'password_confirmation' => 'NewPassword123!',
        ])->assertStatus(422);

        // Valid token resets password
        $this->postJson('/api/reset-password', [
            'email' => 'reset@example.com',
            'token' => $token,
            'password' => 'NewPassword123!',
            'password_confirmation' => 'NewPassword123!',
        ])->assertOk();

        $this->assertDatabaseMissing('password_reset_tokens', ['email' => 'reset@example.com']);

        // Login with new password succeeds
        $challenge = $this->createTestCaptchaChallenge('rst77');
        $this->postJson('/api/login', array_merge([
            'email' => 'reset@example.com',
            'password' => 'NewPassword123!',
        ], $challenge))->assertOk();
    }

    public function test_forgot_password_requires_a_valid_captcha_before_processing_email(): void
    {
        Mail::fake();

        $user = User::query()->create([
            'name' => 'Captcha Reset User',
            'email' => 'captcha-reset@example.com',
            'phone' => '03441112234',
            'password' => 'OldPassword123!',
            'is_active' => true,
            'country' => 'Other',
        ]);

        $this->postJson('/api/forgot-password', [
            'email' => $user->email,
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['captcha', 'captcha_key']);

        $emptyChallenge = $this->createTestCaptchaChallenge('good1');
        $emptyChallenge['captcha'] = '';
        $this->postJson('/api/forgot-password', array_merge([
            'email' => $user->email,
        ], $emptyChallenge))->assertStatus(422)
            ->assertJsonValidationErrors(['captcha']);

        $challenge = $this->createTestCaptchaChallenge('good1');
        $challenge['captcha'] = 'wrong';
        $this->postJson('/api/forgot-password', array_merge([
            'email' => $user->email,
        ], $challenge))->assertStatus(422)
            ->assertJsonValidationErrors(['captcha']);

        $this->assertDatabaseMissing('password_reset_tokens', ['email' => $user->email]);
        Mail::assertNothingSent();
    }

    public function test_captcha_endpoint_generates_a_new_challenge_for_refresh(): void
    {
        $firstChallenge = $this->getJson('/api/captcha')->assertOk();
        $secondChallenge = $this->getJson('/api/captcha')->assertOk();

        $this->assertNotSame($firstChallenge->json('key'), $secondChallenge->json('key'));
    }
}
