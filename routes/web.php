<?php

use App\Http\Controllers\AssignmentController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\ExerciseController;
use App\Http\Controllers\Finance\FinanceAccountController;
use App\Http\Controllers\Finance\FinanceCategoryController;
use App\Http\Controllers\Finance\FinanceController;
use App\Http\Controllers\NoteController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\OnboardingController;
use App\Http\Controllers\StudySessionController;
use App\Http\Controllers\SubjectController;
use App\Http\Controllers\TaskController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    return Inertia::render('welcome');
})->name('home');

foreach (['privacy', 'terms', 'support', 'account-deletion'] as $legalPage) {
    Route::get($legalPage, fn () => Inertia::render('legal', [
        'page' => $legalPage,
        'supportEmail' => (string) config('hub.support_email'),
    ]))->name("legal.{$legalPage}");
}

Route::middleware(['auth'])->group(function () {
    Route::get('onboarding', [OnboardingController::class, 'show'])->name('onboarding.show');
    Route::post('onboarding', [OnboardingController::class, 'store'])->name('onboarding.store');
    Route::post('onboarding/skip', [OnboardingController::class, 'skip'])->name('onboarding.skip');

    Route::get('dashboard', DashboardController::class)->name('dashboard');

    Route::resource('subjects', SubjectController::class)
        ->only(['index', 'show', 'store', 'update', 'destroy']);
    Route::patch('subjects/{subject}/archive', [SubjectController::class, 'toggleArchive'])
        ->name('subjects.archive');

    Route::resource('assignments', AssignmentController::class)
        ->only(['index', 'store', 'update', 'destroy']);
    Route::patch('assignments/{assignment}/status', [AssignmentController::class, 'updateStatus'])
        ->name('assignments.status');

    Route::resource('tasks', TaskController::class)
        ->only(['index', 'store', 'update', 'destroy']);
    Route::patch('tasks/{task}/status', [TaskController::class, 'updateStatus'])
        ->name('tasks.status');
    Route::patch('tasks/{task}/schedule', [TaskController::class, 'schedule'])
        ->name('tasks.schedule');

    Route::resource('notes', NoteController::class)
        ->only(['index', 'store', 'update', 'destroy']);
    Route::patch('notes/{note}/pin', [NoteController::class, 'togglePin'])
        ->name('notes.pin');

    Route::resource('study-sessions', StudySessionController::class)
        ->only(['index', 'store', 'update', 'destroy']);
    Route::patch('study-sessions/{study_session}/status', [StudySessionController::class, 'updateStatus'])
        ->name('study-sessions.status');
    Route::patch('study-sessions/{study_session}/reschedule', [StudySessionController::class, 'reschedule'])
        ->name('study-sessions.reschedule');

    Route::get('finance', [FinanceController::class, 'index'])->name('finance.index');
    Route::post('finance/quick-log', [FinanceController::class, 'quickLog'])->name('finance.quick-log');
    Route::post('finance/starter-setup', [FinanceAccountController::class, 'seedStarters'])->name('finance.starter-setup');
    Route::post('finance/accounts', [FinanceAccountController::class, 'store'])->name('finance.accounts.store');
    Route::patch('finance/accounts/{account}', [FinanceAccountController::class, 'update'])->name('finance.accounts.update');
    Route::patch('finance/accounts/{account}/sync-balance', [FinanceAccountController::class, 'syncBalance'])->name('finance.accounts.sync-balance');
    Route::delete('finance/accounts/{account}', [FinanceAccountController::class, 'destroy'])->name('finance.accounts.destroy');
    Route::post('finance/transactions', [FinanceController::class, 'store'])->name('finance.transactions.store');
    Route::patch('finance/transactions/{transaction}', [FinanceController::class, 'update'])->name('finance.transactions.update');
    Route::delete('finance/transactions/{transaction}', [FinanceController::class, 'destroy'])->name('finance.transactions.destroy');
    Route::post('finance/categories', [FinanceCategoryController::class, 'store'])->name('finance.categories.store');
    Route::patch('finance/categories/{category}', [FinanceCategoryController::class, 'update'])->name('finance.categories.update');
    Route::delete('finance/categories/{category}', [FinanceCategoryController::class, 'destroy'])->name('finance.categories.destroy');

    Route::get('exercises', [ExerciseController::class, 'index'])->name('exercises.index');
    Route::post('exercises/generate', [ExerciseController::class, 'generate'])->name('exercises.generate');
    Route::post('exercises', [ExerciseController::class, 'store'])->name('exercises.store');
    Route::patch('exercises/{exercise}/attempt', [ExerciseController::class, 'attempt'])->name('exercises.attempt');
    Route::patch('exercises/{exercise}/requeue', [ExerciseController::class, 'requeue'])->name('exercises.requeue');
    Route::delete('exercises/{exercise}', [ExerciseController::class, 'destroy'])->name('exercises.destroy');

    Route::post('notifications/read-all', [NotificationController::class, 'markAllRead'])->name('notifications.read-all');
    Route::post('notifications/{notification}/read', [NotificationController::class, 'markRead'])->name('notifications.read');
    Route::patch('settings/timezone', [NotificationController::class, 'updateTimezone'])->name('settings.timezone');
});

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
