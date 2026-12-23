<?php

namespace Tests\Feature;

use App\Enums\Priority;
use App\Enums\TaskRecurrence;
use App\Enums\WorkStatus;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TaskTest extends TestCase
{
    use RefreshDatabase;

    public function test_completing_recurring_task_awards_xp_and_spawns_next_occurrence_once(): void
    {
        $user = User::factory()->create();
        $dueDate = '2026-12-24';

        $this->actingAs($user)
            ->post(route('tasks.store'), [
                'title' => 'Daily LeetCode Problem',
                'due_date' => $dueDate,
                'priority' => Priority::Medium->value,
                'recurrence' => TaskRecurrence::Daily->value,
            ])
            ->assertRedirect();

        $task = Task::query()->where('user_id', $user->id)->firstOrFail();

        $this->actingAs($user)
            ->patch(route('tasks.status', $task), [
                'status' => WorkStatus::Completed->value,
            ])
            ->assertRedirect()
            ->assertSessionHas('xp');

        $this->assertSame(Task::XP_REWARD, $user->fresh()->total_xp);
        $this->assertSame(2, Task::query()->where('user_id', $user->id)->count());

        $nextTask = Task::query()
            ->where('user_id', $user->id)
            ->where('id', '!=', $task->id)
            ->firstOrFail();

        $this->assertSame(WorkStatus::Todo, $nextTask->status);
        $this->assertSame('2026-12-25', $nextTask->due_date->format('Y-m-d'));

        // Re-toggling the original completed task must NOT spawn a 3rd task
        $this->actingAs($user)
            ->patch(route('tasks.status', $task), ['status' => WorkStatus::Todo->value]);
        $this->actingAs($user)
            ->patch(route('tasks.status', $task), ['status' => WorkStatus::Completed->value]);

        $this->assertSame(2, Task::query()->where('user_id', $user->id)->count());
        $this->assertSame(Task::XP_REWARD, $user->fresh()->total_xp);
    }

    public function test_user_cannot_modify_or_delete_another_users_task(): void
    {
        $owner = User::factory()->create();
        $intruder = User::factory()->create();
        $task = Task::factory()->for($owner)->create();

        $this->actingAs($intruder)
            ->patch(route('tasks.status', $task), ['status' => WorkStatus::Completed->value])
            ->assertForbidden();

        $this->actingAs($intruder)
            ->delete(route('tasks.destroy', $task))
            ->assertForbidden();
    }
}
