<?php

namespace App\Http\Controllers;

use App\Models\Province;
use App\Models\Division;
use App\Models\District;
use App\Models\Tehsil;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class LocationController extends Controller
{
    // Get all active provinces
    public function provinces()
    {
        return response()->json(
            Province::where('status', 'Y')
                ->orderBy('name')
                ->get(['id', 'name', 'urdu_name'])
        );
    }

    // Get divisions according to selected province
    public function divisions(Request $request)
    {
        $request->validate([
            'province_id' => 'required|integer|exists:tbl_province,id',
        ]);

        return response()->json(
            Division::where('province_id', $request->province_id)
                ->where('status', 'Y')
                ->orderBy('name')
                ->get(['id', 'name', 'urdu_name'])
        );
    }

    // Get districts according to selected division
    public function districts(Request $request)
    {
        $request->validate([
            'division_id' => 'required|integer|exists:tbl_division,id',
        ]);

        return response()->json(
            District::where('division_id', $request->division_id)
                ->where('active', 'Y')
                ->orderBy('district_name')
                ->get(['Id as id', 'district_name as name', 'urdu_name'])
        );
    }

    // Get tehsils according to selected district
    public function tehsils(Request $request)
    {
        $request->validate([
            'district_id' => 'required|integer|exists:tbl_district,Id',
        ]);

        return response()->json(
            Tehsil::where('district_id', $request->district_id)
                ->where('active', 'Y')
                ->orderBy('name')
                ->get(['id', 'name', 'urdu_name'])
        );
    }

    // Get Punjab district boundaries as a GeoJSON FeatureCollection from the database
    public function punjabDistrictsGeoJson(): JsonResponse
    {
        $districts = District::query()
            ->join('tbl_province as provinces', 'provinces.id', '=', 'tbl_district.province_id')
            ->whereRaw('LOWER(provinces.name) = ?', ['punjab'])
            ->whereNotNull('tbl_district.geojson')
            ->orderBy('tbl_district.district_name')
            ->get([
                'tbl_district.Id',
                'tbl_district.district_name',
                'tbl_district.urdu_name',
                'tbl_district.district_code',
                'tbl_district.geojson',
            ]);

        $features = [];
        foreach ($districts as $district) {
            $geometry = District::extractValidGeometry($district->geojson);
            if ($geometry === null) {
                continue;
            }

            $mapName = $this->districtMapName((string) $district->district_name);

            $features[] = [
                'type' => 'Feature',
                'id' => (int) $district->Id,
                'properties' => [
                    'id' => (int) $district->Id,
                    'name' => $district->district_name,
                    'name_ur' => $district->urdu_name ?: null,
                    'map_name' => $mapName,
                    'districts' => $mapName,
                    'dist_label' => $district->district_name,
                    'dist_code' => $district->district_code,
                ],
                'geometry' => $geometry,
            ];
        }

        return response()->json([
            'type' => 'FeatureCollection',
            'features' => $features,
        ]);
    }

    private function districtMapName(string $name): string
    {
        $normalized = strtoupper(trim($name));

        return match ($normalized) {
            'D.G. KHAN', 'DG KHAN', 'D G KHAN' => 'DERA GHAZI KHAN',
            'MANDI BAHUDDIN', 'MANDI BAHA-UD-DIN' => 'MANDI BAHAUDDIN',
            'RAHIMYAR KHAN', 'RAHIM YAR KHAN' => 'RAHIM YAR KHAN',
            'TOBA TEK SING', 'T.T. SINGH', 'T.T SINGH' => 'TOBA TEK SINGH',
            'LEIAH' => 'LAYYAH',
            default => $normalized,
        };
    }
}
