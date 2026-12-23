<?php

namespace App\Http\Controllers;

use App\Http\Requests\Subjects\StoreSubjectRequest;
use App\Http\Requests\Subjects\UpdateSubjectRequest;
use App\Models\Subject;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class SubjectController extends Controller
{
    public function index(Request $request): Response
    {
        $subjects = $request->user()
            ->subjects()
            ->orderBy('name')
            ->get(['id', 'name', 'color', 'created_at']);

        return Inertia::render('subjects/index', [
            'subjects' => $subjects,
        ]);
    }

    public function store(StoreSubjectRequest $request): RedirectResponse
    {
        $request->user()->subjects()->create($request->validated());

        return back()->with('success', 'Subject created.');
    }

    public function update(UpdateSubjectRequest $request, Subject $subject): RedirectResponse
    {
        $subject->update($request->validated());

        return back()->with('success', 'Subject updated.');
    }

    public function destroy(Subject $subject): RedirectResponse
    {
        Gate::authorize('delete', $subject);
        $subject->delete();

        return back()->with('success', 'Subject deleted');
    }
}
