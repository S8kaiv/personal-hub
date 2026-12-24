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

    public function test_completing_recurring_task_awards_xp_once_and_locks_future_occurrence(): void
    {
        $user = User::factory()->create();
        $today = now()->toDateString();

        $this->actingAs($user)
            ->post(route('tasks.store'), [
                'title' => 'Weekly System Review',
                'due_date' => $today,
                'priority' => Priority::Medium->value,
                'recurrence' => TaskRecurrence::Weekly->value,
            ])
            ->assertRedirect();

        $task = Task::query()->where('user_id', $user->id)->firstOrFail();

        $this->actingAs($user)
            ->patch(route('tasks.status', $task), [
                'status' => WorkStatus::Completed->value,
            ])
            ->assertRedirect()
            ->assertSessionHas('xp');

        $this->assertSame(Task::xpReward(), $user->fresh()->total_xp);
        $this->assertSame(2, Task::query()->where('user_id', $user->id)->count());

        $nextTask = Task::query()
            ->where('user_id', $user->id)
            ->where('id', '!=', $task->id)
            ->firstOrFail();

        $this->assertSame(WorkStatus::Todo, $nextTask->status);
        $this->assertSame(now()->addWeek()->toDateString(), $nextTask->due_date->format('Y-m-d'));

        // Spam-completing the newly spawned future weekly task via status OR edit MUST be blocked
        $this->actingAs($user)
            ->patch(route('tasks.status', $nextTask), ['status' => WorkStatus::Completed->value])
            ->assertRedirect()
            ->assertSessionHas('error')
            ->assertSessionMissing('xp');

        $this->actingAs($user)
            ->patch(route('tasks.update', $nextTask), [
                'title' => $nextTask->title,
                'due_date' => $nextTask->due_date->format('Y-m-d'),
                'priority' => Priority::Medium->value,
                'status' => WorkStatus::Completed->value,
                'recurrence' => TaskRecurrence::Weekly->value,
            ])
            ->assertSessionHasErrors('status');

        $this->assertSame(WorkStatus::Todo, $nextTask->fresh()->status);
        $this->assertSame(2, Task::query()->where('user_id', $user->id)->count());
        $this->assertSame(Task::xpReward(), $user->fresh()->total_xp);

        // Unchecking reverses XP, and re-checking restores 1x XP without spawning a 3rd task
        $this->actingAs($user)
            ->patch(route('tasks.status', $task), ['status' => WorkStatus::Todo->value])
            ->assertSessionHas('xp.xp', -Task::xpReward());

        $this->assertSame(0, $user->fresh()->total_xp);

        $this->actingAs($user)
            ->patch(route('tasks.status', $task), ['status' => WorkStatus::Completed->value])
            ->assertSessionHas('xp.xp', Task::xpReward());

        $this->assertSame(2, Task::query()->where('user_id', $user->id)->count());
        $this->assertSame(Task::xpReward(), $user->fresh()->total_xp);
    }

    public function test_backdated_recurring_task_spawns_strictly_in_future_while_one_off_future_task_completes_early(): void
    {
        $user = User::factory()->create();

        // Backdated weekly task from 30 days ago -> next occurrence anchors to today + 1 week (locked)
        $backdated = Task::factory()->for($user)->create([
            'due_date' => now()->subDays(30)->toDateString(),
            'recurrence' => TaskRecurrence::Weekly,
            'status' => WorkStatus::Todo,
        ]);

        $this->actingAs($user)
            ->patch(route('tasks.status', $backdated), ['status' => WorkStatus::Completed->value])
            ->assertRedirect();

        $spawned = Task::query()->where('user_id', $user->id)->where('id', '!=', $backdated->id)->firstOrFail();
        $this->assertSame(now()->addWeek()->toDateString(), $spawned->due_date->format('Y-m-d'));
        $this->assertTrue($spawned->isLockedForCompletion());

        // Non-recurring future task can still be completed early
        $oneOff = Task::factory()->for($user)->create([
            'due_date' => now()->addDays(5)->toDateString(),
            'recurrence' => TaskRecurrence::None,
            'status' => WorkStatus::Todo,
        ]);

        $this->actingAs($user)
            ->patch(route('tasks.status', $oneOff), ['status' => WorkStatus::Completed->value])
            ->assertRedirect()
            ->assertSessionHas('xp');

        $this->assertSame(WorkStatus::Completed, $oneOff->fresh()->status);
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
            ->patch(route('tasks.schedule', $task), ['due_date' => now()->toDateString()])
            ->assertForbidden();

        $this->actingAs($intruder)
            ->delete(route('tasks.destroy', $task))
            ->assertForbidden();
    }

    public function test_user_can_triage_inbox_items_into_today_and_browse_all_views(): void
    {
        $user = User::factory()->create();
        $today = now()->toDateString();

        $inboxItem = Task::factory()->for($user)->create([
            'title' => 'Renew domain name',
            'due_date' => null,
            'recurrence' => TaskRecurrence::None,
            'status' => WorkStatus::Todo,
        ]);

        Task::factory()->for($user)->create([
            'title' => 'Daily reading',
            'due_date' => $today,
            'recurrence' => TaskRecurrence::Daily,
            'status' => WorkStatus::Completed,
            'completed_at' => now(),
        ]);

        // Pull Inbox item into Today in 1 click
        $this->actingAs($user)
            ->patch(route('tasks.schedule', $inboxItem), ['due_date' => $today])
            ->assertRedirect();
        $this->assertSame($today, $inboxItem->fresh()->due_date->format('Y-m-d'));

        // Defer back to Inbox
        $this->actingAs($user)
            ->patch(route('tasks.schedule', $inboxItem), ['due_date' => null])
            ->assertRedirect();
        $this->assertNull($inboxItem->fresh()->due_date);

        // All 4 lane tabs render cleanly with consistency aggregation
        foreach (['today', 'habits', 'inbox', 'completed'] as $view) {
            $this->actingAs($user)->get(route('tasks.index', ['view' => $view]))->assertOk();
        }
    }
}
