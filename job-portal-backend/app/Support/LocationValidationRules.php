<?php

namespace App\Support;

use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class LocationValidationRules
{
    /**
     * Shared validation rules for country and cascading Pakistan location fields.
     */
    public static function rules(Request $request, bool $countryRequired = true): array
    {
        $countryRule = $countryRequired ? ['required', 'string', 'max:100'] : ['nullable', 'string', 'max:100'];

        return [
            'country' => $countryRule,
            'current_address' => ['nullable', 'string', 'max:2000'],
            'permanent_address' => ['nullable', 'string', 'max:2000'],
            'province_id' => [
                'required_if:country,Pakistan',
                'nullable',
                'integer',
                Rule::exists('tbl_province', 'id')->where('status', 'Y'),
            ],
            'division_id' => [
                'required_if:country,Pakistan',
                'nullable',
                'integer',
                Rule::exists('tbl_division', 'id')
                    ->where(fn ($query) => $query
                        ->where('province_id', $request->input('province_id'))
                        ->where('status', 'Y')),
            ],
            'district_id' => [
                'required_if:country,Pakistan',
                'nullable',
                'integer',
                Rule::exists('tbl_district', 'Id')
                    ->where(fn ($query) => $query
                        ->where('division_id', $request->input('division_id'))
                        ->where('active', 'Y')),
            ],
            'tehsil_id' => [
                'required_if:country,Pakistan',
                'nullable',
                'integer',
                Rule::exists('tbl_tehsil', 'id')
                    ->where(fn ($query) => $query
                        ->where('district_id', $request->input('district_id'))
                        ->where('active', 'Y')),
            ],
        ];
    }

    /**
     * Clear Pakistani subdivision IDs when another country is selected.
     */
    public static function normalizeLocationFields(array $data): array
    {
        if (($data['country'] ?? null) !== 'Pakistan') {
            $data['province_id'] = null;
            $data['division_id'] = null;
            $data['district_id'] = null;
            $data['tehsil_id'] = null;
        }

        return $data;
    }
}
