<?php

namespace App\Http\Controllers;

use App\Enums\Priority;
use App\Enums\StudySessionStatus;
use App\Enums\WorkStatus;
use App\Http\Requests\Assignments\StoreAssignmentRequest;
use App\Http\Requests\Assignments\UpdateAssignmentRequest;
use App\Models\Assignment;
use App\Services\Productivity\CompletionService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AssignmentController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();

        $filters = [
            'status' => $request->string('status')->toString(),
            'priority' => $request->string('priority')->toString(),
            'subject_id' => $request->string('subject_id')->toString(),
            'search' => trim($request->string('search')->toString()),
        ];

        $query = $user->assignments()
            ->with([
                'subject:id,name,color',
                'tasks' => fn ($q) => $q
                    ->select(['id', 'assignment_id', 'subject_id', 'title', 'status', 'priority', 'due_date', 'recurrence'])
                    ->orderByRaw("CASE WHEN status = 'completed' THEN 1 ELSE 0 END")
                    ->orderBy('id'),
            ])
            ->withCount([
                'tasks as tasks_total_count',
                'tasks as tasks_completed_count' => fn ($q) => $q->where('status', WorkStatus::Completed->value),
            ])
            ->withSum([
                'studySessions as planned_study_minutes' => fn ($q) => $q->where('status', StudySessionStatus::Planned->value),
            ], 'duration_minutes')
            ->withSum([
                'studySessions as completed_study_minutes' => fn ($q) => $q->where('status', StudySessionStatus::Completed->value),
            ], 'duration_minutes');

        if (WorkStatus::tryFrom($filters['status']) !== null) {
            $query->where('status', $filters['status']);
        }

        if (Priority::tryFrom($filters['priority']) !== null) {
            $query->where('priority', $filters['priority']);
        }

        if ($filters['subject_id'] !== '' && ctype_digit($filters['subject_id'])) {
            $query->where('subject_id', (int) $filters['subject_id']);
        }

        if ($filters['search'] !== '') {
            $escaped = addcslashes(mb_strtolower($filters['search']), '%_\\');
            $query->whereRaw('LOWER(title) LIKE ?', ["%{$escaped}%"]);
        }

        $assignments = $query
            ->orderByRaw("CASE WHEN status = 'completed' THEN 1 ELSE 0 END")
            ->orderByRaw('CASE WHEN due_at IS NULL THEN 1 ELSE 0 END')
            ->orderBy('due_at')
            ->latest('id')
            ->get()
            ->each(function (Assignment $assignment): void {
                $assignment->setAttribute('tasks_total_count', (int) ($assignment->tasks_total_count ?? 0));
                $assignment->setAttribute('tasks_completed_count', (int) ($assignment->tasks_completed_count ?? 0));
                $assignment->setAttribute('planned_study_minutes', (int) ($assignment->planned_study_minutes ?? 0));
                $assignment->setAttribute('completed_study_minutes', (int) ($assignment->completed_study_minutes ?? 0));
            });

        return Inertia::render('assignments/index', [
            'assignments' => $assignments,
            'subjects' => $user->subjects()->active()->orderBy('name')->get(['id', 'name', 'color']),
            'filters' => $filters,
        ]);
    }

    public function store(StoreAssignmentRequest $request, CompletionService $completion): RedirectResponse
    {
        $data = $request->validated();
        $data['status'] ??= WorkStatus::Todo->value;

        $assignment = $request->user()->assignments()->create($data);
        $xp = $completion->syncAssignment($request->user(), $assignment);

        $redirect = back()->with('success', 'Assignment created.');

        return $xp !== null ? $redirect->with('xp', $xp) : $redirect;
    }

    public function update(
        UpdateAssignmentRequest $request,
        Assignment $assignment,
        CompletionService $completion,
    ): RedirectResponse {
        $assignment->update($request->validated());
        $xp = $completion->syncAssignment($request->user(), $assignment);

        $redirect = back()->with('success', 'Assignment updated.');

        return $xp !== null ? $redirect->with('xp', $xp) : $redirect;
    }

    public function updateStatus(
        Request $request,
        Assignment $assignment,
        CompletionService $completion,
    ): RedirectResponse {
        Gate::authorize('update', $assignment);

        $validated = $request->validate([
            'status' => ['required', Rule::enum(WorkStatus::class)],
        ]);

        $assignment->update($validated);
        $xp = $completion->syncAssignment($request->user(), $assignment);

        $redirect = back()->with('success', 'Assignment status updated.');

        return $xp !== null ? $redirect->with('xp', $xp) : $redirect;
    }

    public function destroy(Assignment $assignment): RedirectResponse
    {
        Gate::authorize('delete', $assignment);
        $assignment->delete();

        return back()->with('success', 'Assignment deleted.');
    }
}
