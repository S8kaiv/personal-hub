<?php

namespace Tests\Feature;

use App\Enums\ExerciseStatus;
use App\Enums\StudySessionStatus;
use App\Enums\WorkStatus;
use App\Models\Assignment;
use App\Models\Exercise;
use App\Models\StudySession;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StudySessionTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_access_study_sessions(): void
    {
        $this->get(route('study-sessions.index'))->assertRedirect('/login');
    }

    public function test_user_can_crud_study_sessions_and_earn_xp_once_on_completion(): void
    {
        $user = User::factory()->create();
        $subject = Subject::factory()->for($user)->create();

        $this->actingAs($user)
            ->post(route('study-sessions.store'), [
                'subject_id' => $subject->id,
                'title' => 'Dynamic Programming Drill',
                'scheduled_at' => now()->addHours(2)->toDateTimeString(),
                'duration_minutes' => 90,
                'notes' => 'Knapsack and LIS variants',
            ])
            ->assertRedirect();

        $session = StudySession::query()->where('user_id', $user->id)->firstOrFail();
        $this->assertSame(StudySessionStatus::Planned, $session->status);
        $this->assertNull($session->completed_at);

        // Index with filters works without lazy-loading violations
        $this->actingAs($user)
            ->get(route('study-sessions.index', [
                'status' => StudySessionStatus::Planned->value,
                'subject_id' => (string) $subject->id,
                'search' => 'dynamic',
            ]))
            ->assertOk();

        // Complete study session with timer actual_minutes -> awards +30 XP
        $this->actingAs($user)
            ->patch(route('study-sessions.status', $session), [
                'status' => StudySessionStatus::Completed->value,
                'actual_minutes' => 42,
            ])
            ->assertRedirect()
            ->assertSessionHas('xp');

        $this->assertNotNull($session->fresh()->completed_at);
        $this->assertSame(42, $session->fresh()->actual_minutes);
        $this->assertSame(StudySession::xpReward(), $user->fresh()->total_xp);

        // Mark skipped -> clears completed_at, actual_minutes and reverses XP; re-completing restores 1x XP (never 2x)
        $this->actingAs($user)
            ->patch(route('study-sessions.status', $session), [
                'status' => StudySessionStatus::Skipped->value,
            ])
            ->assertRedirect()
            ->assertSessionHas('xp.xp', -StudySession::xpReward());

        $this->assertNull($session->fresh()->completed_at);
        $this->assertNull($session->fresh()->actual_minutes);
        $this->assertSame(0, $user->fresh()->total_xp);

        $this->actingAs($user)
            ->patch(route('study-sessions.status', $session), [
                'status' => StudySessionStatus::Completed->value,
            ])
            ->assertRedirect()
            ->assertSessionHas('xp.xp', StudySession::xpReward());

        $this->assertSame(StudySession::xpReward(), $user->fresh()->total_xp);

        // Update session details
        $this->actingAs($user)
            ->patch(route('study-sessions.update', $session), [
                'subject_id' => $subject->id,
                'title' => 'Updated DP Session',
                'scheduled_at' => now()->addHours(4)->toDateTimeString(),
                'duration_minutes' => 60,
                'status' => StudySessionStatus::Completed->value,
                'notes' => 'Completed all problems',
            ])
            ->assertRedirect();

        $this->assertSame('Updated DP Session', $session->fresh()->title);
        $this->assertSame(60, $session->fresh()->duration_minutes);

        // Delete session
        $this->actingAs($user)
            ->delete(route('study-sessions.destroy', $session))
            ->assertRedirect();

        $this->assertDatabaseMissing('study_sessions', ['id' => $session->id]);
    }

    public function test_duration_bounds_and_foreign_ownership_are_enforced(): void
    {
        $owner = User::factory()->create();
        $intruder = User::factory()->create();
        $foreignSubject = Subject::factory()->for($owner)->create();
        $foreignSession = StudySession::factory()->for($owner)->create();

        // Duration under 15m and foreign subject rejected
        $this->actingAs($intruder)
            ->post(route('study-sessions.store'), [
                'subject_id' => $foreignSubject->id,
                'title' => 'Invalid Session',
                'scheduled_at' => now()->addHour()->toDateTimeString(),
                'duration_minutes' => 5,
            ])
            ->assertSessionHasErrors(['subject_id', 'duration_minutes']);

        // Duration over 480m rejected
        $this->actingAs($intruder)
            ->post(route('study-sessions.store'), [
                'title' => 'Too Long Session',
                'scheduled_at' => now()->addHour()->toDateTimeString(),
                'duration_minutes' => 600,
            ])
            ->assertSessionHasErrors('duration_minutes');

        // Foreign session update, status patch, and delete forbidden
        $this->actingAs($intruder)
            ->patch(route('study-sessions.update', $foreignSession), [
                'title' => 'Hijack',
                'scheduled_at' => now()->addHour()->toDateTimeString(),
                'duration_minutes' => 45,
                'status' => StudySessionStatus::Planned->value,
            ])
            ->assertForbidden();

        $this->actingAs($intruder)
            ->patch(route('study-sessions.status', $foreignSession), [
                'status' => StudySessionStatus::Completed->value,
            ])
            ->assertForbidden();

        $this->actingAs($intruder)
            ->patch(route('study-sessions.reschedule', $foreignSession), [
                'scheduled_at' => now()->addDay()->toDateTimeString(),
            ])
            ->assertForbidden();

        $this->actingAs($intruder)
            ->delete(route('study-sessions.destroy', $foreignSession))
            ->assertForbidden();
    }

    public function test_user_can_reschedule_missed_session_and_receive_adaptive_suggestions(): void
    {
        $user = User::factory()->create();
        $weakSubject = Subject::factory()->for($user)->create(['name' => 'Algorithms']);
        $goalSubject = Subject::factory()->for($user)->create(['name' => 'Databases', 'weekly_target_minutes' => 180]);

        Assignment::factory()->for($user)->create([
            'subject_id' => $goalSubject->id,
            'status' => WorkStatus::Todo,
            'due_at' => now()->addDays(2),
            'estimated_minutes' => 120,
        ]);

        Exercise::factory()->for($user)->create([
            'subject_id' => $weakSubject->id,
            'status' => ExerciseStatus::Attempted,
            'score' => 40,
            'attempted_at' => now(),
        ]);

        $missed = StudySession::factory()->for($user)->create([
            'subject_id' => $weakSubject->id,
            'scheduled_at' => now()->subHours(5),
            'status' => StudySessionStatus::Planned,
        ]);

        // Index builds adaptive suggestions across assignments, weak areas, and weekly goals without N+1
        $this->actingAs($user)->get(route('study-sessions.index'))->assertOk();

        // Reschedule missed session to tomorrow
        $tomorrow = now()->addDay()->setTime(9, 0);
        $this->actingAs($user)
            ->patch(route('study-sessions.reschedule', $missed), [
                'scheduled_at' => $tomorrow->toDateTimeString(),
            ])
            ->assertRedirect();

        $this->assertSame(StudySessionStatus::Planned, $missed->fresh()->status);
        $this->assertSame($tomorrow->toDateString(), $missed->fresh()->scheduled_at->toDateString());
    }
}
