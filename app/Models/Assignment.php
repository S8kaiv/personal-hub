<?php

namespace App\Models;

use App\Enums\Priority;
use App\Enums\WorkStatus;
use Database\Factories\AssignmentFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Assignment extends Model
{
    /** @use HasFactory<AssignmentFactory> */
    use HasFactory;

    public static function xpReward(): int
    {
        return (int) config('hub.xp.assignment');
    }

    protected $fillable = [
        'user_id',
        'subject_id',
        'title',
        'description',
        'due_at',
        'estimated_minutes',
        'priority',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'due_at' => 'datetime',
            'estimated_minutes' => 'integer',
            'priority' => Priority::class,
            'status' => WorkStatus::class,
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

    public function tasks(): HasMany
    {
        return $this->hasMany(Task::class);
    }

    public function studySessions(): HasMany
    {
        return $this->hasMany(StudySession::class);
    }
}
