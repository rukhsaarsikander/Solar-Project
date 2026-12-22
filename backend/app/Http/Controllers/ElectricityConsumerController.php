<?php

namespace App\Http\Controllers;

use App\Http\Requests\LookupElectricityConsumerRequest;
use App\Models\ElectricityConsumer;
use App\Models\SolarApplication;
use App\Services\EligibilityService;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Schema;
use Illuminate\Http\Request;
use App\Models\Feeder;

class ElectricityConsumerController extends Controller
{
    public function __construct(
        private readonly EligibilityService $eligibilityService
    ) {
    }

    public function lookup(LookupElectricityConsumerRequest $request): JsonResponse
    {
        $referenceNumber = $request->validated('bill_reference_number');

        $consumer = ElectricityConsumer::query()->with('feeder.subDivision.division')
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

    public function verifyFeeder(Request $request): JsonResponse
    {
        $v=$request->validate(['bill_reference_number'=>'required|string|max:32','wapda_division_id'=>'required|integer','wapda_sub_division_id'=>'required|integer','feeder_id'=>'required|integer']);
        $consumer=ElectricityConsumer::where('bill_reference_number',preg_replace('/\s+/','',$v['bill_reference_number']))->first();
        if(!$consumer)return response()->json(['message'=>'Consumer record not found.'],404);
        $feeder=Feeder::with('subDivision.division')->whereKey($v['feeder_id'])->where('is_active',true)->first();
        if(!$feeder||!$feeder->subDivision->is_active||!$feeder->subDivision->division->is_active||$feeder->wapda_sub_division_id!=(int)$v['wapda_sub_division_id']||$feeder->subDivision->wapda_division_id!=(int)$v['wapda_division_id'])return response()->json(['success'=>false,'status'=>'Rejected','message'=>'The selected distribution hierarchy is invalid or inactive.'],422);
        if(!$consumer->feeder_id)return response()->json(['success'=>true,'status'=>'Pending','can_submit'=>(bool)config('solar.allow_pending_feeder_verification'),'message'=>'Distribution information is not available for automatic verification. An administrator must review it.']);
        if($consumer->feeder_id!==$feeder->id)return response()->json(['success'=>false,'status'=>'Mismatch','can_submit'=>false,'message'=>'The selected feeder does not match the registered electricity consumer record.'],422);
        return response()->json(['success'=>true,'status'=>'Verified','can_submit'=>true,'verified_at'=>now()->toIso8601String(),'message'=>'Feeder verified successfully.']);
    }
}
