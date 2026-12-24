<?php

namespace App\Http\Requests\Subjects;

use App\Models\Subject;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateSubjectRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        /** @var Subject $subject */
        $subject = $this->route('subject');

        return $this->user()->can('update', $subject);
    }

    public function rules(): array
    {
        /** @var Subject $subject */
        $subject = $this->route('subject');

        return [
            'name' => [
                'required',
                'string',
                'max:80',
                Rule::unique('subjects', 'name')->where('user_id', $this->user()->id)->ignore($subject->id),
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
