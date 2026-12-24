<?php

namespace Database\Factories;

use App\Enums\FinanceType;
use App\Models\FinanceCategory;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<FinanceCategory>
 */
class FinanceCategoryFactory extends Factory
{
    public function definition(): array
    {
        $colors = config('hub.colors');

        return [
            'user_id' => User::factory(),
            'name' => ucfirst(fake()->unique()->words(2, true)),
            'type' => FinanceType::Expense,
            'color' => $colors[0],
            'monthly_budget_cents' => 500_000,
        ];
    }
}
