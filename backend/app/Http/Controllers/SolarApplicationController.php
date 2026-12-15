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
        ]);

        return response()->json([
            'success' => true,
            'data' => $application,
        ]);
    }

    public function store(StoreSolarApplicationRequest $request): JsonResponse
    {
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
                'phase_id' => $phase->id,
                'electricity_consumer_id' => $consumer->id,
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
