<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdateApplicationStatusRequest;
use App\Models\ActivityLog;
use App\Models\SolarApplication;
use App\Models\DistrictManagerAssignment;
use App\Services\EligibilityService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminApplicationController extends Controller
{
    public function __construct(
        private readonly EligibilityService $eligibilityService
    ) {
    }

    public function index(Request $request): JsonResponse
    {
        $perPage = min(max((int) $request->integer('per_page', 10), 1), 100);
        $search = trim((string) $request->input('search', ''));
        $phaseId = $request->input('phase_id');
        $status = trim((string) $request->input('status', ''));
        $ballotResult = trim((string) $request->input('ballot_result', ''));

        $query = SolarApplication::query()
            ->with([
                'user:id,name,email,phone,current_address',
                'district:Id,district_name,urdu_name',
                'phase:id,name,name_ur,year,is_active',
                'electricityConsumer',
                'selectedFeeder.subDivision.division',
                'feederVerifier:id,name,email',
                'reviewer:id,name,email',
            ])
            ->orderByDesc('id');

        $this->scopeToAssignedDistrict($request, $query);

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('application_reference', 'like', "%{$search}%")
                    ->orWhere('bill_reference_number', 'like', "%{$search}%")
                    ->orWhereHas('electricityConsumer', function ($cq) use ($search) {
                        $cq->where('consumer_name', 'like', "%{$search}%")
                            ->orWhere('cnic', 'like', "%{$search}%")
                            ->orWhere('district', 'like', "%{$search}%");
                    })
                    ->orWhereHas('user', function ($uq) use ($search) {
                        $uq->where('name', 'like', "%{$search}%")
                            ->orWhere('email', 'like', "%{$search}%");
                    });
            });
        }

        if ($phaseId !== null && $phaseId !== '') {
            $query->where('phase_id', (int) $phaseId);
        }

        if ($status !== '' && in_array($status, SolarApplication::STATUSES, true)) {
            $query->where('status', $status);
        }
        if ($ballotResult === 'Pending') $query->whereNull('ballot_result');
        elseif (in_array($ballotResult, SolarApplication::BALLOT_RESULTS, true)) $query->where('ballot_result', $ballotResult);

        $paginator = $query->paginate($perPage);

        return response()->json([
            'success' => true,
            'data' => $paginator->items(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    public function show(SolarApplication $application): JsonResponse
    {
        $this->authorizeDistrict(request(), $application);
        $application->load([
            'user:id,name,email,phone,country,current_address,permanent_address',
            'district:Id,district_name,urdu_name',
            'phase:id,name,name_ur,year,is_active',
            'electricityConsumer',
            'selectedFeeder.subDivision.division',
            'feederVerifier:id,name,email',
            'reviewer:id,name,email',
        ]);

        $eligibility = $application->eligibility_summary
            ?? ($application->electricityConsumer
                ? $this->eligibilityService->evaluate($application->electricityConsumer)
                : null);

        return response()->json([
            'success' => true,
            'data' => $application,
            'eligibility' => $eligibility,
        ]);
    }

    public function updateStatus(UpdateApplicationStatusRequest $request, SolarApplication $application): JsonResponse
    {
        $this->authorizeDistrict($request, $application);
        $validated = $request->validated();

        $application->forceFill([
            'status' => $validated['status'],
            'admin_remarks' => $validated['admin_remarks'] ?? null,
            'reviewed_by' => $request->user()->id,
            'reviewed_at' => now(),
        ])->save();

        ActivityLog::record(
            'admin.application_status_updated',
            "Admin set application #{$application->id} ({$application->bill_reference_number}) status to {$application->status}.",
            $request->user()->id,
            $request,
            [
                'application_id' => $application->id,
                'status' => $application->status,
            ]
        );

        $application->load([
            'user:id,name,email,phone,current_address',
            'district:Id,district_name,urdu_name',
            'phase:id,name,name_ur,year,is_active',
            'electricityConsumer',
            'selectedFeeder.subDivision.division',
            'feederVerifier:id,name,email',
            'reviewer:id,name,email',
        ]);

        return response()->json([
            'success' => true,
            'message' => "Application #{$application->id} updated to {$application->status}.",
            'data' => $application,
        ]);
    }

    private function scopeToAssignedDistrict(Request $request, $query): void
    {
        if (! $request->user()->hasRole('district-manager')) {
            return;
        }

        $districtId = DistrictManagerAssignment::query()
            ->where('manager_id', $request->user()->id)
            ->where('is_active', true)
            ->value('district_id');
        abort_unless($districtId, 403, 'No active district assignment exists for this DCO.');
        $query->where('district_id', $districtId);
    }

    private function authorizeDistrict(Request $request, SolarApplication $application): void
    {
        if (! $request->user()->hasRole('district-manager')) {
            return;
        }

        $districtId = DistrictManagerAssignment::query()
            ->where('manager_id', $request->user()->id)
            ->where('is_active', true)
            ->value('district_id');
        abort_unless($districtId, 403, 'No active district assignment exists for this DCO.');
        abort_unless((int) $application->district_id === (int) $districtId, 403, 'You may only access applications from your assigned district.');
    }
}
