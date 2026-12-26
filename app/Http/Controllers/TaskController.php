<?php

namespace App\Http\Controllers;

use App\Enums\TaskRecurrence;
use App\Enums\WorkStatus;
use App\Http\Requests\Tasks\StoreTaskRequest;
use App\Http\Requests\Tasks\UpdateTaskRequest;
use App\Models\Task;
use App\Services\Productivity\CompletionService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class TaskController extends Controller
{
    private const VALID_VIEWS = ['today', 'habits', 'inbox', 'completed'];

    public function index(Request $request): Response
    {
        $user = $request->user();
        $today = $user->localNow()->toDateString();
        $rawView = $request->string('view')->toString();
        $view = in_array($rawView, self::VALID_VIEWS, true) ? $rawView : 'today';

        $filters = [
            'view' => $view,
            'subject_id' => $request->string('subject_id')->toString(),
            'search' => trim($request->string('search')->toString()),
        ];

        $consistencyDays = (int) config('hub.habits.consistency_days');
        $consistencySince = now()->subDays($consistencyDays)->startOfDay();

        $counts = [
            'today' => $user->tasks()
                ->where('status', '!=', WorkStatus::Completed->value)
                ->whereNotNull('due_date')
                ->where('due_date', '<=', $today)
                ->count(),
            'habits' => $user->tasks()
                ->where('status', '!=', WorkStatus::Completed->value)
                ->where('recurrence', '!=', TaskRecurrence::None->value)
                ->count(),
            'inbox' => $user->tasks()
                ->where('status', '!=', WorkStatus::Completed->value)
                ->where('recurrence', TaskRecurrence::None->value)
                ->where(fn ($q) => $q->whereNull('due_date')->orWhere('due_date', '>', $today))
                ->count(),
            'completed' => $user->tasks()
                ->where('status', WorkStatus::Completed->value)
                ->count(),
        ];

        $query = $user->tasks()->with(['subject:id,name,color', 'assignment:id,title']);

        match ($view) {
            'today' => $query
                ->where('status', '!=', WorkStatus::Completed->value)
                ->whereNotNull('due_date')
                ->where('due_date', '<=', $today)
                ->orderBy('due_date')
                ->latest('id'),
            'habits' => $query
                ->where('status', '!=', WorkStatus::Completed->value)
                ->where('recurrence', '!=', TaskRecurrence::None->value)
                ->orderByRaw('CASE WHEN due_date IS NULL THEN 1 ELSE 0 END')
                ->orderBy('due_date')
                ->latest('id'),
            'inbox' => $query
                ->where('status', '!=', WorkStatus::Completed->value)
                ->where('recurrence', TaskRecurrence::None->value)
                ->where(fn ($q) => $q->whereNull('due_date')->orWhere('due_date', '>', $today))
                ->orderByRaw('CASE WHEN due_date IS NULL THEN 1 ELSE 0 END')
                ->orderBy('due_date')
                ->latest('id'),
            'completed' => $query
                ->where('status', WorkStatus::Completed->value)
                ->orderByDesc('completed_at')
                ->latest('id'),
        };

        if ($filters['subject_id'] !== '' && ctype_digit($filters['subject_id'])) {
            $query->where('subject_id', (int) $filters['subject_id']);
        }

        if ($filters['search'] !== '') {
            $escaped = addcslashes(mb_strtolower($filters['search']), '%_\\');
            $query->whereRaw('LOWER(title) LIKE ?', ["%{$escaped}%"]);
        }

        $completionsByHabit = $user->tasks()
            ->where('recurrence', '!=', TaskRecurrence::None->value)
            ->where('status', WorkStatus::Completed->value)
            ->where('completed_at', '>=', $consistencySince)
            ->selectRaw('LOWER(title) AS habit_key, recurrence, COUNT(*) AS completions_count')
            ->groupByRaw('LOWER(title), recurrence')
            ->get()
            ->keyBy(fn ($row) => "{$row->recurrence->value}:{$row->habit_key}");

        $tasks = $query->get()->each(function (Task $task) use ($completionsByHabit, $consistencyDays): void {
            if ($task->recurrence === TaskRecurrence::None) {
                $task->setAttribute('habit_consistency', null);

                return;
            }

            $key = $task->recurrence->value.':'.mb_strtolower($task->title);
            $completions = (int) ($completionsByHabit->get($key)?->completions_count ?? 0);
            $expected = match ($task->recurrence) {
                TaskRecurrence::Daily => max(1, $consistencyDays),
                TaskRecurrence::Weekly => max(1, (int) round($consistencyDays / 7)),
                TaskRecurrence::Monthly => max(1, (int) round($consistencyDays / 30)),
                TaskRecurrence::None => 1,
            };

            $task->setAttribute('habit_consistency', [
                'completions' => $completions,
                'expected' => $expected,
                'pct' => (int) min(100, round(($completions / $expected) * 100)),
            ]);
        });

        return Inertia::render('tasks/index', [
            'tasks' => $tasks,
            'subjects' => $user->subjects()->active()->orderBy('name')->get(['id', 'name', 'color']),
            'filters' => $filters,
            'counts' => $counts,
            'consistencyDays' => $consistencyDays,
        ]);
    }

    public function store(StoreTaskRequest $request, CompletionService $completion): RedirectResponse
    {
        $data = $request->validated();
        $data['status'] ??= WorkStatus::Todo->value;

        if (! empty($data['assignment_id']) && empty($data['subject_id'])) {
            $data['subject_id'] = $request->user()
                ->assignments()
                ->whereKey($data['assignment_id'])
                ->value('subject_id');
        }

        $task = $request->user()->tasks()->create($data);
        $xp = $completion->syncTask($request->user(), $task);

        $redirect = back()->with('success', $task->recurrence !== TaskRecurrence::None ? 'Habit created.' : 'Action captured.');

        return $xp !== null ? $redirect->with('xp', $xp) : $redirect;
    }

    public function update(
        UpdateTaskRequest $request,
        Task $task,
        CompletionService $completion,
    ): RedirectResponse {
        $task->update($request->validated());
        $xp = $completion->syncTask($request->user(), $task);

        $redirect = back()->with('success', 'Task updated.');

        return $xp !== null ? $redirect->with('xp', $xp) : $redirect;
    }

    public function updateStatus(
        Request $request,
        Task $task,
        CompletionService $completion,
    ): RedirectResponse {
        Gate::authorize('update', $task);

        $validated = $request->validate([
            'status' => ['required', Rule::enum(WorkStatus::class)],
        ]);

        if ($validated['status'] === WorkStatus::Completed->value && $task->isLockedForCompletion($request->user()->localNow())) {
            return back()->with(
                'error',
                "This recurring task unlocks on {$task->due_date->toFormattedDateString()}.",
            );
        }

        $task->update($validated);
        $xp = $completion->syncTask($request->user(), $task);

        $redirect = back()->with('success', 'Task status updated.');

        return $xp !== null ? $redirect->with('xp', $xp) : $redirect;
    }

    public function schedule(Request $request, Task $task): RedirectResponse
    {
        Gate::authorize('update', $task);

        $validated = $request->validate([
            'due_date' => ['nullable', 'date'],
        ]);

        $task->update(['due_date' => $validated['due_date']]);

        $message = $validated['due_date'] !== null ? 'Scheduled for Today.' : 'Moved to Inbox.';

        return back()->with('success', $message);
    }

    public function destroy(Task $task): RedirectResponse
    {
        Gate::authorize('delete', $task);
        $task->delete();

        return back()->with('success', 'Task deleted.');
    }
}
