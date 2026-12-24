<?php

namespace App\Http\Requests\StudySessions;

use App\Enums\StudySessionStatus;
use App\Models\StudySession;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateStudySessionRequest extends FormRequest
{
    public function authorize(): bool
    {
        $studySession = $this->route('study_session');

        return $studySession instanceof StudySession && $this->user()->can('update', $studySession);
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
            'scheduled_at' => ['required', 'date'],
            'duration_minutes' => [
                'required',
                'integer',
                'min:'.config('hub.study_session.min_minutes'),
                'max:'.config('hub.study_session.max_minutes'),
            ],
            'status' => ['required', Rule::enum(StudySessionStatus::class)],
            'notes' => ['nullable', 'string', 'max:2000'],
        ];
    }
}
