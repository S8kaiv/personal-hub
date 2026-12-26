<?php

namespace App\Http\Controllers;

use App\Enums\FinanceAccountKind;
use App\Enums\Priority;
use App\Enums\TaskRecurrence;
use App\Enums\WorkStatus;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class OnboardingController extends Controller
{
    public function show(Request $request): Response|RedirectResponse
    {
        $user = $request->user();

        if ($user->onboarded_at !== null) {
            return to_route('dashboard');
        }

        return Inertia::render('onboarding');
    }

    public function store(Request $request): RedirectResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'currency_code' => [
                'sometimes',
                'string',
                Rule::in(array_keys(config('hub.finance.currencies', []))),
            ],
            'subjects' => ['sometimes', 'array', 'max:8'],
            'subjects.*' => ['required', 'string', 'max:80'],
            'wallets' => ['sometimes', 'array', 'max:8'],
            'wallets.*.name' => ['required', 'string', 'max:80'],
            'wallets.*.kind' => ['required', Rule::enum(FinanceAccountKind::class)],
            'wallets.*.color' => ['nullable', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'add_starter_categories' => ['sometimes', 'boolean'],
            'first_task' => ['nullable', 'string', 'max:160'],
        ]);

        $colors = config('hub.colors', ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#8b5cf6', '#64748b']);

        DB::transaction(function () use ($user, $validated, $colors): void {
            if (! empty($validated['currency_code'])) {
                $user->currency_code = $validated['currency_code'];
            }

            $user->onboarded_at = now();
            $user->save();

            // Create selected / custom subjects with unique names per user
            $existingSubjects = $user->subjects()->pluck('name')->map(fn (string $n) => mb_strtolower($n))->all();
            $colorIndex = count($existingSubjects);

            foreach ($validated['subjects'] ?? [] as $rawName) {
                $name = trim($rawName);
                if ($name === '' || in_array(mb_strtolower($name), $existingSubjects, true)) {
                    continue;
                }

                $user->subjects()->create([
                    'name' => $name,
                    'color' => $colors[$colorIndex % count($colors)],
                ]);

                $existingSubjects[] = mb_strtolower($name);
                $colorIndex++;
            }

            // Create user-picked / custom starting wallets
            $existingWallets = $user->financeAccounts()->pluck('name')->map(fn (string $n) => mb_strtolower($n))->all();
            $walletColorIndex = count($existingWallets);

            foreach ($validated['wallets'] ?? [] as $wallet) {
                $name = trim($wallet['name']);
                if ($name === '' || in_array(mb_strtolower($name), $existingWallets, true)) {
                    continue;
                }

                $user->financeAccounts()->create([
                    'name' => $name,
                    'kind' => $wallet['kind'],
                    'color' => $wallet['color'] ?? $colors[$walletColorIndex % count($colors)],
                    'initial_balance_cents' => 0,
                    'synced_at' => now(),
                ]);

                $existingWallets[] = mb_strtolower($name);
                $walletColorIndex++;
            }

            // Optionally seed starter spending/income categories
            if (! empty($validated['add_starter_categories'])) {
                $existingCategories = $user->financeCategories()
                    ->get(['name', 'type'])
                    ->map(fn ($c) => $c->type->value.':'.mb_strtolower($c->name))
                    ->all();

                foreach (config('hub.finance.starter_categories', []) as $tpl) {
                    $key = $tpl['type'].':'.mb_strtolower($tpl['name']);
                    if (in_array($key, $existingCategories, true)) {
                        continue;
                    }

                    $user->financeCategories()->create([
                        'name' => $tpl['name'],
                        'type' => $tpl['type'],
                        'color' => $tpl['color'],
                    ]);
                    $existingCategories[] = $key;
                }
            }

            // Optional first Today win
            $firstTask = trim((string) ($validated['first_task'] ?? ''));
            if ($firstTask !== '') {
                $user->tasks()->create([
                    'title' => $firstTask,
                    'due_date' => $user->localNow()->toDateString(),
                    'priority' => Priority::Medium,
                    'status' => WorkStatus::Todo,
                    'recurrence' => TaskRecurrence::None,
                ]);
            }
        });

        return to_route('dashboard')->with('success', 'Welcome to Pancake! Your workspace is ready.');
    }

    public function skip(Request $request): RedirectResponse
    {
        $user = $request->user();

        if ($user->onboarded_at === null) {
            $user->onboarded_at = now();
            $user->save();
        }

        return to_route('dashboard');
    }
}
