<?php

namespace App\Services\Learning;

use App\Enums\ExerciseDifficulty;
use App\Enums\ExerciseStatus;
use App\Models\Exercise;
use App\Models\Note;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class ExerciseGeneratorService
{
    /**
     * Compute per-subject accuracy, weak-area flags, and recommended difficulty.
     *
     * @return Collection<int, array{
     *     subject_id: int,
     *     subject_name: string,
     *     subject_color: string,
     *     attempted_count: int,
     *     pending_count: int,
     *     average_score: int|null,
     *     is_weak_area: bool,
     *     recommended_difficulty: string
     * }>
     */
    public function subjectInsights(User $user): Collection
    {
        $weakThreshold = (int) config('hub.exercises.weak_area_threshold_pct');
        $mediumThreshold = (int) config('hub.exercises.difficulty_thresholds.medium');
        $hardThreshold = (int) config('hub.exercises.difficulty_thresholds.hard');

        $subjects = $user->subjects()->active()->orderBy('name')->get(['id', 'name', 'color']);
        $statsBySubject = $user->exercises()
            ->whereNotNull('subject_id')
            ->selectRaw("
                subject_id,
                SUM(CASE WHEN status = 'attempted' THEN 1 ELSE 0 END) AS attempted_count,
                SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_count,
                AVG(CASE WHEN status = 'attempted' THEN score ELSE NULL END) AS avg_score
            ")
            ->groupBy('subject_id')
            ->get()
            ->keyBy('subject_id');

        return $subjects
            ->map(function ($subject) use ($statsBySubject, $weakThreshold, $mediumThreshold, $hardThreshold): array {
                $row = $statsBySubject->get($subject->id);
                $attempted = (int) ($row->attempted_count ?? 0);
                $pending = (int) ($row->pending_count ?? 0);
                $avg = $attempted > 0 && $row?->avg_score !== null ? (int) round((float) $row->avg_score) : null;

                $recommended = match (true) {
                    $avg === null || $avg < $mediumThreshold => ExerciseDifficulty::Easy->value,
                    $avg < $hardThreshold => ExerciseDifficulty::Medium->value,
                    default => ExerciseDifficulty::Hard->value,
                };

                return [
                    'subject_id' => $subject->id,
                    'subject_name' => $subject->name,
                    'subject_color' => $subject->color,
                    'attempted_count' => $attempted,
                    'pending_count' => $pending,
                    'average_score' => $avg,
                    'is_weak_area' => $avg !== null && $avg < $weakThreshold,
                    'recommended_difficulty' => $recommended,
                ];
            })
            ->sortBy(fn (array $item) => [
                $item['is_weak_area'] ? 0 : ($item['attempted_count'] === 0 ? 1 : 2),
                $item['average_score'] ?? -1,
                $item['subject_name'],
            ])
            ->values();
    }

    /**
     * Generate personalized flashcards from the user's notes, prioritized by weak areas.
     * Recycles existing reviewed cards on the same row when no unseen note points remain
     * so users can keep practicing without duplicating cards or farming XP.
     *
     * @return Collection<int, Exercise>
     */
    public function generate(
        User $user,
        ?int $subjectId = null,
        ?ExerciseDifficulty $difficulty = null,
        ?int $count = null,
        ?int $noteId = null,
    ): Collection {
        $requestedSubjectId = $subjectId;
        $batchSize = $count ?? (int) config('hub.exercises.default_batch_size');
        $insights = $this->subjectInsights($user);

        if ($noteId !== null) {
            $targetNote = $user->notes()->whereKey($noteId)->first();
            if ($targetNote === null) {
                return collect();
            }

            $subjectId = $targetNote->subject_id;
        } elseif ($subjectId === null && $insights->isNotEmpty()) {
            $subjectWithNotesIds = $user->notes()->whereNotNull('subject_id')->pluck('subject_id')->unique()->all();
            $preferred = $insights->first(fn (array $i) => in_array($i['subject_id'], $subjectWithNotesIds, true))
                ?? $insights->first();
            $subjectId = $preferred['subject_id'] ?? null;
        }

        if ($difficulty === null) {
            $matchedInsight = $subjectId !== null ? $insights->firstWhere('subject_id', $subjectId) : null;
            $difficulty = ExerciseDifficulty::tryFrom((string) ($matchedInsight['recommended_difficulty'] ?? ''))
                ?? ExerciseDifficulty::Easy;
        }

        $candidates = $this->extractCandidates($user, $subjectId, $noteId);
        if ($candidates->isEmpty() && $requestedSubjectId === null && $noteId === null) {
            $candidates = $this->extractCandidates($user, null, null);
        }

        $existingPrompts = $user->exercises()
            ->pluck('prompt')
            ->all();

        $created = collect();

        foreach ($candidates as $candidate) {
            if ($created->count() >= $batchSize) {
                break;
            }

            [$prompt, $hint, $reference] = $this->buildExerciseFromCandidate($candidate, $difficulty);

            if (in_array($prompt, $existingPrompts, true)) {
                continue;
            }

            $existingPrompts[] = $prompt;
            $created->push($user->exercises()->create([
                'subject_id' => $candidate['subject_id'] ?? $subjectId,
                'source_note_id' => $candidate['note_id'],
                'difficulty' => $difficulty,
                'status' => ExerciseStatus::Pending,
                'prompt' => $prompt,
                'hint' => $hint,
                'reference_answer' => $reference,
            ]));
        }

        $remaining = $batchSize - $created->count();
        if ($remaining > 0) {
            $recycleQuery = $user->exercises()
                ->where('status', ExerciseStatus::Attempted->value);

            if ($noteId !== null) {
                $recycleQuery->where('source_note_id', $noteId);
            } elseif ($subjectId !== null) {
                $recycleQuery->where('subject_id', $subjectId);
            }

            $recycled = $recycleQuery
                ->orderByRaw('COALESCE(score, 0) ASC')
                ->orderBy('attempted_at')
                ->limit($remaining)
                ->get();

            if ($recycled->isEmpty() && $requestedSubjectId === null && $noteId === null) {
                $recycled = $user->exercises()
                    ->where('status', ExerciseStatus::Attempted->value)
                    ->orderByRaw('COALESCE(score, 0) ASC')
                    ->orderBy('attempted_at')
                    ->limit($remaining)
                    ->get();
            }

            foreach ($recycled as $exercise) {
                $exercise->update(['status' => ExerciseStatus::Pending]);
                $created->push($exercise);
            }
        }

        return $created;
    }

    // shortcut: keyword-overlap scorer; upgrade to semantic embeddings if external LLM grading is added later.
    public function evaluateScore(?string $userAnswer, string $referenceAnswer, ?string $selfRating = null): int
    {
        $ratings = config('hub.exercises.self_ratings', []);
        if ($selfRating !== null && array_key_exists($selfRating, $ratings)) {
            return (int) $ratings[$selfRating];
        }

        $answer = (string) $userAnswer;
        $extractTokens = static function (string $text): array {
            preg_match_all('/[\p{L}\p{N}]{3,}/u', mb_strtolower($text), $matches);

            return array_values(array_unique($matches[0] ?? []));
        };

        $refTokens = $extractTokens($referenceAnswer);
        if ($refTokens === []) {
            return trim($answer) !== '' ? 100 : 0;
        }

        $ansTokens = array_flip($extractTokens($answer));
        $matched = count(array_filter($refTokens, fn (string $token) => isset($ansTokens[$token])));

        return (int) min(100, round(($matched / count($refTokens)) * 100));
    }

    /**
     * @return Collection<int, array{subject_id: int|null, note_id: int|null, topic: string, detail: string, source_title: string}>
     */
    private function extractCandidates(User $user, ?int $subjectId, ?int $noteId = null): Collection
    {
        $notesQuery = $user->notes()->orderByDesc('is_pinned')->latest('updated_at');
        if ($noteId !== null) {
            $notesQuery->whereKey($noteId);
        } elseif ($subjectId !== null) {
            $notesQuery->where('subject_id', $subjectId);
        }

        $candidates = collect();

        /** @var Note $note */
        foreach ($notesQuery->get() as $note) {
            $summary = trim((string) $note->summary);
            if (mb_strlen($summary) >= 18) {
                $candidates->push([
                    'subject_id' => $note->subject_id,
                    'note_id' => $note->id,
                    'topic' => "{$note->title} (Key Takeaway)",
                    'detail' => $summary,
                    'source_title' => $note->title,
                ]);
            }

            $currentHeading = $note->title;
            $lines = preg_split('/\R+/', trim($note->content)) ?: [];

            foreach ($lines as $rawLine) {
                $line = trim($rawLine);
                if ($line === '') {
                    continue;
                }

                if (preg_match('/^#{1,4}\s+(.+)$/', $line, $headingMatch) === 1) {
                    $currentHeading = trim($headingMatch[1]);

                    continue;
                }

                $cleaned = trim(preg_replace('/^[-*•\d.)\s]+/', '', $line) ?? $line);
                if (mb_strlen($cleaned) < 18) {
                    continue;
                }

                if (preg_match('/^\*{0,2}([^:*\-]{3,60})\*{0,2}\s*(?::|—|–|\s-\s)\s*(.{12,})$/u', $cleaned, $pairMatch) === 1) {
                    $candidates->push([
                        'subject_id' => $note->subject_id,
                        'note_id' => $note->id,
                        'topic' => trim($pairMatch[1]),
                        'detail' => trim($pairMatch[2]),
                        'source_title' => $note->title,
                    ]);
                } else {
                    $candidates->push([
                        'subject_id' => $note->subject_id,
                        'note_id' => $note->id,
                        'topic' => $currentHeading,
                        'detail' => $cleaned,
                        'source_title' => $note->title,
                    ]);
                }
            }
        }

        return $candidates;
    }

    /**
     * @param  array{subject_id: int|null, note_id: int|null, topic: string, detail: string, source_title: string}  $candidate
     * @return array{0: string, 1: string|null, 2: string}
     */
    private function buildExerciseFromCandidate(array $candidate, ExerciseDifficulty $difficulty): array
    {
        $topic = $candidate['topic'];
        $detail = $candidate['detail'];

        return match ($difficulty) {
            ExerciseDifficulty::Easy => [
                "What is \"{$topic}\"?",
                'Hint: '.Str::words($detail, 5, '...'),
                $detail,
            ],
            ExerciseDifficulty::Medium => [
                "Explain \"{$topic}\" in your own words.",
                'Hint: '.Str::words($detail, 4, '...'),
                $detail,
            ],
            ExerciseDifficulty::Hard => [
                "How does \"{$topic}\" work, and why does it matter?",
                null,
                "{$topic}: {$detail}",
            ],
        };
    }
}
