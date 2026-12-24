<?php

namespace App\Policies;

use App\Models\FinanceAccount;
use App\Models\User;

class FinanceAccountPolicy
{
    public function update(User $user, FinanceAccount $financeAccount): bool
    {
        return $financeAccount->user_id === $user->id;
    }

    public function delete(User $user, FinanceAccount $financeAccount): bool
    {
        return $financeAccount->user_id === $user->id;
    }
}
