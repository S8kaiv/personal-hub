<?php

namespace App\Models;

use App\Enums\FinanceType;
use Database\Factories\FinanceTransactionFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FinanceTransaction extends Model
{
    /** @use HasFactory<FinanceTransactionFactory> */
    use HasFactory;

    protected $fillable = [
        'user_id',
        'finance_category_id',
        'finance_account_id',
        'transfer_account_id',
        'type',
        'amount_cents',
        'description',
        'occurred_on',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'type' => FinanceType::class,
            'amount_cents' => 'integer',
            'occurred_on' => 'date:Y-m-d',
        ];
    }

    // Hundredths keep integer math uniform across 0- and 2-decimal ISO currencies.
    public static function toCents(float|int|string $amount): int
    {
        return (int) round(((float) $amount) * 100);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(FinanceCategory::class, 'finance_category_id');
    }

    public function account(): BelongsTo
    {
        return $this->belongsTo(FinanceAccount::class, 'finance_account_id');
    }

    public function transferAccount(): BelongsTo
    {
        return $this->belongsTo(FinanceAccount::class, 'transfer_account_id');
    }
}
