<?php

namespace App\Http\Requests\Finance;

use App\Enums\FinanceAccountKind;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreFinanceAccountRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $max = (float) config('hub.finance.max_amount');

        return [
            'name' => [
                'required',
                'string',
                'max:80',
                Rule::unique('finance_accounts', 'name')->where('user_id', $this->user()->id),
            ],
            'kind' => ['required', Rule::enum(FinanceAccountKind::class)],
            'color' => ['required', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'balance' => ['nullable', 'numeric', "min:-{$max}", "max:{$max}"],
        ];
    }
}
