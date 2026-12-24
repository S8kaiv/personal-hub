<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('assignments', function (Blueprint $table) {
            $table->unsignedSmallInteger('estimated_minutes')->nullable()->after('due_at');
        });

        Schema::table('tasks', function (Blueprint $table) {
            $table->foreignId('assignment_id')
                ->nullable()
                ->after('subject_id')
                ->constrained('assignments')
                ->nullOnDelete();

            $table->index(['user_id', 'assignment_id']);
        });

        Schema::table('study_sessions', function (Blueprint $table) {
            $table->foreignId('assignment_id')
                ->nullable()
                ->after('subject_id')
                ->constrained('assignments')
                ->nullOnDelete();

            $table->index(['user_id', 'assignment_id']);
        });
    }

    public function down(): void
    {
        Schema::table('study_sessions', function (Blueprint $table) {
            $table->dropIndex(['user_id', 'assignment_id']);
            $table->dropConstrainedForeignId('assignment_id');
        });

        Schema::table('tasks', function (Blueprint $table) {
            $table->dropIndex(['user_id', 'assignment_id']);
            $table->dropConstrainedForeignId('assignment_id');
        });

        Schema::table('assignments', function (Blueprint $table) {
            $table->dropColumn('estimated_minutes');
        });
    }
};
