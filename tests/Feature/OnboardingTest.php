<?php

namespace Tests\Feature;

use App\Enums\FinanceAccountKind;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class OnboardingTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_are_redirected_from_onboarding(): void
    {
        $this->get('/onboarding')->assertRedirect('/login');
    }

    public function test_new_user_can_complete_onboarding_with_custom_subjects_wallets_and_first_task(): void
    {
        $user = User::factory()->create([
            'currency_code' => 'PHP',
            'onboarded_at' => null,
        ]);

        $this->actingAs($user)
            ->get('/onboarding')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('onboarding', false));

        $this->actingAs($user)
            ->post('/onboarding', [
                'currency_code' => 'USD',
                'subjects' => ['Math', 'Anatomy', 'math'], // deduplicates case-insensitively
                'wallets' => [
                    ['name' => 'Cash', 'kind' => FinanceAccountKind::Cash->value, 'color' => '#10b981'],
                    ['name' => 'GoTyme', 'kind' => FinanceAccountKind::Bank->value, 'color' => '#0ea5e9'],
                ],
                'add_starter_categories' => true,
                'first_task' => 'Organize my week',
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect(route('dashboard'));

        $user->refresh();

        $this->assertNotNull($user->onboarded_at);
        $this->assertSame('USD', $user->currency_code);
        $this->assertEqualsCanonicalizing(['Math', 'Anatomy'], $user->subjects()->pluck('name')->all());
        $this->assertEqualsCanonicalizing(['Cash', 'GoTyme'], $user->financeAccounts()->pluck('name')->all());
        $this->assertCount(count(config('hub.finance.starter_categories')), $user->financeCategories()->get());
        $this->assertDatabaseHas('tasks', [
            'user_id' => $user->id,
            'title' => 'Organize my week',
        ]);
    }

    public function test_new_user_can_skip_onboarding_and_already_onboarded_users_go_to_dashboard(): void
    {
        $user = User::factory()->create(['onboarded_at' => null]);

        $this->actingAs($user)
            ->post('/onboarding/skip')
            ->assertRedirect(route('dashboard'));

        $this->assertNotNull($user->fresh()->onboarded_at);

        // Revisiting /onboarding after completion redirects straight to dashboard
        $this->actingAs($user->fresh())
            ->get('/onboarding')
            ->assertRedirect(route('dashboard'));
    }
}
