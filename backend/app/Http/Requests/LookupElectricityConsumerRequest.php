<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class LookupElectricityConsumerRequest extends FormRequest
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
            'bill_reference_number' => ['required', 'string', 'min:6', 'max:32'],
        ];
    }
}
