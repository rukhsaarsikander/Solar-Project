<?php

namespace App\Http\Controllers;

use App\Models\Province;
use App\Models\Division;
use App\Models\District;
use App\Models\Tehsil;
use Illuminate\Http\Request;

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
}
