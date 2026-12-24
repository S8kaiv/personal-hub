<?php

namespace App\Http\Requests\Exercises;

use App\Models\Exercise;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class AttemptExerciseRequest extends FormRequest
{
    public function authorize(): bool
    {
        $exercise = $this->route('exercise');

        return $exercise instanceof Exercise && $this->user()->can('update', $exercise);
    }

    public function rules(): array
    {
        return [
            'user_answer' => ['nullable', 'required_without:self_rating', 'string', 'max:4000'],
            'self_rating' => [
                'nullable',
                'required_without:user_answer',
                'string',
                Rule::in(array_keys(config('hub.exercises.self_ratings', []))),
            ],
        ];
    }
}
