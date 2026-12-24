<?php

namespace App\Http\Requests\Finance;

use App\Enums\FinanceAccountKind;
use App\Models\FinanceAccount;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateFinanceAccountRequest extends FormRequest
{
    public function authorize(): bool
    {
        $account = $this->route('account');

        return $account instanceof FinanceAccount && $this->user()->can('update', $account);
    }

    public function rules(): array
    {
        /** @var FinanceAccount $account */
        $account = $this->route('account');

        return [
            'name' => [
                'required',
                'string',
                'max:80',
                Rule::unique('finance_accounts', 'name')
                    ->where('user_id', $this->user()->id)
                    ->ignore($account->id),
            ],
            'kind' => ['required', Rule::enum(FinanceAccountKind::class)],
            'color' => ['required', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
        ];
    }
}
