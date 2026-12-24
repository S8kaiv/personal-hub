<?php

namespace App\Enums;

enum FinanceType: string
{
    case Income = 'income';
    case Expense = 'expense';
    case Transfer = 'transfer';
}
