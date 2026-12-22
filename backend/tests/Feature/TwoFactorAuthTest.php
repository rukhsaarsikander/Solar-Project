<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Role;
use App\Models\TwoFactorChallenge;
use App\Models\TwoFactorRecoveryCode;
use App\Models\TwoFactorSetting;
use App\Models\User;
use App\Services\RbacBootstrapService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use PragmaRX\Google2FA\Google2FA;
use Tests\TestCase;

class TwoFactorAuthTest extends TestCase
{
    use RefreshDatabase;

    private Google2FA $google2fa;

    protected function setUp(): void
    {
        parent::setUp();
        RbacBootstrapService::seed(syncRoleDefaults: true);
        $this->google2fa = new Google2FA();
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

    private function createVerifiedUser(string $email, string $roleName = 'applicant', string $password = 'Password123!'): User
    {
        $user = User::query()->create([
            'name' => 'Test User',
            'email' => $email,
            'phone' => '03'.str_pad((string) random_int(100000000, 999999999), 9, '0', STR_PAD_LEFT),
            'password' => $password,
            'is_active' => true,
            'country' => 'Other',
        ]);
        $user->forceFill(['email_verified_at' => now()])->save();

        $role = Role::query()->where('name', $roleName)->firstOrFail();
        $user->roles()->sync([$role->id]);

        return $user->fresh();
    }

    private function enableGlobalTwoFactor(array $mandatoryRoleNames = []): void
    {
        TwoFactorSetting::current()->update(['global_enabled' => true]);
        Role::query()->update(['two_factor_required' => false]);

        if (! empty($mandatoryRoleNames)) {
            Role::query()
                ->whereIn('name', $mandatoryRoleNames)
                ->update(['two_factor_required' => true]);
        }
    }

    private function enrollUserWithTotp(User $user): array
    {
        $token = $user->createToken('test-token')->plainTextToken;

        $setupRes = $this->withToken($token)->postJson('/api/2fa/setup');
        $setupRes->assertOk()
            ->assertJsonStructure(['success', 'secret', 'otpauth_url', 'qr_code_svg']);

        $secret = $setupRes->json('secret');
        $code = $this->google2fa->getCurrentOtp($secret);

        $confirmRes = $this->withToken($token)->postJson('/api/2fa/confirm', [
            'code' => $code,
        ]);

        $confirmRes->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonCount(8, 'recovery_codes');

        return [
            'secret' => $secret,
            'recovery_codes' => $confirmRes->json('recovery_codes'),
        ];
    }

    public function test_1_global_2fa_disabled_allows_direct_login_even_if_user_or_role_has_2fa(): void
    {
        TwoFactorSetting::current()->update(['global_enabled' => false]);
        Role::query()->where('name', 'admin')->update(['two_factor_required' => true]);

        $user = $this->createVerifiedUser('user1@example.com', 'applicant');
        $this->enrollUserWithTotp($user);

        $admin = User::query()->where('email', config('app.admin_default_email'))->firstOrFail();

        // Standard user with 2FA enabled logs in directly when global 2FA is disabled
        $res1 = $this->postJson('/api/login', array_merge([
            'email' => $user->email,
            'password' => 'Password123!',
        ], $this->createTestCaptchaChallenge()));

        $res1->assertOk()
            ->assertJsonMissingPath('requires_two_factor')
            ->assertJsonStructure(['success', 'user', 'token']);

        // Admin with mandatory role also logs in directly when global 2FA is disabled
        $res2 = $this->postJson('/api/login', array_merge([
            'email' => $admin->email,
            'password' => config('app.admin_default_password'),
        ], $this->createTestCaptchaChallenge()));

        $res2->assertOk()
            ->assertJsonMissingPath('requires_two_factor')
            ->assertJsonStructure(['success', 'user', 'token']);
    }

    public function test_2_and_4_global_2fa_enabled_with_no_mandatory_roles_allows_normal_user_login(): void
    {
        $this->enableGlobalTwoFactor([]);
        $user = $this->createVerifiedUser('normal@example.com', 'applicant');

        $res = $this->postJson('/api/login', array_merge([
            'email' => $user->email,
            'password' => 'Password123!',
        ], $this->createTestCaptchaChallenge()));

        $res->assertOk()
            ->assertJsonMissingPath('requires_two_factor')
            ->assertJsonStructure(['success', 'user', 'token']);
    }

    public function test_3_and_6_admin_role_requires_2fa_and_mandatory_user_without_enrollment_cannot_get_token(): void
    {
        $this->enableGlobalTwoFactor(['super-admin']);
        $admin = User::query()->where('email', config('app.admin_default_email'))->firstOrFail();

        $loginRes = $this->postJson('/api/login', array_merge([
            'email' => $admin->email,
            'password' => config('app.admin_default_password'),
        ], $this->createTestCaptchaChallenge()));

        $loginRes->assertOk()
            ->assertJsonPath('requires_two_factor', true)
            ->assertJsonPath('two_factor_setup_required', true)
            ->assertJsonMissingPath('token')
            ->assertJsonStructure(['challenge_token', 'expires_at']);

        // No Sanctum token was issued for this login
        $this->assertDatabaseCount('personal_access_tokens', 0);

        $challengeToken = $loginRes->json('challenge_token');

        // Mandatory user starts setup via challenge
        $setupRes = $this->postJson('/api/2fa/challenge/setup', [
            'challenge_token' => $challengeToken,
        ]);
        $setupRes->assertOk()
            ->assertJsonStructure(['secret', 'otpauth_url', 'qr_code_svg'])
            ->assertJsonMissingPath('token');

        $secret = $setupRes->json('secret');

        // Secret is encrypted in DB (never plaintext)
        $rawPending = DB::table('users')->where('id', $admin->id)->value('two_factor_pending_secret');
        $this->assertNotEquals($secret, $rawPending);
        $this->assertEquals($secret, Crypt::decryptString($rawPending));

        $code = $this->google2fa->getCurrentOtp($secret);

        $confirmRes = $this->postJson('/api/2fa/challenge/confirm-setup', [
            'challenge_token' => $challengeToken,
            'code' => $code,
        ]);

        $confirmRes->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonStructure(['token', 'user', 'recovery_codes'])
            ->assertJsonCount(8, 'recovery_codes');

        $this->assertDatabaseCount('personal_access_tokens', 1);
        $this->assertTrue($admin->fresh()->two_factor_enabled);
    }

    public function test_5_7_and_8_user_voluntarily_enables_2fa_and_verifies_correct_and_incorrect_codes(): void
    {
        $this->enableGlobalTwoFactor([]);
        $user = $this->createVerifiedUser('voluntary@example.com', 'applicant');
        $enrolled = $this->enrollUserWithTotp($user);

        // Verify secret encrypted at rest and recovery codes hashed at rest
        $rawSecret = DB::table('users')->where('id', $user->id)->value('two_factor_secret');
        $this->assertNotEquals($enrolled['secret'], $rawSecret);
        $this->assertEquals($enrolled['secret'], Crypt::decryptString($rawSecret));

        $firstPlainRecovery = $enrolled['recovery_codes'][0];
        $storedHashes = TwoFactorRecoveryCode::query()->where('user_id', $user->id)->pluck('code_hash')->all();
        $this->assertNotContains($firstPlainRecovery, $storedHashes);

        // Login returns pending challenge without Sanctum token
        $tokensBefore = $user->tokens()->count();
        $loginRes = $this->postJson('/api/login', array_merge([
            'email' => $user->email,
            'password' => 'Password123!',
        ], $this->createTestCaptchaChallenge()));

        $loginRes->assertOk()
            ->assertJsonPath('requires_two_factor', true)
            ->assertJsonPath('two_factor_setup_required', false)
            ->assertJsonMissingPath('token');

        $this->assertSame($tokensBefore, $user->tokens()->count());
        $challengeToken = $loginRes->json('challenge_token');

        // Scenario 8: Incorrect authenticator code
        $badRes = $this->postJson('/api/2fa/verify', [
            'challenge_token' => $challengeToken,
            'code' => '000000',
        ]);
        $badRes->assertStatus(422)
            ->assertJsonPath('code', 'INVALID_TWO_FACTOR_CODE')
            ->assertJsonMissingPath('token');

        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $user->id,
            'action' => 'two_factor.verification_failed',
        ]);

        // Scenario 7: Correct authenticator code
        $validCode = $this->google2fa->getCurrentOtp($enrolled['secret']);
        $goodRes = $this->postJson('/api/2fa/verify', [
            'challenge_token' => $challengeToken,
            'code' => $validCode,
        ]);
        $goodRes->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonStructure(['token', 'user']);

        // Ensure OTP and secret were never written to activity logs
        $logsText = ActivityLog::query()->pluck('description')->implode(' ');
        $this->assertStringNotContainsString($enrolled['secret'], $logsText);
        $this->assertStringNotContainsString($validCode, $logsText);
    }

    public function test_9_and_10_expired_and_reused_challenges_are_rejected(): void
    {
        $this->enableGlobalTwoFactor(['super-admin']);
        $admin = User::query()->where('email', config('app.admin_default_email'))->firstOrFail();
        $enrolled = $this->enrollUserWithTotp($admin);

        // Login #1 -> get challenge and expire it
        $login1 = $this->postJson('/api/login', array_merge([
            'email' => $admin->email,
            'password' => config('app.admin_default_password'),
        ], $this->createTestCaptchaChallenge()));

        $expiredToken = $login1->json('challenge_token');
        TwoFactorChallenge::query()
            ->where('token_hash', hash('sha256', $expiredToken))
            ->update(['expires_at' => now()->subMinute()]);

        $this->postJson('/api/2fa/verify', [
            'challenge_token' => $expiredToken,
            'code' => $this->google2fa->getCurrentOtp($enrolled['secret']),
        ])->assertStatus(422)
            ->assertJsonPath('code', 'TWO_FACTOR_CHALLENGE_EXPIRED')
            ->assertJsonMissingPath('token');

        // Login #2 -> use valid challenge once, then try to reuse it
        $login2 = $this->postJson('/api/login', array_merge([
            'email' => $admin->email,
            'password' => config('app.admin_default_password'),
        ], $this->createTestCaptchaChallenge()));

        $validToken = $login2->json('challenge_token');
        $otp = $this->google2fa->getCurrentOtp($enrolled['secret']);

        $this->postJson('/api/2fa/verify', [
            'challenge_token' => $validToken,
            'code' => $otp,
        ])->assertOk()->assertJsonStructure(['token']);

        // Scenario 10: Reuse already-used challenge
        $this->postJson('/api/2fa/verify', [
            'challenge_token' => $validToken,
            'code' => $otp,
        ])->assertStatus(422)
            ->assertJsonPath('code', 'TWO_FACTOR_CHALLENGE_USED')
            ->assertJsonMissingPath('token');
    }

    public function test_11_and_12_valid_recovery_code_works_once_and_cannot_be_reused(): void
    {
        $this->enableGlobalTwoFactor([]);
        $user = $this->createVerifiedUser('recovery@example.com', 'applicant');
        $enrolled = $this->enrollUserWithTotp($user);
        $recoveryCode = $enrolled['recovery_codes'][0];
        $secondRecoveryCode = $enrolled['recovery_codes'][1];

        // Verify generated recovery code matches XXXX-XXXX alphanumeric format and is hashed in DB
        $this->assertMatchesRegularExpression('/^[A-Z0-9]{4}-[A-Z0-9]{4}$/', $recoveryCode);
        $storedHashes = TwoFactorRecoveryCode::query()->where('user_id', $user->id)->pluck('code_hash')->all();
        $this->assertNotContains($recoveryCode, $storedHashes);

        // Login #1 -> invalid recovery code is rejected
        $login1 = $this->postJson('/api/login', array_merge([
            'email' => $user->email,
            'password' => 'Password123!',
        ], $this->createTestCaptchaChallenge()));

        $this->postJson('/api/2fa/verify', [
            'challenge_token' => $login1->json('challenge_token'),
            'code' => 'XXXX-YYYY',
            'use_recovery_code' => true,
        ])->assertStatus(422)
            ->assertJsonPath('code', 'INVALID_TWO_FACTOR_CODE')
            ->assertJsonMissingPath('token');

        // Valid recovery code succeeds and marks code as consumed
        $this->postJson('/api/2fa/verify', [
            'challenge_token' => $login1->json('challenge_token'),
            'code' => $recoveryCode,
            'use_recovery_code' => true,
        ])->assertOk()->assertJsonStructure(['token']);

        $this->assertSame(
            7,
            TwoFactorRecoveryCode::query()->where('user_id', $user->id)->whereNull('used_at')->count()
        );

        // Login #2 -> attempt to reuse same recovery code
        $login2 = $this->postJson('/api/login', array_merge([
            'email' => $user->email,
            'password' => 'Password123!',
        ], $this->createTestCaptchaChallenge()));

        $this->postJson('/api/2fa/verify', [
            'challenge_token' => $login2->json('challenge_token'),
            'code' => $recoveryCode,
            'use_recovery_code' => true,
        ])->assertStatus(422)
            ->assertJsonPath('code', 'INVALID_TWO_FACTOR_CODE')
            ->assertJsonMissingPath('token');

        // Second unused recovery code also works without explicit use_recovery_code flag (auto-detected)
        $this->postJson('/api/2fa/verify', [
            'challenge_token' => $login2->json('challenge_token'),
            'code' => strtolower($secondRecoveryCode),
        ])->assertOk()->assertJsonStructure(['token']);

        $this->assertSame(
            6,
            TwoFactorRecoveryCode::query()->where('user_id', $user->id)->whereNull('used_at')->count()
        );
    }

    public function test_13_multiple_roles_with_different_2fa_requirements_enforce_2fa_if_any_requires_it(): void
    {
        $reviewerRole = Role::query()->create([
            'name' => 'reviewer',
            'display_name' => 'Application Reviewer',
            'is_system' => false,
            'two_factor_required' => true,
        ]);
        $userRole = Role::query()->where('name', 'applicant')->firstOrFail();
        $userRole->update(['two_factor_required' => false]);

        $this->enableGlobalTwoFactor(['reviewer']);

        $multiRoleUser = $this->createVerifiedUser('multi@example.com', 'applicant');
        $multiRoleUser->roles()->sync([$userRole->id, $reviewerRole->id]);

        $this->assertTrue($multiRoleUser->fresh()->requiresTwoFactor());

        $loginRes = $this->postJson('/api/login', array_merge([
            'email' => $multiRoleUser->email,
            'password' => 'Password123!',
        ], $this->createTestCaptchaChallenge()));

        $loginRes->assertOk()
            ->assertJsonPath('requires_two_factor', true)
            ->assertJsonPath('two_factor_setup_required', true)
            ->assertJsonMissingPath('token');
    }

    public function test_14_admin_changes_mandatory_role_settings_with_rbac_protection(): void
    {
        $admin = User::query()->where('email', config('app.admin_default_email'))->firstOrFail();
        $normalUser = $this->createVerifiedUser('nonadmin@example.com', 'applicant');
        $adminRole = Role::query()->where('name', 'admin')->firstOrFail();
        $userRole = Role::query()->where('name', 'applicant')->firstOrFail();

        // Non-admin cannot access admin 2FA settings
        $this->actingAs($normalUser, 'sanctum')
            ->getJson('/api/admin/two-factor/settings')
            ->assertStatus(403);

        $this->actingAs($normalUser, 'sanctum')
            ->putJson('/api/admin/two-factor/settings', [
                'global_enabled' => true,
                'mandatory_role_ids' => [$adminRole->id],
            ])
            ->assertStatus(403);

        // Admin updates settings
        $updateRes = $this->actingAs($admin, 'sanctum')
            ->putJson('/api/admin/two-factor/settings', [
                'global_enabled' => true,
                'mandatory_role_ids' => [$adminRole->id],
            ]);

        $updateRes->assertOk()
            ->assertJsonPath('global_enabled', true);

        $this->assertTrue($adminRole->fresh()->two_factor_required);
        $this->assertFalse($userRole->fresh()->two_factor_required);
        $this->assertTrue(TwoFactorSetting::isGlobalEnabled());

        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $admin->id,
            'action' => 'admin.two_factor_settings_updated',
        ]);

        // Admin can inspect users' 2FA status without seeing secrets
        $usersRes = $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/two-factor/users');

        $usersRes->assertOk()
            ->assertJsonStructure(['success', 'global_enabled', 'data', 'meta']);
        $this->assertArrayNotHasKey('two_factor_secret', $usersRes->json('data.0'));
    }

    public function test_15a_user_cannot_disable_mandatory_2fa(): void
    {
        $this->enableGlobalTwoFactor(['super-admin']);
        $admin = User::query()->where('email', config('app.admin_default_email'))->firstOrFail();
        $this->enrollUserWithTotp($admin);

        // Mandatory user cannot disable 2FA
        $adminToken = $admin->createToken('admin-token')->plainTextToken;
        $this->withToken($adminToken)
            ->postJson('/api/2fa/disable', [
                'current_password' => config('app.admin_default_password'),
            ])
            ->assertStatus(403)
            ->assertJsonPath('code', 'TWO_FACTOR_MANDATORY');

        $this->assertTrue($admin->fresh()->two_factor_enabled);
    }

    public function test_15b_optional_user_can_regenerate_recovery_codes_and_disable_2fa(): void
    {
        $this->enableGlobalTwoFactor([]);
        $user = $this->createVerifiedUser('optional@example.com', 'applicant');
        $enrolled = $this->enrollUserWithTotp($user);
        $userToken = $user->createToken('optional-token')->plainTextToken;

        $regenRes = $this->withToken($userToken)
            ->postJson('/api/2fa/recovery-codes/regenerate', [
                'current_password' => 'Password123!',
            ]);

        $regenRes->assertOk()->assertJsonCount(8, 'recovery_codes');
        $newCodes = $regenRes->json('recovery_codes');
        $this->assertNotEquals($enrolled['recovery_codes'], $newCodes);

        // Old recovery code is now invalid
        $loginRes = $this->postJson('/api/login', array_merge([
            'email' => $user->email,
            'password' => 'Password123!',
        ], $this->createTestCaptchaChallenge()));

        $this->postJson('/api/2fa/verify', [
            'challenge_token' => $loginRes->json('challenge_token'),
            'code' => $enrolled['recovery_codes'][0],
            'use_recovery_code' => true,
        ])->assertStatus(422);

        // Optional user can disable 2FA
        $this->withToken($userToken)
            ->postJson('/api/2fa/disable', [
                'current_password' => 'Password123!',
            ])
            ->assertOk()
            ->assertJsonPath('user.two_factor_enabled', false);

        $this->assertFalse($user->fresh()->two_factor_enabled);
        $this->assertDatabaseCount('two_factor_recovery_codes', 0);
    }
}
