<?php

namespace Tests\Feature;

use App\Enums\StudySessionStatus;
use App\Enums\WorkStatus;
use App\Models\Assignment;
use App\Models\Note;
use App\Models\StudySession;
use App\Models\Subject;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_are_redirected_to_the_login_page(): void
    {
        $this->get('/dashboard')->assertRedirect('/login');
    }

    public function test_authenticated_users_can_visit_the_dashboard_with_focus_widgets(): void
    {
        $user = User::factory()->create();
        $subject = Subject::factory()->for($user)->create();

        Assignment::factory()->for($user)->create([
            'subject_id' => $subject->id,
            'status' => WorkStatus::Todo,
        ]);
        Assignment::factory()->for($user)->create([
            'status' => WorkStatus::Completed,
        ]);

        Task::factory()->for($user)->create([
            'subject_id' => $subject->id,
            'status' => WorkStatus::InProgress,
        ]);
        Task::factory()->for($user)->create([
            'status' => WorkStatus::Completed,
        ]);

        Note::factory()->for($user)->create([
            'subject_id' => $subject->id,
            'is_pinned' => true,
        ]);

        StudySession::factory()->for($user)->create([
            'subject_id' => $subject->id,
            'status' => StudySessionStatus::Planned,
        ]);
        StudySession::factory()->for($user)->create([
            'status' => StudySessionStatus::Completed,
        ]);

        $this->actingAs($user)
            ->get('/dashboard')
            ->assertOk();
    }
}
