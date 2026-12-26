<?php

use App\Models\User;
use App\Services\ReminderService;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('pancake:send-reminders {--force : Send digest emails regardless of local hour}', function (ReminderService $reminders) {
    $created = 0;
    $digests = 0;
    $force = (bool) $this->option('force');

    User::query()->chunkById(100, function ($users) use ($reminders, $force, &$created, &$digests): void {
        foreach ($users as $user) {
            $result = $reminders->syncForUser($user, sendDigestEmail: true, forceDigest: $force);
            $created += $result['created'];
            if ($result['digest_sent']) {
                $digests++;
            }
        }
    });

    $this->info("Reminders synced: {$created} alert(s), {$digests} digest email(s).");
})->purpose('Generate due-item reminders and send daily digest emails');

$reminderSchedule = Schedule::command('pancake:send-reminders')
    ->hourly()
    ->withoutOverlapping(10);

if (in_array(config('cache.default'), ['database', 'redis', 'memcached', 'dynamodb'], true)) {
    $reminderSchedule->onOneServer();
}
