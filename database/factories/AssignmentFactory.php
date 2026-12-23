<?php

namespace Database\Factories;

use App\Enums\Priority;
use App\Enums\WorkStatus;
use App\Models\Assignment;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Assignment>
 */
class AssignmentFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'subject_id' => null,
            'title' => fake()->sentence(4),
            'description' => fake()->optional()->paragraph(),
            'due_at' => now()->addDays(3),
            'priority' => Priority::Medium,
            'status' => WorkStatus::Todo,
        ];
    }
}
