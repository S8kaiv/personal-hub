<?php

namespace Tests\Feature;

use App\Enums\StudySessionStatus;
use App\Enums\WorkStatus;
use App\Models\Assignment;
use App\Models\StudySession;
use App\Models\Subject;
use App\Models\Task;
use App\Models\User;
use App\Notifications\PancakeReminderNotification;
use App\Services\ReminderService;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class NotificationTest extends TestCase
{
    use RefreshDatabase;

    public function test_reminder_service_generates_deduplicated_alerts_for_due_items_and_evening_streak(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-26 19:00:00', 'Asia/Manila'));

        try {
            $user = User::factory()->create([
                'timezone' => 'Asia/Manila',
                'current_streak' => 5,
                'last_activity_date' => '2026-12-25',
            ]);
            $subject = Subject::factory()->for($user)->create();

            Assignment::factory()->for($user)->for($subject)->create([
                'title' => 'OS Lab Report',
                'due_at' => Carbon::parse('2026-12-26 23:00:00', 'Asia/Manila')->utc(),
                'status' => WorkStatus::Todo,
            ]);

            Task::factory()->for($user)->create([
                'title' => 'Submit attendance sheet',
                'due_date' => '2026-12-26',
                'status' => WorkStatus::Todo,
            ]);

            StudySession::factory()->for($user)->for($subject)->create([
                'title' => 'Algorithms Review',
                'scheduled_at' => Carbon::parse('2026-12-26 20:00:00', 'Asia/Manila')->utc(),
                'status' => StudySessionStatus::Planned,
            ]);

            $service = app(ReminderService::class);
            $first = $service->syncForUser($user);
            $second = $service->syncForUser($user);

            $this->assertSame(4, $first['created']);
            $this->assertSame(0, $second['created']);
            $this->assertSame(4, $user->notifications()->count());

            $kinds = $user->notifications()->get()->pluck('data.kind')->sort()->values()->all();
            $this->assertSame(['assignment_due', 'streak', 'study_session', 'task_due'], $kinds);
        } finally {
            Carbon::setTestNow();
        }
    }

    public function test_send_reminders_command_sends_daily_digest_once_per_day_and_respects_opt_out(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-26 08:30:00', 'Asia/Manila'));

        try {
            Notification::fake();

            $optedIn = User::factory()->create([
                'timezone' => 'Asia/Manila',
                'daily_digest_enabled' => true,
            ]);
            Task::factory()->for($optedIn)->create([
                'title' => 'Read chapter 4',
                'due_date' => '2026-12-26',
                'status' => WorkStatus::Todo,
            ]);

            $optedOut = User::factory()->create([
                'timezone' => 'Asia/Manila',
                'daily_digest_enabled' => false,
            ]);
            Task::factory()->for($optedOut)->create([
                'title' => 'Quiet task',
                'due_date' => '2026-12-26',
                'status' => WorkStatus::Todo,
            ]);

            $this->artisan('pancake:send-reminders')->assertExitCode(0);
            $this->artisan('pancake:send-reminders')->assertExitCode(0);

            $this->assertCount(
                1,
                Notification::sent(
                    $optedIn,
                    PancakeReminderNotification::class,
                    fn (PancakeReminderNotification $n) => $n->kind === 'digest',
                ),
            );
            $this->assertSame('2026-12-26', $optedIn->fresh()->last_digest_sent_on?->toDateString());

            $this->assertCount(
                0,
                Notification::sent(
                    $optedOut,
                    PancakeReminderNotification::class,
                    fn (PancakeReminderNotification $n) => $n->kind === 'digest',
                ),
            );
        } finally {
            Carbon::setTestNow();
        }
    }

    public function test_user_can_mark_own_notifications_read_and_cannot_touch_foreign_notifications(): void
    {
        $owner = User::factory()->create();
        $stranger = User::factory()->create();

        $owner->notify(new PancakeReminderNotification('task_due', 'Task due', 'Buy milk', '/tasks', 'k1'));
        $owner->notify(new PancakeReminderNotification('task_due', 'Task due', 'Pay rent', '/tasks', 'k2'));

        $firstId = $owner->notifications()->firstOrFail()->id;

        $this->actingAs($stranger)
            ->post(route('notifications.read', $firstId))
            ->assertNotFound();

        $this->actingAs($owner)
            ->post(route('notifications.read', $firstId))
            ->assertRedirect();

        $this->assertSame(1, $owner->unreadNotifications()->count());

        $this->actingAs($owner)
            ->post(route('notifications.read-all'))
            ->assertRedirect();

        $this->assertSame(0, $owner->unreadNotifications()->count());
    }

    public function test_user_can_sync_timezone_and_toggle_daily_digest(): void
    {
        $user = User::factory()->create([
            'timezone' => null,
            'daily_digest_enabled' => true,
        ]);

        $this->actingAs($user)
            ->patch(route('settings.timezone'), ['timezone' => 'Not/A_Zone'])
            ->assertSessionHasErrors('timezone');

        $this->actingAs($user)
            ->patch(route('settings.timezone'), ['timezone' => 'Asia/Manila'])
            ->assertRedirect();

        $this->assertSame('Asia/Manila', $user->fresh()->timezone);

        $this->actingAs($user)
            ->patch(route('profile.update'), [
                'name' => $user->name,
                'email' => $user->email,
                'daily_digest_enabled' => false,
            ])
            ->assertRedirect(route('profile.edit'));

        $this->assertFalse($user->fresh()->daily_digest_enabled);
    }

    public function test_send_reminders_command_continues_when_one_user_fails(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-26 08:30:00', 'Asia/Manila'));

        try {
            $failingUser = User::factory()->create([
                'timezone' => 'Asia/Manila',
                'daily_digest_enabled' => true,
            ]);
            $healthyUser = User::factory()->create([
                'timezone' => 'Asia/Manila',
                'daily_digest_enabled' => true,
            ]);

            Task::factory()->for($failingUser)->create([
                'title' => 'Failing user task',
                'due_date' => '2026-12-26',
                'status' => WorkStatus::Todo,
            ]);
            Task::factory()->for($healthyUser)->create([
                'title' => 'Healthy user task',
                'due_date' => '2026-12-26',
                'status' => WorkStatus::Todo,
            ]);

            $realService = app(ReminderService::class);
            $this->mock(ReminderService::class, function ($mock) use ($failingUser, $realService): void {
                $mock->shouldReceive('syncForUser')
                    ->andReturnUsing(function (User $user, bool $sendDigestEmail = false, bool $forceDigest = false) use ($failingUser, $realService): array {
                        if ($user->id === $failingUser->id) {
                            throw new \RuntimeException('Simulated Resend failure');
                        }

                        return $realService->syncForUser($user, $sendDigestEmail, $forceDigest);
                    });
            });

            Notification::fake();

            $this->artisan('pancake:send-reminders')->assertExitCode(0);

            $this->assertNull($failingUser->fresh()->last_digest_sent_on);
            $this->assertSame('2026-12-26', $healthyUser->fresh()->last_digest_sent_on?->toDateString());
            $this->assertCount(
                1,
                Notification::sent(
                    $healthyUser,
                    PancakeReminderNotification::class,
                    fn (PancakeReminderNotification $n) => $n->kind === 'digest',
                ),
            );
        } finally {
            Carbon::setTestNow();
        }
    }
}
