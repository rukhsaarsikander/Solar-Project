<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\RbacBootstrapService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ReportsAnalyticsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        RbacBootstrapService::seed(syncRoleDefaults: true);
    }

    public function test_authorized_manager_can_view_filter_and_export_reports(): void
    {
        $manager = User::factory()->create(['phone' => '03001112222', 'email_verified_at' => now(), 'is_active' => true]);
        $manager->assignRole('application-manager');
        Sanctum::actingAs($manager);

        $this->getJson('/api/admin/reports/options')
            ->assertOk()->assertJsonPath('success', true)
            ->assertJsonStructure(['options' => ['districts', 'application_statuses', 'eligibility_statuses', 'email_statuses', 'ballot_results', 'verification_statuses']]);
        $this->getJson('/api/admin/reports/summary?email_status=Verified')
            ->assertOk()->assertJsonPath('success', true)
            ->assertJsonStructure(['summary' => ['users', 'applications', 'eligibility', 'verification', 'ballot', 'installations'], 'options']);
        $this->getJson('/api/admin/reports/users?search='.$manager->name)
            ->assertOk()->assertJsonPath('meta.total', 1);
        $this->get('/api/admin/reports/users/export')->assertOk()->assertHeader('content-type', 'text/csv; charset=UTF-8');
    }

    public function test_reports_do_not_expose_data_without_permission(): void
    {
        $applicant = User::factory()->create(['phone' => '03003334444', 'email_verified_at' => now(), 'is_active' => true]);
        $applicant->assignRole('applicant');
        Sanctum::actingAs($applicant);
        $this->getJson('/api/admin/reports/options')->assertForbidden();
        $this->getJson('/api/admin/reports/summary')->assertForbidden();
        $this->getJson('/api/admin/reports/users')->assertForbidden();
    }
}
