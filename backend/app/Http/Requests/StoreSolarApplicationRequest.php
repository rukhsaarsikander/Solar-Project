<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreSolarApplicationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('bill_reference_number')) {
            $this->merge([
                'bill_reference_number' => preg_replace('/\s+/', '', trim((string) $this->input('bill_reference_number'))),
            ]);
        }
    }

    public function rules(): array
    {
        return [
            'phase_id' => ['required', 'integer', 'exists:scheme_phases,id'],
            'bill_reference_number' => ['required', 'string', 'min:6', 'max:32'],
            'undertaking_accepted' => ['required', 'accepted'],
            'wapda_division_id' => ['nullable','required_with:feeder_id','integer','exists:wapda_divisions,id'],
            'wapda_sub_division_id' => ['nullable','required_with:feeder_id','integer','exists:wapda_sub_divisions,id'],
            'feeder_id' => ['nullable','integer','exists:feeders,id'],
        ];
    }

    public function messages(): array
    {
        return [
            'undertaking_accepted.accepted' => 'You must accept the applicant undertaking before submitting your application.',
        ];
    }
}
