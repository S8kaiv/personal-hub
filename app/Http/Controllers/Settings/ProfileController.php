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

        DB::transaction(function () use ($user, $validated, $previousCurrency, $nextCurrency, $shouldConvert, $converter, &$conversion): void {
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
                $conversion = $converter->convertUserAmounts($user, $previousCurrency, $nextCurrency);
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
