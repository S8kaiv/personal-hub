<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('currency_code', 3)
                ->default((string) config('hub.finance.default_currency', 'PHP'))
                ->after('email');
        });

        Schema::create('finance_categories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('name', 80);
            $table->string('type', 20);
            $table->string('color', 7);
            $table->unsignedBigInteger('monthly_budget_cents')->nullable();
            $table->timestamps();

            $table->unique(['user_id', 'type', 'name']);
        });

        Schema::create('finance_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('finance_category_id')
                ->nullable()
                ->constrained('finance_categories')
                ->nullOnDelete();
            $table->string('type', 20);
            $table->unsignedBigInteger('amount_cents');
            $table->string('description', 160);
            $table->date('occurred_on');
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'occurred_on']);
            $table->index(['user_id', 'type', 'occurred_on']);
        });

        Schema::create('exercises', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('subject_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('source_note_id')->nullable()->constrained('notes')->nullOnDelete();
            $table->string('difficulty', 20)->default('medium');
            $table->string('status', 20)->default('pending');
            $table->text('prompt');
            $table->text('hint')->nullable();
            $table->text('reference_answer');
            $table->text('user_answer')->nullable();
            $table->unsignedTinyInteger('score')->nullable();
            $table->timestamp('attempted_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'status', 'subject_id']);
            $table->index(['user_id', 'subject_id', 'attempted_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('exercises');
        Schema::dropIfExists('finance_transactions');
        Schema::dropIfExists('finance_categories');

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('currency_code');
        });
    }
};
