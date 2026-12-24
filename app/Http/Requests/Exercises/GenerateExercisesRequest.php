<?php

namespace App\Http\Requests\Exercises;

use App\Enums\ExerciseDifficulty;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class GenerateExercisesRequest extends FormRequest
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
            'note_id' => [
                'nullable',
                'integer',
                Rule::exists('notes', 'id')->where('user_id', $this->user()->id),
            ],
            'difficulty' => ['nullable', Rule::enum(ExerciseDifficulty::class)],
            'count' => [
                'sometimes',
                'integer',
                'min:1',
                'max:'.config('hub.exercises.max_batch_size'),
            ],
        ];
    }
}
