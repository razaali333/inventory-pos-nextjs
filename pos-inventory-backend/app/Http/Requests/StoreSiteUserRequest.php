<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreSiteUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // apply auth here if needed
    }

    public function rules(): array
    {
        return [
            'username'      => 'required|string|max:96|unique:siteusers,username',
            'email'         => 'required|email|max:240|unique:siteusers,email',
            'password'      => 'nullable|string|max:255',
            'firstname'     => 'nullable|string|max:32',
            'lastname'      => 'nullable|string|max:32',
            'telephone'     => 'nullable|string|max:42',
            'mobileNumber'  => 'nullable|string|max:32',
            'city'          => 'nullable|string|max:32',
            'howDidYouHear' => 'nullable|string|max:32',
            'user_type'     => 'nullable',          // numeric or label; mapped in controller
            'status'        => 'nullable',          // 1/0 or enabled/disabled
            'approved'      => 'nullable',          // 1/0 or yes/no
            'country_id'    => 'nullable|integer',
            'newsletter'    => 'nullable|integer',
            'date_added'    => 'nullable|string',   // parsed into datetime
            'user_right'    => 'nullable|string|max:50',
        ];
    }
}
