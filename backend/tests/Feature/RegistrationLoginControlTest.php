<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use App\Models\WebsiteSetting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RegistrationLoginControlTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['captcha.disable' => true]);
    }

    public function test_enabled_setting_allows_registration_and_applicant_login(): void
    {
        WebsiteSetting::query()->updateOrCreate(['id' => 1], ['registration_login_enabled' => true]);

        $this->postJson('/api/register', [
            'name' => 'New Applicant',
            'email' => 'new.applicant@example.com',
            'phone' => '03001234567',
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
            'country' => 'Other',
        ])->assertCreated();

        $applicant = $this->applicant();
        $this->postJson('/api/login', [
            'email' => $applicant->email,
            'password' => 'Password123!',
        ])->assertOk()->assertJsonPath('success', true);
    }

    public function test_disabled_setting_blocks_registration_applicant_login_and_existing_access(): void
    {
        WebsiteSetting::query()->updateOrCreate(['id' => 1], ['registration_login_enabled' => false]);

        $this->postJson('/api/register', [
            'name' => 'Blocked Applicant',
            'email' => 'blocked.registration@example.com',
            'phone' => '03001234566',
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
            'country' => 'Other',
        ])->assertForbidden()
            ->assertJsonPath('code', 'REGISTRATION_DISABLED');

        $applicant = $this->applicant();
        $this->postJson('/api/login', [
            'email' => $applicant->email,
            'password' => 'Password123!',
        ])->assertForbidden()
            ->assertJsonPath('code', 'APPLICANT_LOGIN_DISABLED');

        Sanctum::actingAs($applicant);
        $this->getJson('/api/user')->assertForbidden()
            ->assertJsonPath('code', 'APPLICANT_ACCESS_DISABLED');
    }

    public function test_disabled_setting_still_allows_admin_login_and_cms_access(): void
    {
        WebsiteSetting::query()->updateOrCreate(['id' => 1], ['registration_login_enabled' => false]);
        $admin = User::factory()->create([
            'email' => 'control.admin@example.com',
            'phone' => '03009990001',
            'password' => 'Password123!',
            'is_active' => true,
        ]);
        $adminRole = Role::query()->firstOrCreate(
            ['name' => 'admin'],
            ['display_name' => 'Administrator', 'is_system' => true]
        );
        $admin->roles()->syncWithoutDetaching([$adminRole->id]);

        $this->postJson('/api/login', [
            'email' => $admin->email,
            'password' => 'Password123!',
        ])->assertOk()
            ->assertJsonPath('user.is_admin', true);

        Sanctum::actingAs($admin);
        $this->getJson('/api/user')->assertOk();
    }

    public function test_public_settings_exposes_the_control_state(): void
    {
        WebsiteSetting::query()->updateOrCreate(['id' => 1], ['registration_login_enabled' => false]);

        $this->getJson('/api/public/settings')->assertOk()
            ->assertJsonPath('data.registration_login_enabled', false);
    }

    private function applicant(): User
    {
        $user = User::factory()->create([
            'password' => 'Password123!',
            'phone' => '0300'.fake()->unique()->numerify('#######'),
            'is_active' => true,
        ]);
        $role = Role::query()->firstOrCreate(
            ['name' => 'applicant', 'guard_name' => 'web'],
            ['display_name' => 'Applicant', 'is_system' => true]
        );
        $user->assignRole($role);

        return $user;
    }
}
