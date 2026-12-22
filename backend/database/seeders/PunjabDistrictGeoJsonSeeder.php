<?php

namespace Database\Seeders;

use App\Models\District;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use RuntimeException;

class PunjabDistrictGeoJsonSeeder extends Seeder
{
    public function run(): void
    {
        $sourcePath = $this->resolveSourcePath();
        $decoded = json_decode(File::get($sourcePath), true);

        if (! is_array($decoded) || ($decoded['type'] ?? null) !== 'FeatureCollection' || ! is_array($decoded['features'] ?? null)) {
            throw new RuntimeException("Invalid GeoJSON FeatureCollection at {$sourcePath}");
        }

        $provinceId = $this->resolvePunjabProvinceId();
        $fallbackDivisionId = null;

        $existingByNormalized = District::query()
            ->where('province_id', $provinceId)
            ->get()
            ->keyBy(fn (District $district) => self::normalizeName($district->district_name));

        foreach ($decoded['features'] as $feature) {
            if (! is_array($feature)) {
                continue;
            }

            $geometry = District::extractValidGeometry($feature['geometry'] ?? null);
            if ($geometry === null) {
                continue;
            }

            $properties = is_array($feature['properties'] ?? null) ? $feature['properties'] : [];
            $englishName = trim((string) ($properties['dist_label'] ?? $properties['districts'] ?? ''));
            if ($englishName === '') {
                continue;
            }

            $urduName = trim((string) ($properties['urdu_name'] ?? $properties['name_ur'] ?? ''));
            $urduName = $urduName !== '' ? $urduName : null;

            $normalized = self::normalizeName($englishName);
            /** @var District|null $district */
            $district = $existingByNormalized->get($normalized);

            if ($district) {
                $district->geojson = $geometry;
                if (($district->urdu_name === null || trim($district->urdu_name) === '') && $urduName !== null) {
                    $district->urdu_name = $urduName;
                }
                $district->save();
                continue;
            }

            $fallbackDivisionId ??= $this->resolveFallbackDivisionId($provinceId);
            $rawCode = isset($properties['dist_code']) ? substr(trim((string) $properties['dist_code']), 0, 10) : null;

            $created = District::create([
                'district_name' => $englishName,
                'urdu_name' => $urduName,
                'district_code' => $rawCode !== '' ? $rawCode : null,
                'province_id' => $provinceId,
                'division_id' => $fallbackDivisionId,
                'geojson' => $geometry,
                'active' => 'Y',
            ]);

            $existingByNormalized->put($normalized, $created);
        }
    }

    public static function normalizeName(string $name): string
    {
        $normalized = strtoupper(trim($name));
        $normalized = preg_replace('/\bDISTRICT\b/', '', $normalized) ?? $normalized;
        $normalized = preg_replace('/[^A-Z0-9]/', '', $normalized) ?? $normalized;

        return match ($normalized) {
            'DGKHAN', 'DGHKHAN' => 'DERAGHAZIKHAN',
            'MANDIBAHUDDIN', 'MANDIBAHAUDDIN' => 'MANDIBAHAUDDIN',
            'RAHIMYARKHAN' => 'RAHIMYARKHAN',
            'TTSINGH', 'TOBATEKSING' => 'TOBATEKSINGH',
            'LEIAH' => 'LAYYAH',
            default => $normalized,
        };
    }

    private function resolveSourcePath(): string
    {
        $candidates = [
            database_path('seeders/data/punjab-districts.geojson'),
            base_path('../frontend/src/data/punjab-districts.geojson'),
        ];

        foreach ($candidates as $path) {
            if (File::exists($path)) {
                return $path;
            }
        }

        throw new RuntimeException('Punjab districts GeoJSON seeding source file not found.');
    }

    private function resolvePunjabProvinceId(): int
    {
        $existing = DB::table('tbl_province')
            ->whereRaw('LOWER(name) = ?', ['punjab'])
            ->value('id');

        if ($existing) {
            return (int) $existing;
        }

        return (int) DB::table('tbl_province')->insertGetId([
            'name' => 'Punjab',
            'urdu_name' => 'پنجاب',
            'status' => 'Y',
        ]);
    }

    private function resolveFallbackDivisionId(int $provinceId): int
    {
        $existing = DB::table('tbl_division')
            ->where('province_id', $provinceId)
            ->orderBy('id')
            ->value('id');

        if ($existing) {
            return (int) $existing;
        }

        return (int) DB::table('tbl_division')->insertGetId([
            'name' => 'Punjab',
            'urdu_name' => 'پنجاب',
            'province_id' => $provinceId,
            'created_at' => time(),
            'status' => 'Y',
        ]);
    }
}
