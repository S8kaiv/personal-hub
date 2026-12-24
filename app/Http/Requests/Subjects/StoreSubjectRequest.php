<?php

namespace App\Http\Requests\Subjects;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreSubjectRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => [
                'required',
                'string',
                'max:80',
                Rule::unique('subjects', 'name')->where('user_id', $this->user()->id),
            ],

            'color' => ['required', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],

            'weekly_target_minutes' => [
                'nullable',
                'integer',
                'min:'.config('hub.subjects.min_weekly_target_minutes'),
                'max:'.config('hub.subjects.max_weekly_target_minutes'),
            ],
        ];
    }
}
