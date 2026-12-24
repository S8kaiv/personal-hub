<?php

namespace Tests\Feature;

use App\Enums\ExerciseStatus;
use App\Enums\Priority;
use App\Enums\StudySessionStatus;
use App\Enums\WorkStatus;
use App\Models\Assignment;
use App\Models\Exercise;
use App\Models\Note;
use App\Models\StudySession;
use App\Models\Subject;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SubjectTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_access_subjects(): void
    {
        $subject = Subject::factory()->create();

        $this->get(route('subjects.index'))->assertRedirect('/login');
        $this->get(route('subjects.show', $subject))->assertRedirect('/login');
    }

    public function test_user_can_create_update_archive_view_workspace_and_delete_own_subject(): void
    {
        $user = User::factory()->create();

        // Reject weekly target below configured bound
        $this->actingAs($user)
            ->post(route('subjects.store'), [
                'name' => 'Too Small Goal',
                'color' => config('hub.colors')[0],
                'weekly_target_minutes' => 5,
            ])
            ->assertSessionHasErrors('weekly_target_minutes');

        $this->actingAs($user)
            ->post(route('subjects.store'), [
                'name' => 'Algorithms',
                'color' => config('hub.colors')[0],
                'weekly_target_minutes' => 180,
            ])
            ->assertRedirect();

        $subject = Subject::query()->where('user_id', $user->id)->firstOrFail();
        $this->assertSame('Algorithms', $subject->name);
        $this->assertSame(180, $subject->weekly_target_minutes);
        $this->assertFalse($subject->is_archived);

        // Seed linked items across all 5 modules to test aggregates & preventLazyLoading()
        $assignment = Assignment::factory()->for($user)->create([
            'subject_id' => $subject->id,
            'status' => WorkStatus::Todo,
            'due_at' => now()->subHour(),
        ]);
        Task::factory()->for($user)->create(['subject_id' => $subject->id]);
        $note = Note::factory()->for($user)->create(['subject_id' => $subject->id, 'is_pinned' => true]);
        StudySession::factory()->for($user)->create([
            'subject_id' => $subject->id,
            'status' => StudySessionStatus::Completed,
            'duration_minutes' => 60,
            'completed_at' => now(),
        ]);
        Exercise::factory()->for($user)->create([
            'subject_id' => $subject->id,
            'source_note_id' => $note->id,
            'status' => ExerciseStatus::Attempted,
            'score' => 80,
            'attempted_at' => now(),
        ]);

        // Index health cards and unified workspace render without N+1 violations
        $this->actingAs($user)->get(route('subjects.index'))->assertOk();
        $this->actingAs($user)->get(route('subjects.show', $subject))->assertOk();

        // Update name, color, and weekly goal
        $this->actingAs($user)
            ->patch(route('subjects.update', $subject), [
                'name' => 'Data Structures',
                'color' => config('hub.colors')[2],
                'weekly_target_minutes' => 240,
            ])
            ->assertRedirect();

        $this->assertSame('Data Structures', $subject->fresh()->name);
        $this->assertSame(240, $subject->fresh()->weekly_target_minutes);

        // Archive subject -> excluded from active scope, but existing linked assignment stays editable
        $this->actingAs($user)->patch(route('subjects.archive', $subject))->assertRedirect();
        $this->assertTrue($subject->fresh()->is_archived);
        $this->assertSame(0, $user->subjects()->active()->count());

        $this->actingAs($user)
            ->patch(route('assignments.update', $assignment), [
                'subject_id' => $subject->id,
                'title' => 'Archived subject assignment still editable',
                'priority' => Priority::High->value,
                'status' => WorkStatus::InProgress->value,
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $this->actingAs($user)->get(route('subjects.index', ['show_archived' => 1]))->assertOk();

        // Restore subject
        $this->actingAs($user)->patch(route('subjects.archive', $subject))->assertRedirect();
        $this->assertFalse($subject->fresh()->is_archived);

        // Delete redirects cleanly to subjects.index
        $this->actingAs($user)->delete(route('subjects.destroy', $subject))->assertRedirect(route('subjects.index'));
        $this->assertDatabaseMissing('subjects', ['id' => $subject->id]);
    }

    public function test_user_cannot_view_modify_archive_or_delete_another_users_subject(): void
    {
        $owner = User::factory()->create();
        $intruder = User::factory()->create();
        $subject = Subject::factory()->for($owner)->create();

        $this->actingAs($intruder)->get(route('subjects.show', $subject))->assertForbidden();

        $this->actingAs($intruder)
            ->patch(route('subjects.update', $subject), ['name' => 'Hacked', 'color' => config('hub.colors')[4]])
            ->assertForbidden();

        $this->actingAs($intruder)->patch(route('subjects.archive', $subject))->assertForbidden();

        $this->actingAs($intruder)->delete(route('subjects.destroy', $subject))->assertForbidden();

        $this->assertDatabaseHas('subjects', ['id' => $subject->id]);
    }
}
