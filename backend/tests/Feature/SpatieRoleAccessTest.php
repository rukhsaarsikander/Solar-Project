<?php
namespace Tests\Feature;
use App\Models\{Role,User};
use App\Services\RbacBootstrapService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

class SpatieRoleAccessTest extends TestCase
{
    use RefreshDatabase;
    protected function setUp():void
    {
        parent::setUp();
        RbacBootstrapService::seed();
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
    public function test_system_spatie_roles_have_expected_boundaries():void
    {
        $this->assertSame(['admin','applicant','application-manager','cms-manager','district-manager','super-admin'],Role::orderBy('name')->pluck('name')->all());
        $super=$this->userWithRole('super-admin','03001000001');
        $admin=$this->userWithRole('admin','03001000002');
        $applicant=$this->userWithRole('applicant','03001000003');
        $manager=$this->userWithRole('application-manager','03001000004');
        $cms=$this->userWithRole('cms-manager','03001000005');
        $dco=$this->userWithRole('district-manager','03001000006');

        $this->assertTrue($super->can('roles:manage'));
        $this->assertTrue($admin->hasRole('admin'));
        $this->assertContains('users:delete',$admin->getAllPermissions()->pluck('name')->all());
        $this->assertTrue($admin->can('users:delete'));
        $this->assertFalse($admin->can('roles:manage'));
        $this->assertTrue($applicant->can('applications:read-own'));
        $this->assertFalse($applicant->can('applications:read'));
        $this->assertTrue($manager->can('applications:manage'));
        $this->assertFalse($manager->can('users:delete'));
        $this->assertTrue($cms->can('cms:settings-manage'));
        $this->assertFalse($cms->can('applications:read'));
        $this->assertTrue($dco->can('installation:manage'));
        $this->assertFalse($dco->can('installation:allocate'));
        $this->assertFalse($dco->can('users:read'));
    }
    public function test_backend_routes_enforce_each_role_and_protect_super_admin():void
    {
        $super=$this->userWithRole('super-admin','03002000001');
        $admin=$this->userWithRole('admin','03002000002');
        $applicant=$this->userWithRole('applicant','03002000003');
        $manager=$this->userWithRole('application-manager','03002000004');
        $cms=$this->userWithRole('cms-manager','03002000005');

        Sanctum::actingAs($super);
        $this->getJson('/api/admin/roles')->assertOk();
        $this->putJson('/api/admin/roles/'.Role::where('name','super-admin')->value('id').'/permissions',['permission_ids'=>[]])->assertForbidden();

        Sanctum::actingAs($admin);
        $this->getJson('/api/admin/users')->assertOk();
        $this->getJson('/api/admin/roles')->assertForbidden();
        $this->getJson('/api/admin/security-settings')->assertForbidden();
        $this->getJson('/api/admin/logs/audit')->assertOk();
        $this->getJson('/api/admin/cms/pages')->assertOk();
        $this->postJson('/api/admin/cms/pages', ['title_en' => 'Blocked', 'slug' => 'blocked'])->assertForbidden();
        $this->getJson('/api/admin/cms/settings')->assertOk();
        $this->postJson('/api/admin/cms/settings',['site_name_en'=>'Blocked'])->assertForbidden();
        $this->deleteJson('/api/admin/users/'.$super->id)->assertForbidden();
        $this->patchJson('/api/admin/users/'.$super->id.'/toggle-status')->assertForbidden();

        Sanctum::actingAs($applicant);
        $this->getJson('/api/admin/metrics')->assertForbidden();
        $this->getJson('/api/applications')->assertOk();

        Sanctum::actingAs($manager);
        $this->getJson('/api/admin/users')->assertOk();
        $this->deleteJson('/api/admin/users/'.$cms->id)->assertForbidden();
        $this->getJson('/api/admin/ballots')->assertOk();
        $this->postJson('/api/admin/ballots/preview')->assertForbidden();
        $this->getJson('/api/admin/cms/settings')->assertForbidden();
        $this->getJson('/api/admin/logs/audit')->assertForbidden();

        Sanctum::actingAs($cms);
        $this->getJson('/api/admin/cms/settings')->assertOk();
        $this->getJson('/api/admin/users')->assertForbidden();
        $this->getJson('/api/applications')->assertForbidden();
        $this->getJson('/api/admin/ballots')->assertForbidden();
    }
    private function userWithRole(string $role,string $phone):User
    {
        $user=User::factory()->create(['phone'=>$phone,'is_active'=>true]);
        $user->syncRoles([$role]);
        return $user->fresh();
    }
}
