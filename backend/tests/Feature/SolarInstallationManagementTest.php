<?php

namespace Tests\Feature;

use App\Models\District;
use App\Models\DistrictManagerAssignment;
use App\Models\ElectricityConsumer;
use App\Models\SchemePhase;
use App\Models\SolarApplication;
use App\Models\SolarSystem;
use App\Models\User;
use App\Services\RbacBootstrapService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class SolarInstallationManagementTest extends TestCase
{
    use RefreshDatabase;
    private User $admin; private User $manager; private District $district; private District $otherDistrict; private SchemePhase $phase;

    protected function setUp(): void
    {
        parent::setUp(); RbacBootstrapService::seed();
        $this->admin=User::where('email','admin@jobportal.local')->firstOrFail();
        $province=DB::table('tbl_province')->insertGetId(['name'=>'Punjab','status'=>'Y']);
        $division=DB::table('tbl_division')->insertGetId(['name'=>'Test Division','province_id'=>$province,'created_at'=>time(),'status'=>'Y']);
        $this->district=District::create(['district_name'=>'Install One','district_code'=>'I01','province_id'=>$province,'division_id'=>$division,'active'=>'Y']);
        $this->otherDistrict=District::create(['district_name'=>'Install Two','district_code'=>'I02','province_id'=>$province,'division_id'=>$division,'active'=>'Y']);
        $this->manager=$this->user('DCO','dco@example.com',$this->district->Id); $this->manager->assignRole('district-manager');
        DistrictManagerAssignment::create(['district_id'=>$this->district->Id,'manager_id'=>$this->manager->id,'assigned_by'=>$this->admin->id,'assigned_at'=>now(),'is_active'=>true]);
        $this->phase=SchemePhase::create(['name'=>'Installation Phase','year'=>2026,'is_active'=>true]);
        foreach(range(1,10) as $number) SolarSystem::create(['serial_number'=>sprintf('TEST-SYS-%03d',$number),'model_name'=>'Test 1KW','capacity_kw'=>1,'status'=>'Unallocated']);
    }

    public function test_seat_limit_duplicate_and_ballot_eligibility_are_enforced(): void
    {
        [$first,$second,$waiting]=[$this->application($this->district,'Selected'),$this->application($this->district,'Selected'),$this->application($this->district,'Waiting')];
        $this->actingAs($this->admin,'sanctum')->putJson("/api/admin/districts/{$this->district->Id}/seat-allocation",['approved_seats'=>1])->assertOk();
        $system=$this->systemForDistrict($this->district);
        $this->actingAs($this->manager,'sanctum')->postJson("/api/admin/installations/applications/{$first->id}/assign",['solar_system_id'=>$system->id])->assertCreated();
        $this->postJson("/api/admin/installations/applications/{$first->id}/assign",['solar_system_id'=>$system->id])->assertUnprocessable();
        $this->postJson("/api/admin/installations/applications/{$second->id}/assign",['solar_system_id'=>$system->id])->assertUnprocessable()->assertJsonValidationErrors('application');
        $this->postJson("/api/admin/installations/applications/{$waiting->id}/assign",['solar_system_id'=>$system->id])->assertUnprocessable();
        $this->actingAs($this->admin,'sanctum')->putJson("/api/admin/districts/{$this->district->Id}/seat-allocation",['approved_seats'=>0])->assertUnprocessable();
    }

    public function test_district_manager_cannot_access_or_assign_another_district(): void
    {
        $other=$this->application($this->otherDistrict,'Selected');
        $this->actingAs($this->admin,'sanctum')->putJson("/api/admin/districts/{$this->otherDistrict->Id}/seat-allocation",['approved_seats'=>2])->assertOk();
        $this->actingAs($this->manager,'sanctum')->getJson("/api/admin/installations/dashboard?district_id={$this->otherDistrict->Id}")->assertForbidden();
        $this->postJson("/api/admin/installations/applications/{$other->id}/assign",['solar_system_id'=>$this->systemForDistrict($this->otherDistrict)->id])->assertForbidden();
    }

    public function test_dcos_only_see_application_records_from_their_active_assigned_district(): void
    {
        $own = $this->application($this->district, 'Selected');
        $other = $this->application($this->otherDistrict, 'Selected');
        $thirdDistrict = District::create(['district_name'=>'Install Three','district_code'=>'I03','province_id'=>$this->district->province_id,'division_id'=>$this->district->division_id,'active'=>'Y']);
        $third = $this->application($thirdDistrict, 'Selected');
        $otherManager = $this->user('Other DCO', 'other-dco@example.com', $this->otherDistrict->Id);
        $otherManager->assignRole('district-manager');
        DistrictManagerAssignment::create([
            'district_id' => $this->otherDistrict->Id,
            'manager_id' => $otherManager->id,
            'assigned_by' => $this->admin->id,
            'assigned_at' => now(),
            'is_active' => true,
        ]);
        $thirdManager = $this->user('Third DCO', 'third-dco@example.com', $thirdDistrict->Id);
        $thirdManager->assignRole('district-manager');
        DistrictManagerAssignment::create([
            'district_id' => $thirdDistrict->Id,
            'manager_id' => $thirdManager->id,
            'assigned_by' => $this->admin->id,
            'assigned_at' => now(),
            'is_active' => true,
        ]);

        $ownResponse = $this->actingAs($this->manager, 'sanctum')->getJson('/api/admin/applications?per_page=100')->assertOk();
        $this->assertSame([$own->id], collect($ownResponse->json('data'))->pluck('id')->all());
        $this->getJson("/api/admin/applications/{$other->id}")->assertForbidden();

        $otherResponse = $this->actingAs($otherManager, 'sanctum')->getJson('/api/admin/applications?per_page=100')->assertOk();
        $this->assertSame([$other->id], collect($otherResponse->json('data'))->pluck('id')->all());
        $this->getJson("/api/admin/applications/{$own->id}")->assertForbidden();

        $thirdResponse = $this->actingAs($thirdManager, 'sanctum')->getJson('/api/admin/applications?per_page=100')->assertOk();
        $this->assertSame([$third->id], collect($thirdResponse->json('data'))->pluck('id')->all());
        $this->getJson("/api/admin/applications/{$other->id}")->assertForbidden();

        $own->user->update(['district_id' => $this->otherDistrict->Id]);
        $stillOwn = $this->actingAs($this->manager, 'sanctum')->getJson('/api/admin/applications?per_page=100')->assertOk();
        $this->assertContains($own->id, collect($stillOwn->json('data'))->pluck('id')->all());

        DistrictManagerAssignment::where('manager_id', $this->manager->id)->update(['is_active' => false, 'ended_at' => now()]);
        $this->getJson('/api/admin/applications')->assertForbidden()->assertSee('No active district assignment');
    }

    public function test_installation_district_options_are_database_backed_and_role_scoped(): void
    {
        $adminResponse = $this->actingAs($this->admin, 'sanctum')->getJson('/api/admin/installations/districts')->assertOk();
        $this->assertEqualsCanonicalizing(
            [$this->district->Id, $this->otherDistrict->Id],
            collect($adminResponse->json('data'))->pluck('Id')->all(),
        );

        $managerResponse = $this->actingAs($this->manager, 'sanctum')->getJson('/api/admin/installations/districts')->assertOk();
        $this->assertSame([$this->district->Id], collect($managerResponse->json('data'))->pluck('Id')->all());
    }

    public function test_status_transitions_history_and_applicant_visibility(): void
    {
        $application=$this->application($this->district,'Selected');
        $this->actingAs($this->admin,'sanctum')->putJson("/api/admin/districts/{$this->district->Id}/seat-allocation",['approved_seats'=>1]);
        $id=$this->actingAs($this->manager,'sanctum')->postJson("/api/admin/installations/applications/{$application->id}/assign",['solar_system_id'=>$this->systemForDistrict($this->district)->id])->assertCreated()->json('data.id');
        $this->patchJson("/api/admin/installations/{$id}/status",['status'=>'Completed','completion_details'=>'Panels operational'])->assertUnprocessable();
        $this->patchJson("/api/admin/installations/{$id}/status",['status'=>'Scheduled','scheduled_date'=>now()->addDay()->toDateString()])->assertOk();
        $this->patchJson("/api/admin/installations/{$id}/status",['status'=>'In Progress'])->assertOk();
        $this->patchJson("/api/admin/installations/{$id}/status",['status'=>'Completed','completion_details'=>'Panels and inverter commissioned'])->assertOk();
        $this->assertDatabaseCount('installation_status_histories',4);
        $this->actingAs($application->user,'sanctum')->getJson('/api/installations/mine')->assertOk()->assertJsonPath('data.0.status','Completed')->assertJsonPath('data.0.completion_details','Panels and inverter commissioned');
    }

    public function test_dashboard_includes_zero_seat_districts_and_reflects_allocation_edits_and_assignments(): void
    {
        $application=$this->application($this->district,'Selected');
        $response=$this->actingAs($this->admin,'sanctum')->getJson('/api/admin/installations/dashboard')->assertOk();
        $rows=collect($response->json('data'));
        $this->assertCount(2,$rows);
        $this->assertSame(0,$rows->firstWhere('district_id',$this->district->Id)['allocated_seats']);
        $this->assertSame(0,$rows->firstWhere('district_id',$this->otherDistrict->Id)['allocated_seats']);

        $this->putJson("/api/admin/districts/{$this->district->Id}/seat-allocation",['approved_seats'=>3,'remarks'=>'Official allocation'])->assertOk();
        $this->putJson("/api/admin/districts/{$this->district->Id}/seat-allocation",['approved_seats'=>2,'remarks'=>'Revised allocation'])->assertOk();
        $before=collect($this->getJson('/api/admin/installations/dashboard')->assertOk()->json('data'))->firstWhere('district_id',$this->district->Id);
        $this->assertSame(2,$before['allocated_seats']);
        $this->assertSame(0,$before['assigned_systems']);
        $this->assertSame(2,$before['remaining_seats']);
        $this->assertSame(1,$before['available_seats']);

        $this->actingAs($this->manager,'sanctum')->postJson("/api/admin/installations/applications/{$application->id}/assign",['solar_system_id'=>$this->systemForDistrict($this->district)->id])->assertCreated();
        $after=collect($this->actingAs($this->admin,'sanctum')->getJson('/api/admin/installations/dashboard')->assertOk()->json('data'))->firstWhere('district_id',$this->district->Id);
        $this->assertSame(1,$after['assigned_systems']);
        $this->assertSame(1,$after['remaining_seats']);
        $this->assertSame(0,$after['available_seats']);
        $this->assertDatabaseHas('audit_logs',['action'=>'allocation_updated','module'=>'installations']);
        $this->assertDatabaseHas('audit_logs',['action'=>'system_assigned','module'=>'installations']);
    }

    public function test_allocation_dashboard_and_applicant_list_only_include_punjab_districts(): void
    {
        $province=DB::table('tbl_province')->insertGetId(['name'=>'Sindh','status'=>'Y']);
        $division=DB::table('tbl_division')->insertGetId(['name'=>'Karachi Division','province_id'=>$province,'created_at'=>time(),'status'=>'Y']);
        $outside=District::create(['district_name'=>'Karachi','district_code'=>'KHI','province_id'=>$province,'division_id'=>$division,'active'=>'Y']);
        $outsideApplication=$this->application($outside,'Selected');

        $dashboard=$this->actingAs($this->admin,'sanctum')->getJson('/api/admin/installations/dashboard')->assertOk();
        $this->assertNotContains($outside->Id,collect($dashboard->json('data'))->pluck('district_id')->all());
        $applicants=$this->getJson('/api/admin/installations/applicants?per_page=100')->assertOk();
        $this->assertNotContains($outsideApplication->id,collect($applicants->json('data.data'))->pluck('id')->all());
    }

    public function test_physical_inventory_prevents_duplicate_unit_assignment_and_preserves_reassignment_history(): void
    {
        $first=$this->application($this->district,'Selected');
        $second=$this->application($this->district,'Selected');
        $this->actingAs($this->admin,'sanctum')->putJson("/api/admin/districts/{$this->district->Id}/seat-allocation",['approved_seats'=>2])->assertOk();
        $systems=SolarSystem::where('district_id',$this->district->Id)->where('status','Allocated')->orderBy('id')->get();
        $installationId=$this->actingAs($this->manager,'sanctum')->postJson("/api/admin/installations/applications/{$first->id}/assign",['solar_system_id'=>$systems[0]->id,'remarks'=>'Initial physical unit'])->assertCreated()->json('data.id');
        $this->postJson("/api/admin/installations/applications/{$second->id}/assign",['solar_system_id'=>$systems[0]->id])->assertUnprocessable()->assertJsonValidationErrors('solar_system_id');
        $this->patchJson("/api/admin/installations/{$installationId}/reassign-system",['solar_system_id'=>$systems[1]->id,'reason'=>'Original inverter failed acceptance testing.'])->assertOk();
        $this->assertDatabaseHas('solar_systems',['id'=>$systems[0]->id,'status'=>'Allocated']);
        $this->assertDatabaseHas('solar_systems',['id'=>$systems[1]->id,'status'=>'Assigned']);
        $this->assertDatabaseCount('solar_system_assignment_histories',2);
        $stats=$this->actingAs($this->admin,'sanctum')->getJson('/api/admin/inventory/dashboard')->assertOk();
        $stats->assertJsonPath('data.total_systems',10)->assertJsonPath('data.allocated_to_districts',2)->assertJsonPath('data.assigned_systems',1)->assertJsonPath('data.unallocated_inventory',8);
        $this->putJson("/api/admin/districts/{$this->otherDistrict->Id}/seat-allocation",['approved_seats'=>9])->assertUnprocessable()->assertJsonValidationErrors('approved_seats');
    }

    private function application(District $district,string $ballot): SolarApplication
    {
        $user=$this->user('Applicant '.uniqid(),'a'.uniqid().'@example.com',$district->Id); $user->assignRole('applicant');
        $consumer=ElectricityConsumer::create(['bill_reference_number'=>str_pad((string)random_int(1,99999999999999),14,'0',STR_PAD_LEFT),'consumer_name'=>$user->name,'mobile_number'=>'03000000000','cnic'=>str_pad((string)random_int(1,9999999999999),13,'0',STR_PAD_LEFT),'disco'=>'TEST','district'=>$district->district_name,'address'=>'Test','sanctioned_load'=>1.5,'monthly_units'=>100]);
        return SolarApplication::create(['user_id'=>$user->id,'district_id'=>$district->Id,'phase_id'=>$this->phase->id,'electricity_consumer_id'=>$consumer->id,'bill_reference_number'=>$consumer->bill_reference_number,'status'=>SolarApplication::STATUS_APPROVED,'ballot_result'=>$ballot,'ballot_result_updated_at'=>now(),'undertaking_accepted'=>true,'submitted_at'=>now()]);
    }
    private function systemForDistrict(District $district): SolarSystem
    {
        return SolarSystem::where('district_id',$district->Id)->where('status','Allocated')->firstOrFail();
    }
    private function user(string $name,string $email,int $district): User
    {
        $user=User::create(['name'=>$name,'email'=>$email,'phone'=>'03'.random_int(100000000,999999999),'password'=>'Password123!','is_active'=>true,'country'=>'Pakistan','district_id'=>$district]); $user->forceFill(['email_verified_at'=>now()])->save(); return $user;
    }
}
