<?php

namespace App\Http\Controllers;

use App\Enums\StudySessionStatus;
use App\Enums\WorkStatus;
use App\Services\Gamification\GamificationService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    /**
     * Handle the incoming request.
     */
    public function __invoke(Request $request, GamificationService $gamification): Response
    {
        $user = $request->user();
        $widgetLimit = (int) config('hub.dashboard.widget_limit');
        $xpFeedLimit = (int) config('hub.dashboard.xp_feed_limit');
        $summaryDays = (int) config('hub.dashboard.summary_days');
        $windowStart = now()->subDays($summaryDays)->startOfDay();

        return Inertia::render('dashboard', [
            'gamification' => $gamification->progress($user),
            'subjectsCount' => $user->subjects()->active()->count(),
            'notesCount' => $user->notes()->count(),
            'summaryDays' => $summaryDays,
            'weeklyStudyMinutes' => (int) $user->studySessions()
                ->where('status', StudySessionStatus::Completed->value)
                ->where('completed_at', '>=', $windowStart)
                ->selectRaw('COALESCE(SUM(COALESCE(actual_minutes, duration_minutes)), 0) as total')
                ->value('total'),
            'weeklyXp' => (int) $user->xpLogs()
                ->where('created_at', '>=', $windowStart)
                ->sum('xp_amount'),
            'upcomingAssignments' => $user->assignments()
                ->with('subject:id,name,color')
                ->where('status', '!=', WorkStatus::Completed->value)
                ->orderByRaw('CASE WHEN due_at IS NULL THEN 1 ELSE 0 END')
                ->orderBy('due_at')
                ->latest('id')
                ->limit($widgetLimit)
                ->get(),
            'activeTasks' => $user->tasks()
                ->with('subject:id,name,color')
                ->where('status', '!=', WorkStatus::Completed->value)
                ->orderByRaw('CASE WHEN due_date IS NULL THEN 1 ELSE 0 END')
                ->orderBy('due_date')
                ->latest('id')
                ->limit($widgetLimit)
                ->get(),
            'upcomingStudySessions' => $user->studySessions()
                ->with('subject:id,name,color')
                ->where('status', StudySessionStatus::Planned->value)
                ->orderBy('scheduled_at')
                ->latest('id')
                ->limit($widgetLimit)
                ->get(),
            'recentXpLogs' => $user->xpLogs()
                ->latest('created_at')
                ->limit($xpFeedLimit)
                ->get(['id', 'source_type', 'xp_amount', 'description', 'created_at']),
        ]);
    }
}
