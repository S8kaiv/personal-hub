<?php

namespace Tests\Feature;

use App\Enums\Priority;
use App\Enums\WorkStatus;
use App\Models\Assignment;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AssignmentTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_crud_assignments_and_earn_xp_once_on_completion(): void
    {
        $user = User::factory()->create();
        $subject = Subject::factory()->for($user)->create();

        $this->actingAs($user)
            ->post(route('assignments.store'), [
                'subject_id' => $subject->id,
                'title' => 'Build B-Tree Index',
                'description' => 'Database systems lab',
                'due_at' => now()->addDays(2)->toDateTimeString(),
                'priority' => Priority::High->value,
            ])
            ->assertRedirect();

        $assignment = Assignment::query()->where('user_id', $user->id)->firstOrFail();
        $this->assertSame(WorkStatus::Todo, $assignment->status);

        // Complete assignment -> awards +50 XP
        $this->actingAs($user)
            ->patch(route('assignments.status', $assignment), [
                'status' => WorkStatus::Completed->value,
            ])
            ->assertRedirect()
            ->assertSessionHas('xp');

        $this->assertNotNull($assignment->fresh()->completed_at);
        $this->assertSame(Assignment::XP_REWARD, $user->fresh()->total_xp);

        // Uncheck back to todo and re-complete -> must NOT double-award XP
        $this->actingAs($user)
            ->patch(route('assignments.status', $assignment), ['status' => WorkStatus::Todo->value])
            ->assertRedirect();

        $this->assertNull($assignment->fresh()->completed_at);

        $this->actingAs($user)
            ->patch(route('assignments.status', $assignment), ['status' => WorkStatus::Completed->value])
            ->assertRedirect()
            ->assertSessionMissing('xp');

        $this->assertSame(Assignment::XP_REWARD, $user->fresh()->total_xp);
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
