<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('subjects', function (Blueprint $table) {
            $table->unsignedSmallInteger('weekly_target_minutes')->nullable()->after('color');
            $table->boolean('is_archived')->default(false)->after('weekly_target_minutes');

            $table->index(['user_id', 'is_archived', 'name']);
        });
    }

    public function down(): void
    {
        Schema::table('subjects', function (Blueprint $table) {
            $table->dropIndex(['user_id', 'is_archived', 'name']);
            $table->dropColumn(['weekly_target_minutes', 'is_archived']);
        });
    }
};
