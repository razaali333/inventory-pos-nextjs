<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class BalanceSheetRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // gate here if needed
    }

    public function rules(): array
    {
        return [
            'report_name' => ['nullable','string','max:100'],
            // UI sends dd-mm-yyyy
            'end_date'    => ['required','date_format:d-m-Y'],
        ];
    }
}
