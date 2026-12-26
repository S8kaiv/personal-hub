<?php

use App\Models\User;
use App\Services\Learning\ExerciseGeneratorService;
use App\Services\Productivity\CompletionService;
use App\Services\ReminderService;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('pancake:send-reminders {--force : Send digest emails regardless of local hour}', function (ReminderService $reminders) {
    $created = 0;
    $digests = 0;
    $failed = 0;
    $force = (bool) $this->option('force');

    User::query()->chunkById(100, function ($users) use ($reminders, $force, &$created, &$digests, &$failed): void {
        foreach ($users as $user) {
            try {
                $result = $reminders->syncForUser($user, sendDigestEmail: true, forceDigest: $force);
                $created += $result['created'];
                if ($result['digest_sent']) {
                    $digests++;
                }
            } catch (Throwable $e) {
                $failed++;
                report($e);
            }
        }
    });

    $this->info("Reminders synced: {$created} alert(s), {$digests} digest email(s), {$failed} failure(s).");
})->purpose('Generate due-item reminders and send daily digest emails');

$reminderSchedule = Schedule::command('pancake:send-reminders')
    ->hourly()
    ->withoutOverlapping(10);

if (in_array(config('cache.default'), ['database', 'redis', 'memcached', 'dynamodb'], true)) {
    $reminderSchedule->onOneServer();
}

Artisan::command(
    'pancake:seed-demo {--email= : Reviewer email (falls back to DEMO_REVIEWER_EMAIL)} {--password= : Reviewer password (falls back to DEMO_REVIEWER_PASSWORD)}',
    function (DatabaseSeeder $seeder, CompletionService $completion, ExerciseGeneratorService $exercises): int {
        $email = (string) ($this->option('email') ?: env('DEMO_REVIEWER_EMAIL', 'reviewer@pancake.test'));
        $password = (string) ($this->option('password') ?: env('DEMO_REVIEWER_PASSWORD', ''));

        if ($password === '') {
            if (app()->isProduction()) {
                $this->error('Refusing to seed demo account in production without --password or DEMO_REVIEWER_PASSWORD.');

                return self::FAILURE;
            }
            $password = 'password';
        }

        if (app()->isProduction() && strlen($password) < 12) {
            $this->error('Production reviewer password must be at least 12 characters.');

            return self::FAILURE;
        }

        $user = $seeder->seedForCredentials($completion, $exercises, $email, $password, 'Pancake Reviewer');
        $this->info("Demo reviewer account ready: {$user->email}");

        return self::SUCCESS;
    },
)->purpose('Seed an onboarded, pre-populated demo account for App Store / Google Play reviewers');
