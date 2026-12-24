<?php

namespace App\Http\Controllers\Finance;

use App\Enums\FinanceType;
use App\Http\Controllers\Controller;
use App\Http\Requests\Finance\StoreFinanceCategoryRequest;
use App\Http\Requests\Finance\UpdateFinanceCategoryRequest;
use App\Models\FinanceCategory;
use App\Models\FinanceTransaction;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class FinanceCategoryController extends Controller
{
    public function store(StoreFinanceCategoryRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $budgetCents = $data['type'] === FinanceType::Expense->value && ! empty($data['monthly_budget'])
            ? FinanceTransaction::toCents($data['monthly_budget'])
            : null;

        $request->user()->financeCategories()->create([
            'name' => $data['name'],
            'type' => $data['type'],
            'color' => $data['color'],
            'monthly_budget_cents' => $budgetCents,
        ]);

        return back()->with('success', 'Finance category created.');
    }

    public function update(UpdateFinanceCategoryRequest $request, FinanceCategory $category): RedirectResponse
    {
        $data = $request->validated();
        $budgetCents = $data['type'] === FinanceType::Expense->value && ! empty($data['monthly_budget'])
            ? FinanceTransaction::toCents($data['monthly_budget'])
            : null;

        DB::transaction(function () use ($category, $data, $budgetCents): void {
            $category->update([
                'name' => $data['name'],
                'type' => $data['type'],
                'color' => $data['color'],
                'monthly_budget_cents' => $budgetCents,
            ]);

            $category->transactions()->update(['type' => $data['type']]);
        });

        return back()->with('success', 'Finance category updated.');
    }

    public function destroy(FinanceCategory $category): RedirectResponse
    {
        Gate::authorize('delete', $category);
        $category->delete();

        return back()->with('success', 'Finance category deleted.');
    }
}
