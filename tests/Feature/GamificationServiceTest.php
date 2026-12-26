<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\Gamification\GamificationService;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class GamificationServiceTest extends TestCase
{
    use RefreshDatabase;

    public function test_awarding_xp_updates_level_and_streak_idempotently(): void
    {
        $user = User::factory()->create();
        $service = app(GamificationService::class);

        $first = $service->award($user, 'task', 1, 120, 'Completed: First task');
        $this->assertTrue($first['awarded']);
        $this->assertTrue($first['leveled_up']);
        $this->assertSame(2, $first['level']);

        $duplicate = $service->award($user, 'task', 1, 120, 'Completed: First task');
        $this->assertFalse($duplicate['awarded']);

        $user->refresh();
        $this->assertSame(120, $user->total_xp);
        $this->assertSame(2, $user->current_level);
        $this->assertSame(1, $user->current_streak);
        $this->assertSame(1, $user->longest_streak);
    }

    public function test_streak_when_a_day_is_missed(): void
    {
        $user = User::factory()->create();
        $user->forceFill([
            'current_streak' => 5,
            'longest_streak' => 5,
            'last_activity_date' => now()->subDays(3)->toDateString(),
        ])->save();

        $service = app(GamificationService::class);

        $service->award($user, 'task', 1, 120, 'Completed: Task today');

        $user->refresh();
        $this->assertSame(1, $user->current_streak);
        $this->assertSame(5, $user->longest_streak);
    }

    public function test_revoking_xp_reverses_points_level_and_same_day_streak(): void
    {
        $user = User::factory()->create();
        $service = app(GamificationService::class);

        $service->award($user, 'task', 42, 120, 'Completed: Level up task');
        $this->assertSame(120, $user->fresh()->total_xp);
        $this->assertSame(2, $user->fresh()->current_level);
        $this->assertSame(1, $user->fresh()->current_streak);

        $revoked = $service->revoke($user, 'task', 42);
        $this->assertNotNull($revoked);
        $this->assertSame(-120, $revoked['xp']);
        $this->assertSame(1, $revoked['level']);

        $user->refresh();
        $this->assertSame(0, $user->total_xp);
        $this->assertSame(1, $user->current_level);
        $this->assertSame(0, $user->current_streak);
        $this->assertSame(0, $user->longest_streak);
        $this->assertNull($user->last_activity_date);

        // Revoking a second time is a safe no-op
        $this->assertNull($service->revoke($user, 'task', 42));
    }

    public function test_streak_uses_users_local_timezone_past_midnight(): void
    {
        // 2026-12-26 16:30 UTC is already 2026-12-27 00:30 in Asia/Manila (UTC+8).
        Carbon::setTestNow(Carbon::parse('2026-12-26 16:30:00', 'UTC'));

        try {
            $user = User::factory()->create([
                'timezone' => 'Asia/Manila',
                'current_streak' => 3,
                'longest_streak' => 3,
                'last_activity_date' => '2026-12-26',
            ]);

            app(GamificationService::class)->award($user, 'task', 99, 20, 'Late-night Manila task');

            $user->refresh();
            $this->assertSame(4, $user->current_streak);
            $this->assertSame('2026-12-27', $user->last_activity_date?->toDateString());
        } finally {
            Carbon::setTestNow();
        }
    }
}
