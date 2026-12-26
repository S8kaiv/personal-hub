<?php

namespace App\Http\Controllers;

use App\Enums\ExerciseStatus;
use App\Enums\FinanceType;
use App\Enums\StudySessionStatus;
use App\Enums\WorkStatus;
use App\Services\Gamification\GamificationService;
use App\Services\Learning\ExerciseGeneratorService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    /**
     * Handle the incoming request.
     */
    public function __invoke(
        Request $request,
        GamificationService $gamification,
        ExerciseGeneratorService $exerciseGenerator,
    ): Response {
        $user = $request->user();
        $widgetLimit = (int) config('hub.dashboard.widget_limit');
        $xpFeedLimit = (int) config('hub.dashboard.xp_feed_limit');
        $summaryDays = (int) config('hub.dashboard.summary_days');
        $localNow = $user->localNow();
        $windowStart = $localNow->subDays($summaryDays)->startOfDay()->utc();
        $todayYmd = $localNow->toDateString();

        $subjectsCount = $user->subjects()->active()->count();
        $notesCount = $user->notes()->count();
        $accountsCount = $user->financeAccounts()->count();

        // Only surface actionable tasks for Today (overdue, due today, or undated) — never locked future habits
        $todayTasks = $user->tasks()
            ->with('subject:id,name,color')
            ->where('status', '!=', WorkStatus::Completed->value)
            ->where(function ($query) use ($todayYmd): void {
                $query->whereNull('due_date')
                    ->orWhere('due_date', '<=', $todayYmd);
            })
            ->orderByRaw('CASE WHEN due_date IS NULL THEN 1 ELSE 0 END')
            ->orderBy('due_date')
            ->latest('id')
            ->limit($widgetLimit)
            ->get();

        $upcomingAssignments = $user->assignments()
            ->with('subject:id,name,color')
            ->where('status', '!=', WorkStatus::Completed->value)
            ->orderByRaw('CASE WHEN due_at IS NULL THEN 1 ELSE 0 END')
            ->orderBy('due_at')
            ->latest('id')
            ->limit($widgetLimit)
            ->get();

        $upcomingStudySessions = $user->studySessions()
            ->with('subject:id,name,color')
            ->where('status', StudySessionStatus::Planned->value)
            ->orderBy('scheduled_at')
            ->latest('id')
            ->limit($widgetLimit)
            ->get();

        $pendingExercisesCount = $user->exercises()
            ->where('status', ExerciseStatus::Pending->value)
            ->count();

        $weakSubject = $exerciseGenerator->subjectInsights($user)->firstWhere('is_weak_area', true);

        // Live money total across wallets (matches FinanceController's exact formula)
        $initialSum = (int) $user->financeAccounts()->sum('initial_balance_cents');
        $primaryNet = (int) $user->financeTransactions()
            ->whereNotNull('finance_account_id')
            ->selectRaw("COALESCE(SUM(CASE WHEN type = 'income' THEN amount_cents WHEN type IN ('expense', 'transfer') THEN -amount_cents ELSE 0 END), 0) AS total")
            ->value('total');
        $incomingTransfers = (int) $user->financeTransactions()
            ->where('type', FinanceType::Transfer->value)
            ->whereNotNull('transfer_account_id')
            ->sum('amount_cents');

        $monthStart = $localNow->startOfMonth()->toDateString();
        $monthEnd = $localNow->endOfMonth()->toDateString();
        $budgetedCategories = $user->financeCategories()
            ->where('type', FinanceType::Expense->value)
            ->whereNotNull('monthly_budget_cents')
            ->withSum([
                'transactions as month_total_cents' => function ($q) use ($monthStart, $monthEnd, $accountsCount): void {
                    $q->whereBetween('occurred_on', [$monthStart, $monthEnd]);
                    if ($accountsCount > 0) {
                        $q->whereNotNull('finance_account_id');
                    }
                },
            ], 'amount_cents')
            ->get();

        $budgetedCents = (int) $budgetedCategories->sum('monthly_budget_cents');
        $budgetSpentCents = (int) $budgetedCategories->sum(fn ($c) => (int) ($c->month_total_cents ?? 0));

        $isNewUser = $subjectsCount === 0
            && $notesCount === 0
            && $accountsCount === 0
            && $todayTasks->isEmpty()
            && $upcomingAssignments->isEmpty()
            && $user->tasks()->doesntExist()
            && $user->assignments()->doesntExist();

        return Inertia::render('dashboard', [
            'gamification' => $gamification->progress($user),
            'earnedXpToday' => (int) $user->xpLogs()
                ->where('created_at', '>=', $localNow->startOfDay()->utc())
                ->sum('xp_amount'),
            'isNewUser' => $isNewUser,
            'subjectsCount' => $subjectsCount,
            'notesCount' => $notesCount,
            'summaryDays' => $summaryDays,
            'weeklyStudyMinutes' => (int) $user->studySessions()
                ->where('status', StudySessionStatus::Completed->value)
                ->where('completed_at', '>=', $windowStart)
                ->selectRaw('COALESCE(SUM(COALESCE(actual_minutes, duration_minutes)), 0) as total')
                ->value('total'),
            'weeklyXp' => (int) $user->xpLogs()
                ->where('created_at', '>=', $windowStart)
                ->sum('xp_amount'),
            'upcomingAssignments' => $upcomingAssignments,
            'activeTasks' => $todayTasks,
            'upcomingStudySessions' => $upcomingStudySessions,
            'practiceSnapshot' => [
                'pending_count' => $pendingExercisesCount,
                'weak_subject' => $weakSubject ? [
                    'id' => $weakSubject['subject_id'],
                    'name' => $weakSubject['subject_name'],
                    'color' => $weakSubject['subject_color'],
                    'average_score' => $weakSubject['average_score'],
                ] : null,
            ],
            'financeSnapshot' => [
                'accounts_count' => $accountsCount,
                'total_balance_cents' => $initialSum + $primaryNet + $incomingTransfers,
                'budgeted_cents' => $budgetedCents,
                'budget_spent_cents' => $budgetSpentCents,
                'budget_remaining_cents' => $budgetedCents - $budgetSpentCents,
            ],
            'recentXpLogs' => $user->xpLogs()
                ->latest('created_at')
                ->limit($xpFeedLimit)
                ->get(['id', 'source_type', 'xp_amount', 'description', 'created_at']),
        ]);
    }
}
