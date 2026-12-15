<?php

namespace Database\Seeders;

use App\Models\SchemePhase;
use Illuminate\Database\Seeder;

class SchemePhaseSeeder extends Seeder
{
    public function run(): void
    {
        $phases = [
            [
                'name' => 'Phase 1 (2025)',
                'name_ur' => 'فیز 1 (2025)',
                'year' => 2025,
                'description' => 'First phase of the Chief Minister Punjab Free Solar Panel Scheme for eligible domestic electricity consumers.',
                'description_ur' => 'اہل گھریلو بجلی صارفین کے لیے وزیر اعلیٰ پنجاب مفت سولر پینل اسکیم کا پہلا مرحلہ۔',
                'is_active' => true,
                'start_date' => '2025-01-01',
                'end_date' => '2025-12-31',
            ],
            [
                'name' => 'Phase 2 (2026)',
                'name_ur' => 'فیز 2 (2026)',
                'year' => 2026,
                'description' => 'Second phase of the Chief Minister Punjab Free Solar Panel Scheme expanding clean solar access across Punjab.',
                'description_ur' => 'پنجاب بھر میں صاف سولر توانائی تک رسائی بڑھانے کے لیے وزیر اعلیٰ پنجاب مفت سولر پینل اسکیم کا دوسرا مرحلہ۔',
                'is_active' => true,
                'start_date' => '2026-01-01',
                'end_date' => '2026-12-31',
            ],
        ];

        foreach ($phases as $phaseData) {
            SchemePhase::query()->firstOrCreate(
                ['name' => $phaseData['name']],
                $phaseData
            );
        }
    }
}
