<?php

namespace Database\Factories;

use App\Enums\Priority;
use App\Enums\TaskRecurrence;
use App\Enums\WorkStatus;
use App\Models\Task;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Task>
 */
class TaskFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'subject_id' => null,
            'title' => fake()->sentence(4),
            'description' => fake()->optional()->sentence(),
            'due_date' => now()->addDay()->toDateString(),
            'priority' => Priority::Medium,
            'status' => WorkStatus::Todo,
            'recurrence' => TaskRecurrence::None,
        ];
    }
}
