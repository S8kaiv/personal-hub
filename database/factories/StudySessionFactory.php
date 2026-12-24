<?php

namespace Database\Factories;

use App\Enums\StudySessionStatus;
use App\Models\StudySession;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<StudySession>
 */
class StudySessionFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'subject_id' => null,
            'title' => fake()->sentence(4),
            'scheduled_at' => now()->addHours(3),
            'duration_minutes' => 60,
            'status' => StudySessionStatus::Planned,
            'notes' => fake()->optional()->sentence(),
        ];
    }
}
