<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\ProfileUpdateRequest;
use App\Services\Finance\CurrencyConversionService;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ProfileController extends Controller
{
    /**
     * Show the user's profile settings page.
     */
    public function edit(Request $request, CurrencyConversionService $converter): Response
    {
        $user = $request->user();
        $currentCurrency = $user->currency_code ?: (string) config('hub.finance.default_currency', 'PHP');
        $hasFinanceRecords = $user->financeAccounts()->exists()
            || $user->financeTransactions()->exists()
            || $user->financeCategories()->whereNotNull('monthly_budget_cents')->exists();

        return Inertia::render('settings/profile', [
            'mustVerifyEmail' => $user instanceof MustVerifyEmail,
            'status' => $request->session()->get('status'),
            'currencyRates' => $converter->getRatesFrom($currentCurrency),
            'hasFinanceRecords' => $hasFinanceRecords,
        ]);
    }

    /**
     * Update the user's profile settings.
     */
    public function update(ProfileUpdateRequest $request, CurrencyConversionService $converter): RedirectResponse
    {
        $user = $request->user();
        $validated = $request->validated();

        $previousCurrency = $user->currency_code ?: (string) config('hub.finance.default_currency', 'PHP');
        $nextCurrency = $validated['currency_code'] ?? $previousCurrency;
        $shouldConvert = array_key_exists('convert_existing_amounts', $validated)
            ? (bool) $validated['convert_existing_amounts']
            : true;

        $conversion = null;
        $prefetchedRate = ($nextCurrency !== $previousCurrency && $shouldConvert)
            ? $converter->getRate($previousCurrency, $nextCurrency)
            : null;

        DB::transaction(function () use ($user, $validated, $previousCurrency, $nextCurrency, $shouldConvert, $converter, $prefetchedRate, &$conversion): void {
            $user->fill([
                'name' => $validated['name'],
                'email' => $validated['email'],
                ...(array_key_exists('currency_code', $validated) ? ['currency_code' => $validated['currency_code']] : []),
                ...(array_key_exists('daily_digest_enabled', $validated) ? ['daily_digest_enabled' => (bool) $validated['daily_digest_enabled']] : []),
            ]);

            if ($user->isDirty('email')) {
                $user->email_verified_at = null;
            }

            $user->save();

            if ($nextCurrency !== $previousCurrency && $shouldConvert) {
                $conversion = $converter->convertUserAmounts($user, $previousCurrency, $nextCurrency, $prefetchedRate);
            }
        });

        if ($conversion !== null && $conversion['converted']) {
            $formattedRate = rtrim(rtrim(number_format($conversion['rate'], 4, '.', ''), '0'), '.');
            $sourceLabel = $conversion['source'] === 'live' ? 'live rate' : 'estimated rate';

            return to_route('profile.edit')->with(
                'success',
                "Currency changed to {$nextCurrency} and amounts converted (1 {$previousCurrency} = {$formattedRate} {$nextCurrency}, {$sourceLabel}).",
            );
        }

        return to_route('profile.edit');
    }

    /**
     * Download all data belonging to the authenticated user as JSON.
     */
    public function export(Request $request): StreamedResponse
    {
        $user = $request->user();

        $payload = [
            'app' => config('app.name', 'Pancake'),
            'exported_at' => now()->toIso8601String(),
            'account' => $user->only([
                'id',
                'name',
                'email',
                'email_verified_at',
                'currency_code',
                'timezone',
                'daily_digest_enabled',
                'total_xp',
                'current_level',
                'current_streak',
                'longest_streak',
                'created_at',
            ]),
            'subjects' => $user->subjects()->orderBy('id')->get()->toArray(),
            'assignments' => $user->assignments()->orderBy('id')->get()->toArray(),
            'tasks' => $user->tasks()->orderBy('id')->get()->toArray(),
            'notes' => $user->notes()->orderBy('id')->get()->toArray(),
            'study_sessions' => $user->studySessions()->orderBy('id')->get()->toArray(),
            'exercises' => $user->exercises()->orderBy('id')->get()->toArray(),
            'finance_accounts' => $user->financeAccounts()->orderBy('id')->get()->toArray(),
            'finance_categories' => $user->financeCategories()->orderBy('id')->get()->toArray(),
            'finance_transactions' => $user->financeTransactions()->orderBy('id')->get()->toArray(),
            'xp_logs' => $user->xpLogs()->orderBy('id')->get()->toArray(),
        ];

        $filename = sprintf('pancake-export-%s.json', now()->format('Y-m-d'));

        return response()->streamDownload(function () use ($payload): void {
            echo json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        }, $filename, [
            'Content-Type' => 'application/json; charset=utf-8',
        ]);
    }

    /**
     * Delete the user's account.
     */
    public function destroy(Request $request): RedirectResponse
    {
        $request->validate([
            'password' => ['required', 'current_password'],
        ]);

        $user = $request->user();

        Auth::logout();

        $user->delete();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/');
    }
}
