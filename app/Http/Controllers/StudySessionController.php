<?php

namespace App\Http\Controllers;

use App\Enums\StudySessionStatus;
use App\Enums\WorkStatus;
use App\Http\Requests\StudySessions\StoreStudySessionRequest;
use App\Http\Requests\StudySessions\UpdateStudySessionRequest;
use App\Models\Assignment;
use App\Models\StudySession;
use App\Models\Subject;
use App\Models\User;
use App\Services\Learning\ExerciseGeneratorService;
use App\Services\Productivity\CompletionService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class StudySessionController extends Controller
{
    public function index(Request $request, ExerciseGeneratorService $exercises): Response
    {
        $user = $request->user();

        $filters = [
            'status' => $request->string('status')->toString(),
            'subject_id' => $request->string('subject_id')->toString(),
            'search' => trim($request->string('search')->toString()),
        ];

        $query = $user->studySessions()->with(['subject:id,name,color', 'assignment:id,title']);

        if (StudySessionStatus::tryFrom($filters['status']) !== null) {
            $query->where('status', $filters['status']);
        }

        if ($filters['subject_id'] !== '' && ctype_digit($filters['subject_id'])) {
            $query->where('subject_id', (int) $filters['subject_id']);
        }

        if ($filters['search'] !== '') {
            $escaped = addcslashes(mb_strtolower($filters['search']), '%_\\');
            $query->whereRaw('LOWER(title) LIKE ?', ["%{$escaped}%"]);
        }

        $studySessions = $query
            ->orderByRaw("CASE WHEN status = 'planned' THEN 0 WHEN status = 'completed' THEN 1 ELSE 2 END")
            ->orderBy('scheduled_at')
            ->latest('id')
            ->get();

        return Inertia::render('study-sessions/index', [
            'studySessions' => $studySessions,
            'subjects' => $user->subjects()->active()->orderBy('name')->get(['id', 'name', 'color']),
            'suggestions' => $this->buildSuggestions($user, $exercises),
            'filters' => $filters,
        ]);
    }

    public function store(StoreStudySessionRequest $request, CompletionService $completion): RedirectResponse
    {
        $data = $request->validated();
        $data['status'] ??= StudySessionStatus::Planned->value;

        if (! empty($data['assignment_id']) && empty($data['subject_id'])) {
            $data['subject_id'] = $request->user()
                ->assignments()
                ->whereKey($data['assignment_id'])
                ->value('subject_id');
        }

        $studySession = $request->user()->studySessions()->create($data);
        $xp = $completion->syncStudySession($request->user(), $studySession);

        $redirect = back()->with('success', 'Study session scheduled.');

        return $xp !== null ? $redirect->with('xp', $xp) : $redirect;
    }

    public function update(
        UpdateStudySessionRequest $request,
        StudySession $studySession,
        CompletionService $completion,
    ): RedirectResponse {
        $studySession->update($request->validated());
        $xp = $completion->syncStudySession($request->user(), $studySession);

        $redirect = back()->with('success', 'Study session updated.');

        return $xp !== null ? $redirect->with('xp', $xp) : $redirect;
    }

    public function updateStatus(
        Request $request,
        StudySession $studySession,
        CompletionService $completion,
    ): RedirectResponse {
        Gate::authorize('update', $studySession);

        $validated = $request->validate([
            'status' => ['required', Rule::enum(StudySessionStatus::class)],
            'actual_minutes' => ['nullable', 'integer', 'min:1', 'max:'.config('hub.study_session.max_minutes')],
        ]);

        $updates = ['status' => $validated['status']];
        if ($validated['status'] === StudySessionStatus::Completed->value) {
            if (array_key_exists('actual_minutes', $validated) && $validated['actual_minutes'] !== null) {
                $updates['actual_minutes'] = $validated['actual_minutes'];
            }
        } else {
            $updates['actual_minutes'] = null;
        }

        $studySession->update($updates);
        $xp = $completion->syncStudySession($request->user(), $studySession);

        $redirect = back()->with('success', 'Study session status updated.');

        return $xp !== null ? $redirect->with('xp', $xp) : $redirect;
    }

    public function reschedule(
        Request $request,
        StudySession $studySession,
        CompletionService $completion,
    ): RedirectResponse {
        Gate::authorize('update', $studySession);

        $validated = $request->validate([
            'scheduled_at' => ['required', 'date'],
        ]);

        $studySession->forceFill([
            'scheduled_at' => $validated['scheduled_at'],
            'status' => StudySessionStatus::Planned,
            'completed_at' => null,
            'actual_minutes' => null,
        ])->save();

        $xp = $completion->syncStudySession($request->user(), $studySession);
        $redirect = back()->with('success', 'Study session rescheduled.');

        return $xp !== null ? $redirect->with('xp', $xp) : $redirect;
    }

    public function destroy(StudySession $studySession): RedirectResponse
    {
        Gate::authorize('delete', $studySession);
        $studySession->delete();

        return back()->with('success', 'Study session deleted.');
    }

    /**
     * Build up to N adaptive study-block recommendations from unscheduled assignments, weak areas, and weekly goals.
     *
     * @return list<array<string, mixed>>
     */
    private function buildSuggestions(User $user, ExerciseGeneratorService $exercises): array
    {
        $limit = (int) config('hub.study_session.suggestion_limit', 3);
        $minDuration = (int) config('hub.study_session.min_minutes', 15);
        $maxDuration = (int) config('hub.study_session.max_minutes', 480);
        $defaultSuggestionMinutes = (int) config('hub.study_session.suggestion_duration_minutes', 45);
        $summaryDays = (int) config('hub.dashboard.summary_days', 7);
        $windowStart = now()->subDays($summaryDays)->startOfDay();

        $suggestions = [];
        $seenSubjectIds = [];

        // 1. Unscheduled effort on incomplete assignments (nearest deadline first)
        $assignments = $user->assignments()
            ->with('subject:id,name,color')
            ->where('status', '!=', WorkStatus::Completed->value)
            ->whereNotNull('estimated_minutes')
            ->withSum([
                'studySessions as covered_minutes' => fn ($q) => $q->whereIn('status', [
                    StudySessionStatus::Planned->value,
                    StudySessionStatus::Completed->value,
                ]),
            ], DB::raw('COALESCE(actual_minutes, duration_minutes)'))
            ->orderByRaw('CASE WHEN due_at IS NULL THEN 1 ELSE 0 END')
            ->orderBy('due_at')
            ->limit($limit)
            ->get();

        /** @var Assignment $assignment */
        foreach ($assignments as $assignment) {
            if (count($suggestions) >= $limit) {
                break;
            }

            $remaining = ((int) $assignment->estimated_minutes) - (int) ($assignment->covered_minutes ?? 0);
            if ($remaining <= 0) {
                continue;
            }

            $duration = min($maxDuration, max($minDuration, min($remaining, 90)));
            $suggestions[] = [
                'key' => "assignment-{$assignment->id}",
                'kind' => 'assignment',
                'title' => "Work on: {$assignment->title}",
                'reason' => "{$remaining}m of estimated effort still unscheduled",
                'duration_minutes' => $duration,
                'subject_id' => $assignment->subject_id,
                'subject_name' => $assignment->subject?->name,
                'subject_color' => $assignment->subject?->color,
                'assignment_id' => $assignment->id,
            ];

            if ($assignment->subject_id !== null) {
                $seenSubjectIds[$assignment->subject_id] = true;
            }
        }

        // 2. Weak-area subjects without a planned session today
        $localNow = $user->localNow();
        $plannedSubjectIdsToday = $user->studySessions()
            ->where('status', StudySessionStatus::Planned->value)
            ->whereBetween('scheduled_at', [$localNow->startOfDay()->utc(), $localNow->endOfDay()->utc()])
            ->whereNotNull('subject_id')
            ->pluck('subject_id')
            ->flip();

        foreach ($exercises->subjectInsights($user) as $insight) {
            if (count($suggestions) >= $limit) {
                break;
            }

            $subjectId = $insight['subject_id'];
            if (! $insight['is_weak_area'] || isset($seenSubjectIds[$subjectId]) || $plannedSubjectIdsToday->has($subjectId)) {
                continue;
            }

            $suggestions[] = [
                'key' => "weak-{$subjectId}",
                'kind' => 'weak_area',
                'title' => "{$insight['subject_name']} — Weak Area Review",
                'reason' => "{$insight['average_score']}% quiz average — short spaced review recommended",
                'duration_minutes' => $defaultSuggestionMinutes,
                'subject_id' => $subjectId,
                'subject_name' => $insight['subject_name'],
                'subject_color' => $insight['subject_color'],
                'assignment_id' => null,
            ];
            $seenSubjectIds[$subjectId] = true;
        }

        // 3. Active subjects behind their weekly study target
        if (count($suggestions) < $limit) {
            $subjectsBehind = $user->subjects()
                ->active()
                ->whereNotNull('weekly_target_minutes')
                ->withSum([
                    'studySessions as weekly_covered_minutes' => fn ($q) => $q
                        ->where(function ($sub) use ($windowStart) {
                            $sub->where(function ($done) use ($windowStart) {
                                $done->where('status', StudySessionStatus::Completed->value)
                                    ->where('completed_at', '>=', $windowStart);
                            })->orWhere('status', StudySessionStatus::Planned->value);
                        }),
                ], DB::raw('COALESCE(actual_minutes, duration_minutes)'))
                ->orderBy('name')
                ->get();

            /** @var Subject $subject */
            foreach ($subjectsBehind as $subject) {
                if (count($suggestions) >= $limit) {
                    break;
                }
                if (isset($seenSubjectIds[$subject->id])) {
                    continue;
                }

                $remaining = ((int) $subject->weekly_target_minutes) - (int) ($subject->weekly_covered_minutes ?? 0);
                if ($remaining <= 0) {
                    continue;
                }

                $duration = min($maxDuration, max($minDuration, min($remaining, $defaultSuggestionMinutes)));
                $suggestions[] = [
                    'key' => "goal-{$subject->id}",
                    'kind' => 'weekly_goal',
                    'title' => "{$subject->name} — Weekly Focus Block",
                    'reason' => "{$remaining}m left toward your weekly study goal",
                    'duration_minutes' => $duration,
                    'subject_id' => $subject->id,
                    'subject_name' => $subject->name,
                    'subject_color' => $subject->color,
                    'assignment_id' => null,
                ];
                $seenSubjectIds[$subject->id] = true;
            }
        }

        return $suggestions;
    }
}
