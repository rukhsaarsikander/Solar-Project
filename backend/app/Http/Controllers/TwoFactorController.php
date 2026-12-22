<?php

namespace App\Http\Controllers;

use App\Models\WebsiteSetting;

use App\Models\ActivityLog;
use App\Models\TwoFactorChallenge;
use App\Models\TwoFactorSetting;
use App\Models\User;
use App\Services\LoginLogService;
use App\Services\TwoFactorService;
use App\Services\AuthThrottleService;
use App\Services\TrustedDeviceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class TwoFactorController extends Controller
{
    public function __construct(private readonly TwoFactorService $twoFactor)
    {
    }

    /**
     * Return the authenticated user's 2FA status and remaining recovery code count.
     */
    public function status(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json([
            'success' => true,
            'global_enabled' => TwoFactorSetting::isGlobalEnabled(),
            'two_factor_enabled' => (bool) $user->two_factor_enabled,
            'two_factor_required' => $user->requiresTwoFactor(),
            'two_factor_confirmed_at' => $user->two_factor_confirmed_at?->toIso8601String(),
            'remaining_recovery_codes' => $user->twoFactorRecoveryCodes()->whereNull('used_at')->count(),
            'trusted_devices_enabled' => app(TrustedDeviceService::class)->enabled(),
        ]);
    }

    /**
     * Generate a new encrypted pending TOTP secret and QR code for the authenticated user.
     */
    public function setup(Request $request): JsonResponse
    {
        $user = $request->user();
        $setupData = $this->twoFactor->beginEnrollment($user);

        return response()->json([
            'success' => true,
            'secret' => $setupData['secret'],
            'otpauth_url' => $setupData['otpauth_url'],
            'qr_code_svg' => $setupData['qr_code_svg'],
        ]);
    }

    /**
     * Confirm TOTP enrollment for the authenticated user and issue one-time recovery codes.
     */
    public function confirm(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string'],
        ]);

        $user = $request->user();
        $recoveryCodes = $this->twoFactor->confirmEnrollment($user, $validated['code']);

        if ($recoveryCodes === null) {
            ActivityLog::record(
                'two_factor.verification_failed',
                "{$user->name} failed 2FA enrollment verification.",
                $user->id,
                $request
            );

            return response()->json([
                'success' => false,
                'message' => 'Invalid authenticator verification code. Please try again.',
                'errors' => [
                    'code' => ['The provided 6-digit verification code is invalid or expired.'],
                ],
            ], 422);
        }

        ActivityLog::record(
            'two_factor.enabled',
            "{$user->name} enabled two-factor authentication.",
            $user->id,
            $request
        );

        return response()->json([
            'success' => true,
            'message' => 'Two-factor authentication has been enabled.',
            'recovery_codes' => $recoveryCodes,
            'user' => $user->fresh()->toAuthPayload(),
        ]);
    }

    /**
     * Disable 2FA for the authenticated user if their roles do not require it.
     */
    public function disable(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user->requiresTwoFactor()) {
            return response()->json([
                'success' => false,
                'code' => 'TWO_FACTOR_MANDATORY',
                'message' => 'Two-factor authentication is mandatory for your assigned role and cannot be disabled.',
            ], 403);
        }

        $validated = $request->validate([
            'current_password' => ['required', 'string'],
        ]);

        if (! Hash::check($validated['current_password'], (string) $user->password)) {
            return response()->json([
                'success' => false,
                'message' => 'The provided current password is incorrect.',
                'errors' => [
                    'current_password' => ['The provided password does not match our records.'],
                ],
            ], 422);
        }

        $this->twoFactor->disableForUser($user);
        app(TrustedDeviceService::class)->revokeAll($user);

        ActivityLog::record(
            'two_factor.disabled',
            "{$user->name} disabled two-factor authentication.",
            $user->id,
            $request
        );

        return response()->json([
            'success' => true,
            'message' => 'Two-factor authentication has been disabled.',
            'user' => $user->fresh()->toAuthPayload(),
        ]);
    }

    /**
     * Regenerate one-time recovery codes after confirming the user's current password.
     */
    public function regenerateRecoveryCodes(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! $user->two_factor_enabled) {
            return response()->json([
                'success' => false,
                'message' => 'Two-factor authentication must be enabled before regenerating recovery codes.',
            ], 422);
        }

        $validated = $request->validate([
            'current_password' => ['required', 'string'],
        ]);

        if (! Hash::check($validated['current_password'], (string) $user->password)) {
            return response()->json([
                'success' => false,
                'message' => 'The provided current password is incorrect.',
                'errors' => [
                    'current_password' => ['The provided password does not match our records.'],
                ],
            ], 422);
        }

        $recoveryCodes = $this->twoFactor->issueRecoveryCodes($user);

        ActivityLog::record(
            'two_factor.recovery_codes_regenerated',
            "{$user->name} regenerated their two-factor recovery codes.",
            $user->id,
            $request
        );

        return response()->json([
            'success' => true,
            'message' => 'New recovery codes have been generated. Previous recovery codes are now invalid.',
            'recovery_codes' => $recoveryCodes,
        ]);
    }

    /**
     * Verify a pending login 2FA challenge using either a TOTP code or a single-use recovery code.
     */
    public function verifyLoginChallenge(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'challenge_token' => ['required', 'string'],
            'code' => ['required', 'string'],
            'use_recovery_code' => ['sometimes', 'boolean'],
            'trust_device' => ['sometimes', 'boolean'],
        ]);

        $challenge = $this->twoFactor->findChallenge($validated['challenge_token']);
        if ($errorResponse = $this->validateChallengeOrFail($challenge, 'login')) {
            return $errorResponse;
        }

        $user = $challenge->user;
        $throttle = app(AuthThrottleService::class);
        $throttleIdentity = (string) $challenge->id;
        if ($retryAfter = $throttle->blocked('otp', $throttleIdentity, $request)) {
            LoginLogService::record('auth_throttled', 'failed', $user, $user->email, 'Temporary OTP throttle.', $request);
            return response()->json(['success' => false, 'code' => 'TWO_FACTOR_THROTTLED', 'message' => 'Too many verification attempts. Please try again later.', 'retry_after' => $retryAfter], 429)
                ->header('Retry-After', (string) $retryAfter);
        }
        $codeInput = trim($validated['code']);
        $useRecoveryCode = (bool) ($validated['use_recovery_code'] ?? false);

        $isTotp = ! $useRecoveryCode && preg_match('/^\d{6}$/', preg_replace('/\s+/', '', $codeInput));
        $verified = $isTotp
            ? $this->twoFactor->verifyActiveCode($user, $codeInput)
            : $this->twoFactor->verifyAndConsumeRecoveryCode($user, $codeInput);

        if (! $verified) {
            $throttle->hit('otp', $throttleIdentity, $request);
            $this->twoFactor->recordFailedChallengeAttempt($challenge);

            ActivityLog::record(
                'two_factor.verification_failed',
                "Failed 2FA login verification attempt for {$user->email}.",
                $user->id,
                $request
            );

            LoginLogService::record(
                action: 'two_factor_failed',
                status: 'failed',
                user: $user,
                email: $user->email,
                failureReason: 'Invalid two-factor verification code.',
                request: $request,
            );

            return response()->json([
                'success' => false,
                'code' => 'INVALID_TWO_FACTOR_CODE',
                'message' => 'Invalid verification code. Please try again.',
                'errors' => [
                    'code' => ['The provided verification or recovery code is invalid.'],
                ],
            ], 422);
        }

        if (! $this->twoFactor->consumeChallenge($challenge)) {
            return response()->json([
                'success' => false,
                'code' => 'TWO_FACTOR_CHALLENGE_USED',
                'message' => 'This verification challenge has already been used or expired. Please sign in again.',
            ], 422);
        }

        $throttle->clearIdentity('otp', $throttleIdentity);

        return $this->completeAuthenticatedLogin($request, $user, $isTotp ? 'totp' : 'recovery_code', [], (bool) ($validated['trust_device'] ?? false));
    }

    /**
     * Start TOTP enrollment for a mandatory 2FA user holding a valid setup challenge.
     */
    public function beginChallengeSetup(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'challenge_token' => ['required', 'string'],
        ]);

        $challenge = $this->twoFactor->findChallenge($validated['challenge_token']);
        if ($errorResponse = $this->validateChallengeOrFail($challenge, 'setup')) {
            return $errorResponse;
        }

        $setupData = $this->twoFactor->beginEnrollment($challenge->user);

        return response()->json([
            'success' => true,
            'secret' => $setupData['secret'],
            'otpauth_url' => $setupData['otpauth_url'],
            'qr_code_svg' => $setupData['qr_code_svg'],
            'expires_at' => $challenge->expires_at->toIso8601String(),
        ]);
    }

    /**
     * Confirm TOTP enrollment for a mandatory 2FA user, issue recovery codes, and complete login.
     */
    public function confirmChallengeSetup(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'challenge_token' => ['required', 'string'],
            'code' => ['required', 'string'],
        ]);

        $challenge = $this->twoFactor->findChallenge($validated['challenge_token']);
        if ($errorResponse = $this->validateChallengeOrFail($challenge, 'setup')) {
            return $errorResponse;
        }

        $user = $challenge->user;
        $recoveryCodes = $this->twoFactor->confirmEnrollment($user, $validated['code']);

        if ($recoveryCodes === null) {
            $this->twoFactor->recordFailedChallengeAttempt($challenge);

            ActivityLog::record(
                'two_factor.verification_failed',
                "Failed mandatory 2FA setup verification for {$user->email}.",
                $user->id,
                $request
            );

            return response()->json([
                'success' => false,
                'code' => 'INVALID_TWO_FACTOR_CODE',
                'message' => 'Invalid authenticator verification code. Please try again.',
                'errors' => [
                    'code' => ['The provided 6-digit verification code is invalid or expired.'],
                ],
            ], 422);
        }

        if (! $this->twoFactor->consumeChallenge($challenge)) {
            return response()->json([
                'success' => false,
                'code' => 'TWO_FACTOR_CHALLENGE_USED',
                'message' => 'This setup challenge has already been used or expired. Please sign in again.',
            ], 422);
        }

        ActivityLog::record(
            'two_factor.enabled',
            "{$user->name} enabled two-factor authentication during mandatory setup.",
            $user->id,
            $request
        );

        return $this->completeAuthenticatedLogin(
            $request,
            $user->fresh(),
            'mandatory_setup',
            ['recovery_codes' => $recoveryCodes]
        );
    }

    private function validateChallengeOrFail(?TwoFactorChallenge $challenge, string $expectedPurpose): ?JsonResponse
    {
        if (! $challenge || $challenge->purpose !== $expectedPurpose) {
            return response()->json([
                'success' => false,
                'code' => 'TWO_FACTOR_CHALLENGE_INVALID',
                'message' => 'Invalid two-factor authentication session. Please sign in again.',
            ], 422);
        }

        if ($challenge->isConsumed()) {
            return response()->json([
                'success' => false,
                'code' => 'TWO_FACTOR_CHALLENGE_USED',
                'message' => 'This verification session has already been used. Please sign in again.',
            ], 422);
        }

        if ($challenge->isExpired()) {
            return response()->json([
                'success' => false,
                'code' => 'TWO_FACTOR_CHALLENGE_EXPIRED',
                'message' => 'Your verification session has expired. Please sign in again.',
            ], 422);
        }

        if ($challenge->hasExceededAttempts()) {
            return response()->json([
                'success' => false,
                'code' => 'TWO_FACTOR_CHALLENGE_LOCKED',
                'message' => 'Too many failed verification attempts. Please sign in again.',
            ], 429);
        }

        $user = $challenge->user;
        if (! $user || ! $user->is_active || ! $user->hasVerifiedEmail()) {
            return response()->json([
                'success' => false,
                'code' => 'ACCOUNT_UNAVAILABLE',
                'message' => 'Your account is not eligible to sign in.',
            ], 403);
        }

        if (! $user->isAdmin() && ! WebsiteSetting::registrationLoginEnabled()) {
            return response()->json([
                'success' => false,
                'code' => 'APPLICANT_LOGIN_DISABLED',
                'message' => 'Applicant login is currently unavailable. Please try again later.',
            ], 403);
        }

        return null;
    }

    private function completeAuthenticatedLogin(
        Request $request,
        User $user,
        string $method,
        array $extra = [],
        bool $trustDevice = false
    ): JsonResponse {
        $user->forceFill(['last_login_at' => now()])->save();

        $token = \App\Services\SecuritySession::issue($request, $user);

        LoginLogService::record(
            action: $user->isAdmin() ? 'admin_login' : 'login',
            status: 'success',
            user: $user,
            email: $user->email,
            request: $request,
        );

        ActivityLog::record(
            'user.login',
            "{$user->name} signed in after 2FA verification ({$method}).",
            $user->id,
            $request
        );

        $response = response()->json(array_merge([
            'success' => true,
            'message' => 'Signed in successfully.',
            'user' => $user->toAuthPayload(),
            'token' => $token,
        ], $extra));

        $trustedDevices = app(TrustedDeviceService::class);
        if ($trustDevice && $trustedDevices->enabled() && $user->two_factor_enabled) {
            [$device, $cookie] = $trustedDevices->create($user, $request);
            LoginLogService::record('trusted_device', 'success', $user, $user->email, request: $request);
            ActivityLog::record('trusted_device.created', "{$user->name} trusted a device.", $device->id, $request);
            $response->withCookie($cookie);
        }

        return $response;
    }
}
