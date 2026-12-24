<?php

namespace Database\Factories;

use App\Enums\FinanceAccountKind;
use App\Models\FinanceAccount;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<FinanceAccount>
 */
class FinanceAccountFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'name' => fake()->unique()->randomElement(['Cash', 'GCash', 'Maya', 'BPI Savings', 'BDO Checking', 'UnionBank']),
            'kind' => fake()->randomElement(FinanceAccountKind::cases()),
            'color' => fake()->randomElement(config('hub.colors', ['#0ea5e9'])),
            'initial_balance_cents' => fake()->numberBetween(10_000, 500_000),
            'synced_at' => now(),
        ];
    }
}
