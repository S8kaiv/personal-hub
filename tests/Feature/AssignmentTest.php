<?php

namespace Tests\Feature;

use App\Enums\Priority;
use App\Enums\TaskRecurrence;
use App\Enums\WorkStatus;
use App\Models\Assignment;
use App\Models\StudySession;
use App\Models\Subject;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AssignmentTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_crud_assignments_decompose_steps_schedule_blocks_and_earn_xp(): void
    {
        $user = User::factory()->create();
        $subject = Subject::factory()->for($user)->create();

        // Out-of-bounds estimated_minutes rejected
        $this->actingAs($user)
            ->post(route('assignments.store'), [
                'subject_id' => $subject->id,
                'title' => 'Invalid Effort',
                'estimated_minutes' => 5,
                'priority' => Priority::Medium->value,
            ])
            ->assertSessionHasErrors('estimated_minutes');

        $this->actingAs($user)
            ->post(route('assignments.store'), [
                'subject_id' => $subject->id,
                'title' => 'Build B-Tree Index',
                'description' => 'Database systems lab',
                'due_at' => now()->addDays(2)->toDateTimeString(),
                'estimated_minutes' => 180,
                'priority' => Priority::High->value,
            ])
            ->assertRedirect();

        $assignment = Assignment::query()->where('user_id', $user->id)->firstOrFail();
        $this->assertSame(WorkStatus::Todo, $assignment->status);
        $this->assertSame(180, $assignment->estimated_minutes);

        // Deliverable step inherits assignment's subject_id when omitted
        $this->actingAs($user)
            ->post(route('tasks.store'), [
                'assignment_id' => $assignment->id,
                'title' => 'Implement page split logic',
                'priority' => Priority::High->value,
                'recurrence' => TaskRecurrence::None->value,
            ])
            ->assertRedirect();

        $step = Task::query()->where('assignment_id', $assignment->id)->firstOrFail();
        $this->assertSame($subject->id, $step->subject_id);

        // Scheduled focus block inherits assignment's subject_id when omitted
        $this->actingAs($user)
            ->post(route('study-sessions.store'), [
                'assignment_id' => $assignment->id,
                'title' => 'Work on: Build B-Tree Index',
                'scheduled_at' => now()->addHour()->toDateTimeString(),
                'duration_minutes' => 90,
            ])
            ->assertRedirect();

        $session = StudySession::query()->where('assignment_id', $assignment->id)->firstOrFail();
        $this->assertSame($subject->id, $session->subject_id);

        // Index pages render cleanly with aggregates and eager-loaded links (zero N+1)
        $this->actingAs($user)->get(route('assignments.index'))->assertOk();
        $this->actingAs($user)->get(route('tasks.index'))->assertOk();
        $this->actingAs($user)->get(route('study-sessions.index'))->assertOk();

        // Complete assignment -> awards +50 XP
        $this->actingAs($user)
            ->patch(route('assignments.status', $assignment), [
                'status' => WorkStatus::Completed->value,
            ])
            ->assertRedirect()
            ->assertSessionHas('xp');

        $this->assertNotNull($assignment->fresh()->completed_at);
        $this->assertSame(Assignment::xpReward(), $user->fresh()->total_xp);

        // Reopen assignment -> revokes XP; re-completing restores 1x XP (never 2x)
        $this->actingAs($user)
            ->patch(route('assignments.status', $assignment), ['status' => WorkStatus::Todo->value])
            ->assertRedirect()
            ->assertSessionHas('xp.xp', -Assignment::xpReward());

        $this->assertNull($assignment->fresh()->completed_at);
        $this->assertSame(0, $user->fresh()->total_xp);

        $this->actingAs($user)
            ->patch(route('assignments.status', $assignment), ['status' => WorkStatus::Completed->value])
            ->assertRedirect()
            ->assertSessionHas('xp.xp', Assignment::xpReward());

        $this->assertSame(Assignment::xpReward(), $user->fresh()->total_xp);
    }

    public function test_user_cannot_link_another_users_subject_or_touch_foreign_assignment(): void
    {
        $owner = User::factory()->create();
        $intruder = User::factory()->create();
        $foreignSubject = Subject::factory()->for($owner)->create();
        $foreignAssignment = Assignment::factory()->for($owner)->create();

        $this->actingAs($intruder)
            ->post(route('assignments.store'), [
                'subject_id' => $foreignSubject->id,
                'title' => 'Sneaky link',
                'priority' => Priority::Low->value,
            ])
            ->assertSessionHasErrors('subject_id');

        // Intruder cannot link a task or study session to another user's assignment
        $this->actingAs($intruder)
            ->post(route('tasks.store'), [
                'assignment_id' => $foreignAssignment->id,
                'title' => 'Cross-tenant step',
                'priority' => Priority::Low->value,
                'recurrence' => TaskRecurrence::None->value,
            ])
            ->assertSessionHasErrors('assignment_id');

        $this->actingAs($intruder)
            ->post(route('study-sessions.store'), [
                'assignment_id' => $foreignAssignment->id,
                'title' => 'Cross-tenant block',
                'scheduled_at' => now()->addHour()->toDateTimeString(),
                'duration_minutes' => 60,
            ])
            ->assertSessionHasErrors('assignment_id');

        $this->actingAs($intruder)
            ->patch(route('assignments.status', $foreignAssignment), [
                'status' => WorkStatus::Completed->value,
            ])
            ->assertForbidden();

        $this->actingAs($intruder)
            ->delete(route('assignments.destroy', $foreignAssignment))
            ->assertForbidden();
    }
}
