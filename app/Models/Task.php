<?php

namespace App\Models;

use App\Enums\Priority;
use App\Enums\TaskRecurrence;
use App\Enums\WorkStatus;
use Database\Factories\TaskFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Task extends Model
{
    /** @use HasFactory<TaskFactory> */
    use HasFactory;

    public const XP_REWARD = 20;

    protected $fillable = [
        'user_id',
        'subject_id',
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
}
