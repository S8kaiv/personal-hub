<?php

namespace App\Http\Controllers;

use App\Enums\ExerciseDifficulty;
use App\Enums\ExerciseStatus;
use App\Http\Requests\Exercises\AttemptExerciseRequest;
use App\Http\Requests\Exercises\GenerateExercisesRequest;
use App\Http\Requests\Exercises\StoreExerciseRequest;
use App\Models\Exercise;
use App\Services\Learning\ExerciseGeneratorService;
use App\Services\Productivity\CompletionService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class ExerciseController extends Controller
{
    public function index(Request $request, ExerciseGeneratorService $generator): Response
    {
        $user = $request->user();

        $filters = [
            'status' => $request->string('status')->toString(),
            'difficulty' => $request->string('difficulty')->toString(),
            'subject_id' => $request->string('subject_id')->toString(),
        ];

        $query = $user->exercises()->with([
            'subject:id,name,color',
            'sourceNote:id,title',
        ]);

        if ($filters['subject_id'] !== '' && ctype_digit($filters['subject_id'])) {
            $query->where('subject_id', (int) $filters['subject_id']);
        }

        $exercises = $query
            ->orderByRaw("CASE WHEN status = 'pending' THEN 0 ELSE 1 END")
            ->latest('id')
            ->get();

        return Inertia::render('exercises/index', [
            'exercises' => $exercises,
            'subjects' => $user->subjects()->active()->orderBy('name')->get(['id', 'name', 'color']),
            'insights' => $generator->subjectInsights($user),
            'filters' => $filters,
        ]);
    }

    public function generate(GenerateExercisesRequest $request, ExerciseGeneratorService $generator): RedirectResponse
    {
        $data = $request->validated();
        $difficulty = ! empty($data['difficulty']) ? ExerciseDifficulty::from($data['difficulty']) : null;
        $noteId = $data['note_id'] ?? null;

        $created = $generator->generate(
            $request->user(),
            $data['subject_id'] ?? null,
            $difficulty,
            $data['count'] ?? null,
            $noteId,
        );

        if ($created->isEmpty()) {
            return back()->with(
                'error',
                $noteId !== null
                    ? 'All flashcards from this note are already in your deck — or add a few bullet points / a Key Takeaway first.'
                    : 'No fresh study notes to pull from yet. Add a note with a few key points, or create your own flashcard.',
            );
        }

        if ($noteId !== null) {
            $subjectId = $created->first()?->subject_id;
            $params = array_filter([
                'status' => ExerciseStatus::Pending->value,
                'subject_id' => $subjectId !== null ? (string) $subjectId : null,
            ]);

            return to_route('exercises.index', $params)
                ->with('success', "Ready! Added {$created->count()} flashcard(s) from your note to your practice deck.");
        }

        return back()->with('success', "Ready! Added {$created->count()} flashcard(s) to your practice deck.");
    }

    public function store(StoreExerciseRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $data['status'] = ExerciseStatus::Pending->value;

        $request->user()->exercises()->create($data);

        return back()->with('success', 'Flashcard added to your practice deck.');
    }

    public function attempt(
        AttemptExerciseRequest $request,
        Exercise $exercise,
        ExerciseGeneratorService $generator,
        CompletionService $completion,
    ): RedirectResponse {
        $data = $request->validated();
        $selfRating = $data['self_rating'] ?? null;
        $userAnswer = isset($data['user_answer']) && trim($data['user_answer']) !== ''
            ? trim($data['user_answer'])
            : null;

        $score = $generator->evaluateScore(
            $userAnswer,
            $exercise->reference_answer,
            $selfRating,
        );

        $exercise->update([
            'user_answer' => $userAnswer,
            'score' => $score,
            'status' => ExerciseStatus::Attempted,
            'attempted_at' => now(),
        ]);

        $xp = $completion->syncExercise($request->user(), $exercise);

        $message = match ($selfRating) {
            'needs_review' => 'Marked for extra practice — struggling now helps it stick later!',
            'good' => 'Nice recall! Marked as Got It.',
            'mastered' => 'Nailed it! Marked as Easy.',
            default => "Answer saved ({$score}%).",
        };

        $redirect = back()->with('success', $message);

        return $xp !== null ? $redirect->with('xp', $xp) : $redirect;
    }

    public function requeue(Exercise $exercise): RedirectResponse
    {
        Gate::authorize('update', $exercise);

        $exercise->update([
            'status' => ExerciseStatus::Pending,
        ]);

        return back()->with('success', 'Card moved back to your practice deck.');
    }

    public function destroy(Exercise $exercise): RedirectResponse
    {
        Gate::authorize('delete', $exercise);
        $exercise->delete();

        return back()->with('success', 'Flashcard deleted.');
    }
}
