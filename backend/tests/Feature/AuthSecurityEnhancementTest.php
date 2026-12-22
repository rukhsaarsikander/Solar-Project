<?php

namespace Tests\Feature;

use App\Models\SecuritySetting;
use App\Models\User;
use App\Services\AuthThrottleService;
use App\Services\TrustedDeviceService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Tests\TestCase;

class AuthSecurityEnhancementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        SecuritySetting::query()->create(['id' => 1, 'policy' => [
            'max_login_attempts' => 2, 'lock_minutes' => 5,
            'trusted_devices_enabled' => true, 'trusted_device_expiry_days' => 30,
        ]]);
        RateLimiter::clear('unused');
    }

    public function test_throttle_uses_identity_and_ip_and_expires_temporarily(): void
    {
        $request = Request::create('/api/login', 'POST', server: ['REMOTE_ADDR' => '10.0.0.1']);
        $service = app(AuthThrottleService::class);
        $service->hit('login', 'person@example.com', $request);
        $service->hit('login', 'person@example.com', $request);
        $this->assertGreaterThan(0, $service->blocked('login', 'person@example.com', $request));
        $this->assertNull($service->blocked('login', 'other@example.com', $request));
    }

    public function test_trusted_device_token_is_hashed_and_can_be_revoked(): void
    {
        $user = User::factory()->create(['phone' => '03000000001']);
        $request = Request::create('/api/2fa/verify', 'POST', server: ['REMOTE_ADDR' => '10.0.0.2', 'HTTP_USER_AGENT' => 'Test Browser']);
        [$device, $cookie] = app(TrustedDeviceService::class)->create($user, $request);

        $this->assertSame(64, strlen($device->token_hash));
        $this->assertStringNotContainsString($device->token_hash, $cookie->getValue());
        $request->cookies->set(TrustedDeviceService::COOKIE, $cookie->getValue());
        $this->assertNotNull(app(TrustedDeviceService::class)->resolve($user, $request));
        $this->assertSame(1, app(TrustedDeviceService::class)->revokeAll($user));
        $this->assertNull(app(TrustedDeviceService::class)->resolve($user, $request));
    }

    public function test_trusted_device_endpoints_only_expose_the_owners_devices(): void
    {
        $user = User::factory()->create(['phone' => '03000000002', 'email_verified_at' => now(), 'is_active' => true]);
        $other = User::factory()->create(['phone' => '03000000003', 'email_verified_at' => now(), 'is_active' => true]);
        $request = Request::create('/', 'GET');
        [$own] = app(TrustedDeviceService::class)->create($user, $request);
        [$foreign] = app(TrustedDeviceService::class)->create($other, $request);

        $this->actingAs($user, 'sanctum')->getJson('/api/trusted-devices')->assertOk()->assertJsonCount(1, 'data');
        $this->deleteJson('/api/trusted-devices/'.$foreign->id)->assertNotFound();
        $this->deleteJson('/api/trusted-devices/'.$own->id)->assertOk();
    }
}
