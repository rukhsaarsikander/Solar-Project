<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ElectricityConsumer;
use App\Models\Feeder;
use App\Models\SolarApplication;
use App\Services\EligibilityService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ElectricityConsumerManagementController extends Controller
{
    public function __construct(private readonly EligibilityService $eligibilityService) {}

    public function index(Request $request): JsonResponse
    {
        $query = ElectricityConsumer::query()->with('feeder.subDivision.division');
        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));
            $reference = preg_replace('/\s+/', '', $search);
            $query->where(fn ($builder) => $builder->where('bill_reference_number', 'like', "%{$reference}%")
                ->orWhere('consumer_name', 'like', "%{$search}%")->orWhere('district', 'like', "%{$search}%"));
        }
        if ($request->filled('feeder_id')) $query->where('feeder_id', $request->integer('feeder_id'));
        $page = $query->orderByDesc('id')->paginate(min(max($request->integer('per_page', 15), 1), 100));
        $page->getCollection()->transform(function (ElectricityConsumer $consumer) {
            $consumer->setAttribute('eligibility', $this->eligibilityService->evaluate($consumer));
            return $consumer;
        });
        return response()->json(['success' => true, 'data' => $page]);
    }

    public function assignFeeder(Request $request, ElectricityConsumer $consumer): JsonResponse
    {
        $validated = $request->validate([
            'wapda_division_id' => ['required', 'integer', 'exists:wapda_divisions,id'],
            'wapda_sub_division_id' => ['required', 'integer', 'exists:wapda_sub_divisions,id'],
            'feeder_id' => ['required', 'integer', 'exists:feeders,id'],
        ]);
        $feeder = Feeder::query()->with('subDivision.division')->whereKey($validated['feeder_id'])->where('is_active', true)->first();
        $valid = $feeder && $feeder->subDivision?->is_active && $feeder->subDivision?->division?->is_active
            && $feeder->wapda_sub_division_id === (int) $validated['wapda_sub_division_id']
            && $feeder->subDivision->wapda_division_id === (int) $validated['wapda_division_id'];
        if (! $valid) return response()->json(['message' => 'The selected distribution hierarchy is invalid or inactive.', 'errors' => ['feeder_id' => ['Select an active feeder belonging to the selected sub-division and division.']]], 422);
        $consumer->update(['feeder_id' => $feeder->id]);
        return response()->json(['success' => true, 'message' => 'Consumer feeder assignment updated.', 'data' => $consumer->fresh()->load('feeder.subDivision.division')]);
    }

    public function verifications(Request $request): JsonResponse
    {
        $status = $request->input('status', 'Pending');
        $request->validate(['status' => ['nullable', Rule::in(['Pending', 'Verified', 'Mismatch', 'Rejected'])]]);
        $query = SolarApplication::query()->with(['user:id,name,email,phone', 'electricityConsumer:id,bill_reference_number,consumer_name,disco,district,feeder_id', 'electricityConsumer.feeder.subDivision.division', 'selectedFeeder.subDivision.division', 'feederVerifier:id,name,email']);
        if ($status !== '') $query->where('feeder_verification_status', $status);
        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));
            $query->where(fn ($q) => $q->where('bill_reference_number', 'like', "%{$search}%")->orWhereHas('user', fn ($u) => $u->where('name', 'like', "%{$search}%")->orWhere('email', 'like', "%{$search}%")));
        }
        $page = $query->orderByDesc('id')->paginate(min(max($request->integer('per_page', 15), 1), 100));
        return response()->json(['success' => true, 'data' => $page]);
    }

    public function manualVerify(Request $request, SolarApplication $application): JsonResponse
    {
        $validated = $request->validate(['status' => ['required', Rule::in(['Verified', 'Rejected'])], 'remarks' => [Rule::requiredIf($request->input('status') === 'Rejected'), 'nullable', 'string', 'max:2000']]);
        if (! $application->selected_feeder_id) return response()->json(['message' => 'The application has no selected feeder to verify.'], 422);
        $application->update(['feeder_verification_status' => $validated['status'], 'feeder_verified_at' => now(), 'feeder_verified_by' => $request->user()->id, 'feeder_verification_remarks' => $validated['remarks'] ?? null]);
        return response()->json(['success' => true, 'message' => "Feeder verification marked {$validated['status']}.", 'data' => $application->fresh(['selectedFeeder.subDivision.division', 'feederVerifier:id,name'])]);
    }
}
