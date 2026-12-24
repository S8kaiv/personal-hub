<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('finance_accounts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('name', 80);
            $table->string('kind', 20)->default('bank');
            $table->string('color', 7);
            $table->bigInteger('initial_balance_cents')->default(0);
            $table->timestamp('synced_at')->nullable();
            $table->timestamps();

            $table->unique(['user_id', 'name']);
        });

        Schema::table('finance_transactions', function (Blueprint $table) {
            $table->foreignId('finance_account_id')
                ->nullable()
                ->after('finance_category_id')
                ->constrained('finance_accounts')
                ->nullOnDelete();
            $table->foreignId('transfer_account_id')
                ->nullable()
                ->after('finance_account_id')
                ->constrained('finance_accounts')
                ->nullOnDelete();

            $table->index(['user_id', 'finance_account_id']);
            $table->index(['user_id', 'transfer_account_id']);
        });
    }

    public function down(): void
    {
        Schema::table('finance_transactions', function (Blueprint $table) {
            $table->dropConstrainedForeignId('transfer_account_id');
            $table->dropConstrainedForeignId('finance_account_id');
        });

        Schema::dropIfExists('finance_accounts');
    }
};
