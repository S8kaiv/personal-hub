<?php

namespace App\Http\Controllers;

use App\Enums\Priority;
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
    public function index(Request $request): Response
    {
        $user = $request->user();

        $filters = [
            'status' => $request->string('status')->toString(),
            'priority' => $request->string('priority')->toString(),
            'subject_id' => $request->string('subject_id')->toString(),
            'search' => trim($request->string('search')->toString()),
        ];

        $query = $user->tasks()->with('subject:id,name,color');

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

        $tasks = $query
            ->orderByRaw("CASE WHEN status = 'completed' THEN 1 ELSE 0 END")
            ->orderByRaw('CASE WHEN due_date IS NULL THEN 1 ELSE 0 END')
            ->orderBy('due_date')
            ->latest('id')
            ->get();

        return Inertia::render('tasks/index', [
            'tasks' => $tasks,
            'subjects' => $user->subjects()->orderBy('name')->get(['id', 'name', 'color']),
            'filters' => $filters,
        ]);
    }

    public function store(StoreTaskRequest $request, CompletionService $completion): RedirectResponse
    {
        $data = $request->validated();
        $data['status'] ??= WorkStatus::Todo->value;

        $task = $request->user()->tasks()->create($data);
        $xp = $completion->syncTask($request->user(), $task);

        $redirect = back()->with('success', 'Task created.');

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

        $task->update($validated);
        $xp = $completion->syncTask($request->user(), $task);

        $redirect = back()->with('success', 'Task status updated.');

        return $xp !== null ? $redirect->with('xp', $xp) : $redirect;
    }

    public function destroy(Task $task): RedirectResponse
    {
        Gate::authorize('delete', $task);
        $task->delete();

        return back()->with('success', 'Task deleted.');
    }
}
