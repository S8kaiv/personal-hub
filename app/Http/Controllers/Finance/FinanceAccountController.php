<?php

namespace App\Http\Controllers\Finance;

use App\Http\Controllers\Controller;
use App\Http\Requests\Finance\StoreFinanceAccountRequest;
use App\Http\Requests\Finance\SyncFinanceAccountBalanceRequest;
use App\Http\Requests\Finance\UpdateFinanceAccountRequest;
use App\Models\FinanceAccount;
use App\Models\FinanceTransaction;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class FinanceAccountController extends Controller
{
    public function store(StoreFinanceAccountRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $balanceCents = isset($data['balance']) && $data['balance'] !== ''
            ? FinanceTransaction::toCents($data['balance'])
            : 0;

        $request->user()->financeAccounts()->create([
            'name' => trim($data['name']),
            'kind' => $data['kind'],
            'color' => $data['color'],
            'initial_balance_cents' => $balanceCents,
            'synced_at' => now(),
        ]);

        return back()->with('success', "Wallet \"{$data['name']}\" added.");
    }

    public function update(UpdateFinanceAccountRequest $request, FinanceAccount $account): RedirectResponse
    {
        $data = $request->validated();

        $account->update([
            'name' => trim($data['name']),
            'kind' => $data['kind'],
            'color' => $data['color'],
        ]);

        return back()->with('success', "Wallet \"{$account->name}\" updated.");
    }

    public function syncBalance(SyncFinanceAccountBalanceRequest $request, FinanceAccount $account): RedirectResponse
    {
        $targetCents = FinanceTransaction::toCents($request->validated()['balance']);

        DB::transaction(function () use ($account, $targetCents): void {
            $locked = FinanceAccount::query()->lockForUpdate()->findOrFail($account->id);
            $currentLiveCents = $locked->computeLiveBalanceCents();
            $delta = $targetCents - $currentLiveCents;

            $locked->update([
                'initial_balance_cents' => $locked->initial_balance_cents + $delta,
                'synced_at' => now(),
            ]);
        });

        return back()->with('success', "{$account->name} balance matched to your bank/wallet app.");
    }

    public function destroy(FinanceAccount $account): RedirectResponse
    {
        Gate::authorize('delete', $account);
        $name = $account->name;
        $account->delete();

        return back()->with('success', "Wallet \"{$name}\" removed. Past activity was kept.");
    }

    public function seedStarters(Request $request): RedirectResponse
    {
        $user = $request->user();
        $createdAccounts = 0;
        $createdCategories = 0;

        DB::transaction(function () use ($user, &$createdAccounts, &$createdCategories): void {
            foreach (config('hub.finance.starter_accounts', []) as $preset) {
                $account = $user->financeAccounts()->firstOrCreate(
                    ['name' => $preset['name']],
                    [
                        'kind' => $preset['kind'],
                        'color' => $preset['color'],
                        'initial_balance_cents' => 0,
                        'synced_at' => now(),
                    ],
                );
                if ($account->wasRecentlyCreated) {
                    $createdAccounts++;
                }
            }

            foreach (config('hub.finance.starter_categories', []) as $preset) {
                $category = $user->financeCategories()->firstOrCreate(
                    ['name' => $preset['name'], 'type' => $preset['type']],
                    [
                        'color' => $preset['color'],
                        'monthly_budget_cents' => null,
                    ],
                );
                if ($category->wasRecentlyCreated) {
                    $createdCategories++;
                }
            }
        });

        if ($createdAccounts === 0 && $createdCategories === 0) {
            return back()->with('success', 'Your starter wallets and categories are already set up!');
        }

        return back()->with('success', "Added {$createdAccounts} wallet(s) and {$createdCategories} starter categories.");
    }
}
