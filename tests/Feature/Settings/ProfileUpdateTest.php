<?php

namespace Tests\Feature\Settings;

use App\Enums\FinanceAccountKind;
use App\Enums\FinanceType;
use App\Models\FinanceAccount;
use App\Models\FinanceCategory;
use App\Models\FinanceTransaction;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ProfileUpdateTest extends TestCase
{
    use RefreshDatabase;

    public function test_profile_page_is_displayed()
    {
        $user = User::factory()->create();

        $response = $this
            ->actingAs($user)
            ->get('/settings/profile');

        $response->assertOk();
    }

    public function test_profile_information_can_be_updated()
    {
        $user = User::factory()->create();

        $response = $this
            ->actingAs($user)
            ->patch('/settings/profile', [
                'name' => 'Test User',
                'email' => 'test@example.com',
            ]);

        $response
            ->assertSessionHasNoErrors()
            ->assertRedirect('/settings/profile');

        $user->refresh();

        $this->assertSame('Test User', $user->name);
        $this->assertSame('test@example.com', $user->email);
        $this->assertNull($user->email_verified_at);
    }

    public function test_email_verification_status_is_unchanged_when_the_email_address_is_unchanged()
    {
        $user = User::factory()->create();

        $response = $this
            ->actingAs($user)
            ->patch('/settings/profile', [
                'name' => 'Test User',
                'email' => $user->email,
            ]);

        $response
            ->assertSessionHasNoErrors()
            ->assertRedirect('/settings/profile');

        $this->assertNotNull($user->refresh()->email_verified_at);
    }

    public function test_user_can_delete_their_account()
    {
        $user = User::factory()->create();

        $response = $this
            ->actingAs($user)
            ->delete('/settings/profile', [
                'password' => 'password',
            ]);

        $response
            ->assertSessionHasNoErrors()
            ->assertRedirect('/');

        $this->assertGuest();
        $this->assertNull($user->fresh());
    }

    public function test_correct_password_must_be_provided_to_delete_account()
    {
        $user = User::factory()->create();

        $response = $this
            ->actingAs($user)
            ->from('/settings/profile')
            ->delete('/settings/profile', [
                'password' => 'wrong-password',
            ]);

        $response
            ->assertSessionHasErrors('password')
            ->assertRedirect('/settings/profile');

        $this->assertNotNull($user->fresh());
    }

    public function test_preferred_currency_can_be_updated_and_rejects_unsupported_codes()
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->patch('/settings/profile', [
                'name' => $user->name,
                'email' => $user->email,
                'currency_code' => 'USD',
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect('/settings/profile');

        $this->assertSame('USD', $user->fresh()->currency_code);

        $this->actingAs($user)
            ->patch('/settings/profile', [
                'name' => $user->name,
                'email' => $user->email,
                'currency_code' => 'XYZ',
            ])
            ->assertSessionHasErrors('currency_code');
    }

    public function test_changing_currency_converts_finance_amounts_using_live_exchange_rate()
    {
        Cache::flush();
        config(['hub.finance.live_exchange_rates' => true]);

        Http::fake([
            'https://api.frankfurter.dev/*' => Http::response([
                'amount' => 1.0,
                'base' => 'PHP',
                'date' => '2026-12-25',
                'rates' => [
                    'USD' => 0.02,
                    'EUR' => 0.018,
                ],
            ], 200),
        ]);

        $user = User::factory()->create(['currency_code' => 'PHP']);
        $otherUser = User::factory()->create(['currency_code' => 'PHP']);

        $account = FinanceAccount::create([
            'user_id' => $user->id,
            'name' => 'Maya',
            'kind' => FinanceAccountKind::Ewallet,
            'color' => '#8b5cf6',
            'initial_balance_cents' => 100_000, // PHP 1,000.00 -> USD 20.00 (2,000 cents)
        ]);

        $category = FinanceCategory::create([
            'user_id' => $user->id,
            'name' => 'Food',
            'type' => FinanceType::Expense,
            'color' => '#f59e0b',
            'monthly_budget_cents' => 500_000, // PHP 5,000.00 -> USD 100.00 (10,000 cents)
        ]);

        $tx = FinanceTransaction::create([
            'user_id' => $user->id,
            'finance_account_id' => $account->id,
            'finance_category_id' => $category->id,
            'type' => FinanceType::Expense,
            'amount_cents' => 50_000, // PHP 500.00 -> USD 10.00 (1,000 cents)
            'description' => 'Lunch',
            'occurred_on' => now()->toDateString(),
        ]);

        $otherAccount = FinanceAccount::create([
            'user_id' => $otherUser->id,
            'name' => 'Cash',
            'kind' => FinanceAccountKind::Cash,
            'color' => '#10b981',
            'initial_balance_cents' => 100_000,
        ]);

        $this->actingAs($user)
            ->patch('/settings/profile', [
                'name' => $user->name,
                'email' => $user->email,
                'currency_code' => 'USD',
                'convert_existing_amounts' => true,
            ])
            ->assertSessionHasNoErrors()
            ->assertSessionHas('success')
            ->assertRedirect('/settings/profile');

        $this->assertSame('USD', $user->fresh()->currency_code);
        $this->assertSame(2_000, $account->fresh()->initial_balance_cents);
        $this->assertSame(10_000, $category->fresh()->monthly_budget_cents);
        $this->assertSame(1_000, $tx->fresh()->amount_cents);
        // Other users' amounts remain completely untouched
        $this->assertSame(100_000, $otherAccount->fresh()->initial_balance_cents);
    }

    public function test_changing_currency_falls_back_when_live_provider_fails_and_respects_opt_out()
    {
        Cache::flush();
        config(['hub.finance.live_exchange_rates' => true]);

        Http::fake([
            'https://api.frankfurter.dev/*' => Http::response([], 503),
        ]);

        $user = User::factory()->create(['currency_code' => 'USD']);

        $account = FinanceAccount::create([
            'user_id' => $user->id,
            'name' => 'Bank',
            'kind' => FinanceAccountKind::Bank,
            'color' => '#6366f1',
            'initial_balance_cents' => 10_000, // $100.00
        ]);

        // Opting out keeps stored numbers untouched
        $this->actingAs($user)
            ->patch('/settings/profile', [
                'name' => $user->name,
                'email' => $user->email,
                'currency_code' => 'PHP',
                'convert_existing_amounts' => false,
            ])
            ->assertSessionHasNoErrors();

        $this->assertSame('PHP', $user->fresh()->currency_code);
        $this->assertSame(10_000, $account->fresh()->initial_balance_cents);

        // Converting back to USD uses fallback rate (1 / 58.0) cleanly
        $this->actingAs($user)
            ->patch('/settings/profile', [
                'name' => $user->name,
                'email' => $user->email,
                'currency_code' => 'USD',
                'convert_existing_amounts' => true,
            ])
            ->assertSessionHasNoErrors();

        $this->assertSame('USD', $user->fresh()->currency_code);
        $this->assertSame((int) round(10_000 * round(1.0 / 58.0, 6)), $account->fresh()->initial_balance_cents);
    }

    public function test_changing_currency_with_no_finance_records_succeeds_without_conversion_flash()
    {
        $user = User::factory()->create(['currency_code' => 'PHP']);

        $this->actingAs($user)
            ->patch('/settings/profile', [
                'name' => $user->name,
                'email' => $user->email,
                'currency_code' => 'USD',
                'convert_existing_amounts' => true,
            ])
            ->assertSessionHasNoErrors()
            ->assertSessionMissing('success');

        $this->assertSame('USD', $user->fresh()->currency_code);
    }
}
