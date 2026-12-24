<?php

namespace App\Models;

use App\Enums\Priority;
use App\Enums\TaskRecurrence;
use App\Enums\WorkStatus;
use Carbon\CarbonInterface;
use Database\Factories\TaskFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Task extends Model
{
    /** @use HasFactory<TaskFactory> */
    use HasFactory;

    public static function xpReward(): int
    {
        return (int) config('hub.xp.task');
    }

    public static function isFutureRecurringDate(TaskRecurrence $recurrence, ?CarbonInterface $dueDate): bool
    {
        return $recurrence !== TaskRecurrence::None
            && $dueDate !== null
            && $dueDate->copy()->startOfDay()->greaterThan(now()->startOfDay());
    }

    public function isLockedForCompletion(): bool
    {
        return self::isFutureRecurringDate($this->recurrence, $this->due_date);
    }

    protected $fillable = [
        'user_id',
        'subject_id',
        'assignment_id',
        'title',
        'description',
        'due_date',
        'priority',
        'status',
        'recurrence',
    ];

    protected function casts(): array
    {
        return [
            'due_date' => 'date:Y-m-d',
            'priority' => Priority::class,
            'status' => WorkStatus::class,
            'recurrence' => TaskRecurrence::class,
            'recurrence_spawned' => 'boolean',
            'completed_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function subject(): BelongsTo
    {
        return $this->belongsTo(Subject::class);
    }

    public function assignment(): BelongsTo
    {
        return $this->belongsTo(Assignment::class);
    }
}
