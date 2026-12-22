<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\SecuritySetting;
use App\Models\TwoFactorSetting;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class DatabaseSeederIntegrityTest extends TestCase
{
    use RefreshDatabase;

    public function test_database_seeder_is_complete_and_idempotent(): void
    {
        config([
            'app.admin_default_email' => 'delivery-admin@example.test',
            'app.admin_default_password' => 'DeliveryTestPassword!123',
            'app.admin_default_phone' => '03000000001',
        ]);

        $this->seed(DatabaseSeeder::class);
        $firstCounts = $this->seededCounts();

        $this->seed(DatabaseSeeder::class);

        $this->assertSame($firstCounts, $this->seededCounts());
        $this->assertSame(382, array_sum([
            $firstCounts['provinces'],
            $firstCounts['divisions'],
            $firstCounts['districts'],
            $firstCounts['tehsils'],
        ]));
        $this->assertSame(5, $firstCounts['roles']);
        $this->assertGreaterThanOrEqual(15, $firstCounts['permissions']);
        $this->assertSame(1, $firstCounts['admins']);
        $this->assertSame(1, $firstCounts['home_pages']);
        $this->assertGreaterThan(0, $firstCounts['home_sections']);
        $this->assertGreaterThan(0, $firstCounts['faqs']);
        $this->assertSame(1, $firstCounts['website_settings']);
        $this->assertSame(2, $firstCounts['scheme_phases']);
        $this->assertSame(1, $firstCounts['two_factor_settings']);
        $this->assertSame(1, $firstCounts['security_settings']);
        $this->assertFalse(TwoFactorSetting::query()->findOrFail(1)->global_enabled);
        $this->assertSame(SecuritySetting::defaults(), SecuritySetting::query()->findOrFail(1)->policy);
        $this->assertSame(0, DB::table('electricity_consumers')->count());
    }

    public function test_seeder_preserves_existing_configuration_and_custom_roles(): void
    {
        config([
            'app.admin_default_email' => 'delivery-admin@example.test',
            'app.admin_default_password' => 'DeliveryTestPassword!123',
            'app.admin_default_phone' => '03000000001',
        ]);

        $this->seed(DatabaseSeeder::class);
        $customRole = Role::query()->create([
            'name' => 'custom-reviewer',
            'guard_name' => 'web',
            'display_name' => 'Custom Reviewer',
            'description' => 'Created outside the default seed data.',
        ]);
        $settings = SecuritySetting::query()->findOrFail(1);
        $settings->update(['policy' => [...$settings->policy, 'password_min_length' => 14]]);

        $this->seed(DatabaseSeeder::class);

        $this->assertTrue(Role::query()->whereKey($customRole->id)->exists());
        $this->assertSame(14, SecuritySetting::query()->findOrFail(1)->policy['password_min_length']);
    }

    private function seededCounts(): array
    {
        $homePageId = DB::table('cms_pages')->where('slug', 'home')->value('id');

        return [
            'provinces' => DB::table('tbl_province')->count(),
            'divisions' => DB::table('tbl_division')->count(),
            'districts' => DB::table('tbl_district')->count(),
            'tehsils' => DB::table('tbl_tehsil')->count(),
            'roles' => DB::table('roles')->count(),
            'permissions' => DB::table('permissions')->count(),
            'admins' => DB::table('role_user')
                ->join('roles', 'roles.id', '=', 'role_user.role_id')
                ->where('roles.name', 'super-admin')
                ->count(),
            'home_pages' => DB::table('cms_pages')->where('slug', 'home')->count(),
            'home_sections' => DB::table('cms_page_sections')->where('cms_page_id', $homePageId)->count(),
            'faqs' => DB::table('cms_faqs')->count(),
            'website_settings' => DB::table('website_settings')->count(),
            'scheme_phases' => DB::table('scheme_phases')->count(),
            'two_factor_settings' => DB::table('two_factor_settings')->count(),
            'security_settings' => DB::table('security_settings')->count(),
        ];
    }
}
