<?php

namespace App\Http\Controllers\Finance;

use App\Enums\FinanceType;
use App\Http\Controllers\Controller;
use App\Http\Requests\Finance\StoreFinanceTransactionRequest;
use App\Http\Requests\Finance\UpdateFinanceTransactionRequest;
use App\Models\FinanceAccount;
use App\Models\FinanceTransaction;
use App\Services\Finance\QuickFinanceParser;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class FinanceController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $rawMonth = $request->string('month')->toString();
        $month = preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $rawMonth) === 1
            ? $rawMonth
            : now()->format('Y-m');

        $monthStart = Carbon::createFromFormat('Y-m-d', "{$month}-01")->toDateString();
        $monthEnd = Carbon::createFromFormat('Y-m-d', "{$month}-01")->endOfMonth()->toDateString();

        $filters = [
            'month' => $month,
            'type' => $request->string('type')->toString(),
            'category_id' => $request->string('category_id')->toString(),
            'account_id' => $request->string('account_id')->toString(),
            'search' => trim($request->string('search')->toString()),
        ];

        $accounts = $user->financeAccounts()
            ->orderBy('kind')
            ->orderBy('name')
            ->get();

        // Compute every wallet's live running balance in two flat GROUP BY queries (zero N+1)
        $primarySums = $user->financeTransactions()
            ->whereNotNull('finance_account_id')
            ->selectRaw("
                finance_account_id,
                SUM(CASE WHEN type = 'income' THEN amount_cents ELSE 0 END) AS income_cents,
                SUM(CASE WHEN type IN ('expense', 'transfer') THEN amount_cents ELSE 0 END) AS outflow_cents
            ")
            ->groupBy('finance_account_id')
            ->get()
            ->keyBy('finance_account_id');

        $incomingTransferSums = $user->financeTransactions()
            ->where('type', FinanceType::Transfer->value)
            ->whereNotNull('transfer_account_id')
            ->selectRaw('transfer_account_id, SUM(amount_cents) AS transfer_in_cents')
            ->groupBy('transfer_account_id')
            ->get()
            ->keyBy('transfer_account_id');

        $accounts->each(function (FinanceAccount $account) use ($primarySums, $incomingTransferSums): void {
            $primary = $primarySums->get($account->id);
            $incoming = $incomingTransferSums->get($account->id);

            $liveBalance = $account->initial_balance_cents
                + (int) ($primary->income_cents ?? 0)
                + (int) ($incoming->transfer_in_cents ?? 0)
                - (int) ($primary->outflow_cents ?? 0);

            $account->setAttribute('current_balance_cents', $liveBalance);
        });

        $selectedAccount = ($filters['account_id'] !== '' && ctype_digit($filters['account_id']))
            ? $accounts->firstWhere('id', (int) $filters['account_id'])
            : null;

        $applyWalletScope = static function ($q) use ($selectedAccount, $accounts): void {
            if ($selectedAccount !== null) {
                $q->where('finance_account_id', $selectedAccount->id);
            } elseif ($accounts->isNotEmpty()) {
                $q->whereNotNull('finance_account_id');
            }
        };

        $categories = $user->financeCategories()
            ->withSum([
                'transactions as month_total_cents' => function ($q) use ($monthStart, $monthEnd, $applyWalletScope): void {
                    $q->whereBetween('occurred_on', [$monthStart, $monthEnd]);
                    $applyWalletScope($q);
                },
            ], 'amount_cents')
            ->orderBy('type')
            ->orderBy('name')
            ->get();

        $monthTxBase = fn () => $user->financeTransactions()
            ->whereBetween('occurred_on', [$monthStart, $monthEnd]);

        if ($selectedAccount !== null) {
            $selectedId = $selectedAccount->id;

            $incomeCents = (int) $monthTxBase()
                ->where(function ($q) use ($selectedId): void {
                    $q->where(fn ($in) => $in->where('type', FinanceType::Income->value)->where('finance_account_id', $selectedId))
                        ->orWhere(fn ($in) => $in->where('type', FinanceType::Transfer->value)->where('transfer_account_id', $selectedId));
                })
                ->sum('amount_cents');

            $expenseCents = (int) $monthTxBase()
                ->whereIn('type', [FinanceType::Expense->value, FinanceType::Transfer->value])
                ->where('finance_account_id', $selectedId)
                ->sum('amount_cents');
        } elseif ($accounts->isNotEmpty()) {
            // Sync monthly money-in / money-out strictly with active wallets (excluding unlinked / removed-wallet rows)
            $incomeCents = (int) $monthTxBase()
                ->where(function ($q): void {
                    $q->where(fn ($in) => $in->where('type', FinanceType::Income->value)->whereNotNull('finance_account_id'))
                        ->orWhere(fn ($in) => $in->where('type', FinanceType::Transfer->value)->whereNull('finance_account_id')->whereNotNull('transfer_account_id'));
                })
                ->sum('amount_cents');

            $expenseCents = (int) $monthTxBase()
                ->where(function ($q): void {
                    $q->where(fn ($out) => $out->where('type', FinanceType::Expense->value)->whereNotNull('finance_account_id'))
                        ->orWhere(fn ($out) => $out->where('type', FinanceType::Transfer->value)->whereNotNull('finance_account_id')->whereNull('transfer_account_id'));
                })
                ->sum('amount_cents');
        } else {
            $incomeCents = (int) $monthTxBase()
                ->where('type', FinanceType::Income->value)
                ->sum('amount_cents');

            $expenseCents = (int) $monthTxBase()
                ->where('type', FinanceType::Expense->value)
                ->sum('amount_cents');
        }

        $walletUpdatesQuery = fn (FinanceType $type) => $monthTxBase()
            ->where('type', $type->value)
            ->whereNull('finance_category_id')
            ->tap($applyWalletScope)
            ->where(function ($q): void {
                $q->where('description', 'like', 'Balance update (%')
                    ->orWhere('description', 'like', 'Starting balance (%');
            });

        $uncategorizedQuery = fn (FinanceType $type) => $monthTxBase()
            ->where('type', $type->value)
            ->whereNull('finance_category_id')
            ->tap($applyWalletScope)
            ->where(function ($q): void {
                $q->where('description', 'not like', 'Balance update (%')
                    ->where('description', 'not like', 'Starting balance (%');
            });

        $walletUpdateIncomeCents = (int) $walletUpdatesQuery(FinanceType::Income)->sum('amount_cents');
        $walletUpdateExpenseCents = (int) $walletUpdatesQuery(FinanceType::Expense)->sum('amount_cents');
        $uncategorizedIncomeCents = (int) $uncategorizedQuery(FinanceType::Income)->sum('amount_cents');
        $uncategorizedExpenseCents = (int) $uncategorizedQuery(FinanceType::Expense)->sum('amount_cents');
        $transferInCents = $selectedAccount !== null
            ? (int) $monthTxBase()
                ->where('type', FinanceType::Transfer->value)
                ->where('transfer_account_id', $selectedAccount->id)
                ->sum('amount_cents')
            : 0;
        $transferOutCents = $selectedAccount !== null
            ? (int) $monthTxBase()
                ->where('type', FinanceType::Transfer->value)
                ->where('finance_account_id', $selectedAccount->id)
                ->sum('amount_cents')
            : 0;

        $budgetedCategories = $categories
            ->where('type', FinanceType::Expense)
            ->whereNotNull('monthly_budget_cents');

        $budgetedCents = (int) $budgetedCategories->sum('monthly_budget_cents');
        $budgetSpentCents = (int) $budgetedCategories->sum(fn ($c) => (int) ($c->month_total_cents ?? 0));

        $query = $user->financeTransactions()
            ->with([
                'category:id,name,type,color',
                'account:id,name,kind,color',
                'transferAccount:id,name,kind,color',
            ])
            ->whereBetween('occurred_on', [$monthStart, $monthEnd]);

        if (FinanceType::tryFrom($filters['type']) !== null) {
            $query->where('type', $filters['type']);
        }

        if ($filters['category_id'] !== '' && ctype_digit($filters['category_id'])) {
            $query->where('finance_category_id', (int) $filters['category_id']);
        }

        if ($filters['account_id'] !== '' && ctype_digit($filters['account_id'])) {
            $accountId = (int) $filters['account_id'];
            $query->where(function ($q) use ($accountId): void {
                $q->where('finance_account_id', $accountId)
                    ->orWhere('transfer_account_id', $accountId);
            });
        }

        if ($filters['search'] !== '') {
            $escaped = addcslashes(mb_strtolower($filters['search']), '%_\\');
            $query->whereRaw('LOWER(description) LIKE ?', ["%{$escaped}%"]);
        }

        return Inertia::render('finance/index', [
            'accounts' => $accounts,
            'categories' => $categories,
            'transactions' => $query->orderByDesc('occurred_on')->latest('id')->get(),
            'summary' => [
                'total_balance_cents' => (int) $accounts->sum('current_balance_cents'),
                'income_cents' => $incomeCents,
                'expense_cents' => $expenseCents,
                'net_cents' => $incomeCents - $expenseCents,
                'budgeted_cents' => $budgetedCents,
                'budget_spent_cents' => $budgetSpentCents,
                'budget_remaining_cents' => $budgetedCents - $budgetSpentCents,
                'wallet_update_income_cents' => $walletUpdateIncomeCents,
                'wallet_update_expense_cents' => $walletUpdateExpenseCents,
                'uncategorized_income_cents' => $uncategorizedIncomeCents,
                'uncategorized_expense_cents' => $uncategorizedExpenseCents,
                'transfer_in_cents' => $transferInCents,
                'transfer_out_cents' => $transferOutCents,
            ],
            'filters' => $filters,
        ]);
    }

    public function quickLog(Request $request, QuickFinanceParser $parser): RedirectResponse
    {
        $validated = $request->validate([
            'entry' => ['required', 'string', 'max:500'],
            'finance_account_id' => [
                'nullable',
                'integer',
                Rule::exists('finance_accounts', 'id')->where('user_id', $request->user()->id),
            ],
        ]);

        $result = $parser->parseMany(
            $request->user(),
            $validated['entry'],
            $validated['finance_account_id'] ?? null,
        );

        if (isset($result['error']) || empty($result['items'])) {
            return back()->withErrors([
                'entry' => $result['error'] ?? 'Include an amount — e.g. "Jollibee 185 gcash", "Allowance 5k bpi", or paste a bank/GCash SMS.',
            ]);
        }

        $created = DB::transaction(function () use ($request, $result): array {
            $rows = [];
            foreach ($result['items'] as $item) {
                $rows[] = $request->user()->financeTransactions()->create($item);
            }

            return $rows;
        });

        if (count($created) === 1) {
            $tx = $created[0];
            $label = match ($tx->type) {
                FinanceType::Transfer => "Moved money: {$tx->description}.",
                FinanceType::Income => "Added money in: {$tx->description}.",
                FinanceType::Expense => "Logged expense: {$tx->description}.",
            };

            return back()->with('success', $label);
        }

        $summary = collect($created)->pluck('description')->take(3)->implode(', ');
        $extra = count($created) > 3 ? '…' : '';

        return back()->with('success', 'Logged '.count($created)." entries: {$summary}{$extra}.");
    }

    public function store(StoreFinanceTransactionRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $isTransfer = $data['type'] === FinanceType::Transfer->value;

        $request->user()->financeTransactions()->create([
            'finance_category_id' => $isTransfer ? null : ($data['finance_category_id'] ?? null),
            'finance_account_id' => $data['finance_account_id'] ?? null,
            'transfer_account_id' => $isTransfer ? ($data['transfer_account_id'] ?? null) : null,
            'type' => $data['type'],
            'amount_cents' => FinanceTransaction::toCents($data['amount']),
            'description' => $data['description'],
            'occurred_on' => $data['occurred_on'],
            'notes' => $data['notes'] ?? null,
        ]);

        return back()->with('success', $isTransfer ? 'Transfer recorded and balances updated.' : 'Transaction recorded.');
    }

    public function update(UpdateFinanceTransactionRequest $request, FinanceTransaction $transaction): RedirectResponse
    {
        $data = $request->validated();
        $isTransfer = $data['type'] === FinanceType::Transfer->value;

        $transaction->update([
            'finance_category_id' => $isTransfer ? null : ($data['finance_category_id'] ?? null),
            'finance_account_id' => $data['finance_account_id'] ?? null,
            'transfer_account_id' => $isTransfer ? ($data['transfer_account_id'] ?? null) : null,
            'type' => $data['type'],
            'amount_cents' => FinanceTransaction::toCents($data['amount']),
            'description' => $data['description'],
            'occurred_on' => $data['occurred_on'],
            'notes' => $data['notes'] ?? null,
        ]);

        return back()->with('success', 'Transaction updated.');
    }

    public function destroy(FinanceTransaction $transaction): RedirectResponse
    {
        Gate::authorize('delete', $transaction);
        $transaction->delete();

        return back()->with('success', 'Transaction deleted.');
    }
}
