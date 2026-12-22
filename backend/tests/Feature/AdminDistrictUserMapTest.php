<?php

namespace Tests\Feature;

use App\Models\District;
use App\Models\User;
use App\Services\RbacBootstrapService;
use Database\Seeders\PunjabDistrictGeoJsonSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminDistrictUserMapTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        RbacBootstrapService::seed(syncRoleDefaults: true);
    }

    public function test_admin_can_get_punjab_district_counts_and_selected_users(): void
    {
        $admin = User::query()->where('email', config('app.admin_default_email'))->firstOrFail();
        $provinceId = DB::table('tbl_province')->insertGetId(['name' => 'Punjab', 'status' => 'Y']);
        $districtId = DB::table('tbl_district')->insertGetId([
            'district_name' => 'Lahore',
            'province_id' => $provinceId,
            'division_id' => 1,
            'active' => 'Y',
        ]);
        $district = District::query()->findOrFail($districtId);

        $applicant = User::factory()->create([
            'name' => 'Lahore Map Applicant',
            'phone' => '03008887777',
            'district_id' => $district->getKey(),
            'is_active' => true,
        ]);

        Sanctum::actingAs($admin);

        $this->getJson('/api/admin/district-users')
            ->assertOk()
            ->assertJsonFragment([
                'id' => $district->getKey(),
                'name' => 'Lahore',
                'map_name' => 'LAHORE',
                'user_count' => 1,
            ]);

        $this->getJson('/api/admin/district-users?district_id='.$district->getKey())
            ->assertOk()
            ->assertJsonPath('users.0.id', $applicant->id)
            ->assertJsonPath('users.0.name', 'Lahore Map Applicant');
    }

    public function test_district_user_map_requires_admin_dashboard_permission(): void
    {
        $user = User::factory()->create([
            'phone' => '03008887778',
            'is_active' => true,
        ]);

        Sanctum::actingAs($user);

        $this->getJson('/api/admin/district-users')->assertForbidden();
    }

    public function test_punjab_districts_geojson_endpoint_returns_valid_feature_collection_and_skips_invalid_geometry(): void
    {
        $punjabId = DB::table('tbl_province')->insertGetId(['name' => 'Punjab', 'status' => 'Y']);
        $sindhId = DB::table('tbl_province')->insertGetId(['name' => 'Sindh', 'status' => 'Y']);

        $validGeometry = [
            'type' => 'Polygon',
            'coordinates' => [[[74.2, 31.4], [74.4, 31.4], [74.4, 31.6], [74.2, 31.6], [74.2, 31.4]]],
        ];

        $lahoreId = DB::table('tbl_district')->insertGetId([
            'district_name' => 'Lahore',
            'urdu_name' => 'لاہور',
            'district_code' => 'LHR',
            'province_id' => $punjabId,
            'division_id' => 1,
            'geojson' => json_encode($validGeometry),
            'active' => 'Y',
        ]);

        // Missing geometry should be skipped
        DB::table('tbl_district')->insert([
            'district_name' => 'Kasur',
            'province_id' => $punjabId,
            'division_id' => 1,
            'geojson' => null,
            'active' => 'Y',
        ]);

        // Invalid geometry should be skipped
        DB::table('tbl_district')->insert([
            'district_name' => 'Okara',
            'province_id' => $punjabId,
            'division_id' => 1,
            'geojson' => json_encode(['type' => 'InvalidType', 'coordinates' => []]),
            'active' => 'Y',
        ]);

        // Non-Punjab district should not be included
        DB::table('tbl_district')->insert([
            'district_name' => 'Karachi',
            'province_id' => $sindhId,
            'division_id' => 2,
            'geojson' => json_encode($validGeometry),
            'active' => 'Y',
        ]);

        $response = $this->getJson('/api/locations/punjab-districts-geojson')
            ->assertOk()
            ->assertJsonPath('type', 'FeatureCollection')
            ->assertJsonCount(1, 'features')
            ->assertJsonPath('features.0.type', 'Feature')
            ->assertJsonPath('features.0.id', $lahoreId)
            ->assertJsonPath('features.0.properties.name', 'Lahore')
            ->assertJsonPath('features.0.properties.name_ur', 'لاہور')
            ->assertJsonPath('features.0.properties.map_name', 'LAHORE')
            ->assertJsonPath('features.0.geometry.type', 'Polygon');

        $this->assertSame($validGeometry, $response->json('features.0.geometry'));
    }

    public function test_punjab_district_geojson_seeder_is_idempotent_and_preserves_user_associations(): void
    {
        $punjabId = DB::table('tbl_province')->insertGetId(['name' => 'Punjab', 'status' => 'Y']);
        $lahoreId = DB::table('tbl_district')->insertGetId([
            'district_name' => 'Lahore',
            'urdu_name' => 'لاہور',
            'province_id' => $punjabId,
            'division_id' => 1,
            'active' => 'Y',
        ]);

        $user = User::factory()->create([
            'phone' => '03008887779',
            'district_id' => $lahoreId,
            'is_active' => true,
        ]);

        $this->seed(PunjabDistrictGeoJsonSeeder::class);
        $firstCount = District::query()->where('province_id', $punjabId)->count();

        $this->seed(PunjabDistrictGeoJsonSeeder::class);
        $secondCount = District::query()->where('province_id', $punjabId)->count();

        $this->assertSame(41, $firstCount);
        $this->assertSame($firstCount, $secondCount);

        $lahore = District::query()->findOrFail($lahoreId);
        $this->assertSame('لاہور', $lahore->urdu_name);
        $this->assertNotNull(District::extractValidGeometry($lahore->geojson));
        $this->assertSame($lahoreId, $user->fresh()->district_id);
    }
}
