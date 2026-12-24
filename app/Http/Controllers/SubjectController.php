<?php

namespace App\Http\Controllers;

use App\Enums\ExerciseStatus;
use App\Enums\StudySessionStatus;
use App\Enums\WorkStatus;
use App\Http\Requests\Subjects\StoreSubjectRequest;
use App\Http\Requests\Subjects\UpdateSubjectRequest;
use App\Models\Subject;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class SubjectController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $showArchived = $request->boolean('show_archived');
        $summaryDays = (int) config('hub.dashboard.summary_days');
        $windowStart = now()->subDays($summaryDays)->startOfDay();

        $query = $this->applyHealthAggregates($user->subjects(), $windowStart);

        if (! $showArchived) {
            $query->where('is_archived', false);
        }

        $subjects = $query
            ->orderBy('is_archived')
            ->orderBy('name')
            ->get()
            ->map(fn (Subject $subject) => $this->serializeHealth($subject))
            ->values();

        return Inertia::render('subjects/index', [
            'subjects' => $subjects,
            'archivedCount' => $user->subjects()->where('is_archived', true)->count(),
            'showArchived' => $showArchived,
            'summaryDays' => $summaryDays,
        ]);
    }

    public function show(Request $request, Subject $subject): Response
    {
        Gate::authorize('view', $subject);

        $summaryDays = (int) config('hub.dashboard.summary_days');
        $windowStart = now()->subDays($summaryDays)->startOfDay();

        $subjectWithHealth = $this->applyHealthAggregates(
            Subject::query()->whereKey($subject->id),
            $windowStart,
        )->firstOrFail();

        $assignments = $subject->assignments()
            ->orderByRaw("CASE WHEN status = 'completed' THEN 1 ELSE 0 END")
            ->orderByRaw('CASE WHEN due_at IS NULL THEN 1 ELSE 0 END')
            ->orderBy('due_at')
            ->latest('id')
            ->get();

        $tasks = $subject->tasks()
            ->orderByRaw("CASE WHEN status = 'completed' THEN 1 ELSE 0 END")
            ->orderByRaw('CASE WHEN due_date IS NULL THEN 1 ELSE 0 END')
            ->orderBy('due_date')
            ->latest('id')
            ->get();

        $notes = $subject->notes()
            ->orderByDesc('is_pinned')
            ->latest('updated_at')
            ->latest('id')
            ->get();

        $studySessions = $subject->studySessions()
            ->orderByRaw("CASE WHEN status = 'planned' THEN 0 WHEN status = 'completed' THEN 1 ELSE 2 END")
            ->orderBy('scheduled_at')
            ->latest('id')
            ->get();

        $exercises = $subject->exercises()
            ->with('sourceNote:id,title')
            ->orderByRaw("CASE WHEN status = 'pending' THEN 0 ELSE 1 END")
            ->latest('id')
            ->get();

        return Inertia::render('subjects/show', [
            'subject' => $this->serializeHealth($subjectWithHealth),
            'summaryDays' => $summaryDays,
            'assignments' => $assignments,
            'tasks' => $tasks,
            'notes' => $notes,
            'studySessions' => $studySessions,
            'exercises' => $exercises,
        ]);
    }

    public function store(StoreSubjectRequest $request): RedirectResponse
    {
        $request->user()->subjects()->create($request->validated());

        return back()->with('success', 'Subject created.');
    }

    public function update(UpdateSubjectRequest $request, Subject $subject): RedirectResponse
    {
        $subject->update($request->validated());

        return back()->with('success', 'Subject updated.');
    }

    public function toggleArchive(Subject $subject): RedirectResponse
    {
        Gate::authorize('update', $subject);

        $subject->update(['is_archived' => ! $subject->is_archived]);

        return back()->with('success', $subject->is_archived ? 'Subject archived.' : 'Subject restored.');
    }

    public function destroy(Subject $subject): RedirectResponse
    {
        Gate::authorize('delete', $subject);
        $subject->delete();

        return to_route('subjects.index')->with('success', 'Subject deleted.');
    }

    /**
     * @param  Builder<Subject>|HasMany<Subject, *>  $query
     * @return Builder<Subject>|HasMany<Subject, *>
     */
    private function applyHealthAggregates(Builder|HasMany $query, Carbon $windowStart): Builder|HasMany
    {
        $now = now();
        $today = $now->toDateString();

        return $query
            ->withCount([
                'assignments as open_assignments_count' => fn ($q) => $q->where('status', '!=', WorkStatus::Completed->value),
                'assignments as overdue_assignments_count' => fn ($q) => $q
                    ->where('status', '!=', WorkStatus::Completed->value)
                    ->whereNotNull('due_at')
                    ->where('due_at', '<', $now),
                'tasks as open_tasks_count' => fn ($q) => $q->where('status', '!=', WorkStatus::Completed->value),
                'tasks as overdue_tasks_count' => fn ($q) => $q
                    ->where('status', '!=', WorkStatus::Completed->value)
                    ->whereNotNull('due_date')
                    ->where('due_date', '<', $today),
                'notes',
                'studySessions as planned_sessions_count' => fn ($q) => $q->where('status', StudySessionStatus::Planned->value),
                'exercises as attempted_exercises_count' => fn ($q) => $q->where('status', ExerciseStatus::Attempted->value),
            ])
            ->withSum([
                'studySessions as weekly_study_minutes' => fn ($q) => $q
                    ->where('status', StudySessionStatus::Completed->value)
                    ->where('completed_at', '>=', $windowStart),
            ], DB::raw('COALESCE(actual_minutes, duration_minutes)'))
            ->withAvg([
                'exercises as exercise_avg_score' => fn ($q) => $q
                    ->where('status', ExerciseStatus::Attempted->value)
                    ->whereNotNull('score'),
            ], 'score');
    }

    /**
     * @return array<string, mixed>
     */
    private function serializeHealth(Subject $subject): array
    {
        $weakThreshold = (int) config('hub.exercises.weak_area_threshold_pct');
        $weeklyMinutes = (int) ($subject->weekly_study_minutes ?? 0);
        $overdueCount = (int) ($subject->overdue_assignments_count ?? 0) + (int) ($subject->overdue_tasks_count ?? 0);
        $avgScore = $subject->exercise_avg_score !== null ? (int) round((float) $subject->exercise_avg_score) : null;
        $needsAttention = ! $subject->is_archived
            && ($overdueCount > 0 || ($avgScore !== null && $avgScore < $weakThreshold && $weeklyMinutes === 0));

        return [
            'id' => $subject->id,
            'name' => $subject->name,
            'color' => $subject->color,
            'weekly_target_minutes' => $subject->weekly_target_minutes,
            'is_archived' => $subject->is_archived,
            'created_at' => $subject->created_at?->toISOString(),
            'open_assignments_count' => (int) ($subject->open_assignments_count ?? 0),
            'overdue_assignments_count' => (int) ($subject->overdue_assignments_count ?? 0),
            'open_tasks_count' => (int) ($subject->open_tasks_count ?? 0),
            'overdue_tasks_count' => (int) ($subject->overdue_tasks_count ?? 0),
            'notes_count' => (int) ($subject->notes_count ?? 0),
            'planned_sessions_count' => (int) ($subject->planned_sessions_count ?? 0),
            'weekly_study_minutes' => $weeklyMinutes,
            'exercise_avg_score' => $avgScore,
            'attempted_exercises_count' => (int) ($subject->attempted_exercises_count ?? 0),
            'needs_attention' => $needsAttention,
        ];
    }
}
