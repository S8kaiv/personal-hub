<?php

namespace App\Http\Requests\Finance;

use App\Models\FinanceAccount;
use Illuminate\Foundation\Http\FormRequest;

class SyncFinanceAccountBalanceRequest extends FormRequest
{
    public function authorize(): bool
    {
        $account = $this->route('account');

        return $account instanceof FinanceAccount && $this->user()->can('update', $account);
    }

    public function rules(): array
    {
        $max = (float) config('hub.finance.max_amount');

        return [
            'balance' => ['required', 'numeric', "min:-{$max}", "max:{$max}"],
        ];
    }
}
