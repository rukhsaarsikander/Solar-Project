<?php

namespace App\Services;

use App\Models\SecuritySetting;
use App\Models\TrustedDevice;
use App\Models\User;
use Illuminate\Cookie\CookieJar;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Cookie;

class TrustedDeviceService
{
    public const COOKIE = 'solar_trusted_device';

    public function __construct(private readonly CookieJar $cookies) {}

    public function enabled(): bool { return (bool) SecuritySetting::policy()['trusted_devices_enabled']; }

    public function resolve(User $user, Request $request): ?TrustedDevice
    {
        if (! $this->enabled() || ! $request->cookie(self::COOKIE)) return null;
        [$id, $token] = array_pad(explode('|', (string) $request->cookie(self::COOKIE), 2), 2, null);
        if (! ctype_digit((string) $id) || ! is_string($token)) return null;
        $device = TrustedDevice::query()->whereKey($id)->whereBelongsTo($user)->whereNull('revoked_at')->where('expires_at', '>', now())->first();
        if (! $device || ! hash_equals($device->token_hash, hash('sha256', $token))) return null;
        $device->forceFill(['last_used_at' => now(), 'ip_address' => $request->ip()])->save();
        return $device;
    }

    public function create(User $user, Request $request): array
    {
        $token = Str::random(80);
        $days = (int) SecuritySetting::policy()['trusted_device_expiry_days'];
        $device = TrustedDevice::query()->create([
            'user_id' => $user->id, 'token_hash' => hash('sha256', $token),
            'name' => LoginLogService::summarizeBrowser($request->userAgent()) ?? 'Unknown device',
            'ip_address' => $request->ip(), 'last_used_at' => now(), 'expires_at' => now()->addDays($days),
        ]);
        return [$device, $this->cookies->make(self::COOKIE, $device->id.'|'.$token, $days * 1440, '/', null, $request->isSecure(), true, false, Cookie::SAMESITE_LAX)];
    }

    public function forget(): Cookie { return $this->cookies->forget(self::COOKIE); }

    public function revokeAll(User $user): int
    {
        return TrustedDevice::query()->whereBelongsTo($user)->whereNull('revoked_at')->update(['revoked_at' => now()]);
    }
}
