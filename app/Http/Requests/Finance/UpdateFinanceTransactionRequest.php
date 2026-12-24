<?php

namespace App\Http\Requests\Finance;

use App\Enums\FinanceType;
use App\Models\FinanceTransaction;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateFinanceTransactionRequest extends FormRequest
{
    public function authorize(): bool
    {
        $transaction = $this->route('transaction');

        return $transaction instanceof FinanceTransaction && $this->user()->can('update', $transaction);
    }

    public function rules(): array
    {
        $isTransfer = (string) $this->input('type') === FinanceType::Transfer->value;

        return [
            'type' => ['required', Rule::enum(FinanceType::class)],
            'finance_category_id' => $isTransfer
                ? ['nullable', 'prohibited']
                : [
                    'nullable',
                    'integer',
                    Rule::exists('finance_categories', 'id')
                        ->where('user_id', $this->user()->id)
                        ->where('type', (string) $this->input('type')),
                ],
            'finance_account_id' => [
                $isTransfer ? 'required' : 'nullable',
                'integer',
                Rule::exists('finance_accounts', 'id')->where('user_id', $this->user()->id),
            ],
            'transfer_account_id' => $isTransfer
                ? [
                    'required',
                    'integer',
                    'different:finance_account_id',
                    Rule::exists('finance_accounts', 'id')->where('user_id', $this->user()->id),
                ]
                : ['nullable', 'prohibited'],
            'amount' => [
                'required',
                'numeric',
                'min:0.01',
                'max:'.config('hub.finance.max_amount'),
            ],
            'description' => ['required', 'string', 'max:160'],
            'occurred_on' => ['required', 'date'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
