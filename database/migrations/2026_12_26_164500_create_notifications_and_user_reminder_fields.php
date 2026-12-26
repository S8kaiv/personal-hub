<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('notifications', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('type');
            $table->morphs('notifiable');
            $table->text('data');
            $table->timestamp('read_at')->nullable();
            $table->timestamps();
        });

        Schema::table('users', function (Blueprint $table) {
            $table->string('timezone', 64)->nullable()->after('currency_code');
            $table->boolean('daily_digest_enabled')->default(true)->after('timezone');
            $table->date('last_digest_sent_on')->nullable()->after('daily_digest_enabled');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['timezone', 'daily_digest_enabled', 'last_digest_sent_on']);
        });

        Schema::dropIfExists('notifications');
    }
};
