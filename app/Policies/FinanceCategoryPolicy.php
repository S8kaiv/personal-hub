<?php

namespace App\Policies;

use App\Models\FinanceCategory;
use App\Models\User;

class FinanceCategoryPolicy
{
    public function update(User $user, FinanceCategory $financeCategory): bool
    {
        return $financeCategory->user_id === $user->id;
    }

    public function delete(User $user, FinanceCategory $financeCategory): bool
    {
        return $financeCategory->user_id === $user->id;
    }
}
