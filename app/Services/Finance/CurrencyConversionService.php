<?php

namespace App\Services\Finance;

use App\Models\FinanceAccount;
use App\Models\FinanceCategory;
use App\Models\FinanceTransaction;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Throwable;

class CurrencyConversionService
{
    /**
     * Fetch exchange rates relative to $baseCurrency for all supported currencies.
     *
     * @return array{base: string, rates: array<string, float>, source: 'live'|'fallback', as_of: ?string}
     */
    public function getRatesFrom(string $baseCurrency): array
    {
        $base = strtoupper($baseCurrency);
        $supported = array_keys(config('hub.finance.currencies', []));

        if (! in_array($base, $supported, true)) {
            $base = (string) config('hub.finance.default_currency', 'PHP');
        }

        $cacheKey = "finance.exchange_rates.v1.{$base}";
        $cached = Cache::get($cacheKey);
        if (is_array($cached) && isset($cached['rates']) && is_array($cached['rates'])) {
            return $cached;
        }

        if ((bool) config('hub.finance.live_exchange_rates', true)) {
            $live = $this->fetchLiveRates($base, $supported);
            if ($live !== null) {
                $ttlMinutes = max(5, (int) config('hub.finance.exchange_rate_cache_minutes', 360));
                Cache::put($cacheKey, $live, now()->addMinutes($ttlMinutes));

                return $live;
            }
        }

        return $this->buildFallbackRates($base, $supported);
    }

    /**
     * Get the exchange rate multiplier to convert 1 unit of $from into $to.
     *
     * @return array{rate: float, source: 'live'|'fallback', as_of: ?string}
     */
    public function getRate(string $from, string $to): array
    {
        $fromCode = strtoupper($from);
        $toCode = strtoupper($to);

        if ($fromCode === $toCode) {
            return [
                'rate' => 1.0,
                'source' => 'live',
                'as_of' => null,
            ];
        }

        $bundle = $this->getRatesFrom($fromCode);
        $rate = $bundle['rates'][$toCode] ?? null;

        if (! is_numeric($rate) || (float) $rate <= 0) {
            $fallback = $this->buildFallbackRates($fromCode, [$fromCode, $toCode]);

            return [
                'rate' => (float) ($fallback['rates'][$toCode] ?? 1.0),
                'source' => 'fallback',
                'as_of' => null,
            ];
        }

        return [
            'rate' => (float) $rate,
            'source' => $bundle['source'],
            'as_of' => $bundle['as_of'],
        ];
    }

    /**
     * Atomically convert all of a user's stored finance amounts from one currency to another.
     *
     * @return array{converted: bool, rate: float, source: 'live'|'fallback', as_of: ?string, accounts: int, transactions: int, categories: int}
     */
    public function convertUserAmounts(User $user, string $from, string $to): array
    {
        $fromCode = strtoupper($from);
        $toCode = strtoupper($to);

        if ($fromCode === $toCode) {
            return [
                'converted' => false,
                'rate' => 1.0,
                'source' => 'live',
                'as_of' => null,
                'accounts' => 0,
                'transactions' => 0,
                'categories' => 0,
            ];
        }

        $rateInfo = $this->getRate($fromCode, $toCode);
        $rate = $rateInfo['rate'];

        $counts = DB::transaction(function () use ($user, $rate): array {
            $accountsUpdated = 0;
            FinanceAccount::query()
                ->where('user_id', $user->id)
                ->get()
                ->each(function (FinanceAccount $account) use ($rate, &$accountsUpdated): void {
                    if ($account->initial_balance_cents === 0) {
                        return;
                    }

                    $account->initial_balance_cents = (int) round($account->initial_balance_cents * $rate);
                    $account->save();
                    $accountsUpdated++;
                });

            $transactionsUpdated = 0;
            FinanceTransaction::query()
                ->where('user_id', $user->id)
                ->get()
                ->each(function (FinanceTransaction $tx) use ($rate, &$transactionsUpdated): void {
                    $tx->amount_cents = max(1, (int) round($tx->amount_cents * $rate));
                    $tx->save();
                    $transactionsUpdated++;
                });

            $categoriesUpdated = 0;
            FinanceCategory::query()
                ->where('user_id', $user->id)
                ->whereNotNull('monthly_budget_cents')
                ->get()
                ->each(function (FinanceCategory $category) use ($rate, &$categoriesUpdated): void {
                    $category->monthly_budget_cents = max(1, (int) round($category->monthly_budget_cents * $rate));
                    $category->save();
                    $categoriesUpdated++;
                });

            return [
                'accounts' => $accountsUpdated,
                'transactions' => $transactionsUpdated,
                'categories' => $categoriesUpdated,
            ];
        });

        return [
            'converted' => ($counts['accounts'] + $counts['transactions'] + $counts['categories']) > 0,
            'rate' => $rate,
            'source' => $rateInfo['source'],
            'as_of' => $rateInfo['as_of'],
            'accounts' => $counts['accounts'],
            'transactions' => $counts['transactions'],
            'categories' => $counts['categories'],
        ];
    }

    /**
     * @param  list<string>  $supported
     * @return ?array{base: string, rates: array<string, float>, source: 'live', as_of: ?string}
     */
    private function fetchLiveRates(string $base, array $supported): ?array
    {
        $endpoint = (string) config('hub.finance.exchange_rate_endpoint', 'https://api.frankfurter.dev/v1/latest');
        $targets = array_values(array_filter($supported, fn (string $code) => $code !== $base));

        if ($targets === []) {
            return null;
        }

        try {
            $response = Http::timeout(4)
                ->acceptJson()
                ->get($endpoint, [
                    'base' => $base,
                    'symbols' => implode(',', $targets),
                ]);

            if (! $response->successful()) {
                return null;
            }

            $payload = $response->json();
            if (! is_array($payload) || ! isset($payload['rates']) || ! is_array($payload['rates'])) {
                return null;
            }

            $rates = [$base => 1.0];
            foreach ($targets as $code) {
                $val = $payload['rates'][$code] ?? null;
                if (is_numeric($val) && (float) $val > 0) {
                    $rates[$code] = (float) $val;
                }
            }

            if (count($rates) <= 1) {
                return null;
            }

            // Fill any missing currency using fallback cross-rates so the map is always complete
            $fallback = $this->buildFallbackRates($base, $supported);
            foreach ($supported as $code) {
                if (! isset($rates[$code]) && isset($fallback['rates'][$code])) {
                    $rates[$code] = $fallback['rates'][$code];
                }
            }

            return [
                'base' => $base,
                'rates' => $rates,
                'source' => 'live',
                'as_of' => is_string($payload['date'] ?? null) ? $payload['date'] : null,
            ];
        } catch (Throwable) {
            return null;
        }
    }

    /**
     * @param  list<string>  $supported
     * @return array{base: string, rates: array<string, float>, source: 'fallback', as_of: null}
     */
    private function buildFallbackRates(string $base, array $supported): array
    {
        $usdRates = config('hub.finance.fallback_rates_usd', []);
        $basePerUsd = (float) ($usdRates[$base] ?? 1.0);
        if ($basePerUsd <= 0) {
            $basePerUsd = 1.0;
        }

        $rates = [$base => 1.0];
        foreach ($supported as $code) {
            if ($code === $base) {
                continue;
            }
            $targetPerUsd = (float) ($usdRates[$code] ?? 1.0);
            $rates[$code] = round($targetPerUsd / $basePerUsd, 6);
        }

        return [
            'base' => $base,
            'rates' => $rates,
            'source' => 'fallback',
            'as_of' => null,
        ];
    }
}
