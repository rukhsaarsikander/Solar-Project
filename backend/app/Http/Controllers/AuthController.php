<?php

namespace App\Http\Controllers;

use App\Mail\PasswordResetMail;
use App\Models\ActivityLog;
use App\Models\Role;
use App\Models\User;
use App\Models\WebsiteSetting;
use App\Services\EmailLogService;
use App\Services\LoginLogService;
use App\Services\TwoFactorService;
use App\Services\AuthThrottleService;
use App\Services\TrustedDeviceService;
use App\Support\LocationValidationRules;
use Illuminate\Auth\Events\Registered;
use Illuminate\Auth\Events\Verified;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Laravel\Sanctum\PersonalAccessToken;
use Symfony\Component\Mailer\Exception\TransportExceptionInterface;
use Throwable;

class AuthController extends Controller
{
    /**
     * Validate the CAPTCHA challenge before processing credentials.
     */
    private function verifyCaptchaOrFail(Request $request): ?JsonResponse
    {
        if (config('captcha.disable')) {
            return null;
        }

        $validator = Validator::make($request->only(['captcha', 'captcha_key']), [
            'captcha_key' => ['required', 'string'],
            'captcha' => ['required', 'string'],
        ], [
            'captcha_key.required' => 'CAPTCHA session key is missing. Please refresh the CAPTCHA.',
            'captcha.required' => 'Please enter the CAPTCHA characters shown.',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'CAPTCHA verification is required.',
                'errors' => $validator->errors(),
            ], 422);
        }

        $isValid = captcha_api_check(
            (string) $request->input('captcha'),
            (string) $request->input('captcha_key'),
            'default'
        );

        if (! $isValid) {
            return response()->json([
                'success' => false,
                'message' => 'Invalid or expired CAPTCHA. Please try again.',
                'errors' => [
                    'captcha' => ['Invalid or expired CAPTCHA. Please enter the new characters shown.'],
                ],
            ], 422);
        }

        return null;
    }

    public function register(Request $request): JsonResponse
    {
        if (! WebsiteSetting::registrationLoginEnabled()) {
            return response()->json([
                'success' => false,
                'message' => 'Registration is currently closed. Please try again later.',
                'code' => 'REGISTRATION_DISABLED',
            ], 403);
        }

        if ($captchaError = $this->verifyCaptchaOrFail($request)) {
            return $captchaError;
        }

        $rules = array_merge([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')],
            'phone' => ['required', 'string', 'digits_between:1,11', Rule::unique('users', 'phone')],
            'password' => ['required', 'string', \App\Models\SecuritySetting::passwordRule(), 'confirmed'],
        ], LocationValidationRules::rules($request));

        $validated = $request->validate($rules);
        $validated = LocationValidationRules::normalizeLocationFields($validated);
        $validated['is_active'] = true;

        $user = User::query()->create($validated);

        $defaultRole = Role::query()->where('name', 'applicant')->first();
        if ($defaultRole) {
            $user->assignRole($defaultRole);
        }

        $verificationEmailQueued = true;
        try {
            event(new Registered($user));
        } catch (Throwable $e) {
            $verificationEmailQueued = false;
            Log::error('Failed to queue email verification notification during registration.', [
                'user_id' => $user->id,
                'exception_class' => get_class($e),
            ]);
        }

        ActivityLog::record(
            'user.registered',
            "New user registered: {$user->name} ({$user->email}).",
            $user->id,
            $request
        );

        return response()->json([
            'success' => true,
            'requires_verification' => true,
            'verification_email_queued' => $verificationEmailQueued,
            'verification_email_sent' => false,
            'message' => $verificationEmailQueued
                ? 'Registration successful! A verification email has been queued for delivery. Please check your inbox shortly to verify your account before signing in.'
                : 'Registration successful! We could not queue your verification email right now. Please use the resend verification email option to verify your account.',
            'email' => $user->email,
            'user' => $user->toAuthPayload(),
        ], 201);
    }

    public function login(Request $request): JsonResponse
    {
        if ($captchaError = $this->verifyCaptchaOrFail($request)) {
            if ($request->filled('email')) {
                LoginLogService::record(
                    action: 'failed_login',
                    status: 'failed',
                    email: (string) $request->input('email'),
                    failureReason: 'Invalid or missing CAPTCHA verification.',
                    request: $request,
                );
            }

            return $captchaError;
        }

        $validated = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $throttle = app(AuthThrottleService::class);
        if ($retryAfter = $throttle->blocked('login', $validated['email'], $request)) {
            LoginLogService::record('auth_throttled', 'failed', email: $validated['email'], failureReason: 'Temporary login throttle.', request: $request);
            return response()->json(['message' => 'Too many login attempts. Please try again later.', 'retry_after' => $retryAfter], 429)
                ->header('Retry-After', (string) $retryAfter);
        }

        $user = User::query()->where('email', $validated['email'])->first();

        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            $throttle->hit('login', $validated['email'], $request);
            LoginLogService::record(
                action: 'failed_login',
                status: 'failed',
                user: $user,
                email: $validated['email'],
                failureReason: 'Invalid credentials.',
                request: $request,
            );

            return response()->json([
                'success' => false,
                'message' => 'Invalid email or password.',
                'errors' => [
                    'email' => ['The provided credentials are incorrect.'],
                ],
            ], 422);
        }

        if (! $user->isAdmin() && ! WebsiteSetting::registrationLoginEnabled()) {
            LoginLogService::record(
                action: 'failed_login',
                status: 'failed',
                user: $user,
                email: $user->email,
                failureReason: 'Applicant login disabled by website settings.',
                request: $request,
            );

            return response()->json([
                'success' => false,
                'message' => 'Applicant login is currently unavailable. Please try again later.',
                'code' => 'APPLICANT_LOGIN_DISABLED',
            ], 403);
        }

        $throttle->clearIdentity('login', $validated['email']);

        if (! $user->is_active) {
            LoginLogService::record(
                action: 'failed_login',
                status: 'failed',
                user: $user,
                email: $user->email,
                failureReason: 'Account disabled.',
                request: $request,
            );

            return response()->json([
                'success' => false,
                'message' => 'Your account has been disabled. Please contact an administrator.',
                'code' => 'ACCOUNT_DISABLED',
            ], 403);
        }

        if (! $user->hasVerifiedEmail()) {
            LoginLogService::record(
                action: 'failed_login',
                status: 'failed',
                user: $user,
                email: $user->email,
                failureReason: 'Email not verified.',
                request: $request,
            );

            return response()->json([
                'success' => false,
                'message' => 'Please verify your email address before signing in.',
                'code' => 'EMAIL_NOT_VERIFIED',
                'email' => $user->email,
            ], 403);
        }

        $trustedDevices = app(TrustedDeviceService::class);
        $trustedDevice = $user->mustVerifyTwoFactorAtLogin() ? $trustedDevices->resolve($user, $request) : null;
        if ($user->mustVerifyTwoFactorAtLogin() && ! $trustedDevice) {
            $purpose = $user->two_factor_enabled ? 'login' : 'setup';
            $challengeData = app(TwoFactorService::class)->createChallenge($user, $purpose, $request);

            LoginLogService::record(
                action: 'two_factor_challenge',
                status: 'pending',
                user: $user,
                email: $user->email,
                request: $request,
            );

            return response()->json([
                'success' => true,
                'requires_two_factor' => true,
                'two_factor_setup_required' => $purpose === 'setup',
                'challenge_token' => $challengeData['challenge_token'],
                'expires_at' => $challengeData['expires_at'],
                'message' => $purpose === 'setup'
                    ? 'Two-factor authentication setup is required for your account before signing in.'
                    : 'Please enter the 6-digit verification code from your authenticator app.',
            ]);
        }

        $user->forceFill(['last_login_at' => now()])->save();

        $token = \App\Services\SecuritySession::issue($request, $user);

        LoginLogService::record(
            action: $trustedDevice ? 'trusted_device' : ($user->isAdmin() ? 'admin_login' : 'login'),
            status: 'success',
            user: $user,
            email: $user->email,
            request: $request,
        );

        ActivityLog::record(
            'user.login',
            "{$user->name} signed in.",
            $user->id,
            $request
        );

        return response()->json([
            'success' => true,
            'message' => 'Signed in successfully.',
            'user' => $user->toAuthPayload(),
            'token' => $token,
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $user = $request->user() ?? Auth::guard('web')->user();

        if ($user) {
            LoginLogService::record(
                action: $user->isAdmin() ? 'admin_logout' : 'logout',
                status: 'success',
                user: $user,
                email: $user->email,
                request: $request,
            );

            $token = $user->currentAccessToken();
            if ($token instanceof PersonalAccessToken) {
                $token->delete();
            } elseif ($request->hasSession()) {
                $user->tokens()->whereKey($request->session()->get('security_token_id'))->delete();
            }

            ActivityLog::record(
                'user.logout',
                "{$user->name} signed out.",
                $user->id,
                $request
            );
        }

        if ($request->hasSession()) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->json([
            'success' => true,
            'message' => 'Signed out successfully.',
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json([
            'success' => true,
            'user' => $request->user()->toAuthPayload(),
        ]);
    }

    public function verifyEmail(Request $request, int|string $id, string $hash): JsonResponse|RedirectResponse
    {
        $frontendBase = rtrim((string) config('app.frontend_url', env('FRONTEND_URL', 'http://localhost:5173')), '/');
        $user = User::query()->find($id);

        if (! $user || ! hash_equals((string) $hash, sha1($user->getEmailForVerification()))) {
            if (! $request->expectsJson()) {
                return redirect()->away("{$frontendBase}/verify-email?status=invalid");
            }

            return response()->json([
                'success' => false,
                'message' => 'Invalid or expired email verification link.',
                'code' => 'INVALID_VERIFICATION_LINK',
            ], 403);
        }

        $alreadyVerified = $user->hasVerifiedEmail();

        if (! $alreadyVerified) {
            $user->markEmailAsVerified();
            event(new Verified($user));

            LoginLogService::record(
                action: 'email_verified',
                status: 'success',
                user: $user,
                email: $user->email,
                request: $request,
            );

            ActivityLog::record(
                'user.email_verified',
                "Email verified for {$user->email}.",
                $user->id,
                $request
            );
        }

        if (! $request->expectsJson()) {
            return redirect()->away("{$frontendBase}/login?verified=1");
        }

        return response()->json([
            'success' => true,
            'already_verified' => $alreadyVerified,
            'message' => $alreadyVerified
                ? 'Your email address is already verified. You can sign in.'
                : 'Your email address has been verified successfully. You can now sign in.',
        ]);
    }

    public function resendVerificationEmail(Request $request): JsonResponse
    {
        $email = $request->user()?->email;

        if (! $email) {
            $validated = $request->validate([
                'email' => ['required', 'email'],
            ]);
            $email = $validated['email'];
        }

        $user = User::query()->where('email', $email)->first();

        if (! $user) {
            return response()->json([
                'success' => true,
                'verification_email_queued' => true,
                'verification_email_sent' => false,
                'message' => 'If an unverified account matches that email address, a verification email has been queued for delivery.',
            ]);
        }

        if ($user->hasVerifiedEmail()) {
            return response()->json([
                'success' => true,
                'already_verified' => true,
                'message' => 'Your email address is already verified. You can sign in.',
            ]);
        }

        try {
            $user->sendEmailVerificationNotification('resend_verification');
        } catch (Throwable $e) {
            Log::error('Failed to queue email verification notification for resend.', [
                'user_id' => $user->id,
                'exception_class' => get_class($e),
            ]);

            return response()->json([
                'success' => false,
                'verification_email_queued' => false,
                'verification_email_sent' => false,
                'message' => 'Unable to queue verification email right now. Please try again shortly.',
            ], 503);
        }

        ActivityLog::record(
            'user.verification_resent',
            "Verification email queued for resend to {$user->email}.",
            $user->id,
            $request
        );

        return response()->json([
            'success' => true,
            'verification_email_queued' => true,
            'verification_email_sent' => false,
            'message' => 'A new verification email has been queued for delivery. Please check your inbox shortly.',
        ]);
    }

    public function forgotPassword(Request $request): JsonResponse
    {
        if ($captchaError = $this->verifyCaptchaOrFail($request)) {
            return $captchaError;
        }

        $validated = $request->validate([
            'email' => ['required', 'email'],
        ]);

        $throttle = app(AuthThrottleService::class);
        if ($retryAfter = $throttle->blocked('password-reset', $validated['email'], $request)) {
            LoginLogService::record('auth_throttled', 'failed', email: $validated['email'], failureReason: 'Temporary password-reset throttle.', request: $request);
            return response()->json(['message' => 'Too many password reset requests. Please try again later.', 'retry_after' => $retryAfter], 429)
                ->header('Retry-After', (string) $retryAfter);
        }
        $throttle->hit('password-reset', $validated['email'], $request);

        $user = User::query()->where('email', $validated['email'])->first();

        if ($user) {
            $rawToken = Str::random(64);
            $expiresInMinutes = (int) config('auth.passwords.users.expire', 60);

            DB::table('password_reset_tokens')->updateOrInsert(
                ['email' => $user->email],
                [
                    'token' => Hash::make($rawToken),
                    'created_at' => now(),
                ]
            );

            $frontendBase = rtrim((string) env('FRONTEND_URL', 'http://localhost:5173'), '/');
            $resetUrl = $frontendBase.'/reset-password?token='.urlencode($rawToken).'&email='.urlencode($user->email);
            $trackingUuid = (string) Str::uuid();

            EmailLogService::recordQueued(
                recipientEmail: $user->email,
                emailType: 'password_reset',
                userId: $user->id,
                mailableClass: PasswordResetMail::class,
                subject: 'Reset your Job Portal password',
                trackingUuid: $trackingUuid,
            );
            EmailLogService::incrementAttempts($trackingUuid);

            try {
                Mail::to($user->email)->send(new PasswordResetMail($user->name, $resetUrl, $expiresInMinutes, $trackingUuid));
                EmailLogService::markSent($trackingUuid);
            } catch (Throwable $e) {
                EmailLogService::markFailed($trackingUuid, $e);
                DB::table('password_reset_tokens')->where('email', $user->email)->delete();
                Log::error('Failed to send password reset email.', [
                    'user_id' => $user->id,
                    'exception_class' => get_class($e),
                ]);
            }

            ActivityLog::record(
                'user.password_reset_requested',
                "Password reset requested for {$user->email}.",
                $user->id,
                $request
            );
        }

        $payload = [
            'success' => true,
            'message' => 'If an account matches that email address, password reset instructions have been sent.',
        ];

        return response()->json($payload);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'token' => ['required', 'string'],
            'password' => ['required', 'string', \App\Models\SecuritySetting::passwordRule(), 'confirmed'],
        ]);

        $record = DB::table('password_reset_tokens')
            ->where('email', $validated['email'])
            ->first();

        if (! $record) {
            return response()->json([
                'success' => false,
                'message' => 'Invalid or expired password reset token.',
                'errors' => [
                    'token' => ['This password reset token is invalid or has already been used.'],
                ],
            ], 422);
        }

        $expireMinutes = (int) config('auth.passwords.users.expire', 60);
        $isExpired = Carbon::parse($record->created_at)->addMinutes($expireMinutes)->isPast();

        if ($isExpired || ! Hash::check($validated['token'], $record->token)) {
            if ($isExpired) {
                DB::table('password_reset_tokens')->where('email', $validated['email'])->delete();
            }

            return response()->json([
                'success' => false,
                'message' => 'Invalid or expired password reset token.',
                'errors' => [
                    'token' => [$isExpired ? 'This password reset token has expired.' : 'This password reset token is invalid.'],
                ],
            ], 422);
        }

        $user = User::query()->where('email', $validated['email'])->first();

        if (! $user) {
            return response()->json([
                'success' => false,
                'message' => 'User account not found.',
            ], 404);
        }

        \App\Services\PasswordHistory::update($user, [
            'password' => $validated['password'],
        ]);

        // Revoke existing tokens and delete used reset token
        $user->tokens()->delete();
        app(TrustedDeviceService::class)->revokeAll($user);
        DB::table('password_reset_tokens')->where('email', $validated['email'])->delete();

        ActivityLog::record(
            'user.password_reset_completed',
            "Password reset completed for {$user->email}.",
            $user->id,
            $request
        );

        return response()->json([
            'success' => true,
            'message' => 'Your password has been reset successfully. You can now sign in.',
        ]);
    }
}
