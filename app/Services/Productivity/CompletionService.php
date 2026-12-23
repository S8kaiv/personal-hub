<?php

namespace App\Services\Productivity;

use App\Enums\TaskRecurrence;
use App\Enums\WorkStatus;
use App\Models\Assignment;
use App\Models\Task;
use App\Models\User;
use App\Services\Gamification\GamificationService;
use Illuminate\Support\Facades\DB;

class CompletionService
{
    public function __construct(private readonly GamificationService $gamification) {}

    /**
     * @return array{awarded: bool, xp: int, leveled_up: bool, level: int}|null
     */
    public function syncAssignment(User $user, Assignment $assignment): ?array
    {
        return DB::transaction(function () use ($user, $assignment): ?array {
            if ($assignment->status === WorkStatus::Completed) {
                if ($assignment->completed_at === null) {
                    $assignment->forceFill(['completed_at' => now()])->save();
                }

                $xp = $this->gamification->award(
                    $user,
                    'assignment',
                    $assignment->id,
                    Assignment::XP_REWARD,
                    "Completed assignment: {$assignment->title}",
                );

                return $xp['awarded'] ? $xp : null;
            }

            if ($assignment->completed_at !== null) {
                $assignment->forceFill(['completed_at' => null])->save();
            }

            return null;
        });
    }

    /**
     * @return array{awarded: bool, xp: int, leveled_up: bool, level: int}|null
     */
    public function syncTask(User $user, Task $task): ?array
    {
        return DB::transaction(function () use ($user, $task): ?array {
            if ($task->status === WorkStatus::Completed) {
                $updates = [];

                if ($task->completed_at === null) {
                    $updates['completed_at'] = now();
                }

                if ($task->recurrence !== TaskRecurrence::None && ! $task->recurrence_spawned) {
                    $updates['recurrence_spawned'] = true;
                    $this->spawnNextRecurringTask($task);
                }

                if ($updates !== []) {
                    $task->forceFill($updates)->save();
                }

                $xp = $this->gamification->award(
                    $user,
                    'task',
                    $task->id,
                    Task::XP_REWARD,
                    "Completed task: {$task->title}",
                );

                return $xp['awarded'] ? $xp : null;
            }

            if ($task->completed_at !== null) {
                $task->forceFill(['completed_at' => null])->save();
            }

            return null;
        });
    }

    private function spawnNextRecurringTask(Task $task): void
    {
        $baseDate = ($task->due_date ?? now())->copy()->startOfDay();

        $nextDueDate = match ($task->recurrence) {
            TaskRecurrence::Daily => $baseDate->addDay(),
            TaskRecurrence::Weekly => $baseDate->addWeek(),
            TaskRecurrence::Monthly => $baseDate->addMonthNoOverflow(),
            TaskRecurrence::None => $baseDate,
        };

        Task::query()->create([
            'user_id' => $task->user_id,
            'subject_id' => $task->subject_id,
            'title' => $task->title,
            'description' => $task->description,
            'due_date' => $nextDueDate->toDateString(),
            'priority' => $task->priority,
            'status' => WorkStatus::Todo,
            'recurrence' => $task->recurrence,
        ]);
    }
}
