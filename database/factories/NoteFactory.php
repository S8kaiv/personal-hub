<?php

namespace Database\Factories;

use App\Models\Note;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Note>
 */
class NoteFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'subject_id' => null,
            'title' => fake()->sentence(4),
            'summary' => fake()->optional()->sentence(10),
            'content' => fake()->paragraphs(2, true),
            'is_pinned' => false,
        ];
    }
}
