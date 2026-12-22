<?php

namespace App\Http\Middleware;

use App\Models\SecuritySetting;
use App\Models\WebsiteSetting;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Laravel\Sanctum\PersonalAccessToken;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserIsActive
{
    /**
     * Block disabled user accounts from accessing protected API routes.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user && ! $user->isAdmin() && ! WebsiteSetting::registrationLoginEnabled()) {
            $token = $user->currentAccessToken();
            if ($token instanceof PersonalAccessToken) {
                $token->delete();
            }

            if ($request->hasSession()) {
                Auth::guard('web')->logout();
                $request->session()->invalidate();
                $request->session()->regenerateToken();
            }

            return response()->json([
                'success' => false,
                'message' => 'Applicant access is currently unavailable. Please try again later.',
                'code' => 'APPLICANT_ACCESS_DISABLED',
            ], 403);
        }

        if ($user && ! $user->is_active) {
            $token = $user->currentAccessToken();
            if ($token instanceof PersonalAccessToken) {
                $token->delete();
            }

            if ($request->hasSession()) {
                Auth::guard('web')->logout();
                $request->session()->invalidate();
                $request->session()->regenerateToken();
            }

            return response()->json([
                'success' => false,
                'message' => 'Your account has been disabled. Please contact an administrator.',
                'code' => 'ACCOUNT_DISABLED',
            ], 403);
        }

        if ($user) {
            $policy = SecuritySetting::policy();
            $token = $user->currentAccessToken();
            $session = $request->hasSession() ? $request->session() : null;
            if (! ($token instanceof PersonalAccessToken) && $session && Auth::guard('web')->check()) {
                $lastActivity = $session->get('security_last_activity', $user->last_login_at?->timestamp ?? 0);
                $expired = $policy['session_timeout_minutes'] !== null
                    && $lastActivity <= now()->subMinutes($policy['session_timeout_minutes'])->timestamp;
                if ($policy['single_session'] || $policy['session_timeout_minutes'] !== null) {
                    $sessionToken = $user->tokens()->find($session->get('security_token_id'));
                    if ($expired || ! $sessionToken || ($policy['single_session'] && $user->tokens()->latest('id')->value('id') !== $sessionToken->id)) {
                        Auth::guard('web')->logout();
                        $session->invalidate();
                        $session->regenerateToken();

                        return response()->json(['message' => 'Your session has expired. Please sign in again.'], 401);
                    }
                    $session->put('security_last_activity', now()->timestamp);
                    $sessionToken->forceFill(['last_used_at' => now()])->save();
                }
            }
        }

        return $next($request);
    }
}
