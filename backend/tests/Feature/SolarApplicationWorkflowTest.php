<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\SchemePhase;
use App\Models\SolarApplication;
use App\Models\User;
use App\Services\RbacBootstrapService;
use Database\Seeders\ElectricityConsumerSeeder;
use Database\Seeders\SchemePhaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class SolarApplicationWorkflowTest extends TestCase
{
    use RefreshDatabase;
    private int $districtId;

    protected function setUp(): void
    {
        parent::setUp();
        RbacBootstrapService::seed(syncRoleDefaults: true);
        $this->seed(SchemePhaseSeeder::class);
        $this->seed(ElectricityConsumerSeeder::class);
        $provinceId = DB::table('tbl_province')->insertGetId(['name' => 'Punjab', 'status' => 'Y']);
        $divisionId = DB::table('tbl_division')->insertGetId(['name' => 'Test Division', 'province_id' => $provinceId, 'created_at' => time(), 'status' => 'Y']);
        $this->districtId = DB::table('tbl_district')->insertGetId(['district_name' => 'Lahore', 'district_code' => 'LHR', 'province_id' => $provinceId, 'division_id' => $divisionId, 'active' => 'Y']);
    }

    private function createVerifiedUser(string $email, string $phone): User
    {
        $user = User::query()->create([
            'name' => 'Test Applicant',
            'email' => $email,
            'phone' => $phone,
            'password' => 'Password123!',
            'is_active' => true,
            'country' => 'Other',
            'district_id' => $this->districtId,
        ]);
        $user->forceFill(['email_verified_at' => now()])->save();
        $user->assignRole('applicant');

        return $user;
    }

    public function test_consumer_lookup_and_all_eligibility_criteria(): void
    {
        $user = $this->createVerifiedUser('lookup@example.com', '03001119900');

        // Unknown bill reference returns 404
        $this->actingAs($user, 'sanctum')
            ->postJson('/api/electricity-consumers/lookup', [
                'bill_reference_number' => '99999999999999',
            ])
            ->assertNotFound();

        // Eligible consumer (150 units, 1.5 kW)
        $this->actingAs($user, 'sanctum')
            ->postJson('/api/electricity-consumers/lookup', [
                'bill_reference_number' => '12114123456789',
            ])
            ->assertOk()
            ->assertJsonPath('is_mock_data', true)
            ->assertJsonPath('consumer.consumer_name', 'Muhammad Tariq')
            ->assertJsonPath('eligibility.is_eligible', true)
            ->assertJsonCount(0, 'eligibility.reasons');

        // Boundary eligible consumer (200 units, 2.0 kW, 3 late payments)
        $this->actingAs($user, 'sanctum')
            ->postJson('/api/electricity-consumers/lookup', [
                'bill_reference_number' => '13115234567890',
            ])
            ->assertOk()
            ->assertJsonPath('eligibility.is_eligible', true);

        // Ineligible scenarios
        $ineligibleCases = [
            '16118567890123' => 'UNITS_EXCEEDED',
            '17119678901234' => 'SANCTIONED_LOAD_EXCEEDED',
            '18120789012345' => 'DEFECTIVE_METER',
            '19121890123456' => 'EXCESSIVE_LATE_PAYMENTS',
            '20122901234567' => 'ELECTRICITY_THEFT',
            '21123012345678' => 'MULTIPLE_METERS',
        ];

        foreach ($ineligibleCases as $ref => $expectedReasonCode) {
            $this->actingAs($user, 'sanctum')
                ->postJson('/api/electricity-consumers/lookup', [
                    'bill_reference_number' => $ref,
                ])
                ->assertOk()
                ->assertJsonPath('eligibility.is_eligible', false)
                ->assertJsonPath('eligibility.reasons.0.code', $expectedReasonCode);
        }
    }

    public function test_application_submission_validation_duplicate_prevention_and_tracking(): void
    {
        $userOne = $this->createVerifiedUser('applicant1@example.com', '03001119901');
        $userTwo = $this->createVerifiedUser('applicant2@example.com', '03001119902');
        $phaseOne = SchemePhase::query()->where('year', 2025)->firstOrFail();
        $phaseTwo = SchemePhase::query()->where('year', 2026)->firstOrFail();

        // Undertaking must be accepted
        $this->actingAs($userOne, 'sanctum')
            ->postJson('/api/applications', [
                'phase_id' => $phaseOne->id,
                'bill_reference_number' => '12114123456789',
                'undertaking_accepted' => false,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['undertaking_accepted']);

        // Ineligible consumer cannot submit even directly via API
        $this->actingAs($userOne, 'sanctum')
            ->postJson('/api/applications', [
                'phase_id' => $phaseOne->id,
                'bill_reference_number' => '16118567890123',
                'undertaking_accepted' => true,
            ])
            ->assertStatus(422);

        // Inactive phase is rejected
        $inactivePhase = SchemePhase::query()->create([
            'name' => 'Inactive Phase',
            'year' => 2024,
            'is_active' => false,
        ]);
        $this->actingAs($userOne, 'sanctum')
            ->postJson('/api/applications', [
                'phase_id' => $inactivePhase->id,
                'bill_reference_number' => '12114123456789',
                'undertaking_accepted' => true,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['phase_id']);

        // Valid eligible submission succeeds with status In Process
        $submitRes = $this->actingAs($userOne, 'sanctum')
            ->postJson('/api/applications', [
                'phase_id' => $phaseOne->id,
                'bill_reference_number' => '12114123456789',
                'undertaking_accepted' => true,
            ]);

        $submitRes->assertCreated()
            ->assertJsonPath('data.status', SolarApplication::STATUS_IN_PROCESS)
            ->assertJsonPath('data.bill_reference_number', '12114123456789')
            ->assertJsonPath('data.undertaking_accepted', true);

        $applicationId = $submitRes->json('data.id');

        // Duplicate application for same bill reference is blocked (even by another user in another phase)
        $this->actingAs($userTwo, 'sanctum')
            ->postJson('/api/applications', [
                'phase_id' => $phaseTwo->id,
                'bill_reference_number' => '12114123456789',
                'undertaking_accepted' => true,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['bill_reference_number']);

        // Same user cannot submit another active application in the same phase
        $this->actingAs($userOne, 'sanctum')
            ->postJson('/api/applications', [
                'phase_id' => $phaseOne->id,
                'bill_reference_number' => '13115234567890',
                'undertaking_accepted' => true,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['phase_id']);

        // User 1 sees only their own applications; User 2 sees none and gets 403 on User 1's ID
        $this->actingAs($userOne, 'sanctum')
            ->getJson('/api/applications')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $applicationId);

        $this->actingAs($userTwo, 'sanctum')
            ->getJson('/api/applications')
            ->assertOk()
            ->assertJsonCount(0, 'data');

        $this->actingAs($userTwo, 'sanctum')
            ->getJson("/api/applications/{$applicationId}")
            ->assertForbidden();
    }

    public function test_admin_can_search_filter_review_and_update_applications(): void
    {
        $applicant = $this->createVerifiedUser('applicant3@example.com', '03001119903');
        $admin = User::query()->where('email', 'admin@jobportal.local')->firstOrFail();
        $phaseOne = SchemePhase::query()->where('year', 2025)->firstOrFail();
        $phaseTwo = SchemePhase::query()->where('year', 2026)->firstOrFail();

        $appRes = $this->actingAs($applicant, 'sanctum')
            ->postJson('/api/applications', [
                'phase_id' => $phaseOne->id,
                'bill_reference_number' => '14116345678901',
                'undertaking_accepted' => true,
            ])
            ->assertCreated();
        $appId = $appRes->json('data.id');

        // Non-admin user cannot access admin applications routes
        $this->actingAs($applicant, 'sanctum')
            ->getJson('/api/admin/applications')
            ->assertForbidden();
        $this->actingAs($applicant, 'sanctum')
            ->patchJson("/api/admin/applications/{$appId}/status", [
                'status' => SolarApplication::STATUS_APPROVED,
            ])
            ->assertForbidden();

        // Admin can search by bill reference number and filter by phase and status
        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/applications?search=14116345678901&phase_id='.$phaseOne->id.'&status=In%20Process')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $appId);

        // Filtering by different phase returns empty
        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/applications?phase_id='.$phaseTwo->id)
            ->assertOk()
            ->assertJsonCount(0, 'data');

        // Admin can view applications associated with a phase
        $this->actingAs($admin, 'sanctum')
            ->getJson("/api/admin/phases/{$phaseOne->id}/applications")
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $appId);

        // Admin can approve application with remarks
        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/applications/{$appId}/status", [
                'status' => SolarApplication::STATUS_APPROVED,
                'admin_remarks' => 'Verified against June 2024 consumer record.',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', SolarApplication::STATUS_APPROVED)
            ->assertJsonPath('data.admin_remarks', 'Verified against June 2024 consumer record.');

        // Applicant sees updated status & remarks on tracking endpoint
        $this->actingAs($applicant, 'sanctum')
            ->getJson('/api/applications')
            ->assertOk()
            ->assertJsonPath('data.0.status', SolarApplication::STATUS_APPROVED)
            ->assertJsonPath('data.0.admin_remarks', 'Verified against June 2024 consumer record.');
    }
}
