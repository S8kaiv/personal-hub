<?php

namespace App\Enums;

enum FinanceAccountKind: string
{
    case Bank = 'bank';
    case Ewallet = 'ewallet';
    case Cash = 'cash';
}
