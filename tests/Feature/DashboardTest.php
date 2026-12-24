<?php

namespace Tests\Feature;

use App\Enums\ExerciseStatus;
use App\Enums\FinanceAccountKind;
use App\Enums\FinanceType;
use App\Enums\StudySessionStatus;
use App\Enums\TaskRecurrence;
use App\Enums\WorkStatus;
use App\Models\Assignment;
use App\Models\Exercise;
use App\Models\FinanceAccount;
use App\Models\FinanceCategory;
use App\Models\FinanceTransaction;
use App\Models\Note;
use App\Models\StudySession;
use App\Models\Subject;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_are_redirected_to_the_login_page(): void
    {
        $this->get('/dashboard')->assertRedirect('/login');
    }

    public function test_new_user_receives_warm_path_onboarding_state(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('dashboard', false)
                ->where('isNewUser', true)
                ->where('earnedXpToday', 0)
                ->where('financeSnapshot.accounts_count', 0)
                ->where('practiceSnapshot.pending_count', 0)
            );
    }

    public function test_authenticated_dashboard_filters_out_future_tasks_and_surfaces_practice_and_finance_snapshots(): void
    {
        $user = User::factory()->create();
        $subject = Subject::factory()->for($user)->create(['name' => 'Physics']);

        Assignment::factory()->for($user)->create([
            'subject_id' => $subject->id,
            'status' => WorkStatus::Todo,
        ]);

        $todayTask = Task::factory()->for($user)->create([
            'subject_id' => $subject->id,
            'title' => 'Due Today Habit',
            'due_date' => now()->toDateString(),
            'recurrence' => TaskRecurrence::Daily,
            'status' => WorkStatus::Todo,
        ]);

        // Future locked recurring task MUST be excluded from Today's Dashboard checklist
        Task::factory()->for($user)->create([
            'subject_id' => $subject->id,
            'title' => 'Locked Next Week Habit',
            'due_date' => now()->addWeek()->toDateString(),
            'recurrence' => TaskRecurrence::Weekly,
            'status' => WorkStatus::Todo,
        ]);

        Note::factory()->for($user)->create([
            'subject_id' => $subject->id,
            'is_pinned' => true,
        ]);

        StudySession::factory()->for($user)->create([
            'subject_id' => $subject->id,
            'status' => StudySessionStatus::Planned,
        ]);

        // Practice snapshot: 1 pending flashcard + 1 weak attempted score on Physics
        Exercise::factory()->for($user)->create([
            'subject_id' => $subject->id,
            'status' => ExerciseStatus::Pending,
        ]);
        Exercise::factory()->for($user)->create([
            'subject_id' => $subject->id,
            'status' => ExerciseStatus::Attempted,
            'score' => 40,
            'attempted_at' => now(),
        ]);

        // Finance snapshot: wallet initial 1000 - expense 250 = 750 live balance, 500 budget -> 250 left
        $wallet = FinanceAccount::factory()->for($user)->create([
            'name' => 'GCash',
            'kind' => FinanceAccountKind::Ewallet,
            'initial_balance_cents' => 100_000,
        ]);
        $food = FinanceCategory::factory()->for($user)->create([
            'name' => 'Food',
            'type' => FinanceType::Expense,
            'monthly_budget_cents' => 50_000,
        ]);
        FinanceTransaction::factory()->for($user)->create([
            'finance_account_id' => $wallet->id,
            'finance_category_id' => $food->id,
            'type' => FinanceType::Expense,
            'amount_cents' => 25_000,
            'occurred_on' => now()->toDateString(),
        ]);

        // Complete today's task first so earnedXpToday > 0 (streak secured today)
        $this->actingAs($user)
            ->patch(route('tasks.status', $todayTask), ['status' => WorkStatus::Completed->value])
            ->assertRedirect();

        $this->actingAs($user)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('dashboard', false)
                ->where('isNewUser', false)
                ->where('earnedXpToday', config('hub.xp.task'))
                ->has('activeTasks', 0)
                ->where('practiceSnapshot.pending_count', 1)
                ->where('practiceSnapshot.weak_subject.id', $subject->id)
                ->where('financeSnapshot.accounts_count', 1)
                ->where('financeSnapshot.total_balance_cents', 75_000)
                ->where('financeSnapshot.budgeted_cents', 50_000)
                ->where('financeSnapshot.budget_spent_cents', 25_000)
                ->where('financeSnapshot.budget_remaining_cents', 25_000)
            );
    }
}
