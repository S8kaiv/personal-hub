<?php

namespace Database\Factories;

use App\Enums\FinanceType;
use App\Models\FinanceTransaction;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<FinanceTransaction>
 */
class FinanceTransactionFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'finance_category_id' => null,
            'type' => FinanceType::Expense,
            'amount_cents' => 25_000,
            'description' => fake()->sentence(3),
            'occurred_on' => now()->toDateString(),
            'notes' => null,
        ];
    }
}
