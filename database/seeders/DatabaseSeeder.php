<?php

namespace Database\Seeders;

use App\Enums\FinanceAccountKind;
use App\Enums\FinanceType;
use App\Enums\Priority;
use App\Enums\StudySessionStatus;
use App\Enums\TaskRecurrence;
use App\Enums\WorkStatus;
use App\Models\FinanceTransaction;
use App\Models\User;
use App\Services\Learning\ExerciseGeneratorService;
use App\Services\Productivity\CompletionService;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(CompletionService $completion, ExerciseGeneratorService $exercises): void
    {
        $this->seedForCredentials(
            $completion,
            $exercises,
            email: 'demo@pancake.test',
            password: 'password',
            name: 'Vhynce Demo',
        );
    }

    public function seedForCredentials(
        CompletionService $completion,
        ExerciseGeneratorService $exercises,
        string $email,
        string $password,
        string $name = 'Pancake Reviewer',
    ): User {
        $colors = config('hub.colors');

        $user = User::query()->firstOrCreate(
            ['email' => $email],
            [
                'name' => $name,
                'currency_code' => config('hub.finance.default_currency'),
                'password' => $password,
            ],
        );

        if ($user->email_verified_at === null || $user->onboarded_at === null) {
            $user->forceFill([
                'email_verified_at' => $user->email_verified_at ?? now(),
                'onboarded_at' => $user->onboarded_at ?? now(),
            ])->save();
        }

        if ($user->subjects()->exists()) {
            return $user;
        }

        $dbSubject = $user->subjects()->create([
            'name' => 'Database Systems',
            'color' => $colors[0],
            'weekly_target_minutes' => 180,
        ]);
        $algoSubject = $user->subjects()->create([
            'name' => 'Algorithms',
            'color' => $colors[2],
            'weekly_target_minutes' => 240,
        ]);

        $completedAssignment = $user->assignments()->create([
            'subject_id' => $dbSubject->id,
            'title' => 'PostgreSQL Indexing Benchmark',
            'description' => 'Compare B-Tree and GIN index query plans under concurrent reads.',
            'due_at' => now()->subDay(),
            'priority' => Priority::High,
            'status' => WorkStatus::Completed,
        ]);
        $completion->syncAssignment($user, $completedAssignment);

        $openAssignment = $user->assignments()->create([
            'subject_id' => $algoSubject->id,
            'title' => 'Shortest Path Lab Report',
            'description' => 'Analyze Dijkstra vs Bellman-Ford complexity and negative edge constraints.',
            'due_at' => now()->addDays(2),
            'estimated_minutes' => 180,
            'priority' => Priority::Urgent,
            'status' => WorkStatus::InProgress,
        ]);

        $user->tasks()->create([
            'subject_id' => $algoSubject->id,
            'assignment_id' => $openAssignment->id,
            'title' => 'Benchmark Dijkstra on sparse graph',
            'priority' => Priority::High,
            'status' => WorkStatus::Completed,
            'completed_at' => now()->subHours(2),
            'recurrence' => TaskRecurrence::None,
        ]);
        $user->tasks()->create([
            'subject_id' => $algoSubject->id,
            'assignment_id' => $openAssignment->id,
            'title' => 'Write negative-cycle analysis section',
            'priority' => Priority::High,
            'status' => WorkStatus::Todo,
            'recurrence' => TaskRecurrence::None,
        ]);

        $completedTask = $user->tasks()->create([
            'subject_id' => $algoSubject->id,
            'title' => 'Solve 1 Graph Traversal Problem',
            'due_date' => now()->toDateString(),
            'priority' => Priority::Medium,
            'status' => WorkStatus::Completed,
            'recurrence' => TaskRecurrence::Daily,
        ]);
        $completion->syncTask($user, $completedTask);

        $user->notes()->create([
            'subject_id' => $dbSubject->id,
            'title' => 'PostgreSQL MVCC & Isolation',
            'summary' => 'PostgreSQL keeps multiple row versions so readers never block writers, and VACUUM cleans up old row versions.',
            'content' => "# Concurrency Control\n- MVCC Snapshot: Readers never block writers because each transaction reads tuple versions visible at its snapshot.\n- VACUUM Maintenance: Reclaims dead tuple storage left behind by updates and deletes.",
            'is_pinned' => true,
        ]);

        $doneSession = $user->studySessions()->create([
            'subject_id' => $dbSubject->id,
            'title' => 'Query Planner Deep Dive',
            'scheduled_at' => now()->subHours(4),
            'duration_minutes' => config('hub.study_session.default_minutes'),
            'status' => StudySessionStatus::Completed,
        ]);
        $completion->syncStudySession($user, $doneSession);

        $user->studySessions()->create([
            'subject_id' => $algoSubject->id,
            'title' => 'Dynamic Programming State Transitions',
            'scheduled_at' => now()->addHours(5),
            'duration_minutes' => 90,
            'status' => StudySessionStatus::Planned,
        ]);

        $demoWallet = $user->financeAccounts()->create([
            'name' => 'GCash',
            'kind' => FinanceAccountKind::Ewallet,
            'color' => $colors[1],
            'initial_balance_cents' => 0,
            'synced_at' => now(),
        ]);

        $incomeCat = $user->financeCategories()->create([
            'name' => 'Freelance Web Dev',
            'type' => FinanceType::Income,
            'color' => $colors[2],
        ]);
        $foodCat = $user->financeCategories()->create([
            'name' => 'Food & Study Cafe',
            'type' => FinanceType::Expense,
            'color' => $colors[3],
            'monthly_budget_cents' => FinanceTransaction::toCents(6000),
        ]);

        $user->financeTransactions()->create([
            'finance_account_id' => $demoWallet->id,
            'finance_category_id' => $incomeCat->id,
            'type' => FinanceType::Income,
            'amount_cents' => FinanceTransaction::toCents(15000),
            'description' => 'Landing page milestone',
            'occurred_on' => now()->startOfMonth()->addDays(2)->toDateString(),
        ]);
        $user->financeTransactions()->create([
            'finance_account_id' => $demoWallet->id,
            'finance_category_id' => $foodCat->id,
            'type' => FinanceType::Expense,
            'amount_cents' => FinanceTransaction::toCents(1850.50),
            'description' => 'Weekly groceries & coffee',
            'occurred_on' => now()->toDateString(),
        ]);

        $exercises->generate($user, $dbSubject->id);

        return $user;
    }
}
