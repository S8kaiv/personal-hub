<?php

namespace App\Http\Requests\Assignments;

use App\Enums\Priority;
use App\Enums\WorkStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreAssignmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'subject_id' => [
                'nullable',
                'integer',
                Rule::exists('subjects', 'id')->where('user_id', $this->user()->id),
            ],
            'title' => ['required', 'string', 'max:160'],
            'description' => ['nullable', 'string', 'max:2000'],
            'due_at' => ['nullable', 'date'],
            'priority' => ['required', Rule::enum(Priority::class)],
            'status' => ['sometimes', Rule::enum(WorkStatus::class)],
        ];
    }
}
