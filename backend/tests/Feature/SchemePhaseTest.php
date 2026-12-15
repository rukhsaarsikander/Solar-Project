<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\SchemePhase;
use App\Models\User;
use App\Services\RbacBootstrapService;
use Database\Seeders\SchemePhaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SchemePhaseTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        RbacBootstrapService::seed(syncRoleDefaults: true);
        $this->seed(SchemePhaseSeeder::class);
    }

    public function test_seeded_phases_are_listed_and_only_active_phases_returned_for_users(): void
    {
        $user = User::query()->create([
            'name' => 'Verified Applicant',
            'email' => 'applicant@example.com',
            'phone' => '03001234567',
            'password' => 'Password123!',
            'is_active' => true,
            'country' => 'Other',
        ]);
        $user->forceFill(['email_verified_at' => now()])->save();
        $user->roles()->attach(Role::query()->where('name', 'user')->value('id'));

        $this->actingAs($user, 'sanctum')
            ->getJson('/api/scheme-phases/active')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.name', 'Phase 1 (2025)')
            ->assertJsonPath('data.1.name', 'Phase 2 (2026)');

        // User cannot access admin phase endpoints
        $this->actingAs($user, 'sanctum')
            ->getJson('/api/admin/phases')
            ->assertForbidden();
    }

    public function test_admin_can_create_edit_and_toggle_scheme_phases(): void
    {
        $admin = User::query()->where('email', 'admin@jobportal.local')->firstOrFail();

        $createRes = $this->actingAs($admin, 'sanctum')
            ->postJson('/api/admin/phases', [
                'name' => 'Phase 3 (2027)',
                'name_ur' => 'فیز 3 (2027)',
                'year' => 2027,
                'description' => 'Third expansion phase.',
                'is_active' => true,
            ]);

        $createRes->assertCreated()
            ->assertJsonPath('data.name', 'Phase 3 (2027)');
        $phaseId = $createRes->json('data.id');

        $this->actingAs($admin, 'sanctum')
            ->putJson("/api/admin/phases/{$phaseId}", [
                'name' => 'Phase 3 (2027) Updated',
                'year' => 2027,
                'is_active' => true,
            ])
            ->assertOk()
            ->assertJsonPath('data.name', 'Phase 3 (2027) Updated');

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/phases/{$phaseId}/toggle-status")
            ->assertOk()
            ->assertJsonPath('data.is_active', false);

        $phase = SchemePhase::query()->findOrFail($phaseId);
        $this->assertFalse($phase->is_active);
    }
}
