<?php

namespace App\Services;

use App\Models\LoginLog;
use App\Models\User;
use Illuminate\Http\Request;
use Throwable;

class LoginLogService
{
    public static function record(
        string $action,
        string $status,
        ?User $user = null,
        ?string $email = null,
        ?string $failureReason = null,
        ?Request $request = null,
    ): ?LoginLog {
        try {
            $req = $request ?? (app()->bound('request') ? request() : null);
            $userAgent = $req?->userAgent();
            $roleSummary = null;

            if ($user) {
                $roleSummary = $user->roles()->pluck('name')->filter()->implode(', ') ?: null;
            }

            return LoginLog::query()->create([
                'user_id' => $user?->id,
                'email' => $email ?: $user?->email,
                'user_name' => $user?->name,
                'user_role' => $roleSummary,
                'action' => $action,
                'status' => $status,
                'failure_reason' => $failureReason ? mb_substr(trim($failureReason), 0, 255) : null,
                'ip_address' => $req?->ip(),
                'user_agent' => $userAgent ? mb_substr($userAgent, 0, 1000) : null,
                'browser_summary' => self::summarizeBrowser($userAgent),
                'created_at' => now(),
            ]);
        } catch (Throwable $e) {
            report($e);

            return null;
        }
    }

    public static function summarizeBrowser(?string $userAgent): ?string
    {
        if (! $userAgent || trim($userAgent) === '') {
            return null;
        }

        $browser = match (true) {
            str_contains($userAgent, 'Edg/') => 'Microsoft Edge',
            str_contains($userAgent, 'OPR/') || str_contains($userAgent, 'Opera') => 'Opera',
            str_contains($userAgent, 'Chrome/') && ! str_contains($userAgent, 'Chromium') => 'Chrome',
            str_contains($userAgent, 'Firefox/') => 'Firefox',
            str_contains($userAgent, 'Safari/') && ! str_contains($userAgent, 'Chrome/') => 'Safari',
            str_contains($userAgent, 'PostmanRuntime') => 'Postman',
            str_contains($userAgent, 'curl/') => 'cURL',
            str_contains($userAgent, 'Symfony') => 'Test Client',
            default => 'Other Browser',
        };

        $platform = match (true) {
            str_contains($userAgent, 'Windows') => 'Windows',
            str_contains($userAgent, 'Android') => 'Android',
            str_contains($userAgent, 'iPhone') || str_contains($userAgent, 'iPad') => 'iOS',
            str_contains($userAgent, 'Macintosh') || str_contains($userAgent, 'Mac OS') => 'macOS',
            str_contains($userAgent, 'Linux') => 'Linux',
            default => null,
        };

        return $platform ? "{$browser} on {$platform}" : $browser;
    }
}
