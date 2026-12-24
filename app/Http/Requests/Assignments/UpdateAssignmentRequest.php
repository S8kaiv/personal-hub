<?php

namespace App\Http\Requests\Assignments;

use App\Enums\Priority;
use App\Enums\WorkStatus;
use App\Models\Assignment;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateAssignmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        /** @var Assignment $assignment */
        $assignment = $this->route('assignment');

        return $this->user()->can('update', $assignment);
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
            'estimated_minutes' => [
                'nullable',
                'integer',
                'min:'.config('hub.assignments.min_estimated_minutes'),
                'max:'.config('hub.assignments.max_estimated_minutes'),
            ],
            'priority' => ['required', Rule::enum(Priority::class)],
            'status' => ['required', Rule::enum(WorkStatus::class)],
        ];
    }
}
