<?php

namespace App\Http\Requests\Tasks;

use App\Enums\Priority;
use App\Enums\TaskRecurrence;
use App\Enums\WorkStatus;
use App\Models\Task;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateTaskRequest extends FormRequest
{
    public function authorize(): bool
    {
        /** @var Task $task */
        $task = $this->route('task');

        return $this->user()->can('update', $task);
    }

    public function rules(): array
    {
        return [
            'subject_id' => [
                'nullable',
                'integer',
                Rule::exists('subjects', 'id')->where('user_id', $this->user()->id),
            ],
            'assignment_id' => [
                'nullable',
                'integer',
                Rule::exists('assignments', 'id')->where('user_id', $this->user()->id),
            ],
            'title' => ['required', 'string', 'max:160'],
            'description' => ['nullable', 'string', 'max:2000'],
            'due_date' => ['nullable', 'date'],
            'priority' => ['required', Rule::enum(Priority::class)],
            'status' => ['required', Rule::enum(WorkStatus::class)],
            'recurrence' => ['required', Rule::enum(TaskRecurrence::class)],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->isNotEmpty() || $this->input('status') !== WorkStatus::Completed->value) {
                    return;
                }

                $recurrence = TaskRecurrence::tryFrom((string) $this->input('recurrence'));
                $dueDate = $this->filled('due_date') ? Carbon::parse((string) $this->input('due_date')) : null;

                if ($recurrence !== null && Task::isFutureRecurringDate($recurrence, $dueDate, $this->user()->localNow())) {
                    $validator->errors()->add('status', 'Future recurring tasks cannot be completed before their due date.');
                }
            },
        ];
    }
}
