<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class LegalPagesTest extends TestCase
{
    use RefreshDatabase;

    public function test_all_legal_and_compliance_pages_are_publicly_accessible_without_login(): void
    {
        config(['hub.support_email' => 'support@pancake.app']);

        foreach (['privacy', 'terms', 'support', 'account-deletion'] as $slug) {
            $this->get("/{$slug}")
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page
                    ->component('legal', false)
                    ->where('page', $slug)
                    ->where('supportEmail', 'support@pancake.app'));
        }
    }

    public function test_seed_demo_command_creates_onboarded_populated_reviewer_account_idempotently(): void
    {
        $this->artisan('pancake:seed-demo', [
            '--email' => 'apple-review@pancake.test',
            '--password' => 'SuperSecretReview123!',
        ])->assertExitCode(0);

        $user = User::query()->where('email', 'apple-review@pancake.test')->firstOrFail();

        $this->assertNotNull($user->email_verified_at);
        $this->assertNotNull($user->onboarded_at);
        $this->assertGreaterThanOrEqual(2, $user->subjects()->count());
        $this->assertGreaterThanOrEqual(2, $user->assignments()->count());
        $this->assertGreaterThanOrEqual(2, $user->tasks()->count());
        $this->assertGreaterThanOrEqual(1, $user->notes()->count());
        $this->assertGreaterThanOrEqual(2, $user->studySessions()->count());
        $this->assertGreaterThanOrEqual(1, $user->financeAccounts()->count());
        $this->assertGreaterThanOrEqual(2, $user->financeTransactions()->count());

        $subjectCount = $user->subjects()->count();

        // Running a second time stays idempotent without duplicating records.
        $this->artisan('pancake:seed-demo', [
            '--email' => 'apple-review@pancake.test',
            '--password' => 'SuperSecretReview123!',
        ])->assertExitCode(0);

        $this->assertSame($subjectCount, $user->fresh()->subjects()->count());
    }
}
