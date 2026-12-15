<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateSchemePhaseRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $phaseId = $this->route('phase')?->id ?? $this->route('phase');

        return [
            'name' => ['required', 'string', 'max:150', Rule::unique('scheme_phases', 'name')->ignore($phaseId)],
            'name_ur' => ['nullable', 'string', 'max:150'],
            'year' => ['required', 'integer', 'min:2020', 'max:2100'],
            'description' => ['nullable', 'string', 'max:1000'],
            'description_ur' => ['nullable', 'string', 'max:1000'],
            'is_active' => ['sometimes', 'boolean'],
            'start_date' => ['nullable', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
        ];
    }
}
