<?php

namespace App\Http\Controllers;

use App\Http\Requests\LookupElectricityConsumerRequest;
use App\Models\ElectricityConsumer;
use App\Models\SolarApplication;
use App\Services\EligibilityService;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Schema;

class ElectricityConsumerController extends Controller
{
    public function __construct(
        private readonly EligibilityService $eligibilityService
    ) {
    }

    public function lookup(LookupElectricityConsumerRequest $request): JsonResponse
    {
        $referenceNumber = $request->validated('bill_reference_number');

        $consumer = ElectricityConsumer::query()
            ->where('bill_reference_number', $referenceNumber)
            ->first();

        if (! $consumer) {
            return response()->json([
                'success' => false,
                'message' => 'No consumer record was found for the entered electricity bill reference number.',
                'errors' => [
                    'bill_reference_number' => ['No consumer record was found for this electricity bill reference number.'],
                ],
            ], 404);
        }

        $eligibility = $this->eligibilityService->evaluate($consumer);

        $existingApplication = null;
        if (Schema::hasTable('applications')) {
            $existingApplication = SolarApplication::query()
                ->where('electricity_consumer_id', $consumer->id)
                ->whereIn('status', [SolarApplication::STATUS_IN_PROCESS, SolarApplication::STATUS_APPROVED])
                ->with('phase:id,name,name_ur,year')
                ->first(['id', 'user_id', 'phase_id', 'status', 'submitted_at']);
        }

        return response()->json([
            'success' => true,
            'is_mock_data' => true,
            'consumer' => $consumer,
            'eligibility' => $eligibility,
            'existing_application' => $existingApplication ? [
                'id' => $existingApplication->id,
                'status' => $existingApplication->status,
                'phase' => $existingApplication->phase,
                'submitted_at' => $existingApplication->submitted_at?->toIso8601String(),
                'is_own' => $existingApplication->user_id === $request->user()->id,
            ] : null,
        ]);
    }
}
