<?php

namespace App\Services;

use App\Enums\StudySessionStatus;
use App\Enums\WorkStatus;
use App\Models\User;
use App\Notifications\PancakeReminderNotification;
use Carbon\CarbonImmutable;

class ReminderService
{
    /**
     * Sync due/upcoming in-app alerts for a user and optionally send their daily digest email.
     *
     * @return array{created: int, digest_sent: bool}
     */
    public function syncForUser(User $user, bool $sendDigestEmail = false, bool $forceDigest = false): array
    {
        $tz = $this->resolveTimezone($user->timezone);
        $now = CarbonImmutable::now($tz);
        $today = $now->toDateString();

        $existingKeys = $user->notifications()
            ->where('created_at', '>=', now()->subDays(2))
            ->pluck('data')
            ->map(fn ($data) => is_array($data) ? ($data['dedupe_key'] ?? null) : null)
            ->filter()
            ->flip();

        $candidates = [];
        $digestLines = [];

        // 1. Overdue or due-within-24h assignments
        $assignments = $user->assignments()
            ->where('status', '!=', WorkStatus::Completed->value)
            ->whereNotNull('due_at')
            ->where('due_at', '<=', $now->addHours(24)->utc())
            ->orderBy('due_at')
            ->limit(6)
            ->get(['id', 'title', 'due_at']);

        foreach ($assignments as $assignment) {
            $dueLocal = CarbonImmutable::instance($assignment->due_at)->setTimezone($tz);
            $isOverdue = $dueLocal->lessThan($now);
            $tag = $isOverdue ? 'overdue' : 'due_soon';
            $key = "assignment:{$assignment->id}:{$tag}:{$today}";
            $when = $isOverdue
                ? 'Overdue since '.$dueLocal->format('M j, g:i A')
                : 'Due '.$dueLocal->format('M j, g:i A');

            $digestLines[] = "Assignment: {$assignment->title} ({$when})";
            if (! $existingKeys->has($key)) {
                $candidates[] = new PancakeReminderNotification(
                    kind: $isOverdue ? 'assignment_overdue' : 'assignment_due',
                    title: $isOverdue ? 'Assignment overdue' : 'Assignment due soon',
                    body: "{$assignment->title} — {$when}",
                    url: '/assignments',
                    dedupeKey: $key,
                );
            }
        }

        // 2. Overdue or due-today tasks
        $tasks = $user->tasks()
            ->where('status', '!=', WorkStatus::Completed->value)
            ->whereNotNull('due_date')
            ->whereDate('due_date', '<=', $today)
            ->orderBy('due_date')
            ->limit(6)
            ->get(['id', 'title', 'due_date']);

        foreach ($tasks as $task) {
            $dueDate = $task->due_date->toDateString();
            $isOverdue = $dueDate < $today;
            $key = "task:{$task->id}:{$today}";
            $when = $isOverdue ? 'Overdue' : 'Due today';

            $digestLines[] = "Task: {$task->title} ({$when})";
            if (! $existingKeys->has($key)) {
                $candidates[] = new PancakeReminderNotification(
                    kind: $isOverdue ? 'task_overdue' : 'task_due',
                    title: $isOverdue ? 'Task overdue' : 'Task due today',
                    body: $task->title,
                    url: '/tasks',
                    dedupeKey: $key,
                );
            }
        }

        // 3. Planned study sessions starting within 2h or missed earlier today
        $sessions = $user->studySessions()
            ->where('status', StudySessionStatus::Planned->value)
            ->whereNotNull('scheduled_at')
            ->whereBetween('scheduled_at', [
                $now->startOfDay()->utc(),
                $now->addHours(2)->utc(),
            ])
            ->orderBy('scheduled_at')
            ->limit(4)
            ->get(['id', 'title', 'scheduled_at']);

        foreach ($sessions as $session) {
            $schedLocal = CarbonImmutable::instance($session->scheduled_at)->setTimezone($tz);
            $isMissed = $schedLocal->lessThan($now);
            $key = "session:{$session->id}:{$today}";
            $when = $schedLocal->format('g:i A');

            $digestLines[] = "Study session: {$session->title} ({$when})";
            if (! $existingKeys->has($key)) {
                $candidates[] = new PancakeReminderNotification(
                    kind: 'study_session',
                    title: $isMissed ? 'Study session ready to log' : 'Study session coming up',
                    body: "{$session->title} at {$when}",
                    url: '/study-sessions',
                    dedupeKey: $key,
                );
            }
        }

        // 4. Gentle evening streak reminder (6 PM+ local time if streak active and no activity today)
        $streakAtRisk = $user->current_streak > 0
            && ($user->last_activity_date === null || $user->last_activity_date->toDateString() < $today);

        if ($streakAtRisk && $now->hour >= 18) {
            $key = "streak:{$today}";
            if (! $existingKeys->has($key)) {
                $candidates[] = new PancakeReminderNotification(
                    kind: 'streak',
                    title: "Keep your {$user->current_streak}-day streak alive",
                    body: 'Log one small task, note, or focus block today to keep it going.',
                    url: '/dashboard',
                    dedupeKey: $key,
                );
            }
        }

        foreach ($candidates as $notification) {
            $user->notify($notification);
        }

        // 5. Optional once-per-day morning Resend digest email (atomic claim prevents multi-replica duplicates)
        $digestSent = false;
        if (
            $sendDigestEmail
            && $user->daily_digest_enabled
            && count($digestLines) > 0
            && ($forceDigest || $now->hour >= 7)
            && ($user->last_digest_sent_on === null || $user->last_digest_sent_on->toDateString() < $today)
        ) {
            $previousSentOn = $user->last_digest_sent_on;
            $claimed = User::query()
                ->whereKey($user->id)
                ->where(function ($q) use ($today): void {
                    $q->whereNull('last_digest_sent_on')
                        ->orWhereDate('last_digest_sent_on', '<', $today);
                })
                ->update(['last_digest_sent_on' => $today]);

            if ($claimed === 1) {
                $count = count($digestLines);

                try {
                    $user->notify(new PancakeReminderNotification(
                        kind: 'digest',
                        title: "Pancake · {$count} ".($count === 1 ? 'thing' : 'things').' for today',
                        body: "Here's what's on your plate today:",
                        url: '/dashboard',
                        dedupeKey: "digest:{$today}",
                        digestLines: array_slice($digestLines, 0, 8),
                    ));
                    $user->last_digest_sent_on = $today;
                    $digestSent = true;
                } catch (\Throwable $e) {
                    // Release claim so a transient mail outage retries on the next hourly run.
                    User::query()->whereKey($user->id)->update(['last_digest_sent_on' => $previousSentOn]);
                    throw $e;
                }
            }
        }

        return [
            'created' => count($candidates),
            'digest_sent' => $digestSent,
        ];
    }

    private function resolveTimezone(?string $timezone): string
    {
        if ($timezone && in_array($timezone, timezone_identifiers_list(), true)) {
            return $timezone;
        }

        return (string) config('app.timezone', 'UTC');
    }
}
