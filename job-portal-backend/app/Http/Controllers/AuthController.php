<?php

namespace App\Http\Controllers;

use App\Mail\PasswordResetMail;
use App\Models\ActivityLog;
use App\Models\Role;
use App\Models\User;
use App\Support\LocationValidationRules;
use Illuminate\Http\JsonResponse;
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
        if ($captchaError = $this->verifyCaptchaOrFail($request)) {
            return $captchaError;
        }

        $rules = array_merge([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')],
            'phone' => ['required', 'string', 'digits_between:1,11', Rule::unique('users', 'phone')],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ], LocationValidationRules::rules($request));

        $validated = $request->validate($rules);
        $validated = LocationValidationRules::normalizeLocationFields($validated);
        $validated['is_active'] = true;
        $validated['last_login_at'] = now();

        $user = User::query()->create($validated);

        $defaultRole = Role::query()->where('name', 'user')->first();
        if ($defaultRole) {
            $user->roles()->syncWithoutDetaching([$defaultRole->id]);
        }

        if ($request->hasSession()) {
            Auth::guard('web')->login($user);
            $request->session()->regenerate();
        }

        $token = $user->createToken('auth-token')->plainTextToken;

        ActivityLog::record(
            'user.registered',
            "New user registered: {$user->name} ({$user->email}).",
            $user->id,
            $request
        );

        return response()->json([
            'success' => true,
            'message' => 'Registration successful!',
            'user' => $user->toAuthPayload(),
            'token' => $token,
        ], 201);
    }

    public function login(Request $request): JsonResponse
    {
        if ($captchaError = $this->verifyCaptchaOrFail($request)) {
            return $captchaError;
        }

        $validated = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::query()->where('email', $validated['email'])->first();

        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            return response()->json([
                'success' => false,
                'message' => 'Invalid email or password.',
                'errors' => [
                    'email' => ['The provided credentials are incorrect.'],
                ],
            ], 422);
        }

        if (! $user->is_active) {
            return response()->json([
                'success' => false,
                'message' => 'Your account has been disabled. Please contact an administrator.',
                'code' => 'ACCOUNT_DISABLED',
            ], 403);
        }

        $user->forceFill(['last_login_at' => now()])->save();

        if ($request->hasSession()) {
            Auth::guard('web')->login($user);
            $request->session()->regenerate();
        }

        $token = $user->createToken('auth-token')->plainTextToken;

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
        $user = $request->user();

        if ($user) {
            $token = $user->currentAccessToken();
            if ($token instanceof PersonalAccessToken) {
                $token->delete();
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

    public function forgotPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
        ]);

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

            try {
                Mail::to($user->email)->send(new PasswordResetMail($user->name, $resetUrl, $expiresInMinutes));
            } catch (TransportExceptionInterface $e) {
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
            'password' => ['required', 'string', 'min:8', 'confirmed'],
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

        $user->forceFill([
            'password' => $validated['password'],
        ])->save();

        // Revoke existing tokens and delete used reset token
        $user->tokens()->delete();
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
