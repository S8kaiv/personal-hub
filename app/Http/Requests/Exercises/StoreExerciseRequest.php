<?php

namespace App\Http\Requests\Exercises;

use App\Enums\ExerciseDifficulty;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreExerciseRequest extends FormRequest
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
            'difficulty' => ['required', Rule::enum(ExerciseDifficulty::class)],
            'prompt' => ['required', 'string', 'max:1000'],
            'hint' => ['nullable', 'string', 'max:500'],
            'reference_answer' => ['required', 'string', 'max:4000'],
        ];
    }
}
