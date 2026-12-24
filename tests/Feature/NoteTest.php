<?php

namespace Tests\Feature;

use App\Models\Note;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class NoteTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_access_notes(): void
    {
        $this->get(route('notes.index'))->assertRedirect('/login');
    }

    public function test_user_can_crud_pin_filter_and_search_notes_scoped_to_own_account(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();
        $subject = Subject::factory()->for($user)->create();

        // Another user's note matching the search query must never leak via OR clause
        $foreignMatchingNote = Note::factory()->for($otherUser)->create([
            'title' => 'PostgreSQL MVCC Secrets',
            'content' => 'Vacuum internals',
        ]);

        $this->actingAs($user)
            ->post(route('notes.store'), [
                'subject_id' => $subject->id,
                'title' => 'Relational Algebra Notes',
                'summary' => 'Selection filters rows while projection picks columns.',
                'content' => 'Projection, selection, and MVCC isolation levels.',
                'is_pinned' => false,
            ])
            ->assertRedirect();

        $note = Note::query()->where('user_id', $user->id)->firstOrFail();
        $this->assertFalse($note->is_pinned);
        $this->assertSame('Selection filters rows while projection picks columns.', $note->summary);

        // Toggle pin on
        $this->actingAs($user)
            ->patch(route('notes.pin', $note))
            ->assertRedirect();
        $this->assertTrue($note->fresh()->is_pinned);

        // Case-insensitive search across title/content + subject & pinned filters
        $response = $this->actingAs($user)
            ->get(route('notes.index', [
                'search' => 'mvcc',
                'subject_id' => (string) $subject->id,
                'pinned' => '1',
            ]))
            ->assertOk();

        $this->assertStringNotContainsString($foreignMatchingNote->title, $response->getContent());

        // Search also matches Key Takeaway summary
        $this->actingAs($user)
            ->get(route('notes.index', ['search' => 'filters rows']))
            ->assertOk();

        // 1-click "Quiz Me" generates exercises directly from this note and redirects to exercises
        $this->actingAs($user)
            ->post(route('exercises.generate'), ['note_id' => $note->id, 'count' => 2])
            ->assertRedirect(route('exercises.index', ['status' => 'pending', 'subject_id' => (string) $subject->id]))
            ->assertSessionHas('success');

        $this->assertDatabaseHas('exercises', [
            'user_id' => $user->id,
            'source_note_id' => $note->id,
            'subject_id' => $subject->id,
        ]);

        // Update note
        $this->actingAs($user)
            ->patch(route('notes.update', $note), [
                'subject_id' => null,
                'title' => 'Updated Relational Algebra',
                'content' => 'Updated content body.',
                'is_pinned' => false,
            ])
            ->assertRedirect();

        $note->refresh();
        $this->assertSame('Updated Relational Algebra', $note->title);
        $this->assertNull($note->subject_id);
        $this->assertFalse($note->is_pinned);

        // Delete note
        $this->actingAs($user)
            ->delete(route('notes.destroy', $note))
            ->assertRedirect();

        $this->assertDatabaseMissing('notes', ['id' => $note->id]);
    }

    public function test_user_cannot_link_foreign_subject_or_modify_another_users_note(): void
    {
        $owner = User::factory()->create();
        $intruder = User::factory()->create();
        $foreignSubject = Subject::factory()->for($owner)->create();
        $foreignNote = Note::factory()->for($owner)->create();

        $this->actingAs($intruder)
            ->post(route('notes.store'), [
                'subject_id' => $foreignSubject->id,
                'title' => 'Unauthorized subject link',
                'content' => 'Should fail validation.',
            ])
            ->assertSessionHasErrors('subject_id');

        $this->actingAs($intruder)
            ->patch(route('notes.update', $foreignNote), [
                'title' => 'Tampered',
                'content' => 'Tampered body',
            ])
            ->assertForbidden();

        $this->actingAs($intruder)
            ->patch(route('notes.pin', $foreignNote))
            ->assertForbidden();

        $this->actingAs($intruder)
            ->post(route('exercises.generate'), ['note_id' => $foreignNote->id])
            ->assertSessionHasErrors('note_id');

        $this->actingAs($intruder)
            ->delete(route('notes.destroy', $foreignNote))
            ->assertForbidden();
    }
}
