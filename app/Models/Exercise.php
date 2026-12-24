<?php

namespace App\Models;

use App\Enums\ExerciseDifficulty;
use App\Enums\ExerciseStatus;
use Database\Factories\ExerciseFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Exercise extends Model
{
    /** @use HasFactory<ExerciseFactory> */
    use HasFactory;

    protected $fillable = [
        'user_id',
        'subject_id',
        'source_note_id',
        'difficulty',
        'status',
        'prompt',
        'hint',
        'reference_answer',
        'user_answer',
        'score',
        'attempted_at',
    ];

    protected function casts(): array
    {
        return [
            'difficulty' => ExerciseDifficulty::class,
            'status' => ExerciseStatus::class,
            'score' => 'integer',
            'attempted_at' => 'datetime',
        ];
    }

    public function xpReward(): int
    {
        return (int) config("hub.xp.exercise.{$this->difficulty->value}");
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function subject(): BelongsTo
    {
        return $this->belongsTo(Subject::class);
    }

    public function sourceNote(): BelongsTo
    {
        return $this->belongsTo(Note::class, 'source_note_id');
    }
}
