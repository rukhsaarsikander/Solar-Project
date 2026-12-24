<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\District;
use App\Models\DistrictManagerAssignment;
use App\Models\DistrictSeatAllocation;
use App\Models\InstallationStatusHistory;
use App\Models\SolarApplication;
use App\Models\SolarInstallation;
use App\Models\SolarSystem;
use App\Models\SolarSystemAssignmentHistory;
use App\Models\User;
use App\Services\AuditLogService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class InstallationManagementController extends Controller
{
    public function districts(Request $request): JsonResponse
    {
        $districtId = $this->scopeDistrict($request, null);
        $districts = District::query()
            ->where('active', 'Y')
            ->whereHas('province', fn ($query) => $query->whereRaw('LOWER(name) = ?', ['punjab']))
            ->when($districtId, fn ($query) => $query->whereKey($districtId))
            ->orderBy('district_name')
            ->get(['Id', 'district_name', 'urdu_name']);

        return response()->json(['success' => true, 'data' => $districts]);
    }

    public function dashboard(Request $request): JsonResponse
    {
        $districtId = $this->scopeDistrict($request, $request->integer('district_id') ?: null);
        $districts = District::query()
            ->where('active', 'Y')
            ->whereHas('province', fn ($q) => $q->whereRaw('LOWER(name) = ?', ['punjab']))
            ->when($districtId, fn ($q) => $q->where('Id', $districtId))
            ->with(['seatAllocation', 'activeManagerAssignment.manager:id,name,email'])->orderBy('district_name')->get();
        $data = $districts->map(function (District $district) {
            $selected = $this->eligibleQuery($district->Id)->count();
            $installations = SolarInstallation::where('district_id', $district->Id);
            $assigned = (clone $installations)->count();
            $unassignedSelected = max(0, $selected - $assigned);
            $statuses = (clone $installations)->selectRaw('status, COUNT(*) total')->groupBy('status')->pluck('total', 'status');
            $seats = (int) ($district->seatAllocation?->approved_seats ?? 0);
            return [
                'district_id'=>$district->Id, 'district_name'=>$district->district_name, 'district_name_ur'=>$district->urdu_name,
                'allocated_seats'=>$seats, 'selected_applicants'=>$selected, 'assigned_systems'=>$assigned,
                'remaining_seats'=>max(0, $seats-$assigned),
                'available_seats'=>min(max(0, $seats-$assigned), $unassignedSelected),
                'unassigned_selected'=>$unassignedSelected, 'statuses'=>$statuses,
                'completed'=>(int) ($statuses['Completed'] ?? 0), 'completion_percentage'=>$assigned ? round(((int)($statuses['Completed'] ?? 0)/$assigned)*100, 1) : 0,
                'manager'=>$district->activeManagerAssignment?->manager,
            ];
        });
        return response()->json(['success'=>true, 'data'=>$data, 'statuses'=>array_merge(['Pending Assignment'], SolarInstallation::STATUSES)]);
    }

    public function updateAllocation(Request $request, District $district): JsonResponse
    {
        $validated = $request->validate(['approved_seats'=>['required','integer','min:0'], 'remarks'=>['nullable','string','max:1000']]);
        $assigned = SolarInstallation::where('district_id', $district->Id)->count();
        if ($validated['approved_seats'] < $assigned) throw ValidationException::withMessages(['approved_seats'=>"Allocation cannot be lower than the {$assigned} systems already assigned."]);
        $allocation = DB::transaction(function () use ($request, $district, $validated) {
            $record = DistrictSeatAllocation::query()->lockForUpdate()->firstOrNew(['district_id'=>$district->Id]);
            $old = $record->exists ? $record->toArray() : null;
            $reserved = SolarSystem::where('district_id',$district->Id)->lockForUpdate()->count();
            $difference = (int)$validated['approved_seats'] - $reserved;
            if ($difference > 0) {
                $systems = SolarSystem::whereNull('district_id')->where('status','Unallocated')->lockForUpdate()->orderBy('id')->limit($difference)->get();
                if ($systems->count() < $difference) throw ValidationException::withMessages(['approved_seats'=>'Allocation exceeds the remaining unallocated solar system inventory.']);
                SolarSystem::whereIn('id',$systems->pluck('id'))->update(['district_id'=>$district->Id,'status'=>'Allocated']);
            } elseif ($difference < 0) {
                $release = abs($difference);
                $systems = SolarSystem::where('district_id',$district->Id)->where('status','Allocated')->lockForUpdate()->orderByDesc('id')->limit($release)->get();
                if ($systems->count() < $release) throw ValidationException::withMessages(['approved_seats'=>'Allocation cannot be reduced because some reserved systems are already assigned or unavailable.']);
                SolarSystem::whereIn('id',$systems->pluck('id'))->update(['district_id'=>null,'status'=>'Unallocated']);
            }
            $record->fill($validated + ['updated_by'=>$request->user()->id])->save();
            AuditLogService::recordCustom('allocation_updated','installations',$record,$record->id,$old,$record->fresh()->toArray(),"Seat allocation updated for {$district->district_name}.");
            return $record;
        });
        return response()->json(['success'=>true, 'message'=>'District seat allocation updated.', 'data'=>$allocation]);
    }

    public function assignManager(Request $request, District $district): JsonResponse
    {
        $validated = $request->validate(['manager_id'=>['required','integer','exists:users,id'], 'remarks'=>['nullable','string','max:1000']]);
        $manager = User::findOrFail($validated['manager_id']);
        if (! $manager->hasRole('district-manager')) throw ValidationException::withMessages(['manager_id'=>'The selected user must have the District Manager (DCO) role.']);
        DB::transaction(function () use ($request, $district, $manager, $validated) {
            DistrictManagerAssignment::where(fn($q)=>$q->where('district_id',$district->Id)->orWhere('manager_id',$manager->id))->where('is_active',true)->lockForUpdate()->get()->each(fn($old)=>$old->update(['is_active'=>false,'ended_at'=>now()]));
            $assignment = DistrictManagerAssignment::create(['district_id'=>$district->Id,'manager_id'=>$manager->id,'assigned_by'=>$request->user()->id,'assigned_at'=>now(),'is_active'=>true,'remarks'=>$validated['remarks'] ?? null]);
            $manager->update(['district_id'=>$district->Id]);
            AuditLogService::recordCustom('manager_assigned','installations',$assignment,$assignment->id,null,$assignment->toArray(),"{$manager->name} assigned as DCO for {$district->district_name}.");
        });
        return response()->json(['success'=>true, 'message'=>'District manager assigned.']);
    }

    public function managerHistory(Request $request, District $district): JsonResponse
    {
        return response()->json(['success'=>true,'data'=>$district->managerAssignments()->with(['manager:id,name,email','assigner:id,name'])->latest('assigned_at')->get()]);
    }

    public function applicants(Request $request): JsonResponse
    {
        $districtId = $this->scopeDistrict($request, $request->integer('district_id') ?: null);
        $query = $this->eligibleQuery($districtId)->with(['district:Id,district_name','user:id,name,email,phone,district_id,current_address','user.district:Id,district_name','phase:id,name,year','electricityConsumer:id,consumer_name,address','installation.solarSystem','installation.histories.changer:id,name','installation.assigner:id,name']);
        if ($request->filled('assignment')) $request->input('assignment') === 'assigned' ? $query->has('installation') : $query->doesntHave('installation');
        if ($request->filled('search')) { $term='%'.trim($request->input('search')).'%'; $query->where(fn($q)=>$q->where('application_reference','like',$term)->orWhereHas('user',fn($u)=>$u->where('name','like',$term)->orWhere('phone','like',$term))); }
        return response()->json(['success'=>true,'data'=>$query->latest('id')->paginate(min(100,max(5,$request->integer('per_page',25))))]);
    }

    public function assignSystem(Request $request, SolarApplication $application): JsonResponse
    {
        $validated = $request->validate(['solar_system_id'=>['required','integer','exists:solar_systems,id'], 'scheduled_date'=>['nullable','date','after_or_equal:today'], 'remarks'=>['nullable','string','max:2000']]);
        $districtId = (int) $application->district_id;
        abort_unless($districtId, 422, 'This application has no valid district assignment.');
        $this->scopeDistrict($request, $districtId);
        if ($application->status !== SolarApplication::STATUS_APPROVED || $application->ballot_result !== 'Selected') throw ValidationException::withMessages(['application'=>'Only finalized Selected, approved applications may receive a solar system.']);
        $installation = DB::transaction(function () use ($request,$application,$districtId,$validated) {
            if (SolarInstallation::where('application_id',$application->id)->lockForUpdate()->exists()) throw ValidationException::withMessages(['application'=>'A solar system is already assigned to this application.']);
            $allocation = DistrictSeatAllocation::where('district_id',$districtId)->lockForUpdate()->first();
            $assigned = SolarInstallation::where('district_id',$districtId)->lockForUpdate()->count();
            if (! $allocation || $assigned >= $allocation->approved_seats) throw ValidationException::withMessages(['application'=>'The approved district seat allocation has been reached.']);
            $system = SolarSystem::whereKey($validated['solar_system_id'])->lockForUpdate()->firstOrFail();
            if ((int)$system->district_id !== $districtId || $system->status !== 'Allocated' || SolarInstallation::where('solar_system_id',$system->id)->exists()) throw ValidationException::withMessages(['solar_system_id'=>'This solar system is unavailable, already assigned, or does not belong to your district allocation.']);
            $status = empty($validated['scheduled_date']) ? 'Assigned' : 'Scheduled';
            $record = SolarInstallation::create(['application_id'=>$application->id,'solar_system_id'=>$system->id,'district_id'=>$districtId,'assigned_by'=>$request->user()->id,'system_reference'=>$system->serial_number,'system_type'=>$system->model_name,'status'=>$status,'scheduled_date'=>$validated['scheduled_date']??null,'remarks'=>$validated['remarks']??null]);
            $system->update(['status'=>'Assigned']);
            SolarSystemAssignmentHistory::create(['solar_installation_id'=>$record->id,'from_solar_system_id'=>null,'to_solar_system_id'=>$system->id,'actor_user_id'=>$request->user()->id,'action'=>'Assigned','reason'=>$validated['remarks']??'Initial assignment to selected applicant.','created_at'=>now()]);
            InstallationStatusHistory::create(['solar_installation_id'=>$record->id,'from_status'=>null,'to_status'=>$status,'scheduled_date'=>$validated['scheduled_date'] ?? null,'remarks'=>$validated['remarks'] ?? null,'changed_by'=>$request->user()->id,'created_at'=>now()]);
            AuditLogService::recordCustom('system_assigned','installations',$record,$record->id,null,$record->toArray(),"Solar system assigned to {$application->application_reference}.");
            return $record;
        });
        return response()->json(['success'=>true,'message'=>'Solar system assigned.','data'=>$installation->load(['application.user','histories.changer'])],201);
    }

    public function updateStatus(Request $request, SolarInstallation $installation): JsonResponse
    {
        $this->scopeDistrict($request, $installation->district_id);
        $validated = $request->validate(['status'=>['required',Rule::in(SolarInstallation::STATUSES)],'scheduled_date'=>['nullable','date'],'remarks'=>['nullable','string','max:2000'],'completion_details'=>['nullable','string','max:4000']]);
        if ($validated['status'] !== $installation->status && ! in_array($validated['status'], SolarInstallation::TRANSITIONS[$installation->status] ?? [], true)) throw ValidationException::withMessages(['status'=>"Invalid transition from {$installation->status} to {$validated['status']}."]);
        if ($validated['status'] === 'Scheduled' && empty($validated['scheduled_date']) && ! $installation->scheduled_date) throw ValidationException::withMessages(['scheduled_date'=>'A scheduled date is required.']);
        if ($validated['status'] === 'Completed' && empty($validated['completion_details'])) throw ValidationException::withMessages(['completion_details'=>'Completion details are required.']);
        DB::transaction(function () use ($request,$installation,$validated) {
            $old = $installation->toArray(); $from=$installation->status;
            $data=$validated;
            if ($validated['status']==='In Progress' && !$installation->started_at) $data['started_at']=now();
            if ($validated['status']==='Completed') $data['completed_at']=now();
            $installation->update($data);
            InstallationStatusHistory::create(['solar_installation_id'=>$installation->id,'from_status'=>$from,'to_status'=>$validated['status'],'scheduled_date'=>$validated['scheduled_date'] ?? $installation->scheduled_date,'remarks'=>$validated['remarks'] ?? null,'completion_details'=>$validated['completion_details'] ?? null,'changed_by'=>$request->user()->id,'created_at'=>now()]);
            AuditLogService::recordCustom('installation_status_changed','installations',$installation,$installation->id,$old,$installation->fresh()->toArray(),"Installation status changed from {$from} to {$validated['status']}.");
        });
        return response()->json(['success'=>true,'message'=>'Installation updated.','data'=>$installation->fresh(['histories.changer:id,name'])]);
    }

    public function inventoryDashboard(Request $request): JsonResponse
    {
        $districtId=$this->scopeDistrict($request,$request->integer('district_id')?:null);
        $systems=SolarSystem::query()->when($districtId,fn($q)=>$q->where('district_id',$districtId));
        $total=(clone $systems)->count();
        $assigned=(clone $systems)->where('status','Assigned')->count();
        $allocated=(clone $systems)->whereNotNull('district_id')->count();
        $unallocated=(clone $systems)->whereNull('district_id')->where('status','Unallocated')->count();
        $completed=SolarInstallation::query()->when($districtId,fn($q)=>$q->where('district_id',$districtId))->where('status','Completed')->count();
        return response()->json(['success'=>true,'data'=>[
            'total_systems'=>$total,'allocated_to_districts'=>$allocated,'assigned_systems'=>$assigned,
            'unassigned_systems'=>$total-$assigned,'unallocated_inventory'=>$unallocated,
            'completed_installations'=>$completed,'installation_progress'=>$assigned?round(($completed/$assigned)*100,1):0,
            'dummy_systems'=>(clone $systems)->where('is_dummy',true)->count(),
        ]]);
    }

    public function availableSystems(Request $request): JsonResponse
    {
        $districtId=$this->scopeDistrict($request,$request->integer('district_id')?:null);
        abort_unless($districtId,422,'Select a district before loading available solar systems.');
        $data=SolarSystem::where('district_id',$districtId)->where('status','Allocated')->whereDoesntHave('installation')
            ->orderBy('serial_number')->get(['id','serial_number','model_name','manufacturer','capacity_kw','district_id','specifications','is_dummy']);
        return response()->json(['success'=>true,'data'=>$data]);
    }

    public function reassignSystem(Request $request, SolarInstallation $installation): JsonResponse
    {
        $this->scopeDistrict($request,$installation->district_id);
        $validated=$request->validate(['solar_system_id'=>['required','integer','exists:solar_systems,id'],'reason'=>['required','string','min:10','max:2000']]);
        if((int)$validated['solar_system_id']===(int)$installation->solar_system_id) throw ValidationException::withMessages(['solar_system_id'=>'Select a different available solar system.']);
        DB::transaction(function() use($request,$installation,$validated){
            $locked=SolarInstallation::whereKey($installation->id)->lockForUpdate()->firstOrFail();
            $old=SolarSystem::whereKey($locked->solar_system_id)->lockForUpdate()->firstOrFail();
            $new=SolarSystem::whereKey($validated['solar_system_id'])->lockForUpdate()->firstOrFail();
            if((int)$new->district_id!==(int)$locked->district_id||$new->status!=='Allocated'||SolarInstallation::where('solar_system_id',$new->id)->exists()) throw ValidationException::withMessages(['solar_system_id'=>'This replacement system is no longer available for this district.']);
            $old->update(['status'=>'Allocated']); $new->update(['status'=>'Assigned']);
            $locked->update(['solar_system_id'=>$new->id,'system_reference'=>$new->serial_number,'system_type'=>$new->model_name]);
            SolarSystemAssignmentHistory::create(['solar_installation_id'=>$locked->id,'from_solar_system_id'=>$old->id,'to_solar_system_id'=>$new->id,'actor_user_id'=>$request->user()->id,'action'=>'Reassigned','reason'=>$validated['reason'],'created_at'=>now()]);
            AuditLogService::recordCustom('system_reassigned','installations',$locked,$locked->id,['solar_system_id'=>$old->id,'serial_number'=>$old->serial_number],['solar_system_id'=>$new->id,'serial_number'=>$new->serial_number],$validated['reason']);
        });
        return response()->json(['success'=>true,'message'=>'Solar system reassigned with history preserved.','data'=>$installation->fresh(['solarSystem','assignmentHistories.fromSystem','assignmentHistories.toSystem','assignmentHistories.actor:id,name'])]);
    }

    public function own(Request $request): JsonResponse
    {
        $data = SolarInstallation::whereHas('application',fn($q)=>$q->where('user_id',$request->user()->id))->with(['application:id,application_reference,user_id','solarSystem','district:Id,district_name','histories.changer:id,name'])->latest()->get();
        return response()->json(['success'=>true,'data'=>$data]);
    }

    private function eligibleQuery(?int $districtId)
    {
        return SolarApplication::query()
            ->where('status',SolarApplication::STATUS_APPROVED)
            ->where('ballot_result','Selected')
            ->whereHas('district.province', fn ($q) => $q->whereRaw('LOWER(name) = ?', ['punjab']))
            ->when($districtId,fn($q)=>$q->where('district_id',$districtId));
    }

    private function scopeDistrict(Request $request, ?int $requested): ?int
    {
        $user=$request->user();
        if ($user->hasRole('district-manager')) {
            $active=DistrictManagerAssignment::where('manager_id',$user->id)->where('is_active',true)->value('district_id');
            abort_unless($active,403,'No active district assignment exists for this manager.');
            abort_if($requested && (int)$requested !== (int)$active,403,'You may only access your assigned district.');
            return (int)$active;
        }
        return $requested;
    }
}
