<?php

namespace App\Http\Controllers;

use App\Http\Requests\Notes\StoreNoteRequest;
use App\Http\Requests\Notes\UpdateNoteRequest;
use App\Models\Note;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class NoteController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();

        $filters = [
            'subject_id' => $request->string('subject_id')->toString(),
            'pinned' => $request->string('pinned')->toString(),
            'search' => trim($request->string('search')->toString()),
        ];

        $query = $user->notes()->with('subject:id,name,color');

        if ($filters['subject_id'] !== '' && ctype_digit($filters['subject_id'])) {
            $query->where('subject_id', (int) $filters['subject_id']);
        }

        if ($filters['pinned'] === '1') {
            $query->where('is_pinned', true);
        }

        if ($filters['search'] !== '') {
            $escaped = addcslashes(mb_strtolower($filters['search']), '%_\\');
            $pattern = "%{$escaped}%";

            $query->where(function ($subQuery) use ($pattern) {
                $subQuery
                    ->whereRaw('LOWER(title) LIKE ?', [$pattern])
                    ->orWhereRaw("LOWER(COALESCE(summary, '')) LIKE ?", [$pattern])
                    ->orWhereRaw('LOWER(content) LIKE ?', [$pattern]);
            });
        }

        $notes = $query
            ->orderByDesc('is_pinned')
            ->latest('updated_at')
            ->latest('id')
            ->get();

        return Inertia::render('notes/index', [
            'notes' => $notes,
            'subjects' => $user->subjects()->active()->orderBy('name')->get(['id', 'name', 'color']),
            'filters' => $filters,
        ]);
    }

    public function store(StoreNoteRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $data['is_pinned'] ??= false;

        $request->user()->notes()->create($data);

        return back()->with('success', 'Note saved.');
    }

    public function update(UpdateNoteRequest $request, Note $note): RedirectResponse
    {
        $note->update($request->validated());

        return back()->with('success', 'Note updated.');
    }

    public function togglePin(Note $note): RedirectResponse
    {
        Gate::authorize('update', $note);

        $note->update(['is_pinned' => ! $note->is_pinned]);

        return back()->with('success', $note->is_pinned ? 'Note pinned.' : 'Note unpinned.');
    }

    public function destroy(Note $note): RedirectResponse
    {
        Gate::authorize('delete', $note);
        $note->delete();

        return back()->with('success', 'Note deleted.');
    }
}
