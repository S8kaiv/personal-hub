<?php

namespace Tests\Feature;

use App\Enums\ExerciseDifficulty;
use App\Enums\ExerciseStatus;
use App\Models\Assignment;
use App\Models\Exercise;
use App\Models\Note;
use App\Models\Subject;
use App\Models\User;
use App\Services\Learning\ExerciseGeneratorService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ExerciseTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_access_exercises(): void
    {
        $this->get(route('exercises.index'))->assertRedirect('/login');
    }

    public function test_adaptive_generator_uses_user_notes_tracks_weak_areas_and_awards_xp_once(): void
    {
        $user = User::factory()->create();
        $weakSubject = Subject::factory()->for($user)->create(['name' => 'Operating Systems']);
        $strongSubject = Subject::factory()->for($user)->create(['name' => 'Networking']);

        Note::factory()->for($user)->create([
            'subject_id' => $weakSubject->id,
            'title' => 'Virtual Memory & Paging',
            'content' => "- Page Fault: Trap raised by hardware when a process accesses a virtual page not currently mapped in physical RAM.\n- TLB Cache: Hardware associative cache storing recent virtual-to-physical page translations.",
        ]);

        // Seed a high-scoring exercise on strongSubject so weakSubject is prioritized
        Exercise::factory()->for($user)->create([
            'subject_id' => $strongSubject->id,
            'status' => ExerciseStatus::Attempted,
            'score' => 95,
            'attempted_at' => now(),
        ]);

        // Auto-generate exercises -> targets unpracticed/weak subject at Easy baseline difficulty
        $this->actingAs($user)
            ->post(route('exercises.generate'), ['count' => 2])
            ->assertRedirect()
            ->assertSessionHas('success');

        $generated = Exercise::query()
            ->where('user_id', $user->id)
            ->where('subject_id', $weakSubject->id)
            ->firstOrFail();

        $this->assertSame(ExerciseDifficulty::Easy, $generated->difficulty);

        // Mental flip-card attempt with self_rating only (user_answer nullable) awards XP once
        $this->actingAs($user)
            ->patch(route('exercises.attempt', $generated), [
                'user_answer' => null,
                'self_rating' => 'needs_review',
            ])
            ->assertRedirect()
            ->assertSessionHas('xp');

        $expectedXp = $generated->xpReward();
        $this->assertSame($expectedXp, $user->fresh()->total_xp);
        $this->assertNull($generated->fresh()->user_answer);
        $this->assertSame(config('hub.exercises.self_ratings.needs_review'), $generated->fresh()->score);

        $insights = app(ExerciseGeneratorService::class)->subjectInsights($user);
        $weakInsight = $insights->firstWhere('subject_id', $weakSubject->id);
        $strongInsight = $insights->firstWhere('subject_id', $strongSubject->id);

        $this->assertTrue($weakInsight['is_weak_area']);
        $this->assertSame(ExerciseDifficulty::Easy->value, $weakInsight['recommended_difficulty']);
        $this->assertFalse($strongInsight['is_weak_area']);
        $this->assertSame(ExerciseDifficulty::Hard->value, $strongInsight['recommended_difficulty']);

        // Re-rating the same exercise updates score without double-awarding XP
        $this->actingAs($user)
            ->patch(route('exercises.attempt', $generated), [
                'user_answer' => 'Hardware trap when virtual page is not mapped in physical RAM',
                'self_rating' => 'mastered',
            ])
            ->assertRedirect()
            ->assertSessionMissing('xp');

        $this->assertSame($expectedXp, $user->fresh()->total_xp);
        $this->assertSame(config('hub.exercises.self_ratings.mastered'), $generated->fresh()->score);

        // Index renders cleanly with eager-loaded subject and sourceNote
        $this->actingAs($user)->get(route('exercises.index'))->assertOk();
    }

    public function test_generator_skips_assignments_recycles_reviewed_cards_without_duplicating_or_farming_xp(): void
    {
        $user = User::factory()->create();
        $subject = Subject::factory()->for($user)->create(['name' => 'Biology']);

        // Assignment homework instructions must NOT be turned into flashcards
        Assignment::factory()->for($user)->create([
            'subject_id' => $subject->id,
            'title' => 'Lab Report Submission',
            'description' => 'Upload your APA formatted PDF report to Canvas before Friday midnight.',
        ]);

        $this->actingAs($user)
            ->post(route('exercises.generate'), ['subject_id' => $subject->id, 'count' => 2])
            ->assertRedirect()
            ->assertSessionHas('error');

        $this->assertSame(0, Exercise::query()->where('user_id', $user->id)->count());

        // Add a single-concept note, generate 1 card, and answer it
        $note = Note::factory()->for($user)->create([
            'subject_id' => $subject->id,
            'title' => 'Cell Energy',
            'summary' => null,
            'content' => '- Mitochondria: Organelle that produces ATP energy through cellular respiration.',
        ]);

        $this->actingAs($user)
            ->post(route('exercises.generate'), ['note_id' => $note->id, 'count' => 3])
            ->assertRedirect()
            ->assertSessionHas('success');

        $card = Exercise::query()->where('user_id', $user->id)->firstOrFail();
        $this->assertSame(1, Exercise::query()->where('user_id', $user->id)->count());

        $this->actingAs($user)
            ->patch(route('exercises.attempt', $card), ['self_rating' => 'needs_review'])
            ->assertRedirect()
            ->assertSessionHas('xp');

        $xpAfterFirst = $user->fresh()->total_xp;
        $this->assertSame(ExerciseStatus::Attempted, $card->fresh()->status);

        // Regenerating recycles the existing card instead of inserting a duplicate row
        $this->actingAs($user)
            ->post(route('exercises.generate'), ['note_id' => $note->id, 'count' => 3])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertSame(1, Exercise::query()->where('user_id', $user->id)->count());
        $this->assertSame(ExerciseStatus::Pending, $card->fresh()->status);

        // Answering the recycled card improves score without farming extra XP
        $this->actingAs($user)
            ->patch(route('exercises.attempt', $card), ['self_rating' => 'mastered'])
            ->assertRedirect()
            ->assertSessionMissing('xp');

        $this->assertSame($xpAfterFirst, $user->fresh()->total_xp);
        $this->assertSame(config('hub.exercises.self_ratings.mastered'), $card->fresh()->score);

        // Manual requeue moves card back to pending
        $this->actingAs($user)
            ->patch(route('exercises.requeue', $card))
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertSame(ExerciseStatus::Pending, $card->fresh()->status);

        // Empty attempt (no user_answer and no self_rating) is rejected
        $this->actingAs($user)
            ->patch(route('exercises.attempt', $card), [])
            ->assertSessionHasErrors(['user_answer', 'self_rating']);
    }

    public function test_user_cannot_touch_another_users_exercises_or_subjects(): void
    {
        $owner = User::factory()->create();
        $intruder = User::factory()->create();
        $foreignSubject = Subject::factory()->for($owner)->create();
        $foreignExercise = Exercise::factory()->for($owner)->create();

        $this->actingAs($intruder)
            ->post(route('exercises.store'), [
                'subject_id' => $foreignSubject->id,
                'difficulty' => ExerciseDifficulty::Medium->value,
                'prompt' => 'Test',
                'reference_answer' => 'Answer',
            ])
            ->assertSessionHasErrors('subject_id');

        $this->actingAs($intruder)
            ->patch(route('exercises.attempt', $foreignExercise), [
                'user_answer' => 'Hijack attempt',
            ])
            ->assertForbidden();

        $this->actingAs($intruder)
            ->patch(route('exercises.requeue', $foreignExercise))
            ->assertForbidden();

        $this->actingAs($intruder)
            ->delete(route('exercises.destroy', $foreignExercise))
            ->assertForbidden();
    }
}
