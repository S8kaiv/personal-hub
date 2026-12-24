<?php

namespace App\Models;

use App\Enums\FinanceAccountKind;
use App\Enums\FinanceType;
use Database\Factories\FinanceAccountFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class FinanceAccount extends Model
{
    /** @use HasFactory<FinanceAccountFactory> */
    use HasFactory;

    protected $fillable = [
        'user_id',
        'name',
        'kind',
        'color',
        'initial_balance_cents',
        'synced_at',
    ];

    protected function casts(): array
    {
        return [
            'kind' => FinanceAccountKind::class,
            'initial_balance_cents' => 'integer',
            'current_balance_cents' => 'integer',
            'synced_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function transactions(): HasMany
    {
        return $this->hasMany(FinanceTransaction::class, 'finance_account_id');
    }

    public function incomingTransfers(): HasMany
    {
        return $this->hasMany(FinanceTransaction::class, 'transfer_account_id');
    }

    public function computeLiveBalanceCents(): int
    {
        $inflow = (int) FinanceTransaction::query()
            ->where('user_id', $this->user_id)
            ->where(function ($query): void {
                $query->where(function ($q): void {
                    $q->where('finance_account_id', $this->id)
                        ->where('type', FinanceType::Income->value);
                })->orWhere(function ($q): void {
                    $q->where('transfer_account_id', $this->id)
                        ->where('type', FinanceType::Transfer->value);
                });
            })
            ->sum('amount_cents');

        $outflow = (int) FinanceTransaction::query()
            ->where('user_id', $this->user_id)
            ->where('finance_account_id', $this->id)
            ->whereIn('type', [FinanceType::Expense->value, FinanceType::Transfer->value])
            ->sum('amount_cents');

        return $this->initial_balance_cents + $inflow - $outflow;
    }
}
