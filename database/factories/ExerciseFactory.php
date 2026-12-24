<?php

namespace Database\Factories;

use App\Enums\ExerciseDifficulty;
use App\Enums\ExerciseStatus;
use App\Models\Exercise;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Exercise>
 */
class ExerciseFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'subject_id' => null,
            'source_note_id' => null,
            'difficulty' => ExerciseDifficulty::Medium,
            'status' => ExerciseStatus::Pending,
            'prompt' => 'Explain MVCC snapshot isolation in PostgreSQL.',
            'hint' => 'Focus on tuple visibility and non-blocking reads.',
            'reference_answer' => 'MVCC gives each transaction a consistent snapshot using tuple xmin and xmax versions so readers never block writers.',
            'user_answer' => null,
            'score' => null,
            'attempted_at' => null,
        ];
    }
}
