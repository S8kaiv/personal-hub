<?php

namespace App\Services\Productivity;

use App\Enums\ExerciseStatus;
use App\Enums\StudySessionStatus;
use App\Enums\TaskRecurrence;
use App\Enums\WorkStatus;
use App\Models\Assignment;
use App\Models\Exercise;
use App\Models\StudySession;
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
                    Assignment::xpReward(),
                    "Completed assignment: {$assignment->title}",
                );

                return $xp['awarded'] ? $xp : null;
            }

            if ($assignment->completed_at !== null) {
                $assignment->forceFill(['completed_at' => null])->save();
            }

            return $this->gamification->revoke($user, 'assignment', $assignment->id);
        });
    }

    /**
     * @return array{awarded: bool, xp: int, leveled_up: bool, level: int}|null
     */
    public function syncTask(User $user, Task $task): ?array
    {
        return DB::transaction(function () use ($user, $task): ?array {
            $lockedTask = Task::query()->lockForUpdate()->findOrFail($task->id);

            if ($lockedTask->status === WorkStatus::Completed) {
                $updates = [];

                if ($lockedTask->completed_at === null) {
                    $updates['completed_at'] = now();
                }

                if ($lockedTask->recurrence !== TaskRecurrence::None && ! $lockedTask->recurrence_spawned) {
                    $updates['recurrence_spawned'] = true;
                    $this->spawnNextRecurringTask($user, $lockedTask);
                }

                if ($updates !== []) {
                    $lockedTask->forceFill($updates)->save();
                }

                $xp = $this->gamification->award(
                    $user,
                    'task',
                    $lockedTask->id,
                    Task::xpReward(),
                    "Completed task: {$lockedTask->title}",
                );

                return $xp['awarded'] ? $xp : null;
            }

            if ($lockedTask->completed_at !== null) {
                $lockedTask->forceFill(['completed_at' => null])->save();
            }

            return $this->gamification->revoke($user, 'task', $lockedTask->id);
        });
    }

    /**
     * @return array{awarded: bool, xp: int, leveled_up: bool, level: int}|null
     */
    public function syncStudySession(User $user, StudySession $studySession): ?array
    {
        return DB::transaction(function () use ($user, $studySession): ?array {
            if ($studySession->status === StudySessionStatus::Completed) {
                if ($studySession->completed_at === null) {
                    $studySession->forceFill(['completed_at' => now()])->save();
                }

                $xp = $this->gamification->award(
                    $user,
                    'study_session',
                    $studySession->id,
                    StudySession::xpReward(),
                    "Completed study session: {$studySession->title}",
                );

                return $xp['awarded'] ? $xp : null;
            }

            if ($studySession->completed_at !== null) {
                $studySession->forceFill(['completed_at' => null])->save();
            }

            return $this->gamification->revoke($user, 'study_session', $studySession->id);
        });
    }

    /**
     * @return array{awarded: bool, xp: int, leveled_up: bool, level: int}|null
     */
    public function syncExercise(User $user, Exercise $exercise): ?array
    {
        return DB::transaction(function () use ($user, $exercise): ?array {
            if ($exercise->status !== ExerciseStatus::Attempted) {
                return null;
            }

            if ($exercise->attempted_at === null) {
                $exercise->forceFill(['attempted_at' => now()])->save();
            }

            $xp = $this->gamification->award(
                $user,
                'exercise',
                $exercise->id,
                $exercise->xpReward(),
                "Practiced {$exercise->difficulty->value} exercise",
            );

            return $xp['awarded'] ? $xp : null;
        });
    }

    private function spawnNextRecurringTask(User $user, Task $task): void
    {
        // Anchor overdue/backdated recurring tasks to the user's local today so spawned occurrences always land in the future.
        $today = $user->localNow()->startOfDay();
        $baseDate = $task->due_date !== null && $task->due_date->toDateString() > $today->toDateString()
            ? $task->due_date->copy()->startOfDay()
            : $today;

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
