<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreSolarApplicationRequest;
use App\Models\ActivityLog;
use App\Models\ElectricityConsumer;
use App\Models\SchemePhase;
use App\Models\SolarApplication;
use App\Services\EligibilityService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use App\Models\Feeder;
use App\Models\District;

class SolarApplicationController extends Controller
{
    public function __construct(
        private readonly EligibilityService $eligibilityService
    ) {
    }

    public function index(Request $request): JsonResponse
    {
        $applications = SolarApplication::query()
            ->where('user_id', $request->user()->id)
            ->with([
                'phase:id,name,name_ur,year,is_active',
                'electricityConsumer:id,bill_reference_number,consumer_name,disco,district,sanctioned_load,monthly_units,bill_month',
                'selectedFeeder.subDivision.division',
                'feederVerifier:id,name',
            ])
            ->orderByDesc('id')
            ->get();

        return response()->json([
            'success' => true,
            'data' => $applications,
        ]);
    }

    public function show(Request $request, SolarApplication $application): JsonResponse
    {
        if ($application->user_id !== $request->user()->id) {
            return response()->json([
                'success' => false,
                'message' => 'You are not authorized to view this application.',
            ], 403);
        }

        $application->load([
            'phase:id,name,name_ur,year,is_active',
            'electricityConsumer',
            'selectedFeeder.subDivision.division',
            'feederVerifier:id,name',
        ]);

        return response()->json([
            'success' => true,
            'data' => $application,
        ]);
    }

    public function store(StoreSolarApplicationRequest $request): JsonResponse
    {
        $closingDate = \App\Models\SecuritySetting::policy()['registration_closing_date'];
        if ($closingDate !== null && now(config('app.timezone'))->toDateString() > $closingDate) {
            return response()->json(['message' => 'The registration deadline has passed. New applications are closed.'], 422);
        }

        $validated = $request->validated();
        $user = $request->user();

        $result = DB::transaction(function () use ($validated, $user, $request): array {
            $phase = SchemePhase::query()
                ->lockForUpdate()
                ->find($validated['phase_id']);

            if (! $phase || ! $phase->is_active) {
                return [
                    'status' => 422,
                    'payload' => [
                        'success' => false,
                        'message' => 'The selected scheme phase is not currently active.',
                        'errors' => [
                            'phase_id' => ['Please select an active scheme phase.'],
                        ],
                    ],
                ];
            }

            $district = $user->district_id
                ? District::query()->whereKey($user->district_id)->where('active', 'Y')->first()
                : null;
            if (! $district) {
                return [
                    'status' => 422,
                    'payload' => [
                        'success' => false,
                        'message' => 'Your profile does not have a valid active district. Update your district before submitting an application.',
                        'errors' => ['district_id' => ['A valid active district assignment is required.']],
                    ],
                ];
            }

            $consumer = ElectricityConsumer::query()
                ->where('bill_reference_number', $validated['bill_reference_number'])
                ->lockForUpdate()
                ->first();

            if (! $consumer) {
                return [
                    'status' => 404,
                    'payload' => [
                        'success' => false,
                        'message' => 'No consumer record was found for the entered electricity bill reference number.',
                        'errors' => [
                            'bill_reference_number' => ['No consumer record was found for this electricity bill reference number.'],
                        ],
                    ],
                ];
            }

            $eligibility = $this->eligibilityService->evaluate($consumer);
            if (! $eligibility['is_eligible']) {
                return [
                    'status' => 422,
                    'payload' => [
                        'success' => false,
                        'message' => 'This electricity consumer does not meet the solar scheme eligibility criteria.',
                        'eligibility' => $eligibility,
                        'errors' => [
                            'bill_reference_number' => collect($eligibility['reasons'])->pluck('message')->all(),
                        ],
                    ],
                ];
            }

            $feeder=isset($validated['feeder_id'])?Feeder::with('subDivision.division')->whereKey($validated['feeder_id'])->where('is_active',true)->first():null;
            if($feeder){$validHierarchy=$feeder->subDivision->is_active&&$feeder->subDivision->division->is_active&&$feeder->wapda_sub_division_id===$validated['wapda_sub_division_id']&&$feeder->subDivision->wapda_division_id===$validated['wapda_division_id'];if(!$validHierarchy)return ['status'=>422,'payload'=>['success'=>false,'message'=>'The selected distribution hierarchy is invalid or inactive.','errors'=>['feeder_id'=>['Select a valid active feeder.']]]];}
            $feederStatus=!$feeder||$consumer->feeder_id===null?'Pending':($consumer->feeder_id===$feeder->id?'Verified':'Mismatch');
            if($feederStatus==='Mismatch'||($feederStatus==='Pending'&&!config('solar.allow_pending_feeder_verification')))return ['status'=>422,'payload'=>['success'=>false,'message'=>$feederStatus==='Mismatch'?'The selected feeder does not match the consumer record.':'This feeder requires manual verification before submission.','feeder_verification_status'=>$feederStatus]];

            $consumerHasActiveOrApproved = SolarApplication::query()
                ->where('electricity_consumer_id', $consumer->id)
                ->whereIn('status', [SolarApplication::STATUS_IN_PROCESS, SolarApplication::STATUS_APPROVED])
                ->lockForUpdate()
                ->exists();

            if ($consumerHasActiveOrApproved) {
                return [
                    'status' => 422,
                    'payload' => [
                        'success' => false,
                        'message' => 'An active or approved application already exists for this electricity bill reference number.',
                        'errors' => [
                            'bill_reference_number' => ['An active or approved application already exists for this electricity bill reference number.'],
                        ],
                    ],
                ];
            }

            $userHasPhaseApplication = SolarApplication::query()
                ->where('user_id', $user->id)
                ->where('phase_id', $phase->id)
                ->whereIn('status', [SolarApplication::STATUS_IN_PROCESS, SolarApplication::STATUS_APPROVED])
                ->lockForUpdate()
                ->exists();

            if ($userHasPhaseApplication) {
                return [
                    'status' => 422,
                    'payload' => [
                        'success' => false,
                        'message' => 'You already have an active or approved application in this scheme phase.',
                        'errors' => [
                            'phase_id' => ['You already have an active or approved application in this scheme phase.'],
                        ],
                    ],
                ];
            }

            $samePhaseConsumerDuplicate = SolarApplication::query()
                ->where('user_id', $user->id)
                ->where('phase_id', $phase->id)
                ->where('electricity_consumer_id', $consumer->id)
                ->lockForUpdate()
                ->exists();

            if ($samePhaseConsumerDuplicate) {
                return [
                    'status' => 422,
                    'payload' => [
                        'success' => false,
                        'message' => 'You have already submitted an application for this bill reference number in this phase.',
                        'errors' => [
                            'bill_reference_number' => ['Duplicate application for this bill reference number in the selected phase.'],
                        ],
                    ],
                ];
            }

            $application = SolarApplication::query()->create([
                'user_id' => $user->id,
                'district_id' => $district->Id,
                'phase_id' => $phase->id,
                'electricity_consumer_id' => $consumer->id,
                'selected_feeder_id'=>$feeder?->id,
                'feeder_verification_status'=>$feederStatus,
                'feeder_verified_at'=>$feederStatus==='Verified'?now():null,
                'bill_reference_number' => $consumer->bill_reference_number,
                'status' => SolarApplication::STATUS_IN_PROCESS,
                'undertaking_accepted' => true,
                'eligibility_summary' => $eligibility,
                'submitted_at' => now(),
            ]);

            ActivityLog::record(
                'application.submitted',
                "User {$user->email} submitted solar application #{$application->id} for bill {$consumer->bill_reference_number} ({$phase->name}).",
                $user->id,
                $request,
                [
                    'application_id' => $application->id,
                    'phase_id' => $phase->id,
                    'bill_reference_number' => $consumer->bill_reference_number,
                ]
            );

            $application->load([
                'phase:id,name,name_ur,year,is_active',
                'electricityConsumer',
                'selectedFeeder.subDivision.division',
                'feederVerifier:id,name',
            ]);

            return [
                'status' => 201,
                'payload' => [
                    'success' => true,
                    'message' => 'Your solar scheme application has been submitted successfully and is now In Process.',
                    'data' => $application,
                ],
            ];
        });

        return response()->json($result['payload'], $result['status']);
    }
}
