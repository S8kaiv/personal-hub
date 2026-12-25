<?php

namespace Tests\Feature;

use App\Enums\FinanceAccountKind;
use App\Enums\FinanceType;
use App\Models\FinanceAccount;
use App\Models\FinanceCategory;
use App\Models\FinanceTransaction;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FinanceTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_access_finance_tracker(): void
    {
        $this->get(route('finance.index'))->assertRedirect('/login');
    }

    public function test_user_can_manage_categories_budgets_and_transactions_in_integer_cents(): void
    {
        $user = User::factory()->create(['currency_code' => 'USD']);
        $color = config('hub.colors')[0];
        $month = now()->format('Y-m');
        $today = now()->toDateString();

        $this->actingAs($user)
            ->post(route('finance.categories.store'), [
                'name' => 'Groceries',
                'type' => FinanceType::Expense->value,
                'color' => $color,
                'monthly_budget' => '250.00',
            ])
            ->assertRedirect();

        $expenseCategory = FinanceCategory::query()->where('user_id', $user->id)->firstOrFail();
        $this->assertSame(25_000, $expenseCategory->monthly_budget_cents);

        // Float rounding edge case: 19.99 * 100 must store exact 1999 cents
        $this->actingAs($user)
            ->post(route('finance.transactions.store'), [
                'type' => FinanceType::Expense->value,
                'finance_category_id' => $expenseCategory->id,
                'amount' => '19.99',
                'description' => 'Produce market',
                'occurred_on' => $today,
            ])
            ->assertRedirect();

        $tx = FinanceTransaction::query()->where('user_id', $user->id)->firstOrFail();
        $this->assertSame(1_999, $tx->amount_cents);

        // Cannot link an income transaction to an expense category
        $this->actingAs($user)
            ->post(route('finance.transactions.store'), [
                'type' => FinanceType::Income->value,
                'finance_category_id' => $expenseCategory->id,
                'amount' => '100',
                'description' => 'Mismatched type',
                'occurred_on' => $today,
            ])
            ->assertSessionHasErrors('finance_category_id');

        // Dashboard/index query passes with eager loading + withSum
        $this->actingAs($user)
            ->get(route('finance.index', ['month' => $month, 'type' => 'expense']))
            ->assertOk();

        // Changing category to income clears monthly_budget_cents and syncs linked transaction type
        $this->actingAs($user)
            ->patch(route('finance.categories.update', $expenseCategory), [
                'name' => 'Reimbursements',
                'type' => FinanceType::Income->value,
                'color' => $color,
                'monthly_budget' => '250.00',
            ])
            ->assertRedirect();

        $this->assertNull($expenseCategory->fresh()->monthly_budget_cents);
        $this->assertSame(FinanceType::Income, $tx->fresh()->type);

        // Delete transaction and category
        $this->actingAs($user)->delete(route('finance.transactions.destroy', $tx))->assertRedirect();
        $this->actingAs($user)->delete(route('finance.categories.destroy', $expenseCategory))->assertRedirect();

        $this->assertDatabaseMissing('finance_transactions', ['id' => $tx->id]);
        $this->assertDatabaseMissing('finance_categories', ['id' => $expenseCategory->id]);
    }

    public function test_wallets_transfers_quick_log_sms_paste_and_balance_sync_update_live_balances(): void
    {
        $user = User::factory()->create(['currency_code' => 'PHP']);

        // 1-click starter setup is idempotent
        $this->actingAs($user)->post(route('finance.starter-setup'))->assertRedirect()->assertSessionHas('success');
        $this->actingAs($user)->post(route('finance.starter-setup'))->assertRedirect()->assertSessionHas('success');

        $this->assertSame(count(config('hub.finance.starter_accounts')), $user->financeAccounts()->count());
        $this->assertSame(count(config('hub.finance.starter_categories')), $user->financeCategories()->count());

        $bpi = $user->financeAccounts()->where('name', 'BPI')->firstOrFail();
        $gcash = $user->financeAccounts()->where('name', 'GCash')->firstOrFail();
        $foodCat = $user->financeCategories()->where('name', 'Food & Drinks')->firstOrFail();
        $billsCat = $user->financeCategories()->where('name', 'Bills & Subscriptions')->firstOrFail();
        $allowanceCat = $user->financeCategories()->where('name', 'Allowance / Salary')->firstOrFail();

        // Match starting balances: BPI = 10,000, GCash = 1,000
        $this->actingAs($user)->patch(route('finance.accounts.sync-balance', $bpi), ['balance' => '10000'])->assertRedirect();
        $this->actingAs($user)->patch(route('finance.accounts.sync-balance', $gcash), ['balance' => '1000'])->assertRedirect();

        $this->assertSame(1_000_000, $bpi->fresh()->computeLiveBalanceCents());
        $this->assertSame(100_000, $gcash->fresh()->computeLiveBalanceCents());

        // Tarsi-style Quick Log expense: "Jollibee 185 gcash"
        $this->actingAs($user)
            ->post(route('finance.quick-log'), ['entry' => 'Jollibee 185 gcash'])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertDatabaseHas('finance_transactions', [
            'user_id' => $user->id,
            'type' => FinanceType::Expense->value,
            'amount_cents' => 18_500,
            'finance_account_id' => $gcash->id,
            'finance_category_id' => $foodCat->id,
            'description' => 'Jollibee',
        ]);
        $this->assertSame(81_500, $gcash->fresh()->computeLiveBalanceCents());

        // Quick Log income with "k" shorthand: "Allowance 5k bpi"
        $this->actingAs($user)
            ->post(route('finance.quick-log'), ['entry' => 'Allowance 5k bpi'])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertDatabaseHas('finance_transactions', [
            'user_id' => $user->id,
            'type' => FinanceType::Income->value,
            'amount_cents' => 500_000,
            'finance_account_id' => $bpi->id,
            'finance_category_id' => $allowanceCat->id,
        ]);
        $this->assertSame(1_500_000, $bpi->fresh()->computeLiveBalanceCents());

        // Quick Log transfer: "Transfer 1000 bpi to gcash" updates both without distorting spending
        $this->actingAs($user)
            ->post(route('finance.quick-log'), ['entry' => 'Transfer 1000 bpi to gcash'])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertDatabaseHas('finance_transactions', [
            'user_id' => $user->id,
            'type' => FinanceType::Transfer->value,
            'amount_cents' => 100_000,
            'finance_account_id' => $bpi->id,
            'transfer_account_id' => $gcash->id,
            'finance_category_id' => null,
        ]);
        $this->assertSame(1_400_000, $bpi->fresh()->computeLiveBalanceCents());
        $this->assertSame(181_500, $gcash->fresh()->computeLiveBalanceCents());

        // Pasted GCash SMS alert extracts PHP amount (ignoring Ref No.), merchant, wallet, and category
        $this->actingAs($user)
            ->post(route('finance.quick-log'), [
                'entry' => 'You have paid PHP 249.00 to Spotify via GCash. Ref No. 987654321',
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertDatabaseHas('finance_transactions', [
            'user_id' => $user->id,
            'type' => FinanceType::Expense->value,
            'amount_cents' => 24_900,
            'finance_account_id' => $gcash->id,
            'finance_category_id' => $billsCat->id,
            'description' => 'Spotify',
        ]);
        $this->assertSame(156_600, $gcash->fresh()->computeLiveBalanceCents());

        // 1-click "Update Balance" matches GCash to 1,500.00 and logs an uncategorized balance adjustment so inflow/outflow stay synced
        $txCountBeforeSync = $user->financeTransactions()->count();
        $this->actingAs($user)
            ->patch(route('finance.accounts.sync-balance', $gcash), ['balance' => '1500.00'])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertSame(150_000, $gcash->fresh()->computeLiveBalanceCents());
        $this->assertSame($txCountBeforeSync + 1, $user->financeTransactions()->count());
        $this->assertDatabaseHas('finance_transactions', [
            'user_id' => $user->id,
            'finance_account_id' => $gcash->id,
            'finance_category_id' => null,
            'type' => FinanceType::Expense->value,
            'amount_cents' => 6_600,
            'description' => 'Balance update (GCash)',
        ]);

        // Validation guards: Quick Log without number, transfer to same wallet, category on transfer
        $this->actingAs($user)
            ->post(route('finance.quick-log'), ['entry' => 'Just coffee at mall'])
            ->assertSessionHasErrors('entry');

        // Abbreviated wallet prefixes ("mari" -> "Maribank") & reversed word order ("Transfer to mari 300 gcash")
        $maribank = FinanceAccount::factory()->for($user)->create([
            'name' => 'Maribank',
            'kind' => FinanceAccountKind::Bank,
            'initial_balance_cents' => 50_000,
        ]);

        $this->actingAs($user)
            ->post(route('finance.quick-log'), ['entry' => 'Transfer to mari 300 gcash'])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertDatabaseHas('finance_transactions', [
            'user_id' => $user->id,
            'type' => FinanceType::Transfer->value,
            'amount_cents' => 30_000,
            'finance_account_id' => $gcash->id,
            'transfer_account_id' => $maribank->id,
            'description' => 'Transfer: GCash → Maribank',
        ]);
        $this->assertSame(80_000, $maribank->fresh()->computeLiveBalanceCents());
        $this->assertSame(120_000, $gcash->fresh()->computeLiveBalanceCents());

        // Explicit transfer with unknown destination wallet must NOT silently log as an expense
        $this->actingAs($user)
            ->post(route('finance.quick-log'), ['entry' => 'Transfer 300 gcash to unknownbank'])
            ->assertSessionHasErrors('entry');

        // Multi-item Quick Log: "transfer 400 gcash to maya and 300 gcash to mari" logs both transfers atomically
        $maya = FinanceAccount::factory()->for($user)->create([
            'name' => 'Maya',
            'kind' => FinanceAccountKind::Ewallet,
            'initial_balance_cents' => 0,
        ]);

        $gcashBefore = $gcash->fresh()->computeLiveBalanceCents();
        $mariBefore = $maribank->fresh()->computeLiveBalanceCents();

        $this->actingAs($user)
            ->post(route('finance.quick-log'), [
                'entry' => 'transfer 400 gcash to maya and 300 gcash to mari',
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertSame($gcashBefore - 70_000, $gcash->fresh()->computeLiveBalanceCents());
        $this->assertSame(40_000, $maya->fresh()->computeLiveBalanceCents());
        $this->assertSame($mariBefore + 30_000, $maribank->fresh()->computeLiveBalanceCents());

        // "and" inside a normal description without a second amount stays a single transaction
        $txCountBefore = $user->financeTransactions()->count();
        $this->actingAs($user)
            ->post(route('finance.quick-log'), [
                'entry' => 'Food and drinks 150 gcash',
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertSame($txCountBefore + 1, $user->financeTransactions()->count());
        $this->assertDatabaseHas('finance_transactions', [
            'user_id' => $user->id,
            'amount_cents' => 15_000,
            'finance_account_id' => $gcash->id,
            'description' => 'Food and drinks',
        ]);

        // If any item in a multi-item transfer fails validation, nothing is partially saved
        $txCountBeforeFail = $user->financeTransactions()->count();
        $this->actingAs($user)
            ->post(route('finance.quick-log'), [
                'entry' => 'transfer 100 gcash to maya and 200 gcash to unknownbank',
            ])
            ->assertSessionHasErrors('entry');

        $this->assertSame($txCountBeforeFail, $user->financeTransactions()->count());

        $this->actingAs($user)
            ->post(route('finance.transactions.store'), [
                'type' => FinanceType::Transfer->value,
                'finance_account_id' => $bpi->id,
                'transfer_account_id' => $bpi->id,
                'amount' => '100',
                'description' => 'Self transfer',
                'occurred_on' => now()->toDateString(),
            ])
            ->assertSessionHasErrors('transfer_account_id');

        $this->actingAs($user)
            ->get(route('finance.index', ['account_id' => (string) $gcash->id]))
            ->assertOk();
    }

    public function test_quick_log_defaults_to_only_wallet_when_user_has_single_wallet(): void
    {
        $user = User::factory()->create(['currency_code' => 'PHP']);
        $maya = FinanceAccount::factory()->for($user)->create([
            'name' => 'Maya',
            'kind' => FinanceAccountKind::Ewallet,
            'initial_balance_cents' => 100_000,
        ]);

        $this->actingAs($user)
            ->post(route('finance.quick-log'), ['entry' => 'Coffee 150'])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertDatabaseHas('finance_transactions', [
            'user_id' => $user->id,
            'finance_account_id' => $maya->id,
            'amount_cents' => 15_000,
            'description' => 'Coffee',
        ]);
        $this->assertSame(85_000, $maya->fresh()->computeLiveBalanceCents());

        // Shorthand word in Quick Log matches multi-word custom category ("freelance 5k maya" -> "Freelance Web Dev")
        $freelanceCat = FinanceCategory::factory()->for($user)->create([
            'name' => 'Freelance Web Dev',
            'type' => FinanceType::Income,
        ]);
        $this->actingAs($user)
            ->post(route('finance.quick-log'), ['entry' => 'freelance 5k maya'])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertDatabaseHas('finance_transactions', [
            'user_id' => $user->id,
            'type' => FinanceType::Income->value,
            'finance_account_id' => $maya->id,
            'finance_category_id' => $freelanceCat->id,
            'amount_cents' => 500_000,
        ]);
    }

    public function test_quick_log_tolerates_minor_typos_in_income_and_transfer_keywords_without_false_positives(): void
    {
        $user = User::factory()->create(['currency_code' => 'PHP']);
        $this->actingAs($user)->post(route('finance.starter-setup'))->assertRedirect();

        $cash = $user->financeAccounts()->where('name', 'Cash')->firstOrFail();
        $gcash = $user->financeAccounts()->where('name', 'GCash')->firstOrFail();
        $bpi = $user->financeAccounts()->where('name', 'BPI')->firstOrFail();
        $allowanceCat = $user->financeCategories()->where('name', 'Allowance / Salary')->firstOrFail();

        $this->actingAs($user)->patch(route('finance.accounts.sync-balance', $cash), ['balance' => '1000'])->assertRedirect();
        $this->actingAs($user)->patch(route('finance.accounts.sync-balance', $gcash), ['balance' => '1000'])->assertRedirect();

        // Single-letter omission typo ("Allowane 500 cash") must add +500 income to Cash and link Allowance category
        $this->actingAs($user)
            ->post(route('finance.quick-log'), ['entry' => 'Allowane 500 cash'])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertDatabaseHas('finance_transactions', [
            'user_id' => $user->id,
            'type' => FinanceType::Income->value,
            'amount_cents' => 50_000,
            'finance_account_id' => $cash->id,
            'finance_category_id' => $allowanceCat->id,
            'description' => 'Allowane',
        ]);
        $this->assertSame(150_000, $cash->fresh()->computeLiveBalanceCents());

        // Adjacent transposition typo ("Recieved 250 gcash") logs as income
        $this->actingAs($user)
            ->post(route('finance.quick-log'), ['entry' => 'Recieved 250 gcash'])
            ->assertRedirect()
            ->assertSessionHas('success');
        $this->assertSame(125_000, $gcash->fresh()->computeLiveBalanceCents());

        // Typo on transfer verb ("Trasfer 300 gcash to bpi") logs as transfer, not expense
        $this->actingAs($user)
            ->post(route('finance.quick-log'), ['entry' => 'Trasfer 300 gcash to bpi'])
            ->assertRedirect()
            ->assertSessionHas('success');
        $this->assertSame(95_000, $gcash->fresh()->computeLiveBalanceCents());
        $this->assertSame(30_000, $bpi->fresh()->computeLiveBalanceCents());

        // Custom income category word ("Tutoring 800 cash") logs as income
        $tutoringCat = FinanceCategory::factory()->for($user)->create([
            'name' => 'Tutoring',
            'type' => FinanceType::Income,
        ]);
        $this->actingAs($user)
            ->post(route('finance.quick-log'), ['entry' => 'Tutoring 800 cash'])
            ->assertRedirect()
            ->assertSessionHas('success');
        $this->assertDatabaseHas('finance_transactions', [
            'user_id' => $user->id,
            'type' => FinanceType::Income->value,
            'amount_cents' => 80_000,
            'finance_account_id' => $cash->id,
            'finance_category_id' => $tutoringCat->id,
        ]);

        // Guard against false positives: "Salad 250 cash" must remain an expense (not fuzzy-matched to "salary")
        $this->actingAs($user)
            ->post(route('finance.quick-log'), ['entry' => 'Salad 250 cash'])
            ->assertRedirect()
            ->assertSessionHas('success');
        $this->assertDatabaseHas('finance_transactions', [
            'user_id' => $user->id,
            'type' => FinanceType::Expense->value,
            'amount_cents' => 25_000,
            'finance_account_id' => $cash->id,
            'description' => 'Salad',
        ]);
    }

    public function test_summary_inflow_and_outflow_stay_synced_with_balance_updates_and_active_wallets(): void
    {
        $user = User::factory()->create(['currency_code' => 'PHP']);
        $maya = FinanceAccount::factory()->for($user)->create([
            'name' => 'Maya',
            'kind' => FinanceAccountKind::Ewallet,
            'initial_balance_cents' => 0,
        ]);
        $gcash = FinanceAccount::factory()->for($user)->create([
            'name' => 'GCash',
            'kind' => FinanceAccountKind::Ewallet,
            'initial_balance_cents' => 0,
        ]);

        // Unlinked / removed-wallet entries do NOT pollute active wallet balance, inflow, or outflow
        FinanceTransaction::factory()->for($user)->create([
            'finance_account_id' => null,
            'type' => FinanceType::Income,
            'amount_cents' => 1_500_000,
            'occurred_on' => now()->toDateString(),
        ]);
        FinanceTransaction::factory()->for($user)->create([
            'finance_account_id' => null,
            'type' => FinanceType::Expense,
            'amount_cents' => 200_000,
            'occurred_on' => now()->toDateString(),
        ]);

        // Update Balance on Maya: 0 -> 5,000 (+5,000 in), then 5,000 -> 4,000 (-1,000 out)
        $this->actingAs($user)->patch(route('finance.accounts.sync-balance', $maya), ['balance' => '5000'])->assertRedirect();
        $this->actingAs($user)->patch(route('finance.accounts.sync-balance', $maya), ['balance' => '4000'])->assertRedirect();

        // Transfer 1,500 Maya -> GCash
        FinanceTransaction::factory()->for($user)->create([
            'finance_account_id' => $maya->id,
            'transfer_account_id' => $gcash->id,
            'type' => FinanceType::Transfer,
            'amount_cents' => 150_000,
            'occurred_on' => now()->toDateString(),
        ]);

        // All wallets view: Total Balance = 400k; In = 500k; Out = 100k; Net = 400k (unlinked ignored); wallet updates surfaced
        $this->actingAs($user)
            ->get(route('finance.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('summary.total_balance_cents', 400_000)
                ->where('summary.income_cents', 500_000)
                ->where('summary.expense_cents', 100_000)
                ->where('summary.net_cents', 400_000)
                ->where('summary.wallet_update_income_cents', 500_000)
                ->where('summary.wallet_update_expense_cents', 100_000)
            );

        // Selected wallet view (GCash): shows transfer-in as inflow (+150k) and excludes Maya's wallet updates
        $this->actingAs($user)
            ->get(route('finance.index', ['account_id' => (string) $gcash->id]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('summary.income_cents', 150_000)
                ->where('summary.expense_cents', 0)
                ->where('summary.net_cents', 150_000)
                ->where('summary.wallet_update_income_cents', 0)
                ->where('summary.wallet_update_expense_cents', 0)
                ->where('summary.transfer_in_cents', 150_000)
                ->where('summary.transfer_out_cents', 0)
            );

        // Selected wallet view (Maya): +500k balance update in, -100k balance update out & -150k transfer out
        $this->actingAs($user)
            ->get(route('finance.index', ['account_id' => (string) $maya->id]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('summary.income_cents', 500_000)
                ->where('summary.expense_cents', 250_000)
                ->where('summary.net_cents', 250_000)
                ->where('summary.wallet_update_income_cents', 500_000)
                ->where('summary.wallet_update_expense_cents', 100_000)
                ->where('summary.transfer_in_cents', 0)
                ->where('summary.transfer_out_cents', 150_000)
            );

        // Uncategorized income on GCash appears in uncategorized_income_cents and stays scoped per wallet
        FinanceTransaction::factory()->for($user)->create([
            'finance_account_id' => $gcash->id,
            'finance_category_id' => null,
            'type' => FinanceType::Income,
            'amount_cents' => 50_000,
            'description' => 'Allowance',
            'occurred_on' => now()->toDateString(),
        ]);

        $this->actingAs($user)
            ->get(route('finance.index', ['account_id' => (string) $gcash->id]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('summary.income_cents', 200_000)
                ->where('summary.uncategorized_income_cents', 50_000)
                ->where('summary.wallet_update_income_cents', 0)
            );

        $this->actingAs($user)
            ->get(route('finance.index', ['account_id' => (string) $maya->id]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('summary.uncategorized_income_cents', 0)
            );
    }

    public function test_user_cannot_use_or_modify_another_users_finance_records(): void
    {
        $owner = User::factory()->create();
        $intruder = User::factory()->create();
        $foreignAccount = FinanceAccount::factory()->for($owner)->create(['name' => 'Owner BPI', 'kind' => FinanceAccountKind::Bank]);
        $foreignCategory = FinanceCategory::factory()->for($owner)->create(['type' => FinanceType::Expense]);
        $foreignTx = FinanceTransaction::factory()->for($owner)->create();

        $this->actingAs($intruder)
            ->post(route('finance.transactions.store'), [
                'type' => FinanceType::Expense->value,
                'finance_category_id' => $foreignCategory->id,
                'finance_account_id' => $foreignAccount->id,
                'amount' => '15.00',
                'description' => 'Cross-account link attempt',
                'occurred_on' => now()->toDateString(),
            ])
            ->assertSessionHasErrors(['finance_category_id', 'finance_account_id']);

        $this->actingAs($intruder)
            ->patch(route('finance.accounts.sync-balance', $foreignAccount), ['balance' => '99999'])
            ->assertForbidden();

        $this->actingAs($intruder)
            ->delete(route('finance.accounts.destroy', $foreignAccount))
            ->assertForbidden();

        $this->actingAs($intruder)
            ->patch(route('finance.categories.update', $foreignCategory), [
                'name' => 'Hijacked',
                'type' => FinanceType::Expense->value,
                'color' => config('hub.colors')[0],
            ])
            ->assertForbidden();

        $this->actingAs($intruder)
            ->delete(route('finance.transactions.destroy', $foreignTx))
            ->assertForbidden();
    }
}
