<?php

namespace Database\Seeders;

use App\Models\Feeder;
use App\Models\WapdaDivision;
use App\Models\WapdaSubDivision;
use Illuminate\Database\Seeder;

class SampleWapdaDistributionSeeder extends Seeder
{
    private const MARKER = 'SAMPLE/TEST DATA - fictional record for development and testing only.';

    public function run(): void
    {
        for ($divisionNumber = 1; $divisionNumber <= 3; $divisionNumber++) {
            $divisionCode = sprintf('TEST-DIV-%02d', $divisionNumber);
            $division = WapdaDivision::query()->firstOrCreate(
                ['code' => $divisionCode],
                ['name' => sprintf('TEST DIVISION %02d', $divisionNumber), 'description' => self::MARKER, 'is_active' => true]
            );
            $this->reactivateSample($division);

            for ($subNumber = 1; $subNumber <= 2; $subNumber++) {
                $subCode = sprintf('TEST-SUB-%02d-%02d', $divisionNumber, $subNumber);
                $subDivision = WapdaSubDivision::query()->firstOrCreate(
                    ['wapda_division_id' => $division->id, 'code' => $subCode],
                    ['name' => sprintf('TEST SUBDIVISION %02d-%02d', $divisionNumber, $subNumber), 'description' => self::MARKER, 'is_active' => true]
                );
                $this->reactivateSample($subDivision);

                for ($feederNumber = 1; $feederNumber <= 2; $feederNumber++) {
                    $feederCode = sprintf('TEST-FDR-%02d-%02d-%03d', $divisionNumber, $subNumber, $feederNumber);
                    $feeder = Feeder::query()->firstOrCreate(
                        ['wapda_sub_division_id' => $subDivision->id, 'code' => $feederCode],
                        ['name' => sprintf('TEST FEEDER %02d-%02d-%03d', $divisionNumber, $subNumber, $feederNumber), 'description' => self::MARKER, 'is_active' => true]
                    );
                    $this->reactivateSample($feeder);
                }
            }
        }
    }

    private function reactivateSample(WapdaDivision|WapdaSubDivision|Feeder $record): void
    {
        // Only records carrying our explicit marker may be changed on reruns.
        if ($record->description === self::MARKER && ! $record->is_active) {
            $record->update(['is_active' => true]);
        }
    }
}
