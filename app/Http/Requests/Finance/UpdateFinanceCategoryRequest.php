<?php

namespace App\Http\Requests\Finance;

use App\Enums\FinanceType;
use App\Models\FinanceCategory;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateFinanceCategoryRequest extends FormRequest
{
    public function authorize(): bool
    {
        $category = $this->route('category');

        return $category instanceof FinanceCategory && $this->user()->can('update', $category);
    }

    public function rules(): array
    {
        /** @var FinanceCategory $category */
        $category = $this->route('category');

        return [
            'name' => [
                'required',
                'string',
                'max:80',
                Rule::unique('finance_categories', 'name')
                    ->where('user_id', $this->user()->id)
                    ->where('type', (string) $this->input('type'))
                    ->ignore($category->id),
            ],
            'type' => ['required', Rule::in([FinanceType::Income->value, FinanceType::Expense->value])],
            'color' => ['required', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'monthly_budget' => [
                'nullable',
                'numeric',
                'min:0.01',
                'max:'.config('hub.finance.max_amount'),
            ],
        ];
    }
}
