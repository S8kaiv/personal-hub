<?php

namespace Tests\Feature;

use App\Models\Subject;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SubjectTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_access_subjects(): void
    {
        $this->get(route('subjects.index'))->assertRedirect('/login');
    }

    public function test_user_can_create_update_and_delete_own_subject(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->post(route('subjects.store'), ['name' => 'Algorithms', 'color' => '#6366f1'])->assertRedirect();

        $subject = Subject::query()->where('user_id', $user->id)->firstOrFail();

        $this->assertSame('Algorithms', $subject->name);

        $this->actingAs($user)->patch(route('subjects.update', $subject), ['name' => 'Data Structures', 'color' => '#10b981'])->assertRedirect();

        $this->assertSame('Data Structures', $subject->fresh()->name);

        $this->actingAs($user)->delete(route('subjects.destroy', $subject))->assertRedirect();

        $this->assertDatabaseMissing('subjects', ['id' => $subject->id]);
    }

    public function test_user_cannot_modify_or_delete_another_users_subject(): void
    {
        $owner = User::factory()->create();
        $intruder = User::factory()->create();
        $subject = Subject::factory()->for($owner)->create();

        $this->actingAs($intruder)->patch(route('subjects.update', $subject), ['name' => 'Hacked', 'color' => '#ef4444'])->assertForbidden();

        $this->actingAs($intruder)->delete(route('subjects.destroy', $subject))->assertForbidden();

        $this->assertDatabaseHas('subjects', ['id' => $subject->id]);
    }
}
