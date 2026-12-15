<?php

namespace App\Services;

use App\Models\ElectricityConsumer;

class EligibilityService
{
    public const MAX_MONTHLY_UNITS = 200;

    public const MAX_SANCTIONED_LOAD_KW = 2.0;

    public const MAX_LATE_PAYMENTS = 3;

    /**
     * Evaluate consumer eligibility using uniform scheme criteria across all active phases.
     */
    public function evaluate(ElectricityConsumer $consumer): array
    {
        $reasons = [];

        $unitsOk = $consumer->monthly_units <= self::MAX_MONTHLY_UNITS;
        if (! $unitsOk) {
            $reasons[] = [
                'code' => 'UNITS_EXCEEDED',
                'message' => 'Monthly electricity consumption exceeds the 200-unit limit (June 2024 bill).',
            ];
        }

        $loadOk = (float) $consumer->sanctioned_load <= self::MAX_SANCTIONED_LOAD_KW;
        if (! $loadOk) {
            $reasons[] = [
                'code' => 'SANCTIONED_LOAD_EXCEEDED',
                'message' => 'Sanctioned load exceeds the maximum 2 kW limit.',
            ];
        }

        $meterOk = ! $consumer->has_defective_meter;
        if (! $meterOk) {
            $reasons[] = [
                'code' => 'DEFECTIVE_METER',
                'message' => 'Consumers with a defective electricity meter are not eligible.',
            ];
        }

        $latePaymentsOk = $consumer->late_payment_count <= self::MAX_LATE_PAYMENTS;
        if (! $latePaymentsOk) {
            $reasons[] = [
                'code' => 'EXCESSIVE_LATE_PAYMENTS',
                'message' => 'More than 3 late payments recorded in the last 12 months.',
            ];
        }

        $theftOk = ! $consumer->has_electricity_theft;
        if (! $theftOk) {
            $reasons[] = [
                'code' => 'ELECTRICITY_THEFT',
                'message' => 'Consumers with electricity theft records are not eligible.',
            ];
        }

        $singleMeterOk = ! $consumer->has_multiple_meters;
        if (! $singleMeterOk) {
            $reasons[] = [
                'code' => 'MULTIPLE_METERS',
                'message' => 'Multiple electricity meters registered at the same address are not eligible.',
            ];
        }

        return [
            'is_eligible' => empty($reasons),
            'reasons' => $reasons,
            'checks' => [
                [
                    'key' => 'monthly_units',
                    'passed' => $unitsOk,
                    'value' => $consumer->monthly_units,
                    'limit' => self::MAX_MONTHLY_UNITS,
                ],
                [
                    'key' => 'sanctioned_load',
                    'passed' => $loadOk,
                    'value' => (float) $consumer->sanctioned_load,
                    'limit' => self::MAX_SANCTIONED_LOAD_KW,
                ],
                [
                    'key' => 'defective_meter',
                    'passed' => $meterOk,
                    'value' => $consumer->has_defective_meter,
                ],
                [
                    'key' => 'late_payments',
                    'passed' => $latePaymentsOk,
                    'value' => $consumer->late_payment_count,
                    'limit' => self::MAX_LATE_PAYMENTS,
                ],
                [
                    'key' => 'electricity_theft',
                    'passed' => $theftOk,
                    'value' => $consumer->has_electricity_theft,
                ],
                [
                    'key' => 'multiple_meters',
                    'passed' => $singleMeterOk,
                    'value' => $consumer->has_multiple_meters,
                ],
            ],
        ];
    }
}
