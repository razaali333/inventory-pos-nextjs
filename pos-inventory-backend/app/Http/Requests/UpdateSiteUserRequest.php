<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateSiteUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $id = $this->route('site_user') ?? $this->route('id');

        return [
            'username'      => 'sometimes|string|max:96|unique:siteusers,username,' . $id . ',su_id',
            'email'         => 'sometimes|email|max:240|unique:siteusers,email,' . $id . ',su_id',
            'password'      => 'nullable|string|max:255',
            'firstname'     => 'nullable|string|max:32',
            'lastname'      => 'nullable|string|max:32',
            'telephone'     => 'nullable|string|max:42',
            'mobileNumber'  => 'nullable|string|max:32',
            'city'          => 'nullable|string|max:32',
            'howDidYouHear' => 'nullable|string|max:32',
            'user_type'     => 'sometimes',
            'status'        => 'sometimes',
            'approved'      => 'sometimes',
            'country_id'    => 'nullable|integer',
            'newsletter'    => 'nullable|integer',
            'date_added'    => 'nullable|string',
            'user_right'    => 'nullable|string|max:50',
        ];
    }
}
