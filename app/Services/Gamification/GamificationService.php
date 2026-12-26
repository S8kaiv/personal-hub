<?php

namespace App\Services\Gamification;

use App\Models\User;
use App\Models\XpLog;
use Illuminate\Support\Facades\DB;

class GamificationService
{
    private function levelBaseXp(): int
    {
        return max(1, (int) config('hub.xp.level_base', 50));
    }

    public function xpForLevel(int $level): int
    {
        $level = max(1, $level);

        return $this->levelBaseXp() * ($level - 1) * $level;
    }

    public function levelForXp(int $xp): int
    {
        $xp = max(0, $xp);
        $base = $this->levelBaseXp();

        return (int) floor((1 + sqrt(1 + (4 * ($xp / $base)))) / 2);
    }

    /**
     * @return array {
     *               total_xp: int,
     *               level: int,
     *               current_level_xp: int,
     *               next_level_xp: int,
     *               xp_into_level: int,
     *               xp_needed_for_next: int,
     *               progress_pct: int,
     *               current_streak: int,
     *               longest_streak: int,}
     */
    public function progress(User $user): array
    {
        $totalXp = (int) ($user->total_xp ?? 0);
        $level = $this->levelForXp($totalXp);
        $currentFloor = $this->xpForLevel($level);
        $nextFloor = $this->xpForLevel($level + 1);
        $span = max(1, $nextFloor - $currentFloor);
        $intoLevel = $totalXp - $currentFloor;

        return [
            'total_xp' => $totalXp,
            'level' => $level,
            'current_level_xp' => $currentFloor,
            'next_level_xp' => $nextFloor,
            'xp_into_level' => $intoLevel,
            'xp_needed_for_next' => $nextFloor - $totalXp,
            'progress_pct' => (int) round(($intoLevel / $span) * 100),
            'current_streak' => (int) ($user->current_streak ?? 0),
            'longest_streak' => (int) ($user->longest_streak ?? 0),
        ];
    }

    public function award(User $user, string $sourceType, int $sourceId, int $xp, string $description): array
    {
        return DB::transaction(function () use ($user, $sourceType, $sourceId, $xp, $description): array {
            $lockedUser = User::query()->lockForUpdate()->findOrFail($user->id);

            $alreadyClaimed = XpLog::query()
                ->where('user_id', $lockedUser->id)
                ->where('source_type', $sourceType)
                ->where('source_id', $sourceId)
                ->exists();

            if ($alreadyClaimed) {
                return [
                    'awarded' => false,
                    'xp' => 0,
                    'leveled_up' => false,
                    'level' => $this->levelForXp((int) $lockedUser->total_xp),
                ];
            }

            XpLog::create([
                'user_id' => $lockedUser->id,
                'source_type' => $sourceType,
                'source_id' => $sourceId,
                'xp_amount' => $xp,
                'description' => $description,
            ]);

            $previousLevel = $this->levelForXp((int) $lockedUser->total_xp);
            $newTotalXp = ((int) $lockedUser->total_xp) + $xp;
            $newLevel = $this->levelForXp($newTotalXp);

            $today = $lockedUser->localNow()->startOfDay();
            $lastActive = $lockedUser->last_activity_date;

            if ($lastActive === null) {
                $newStreak = 1;
            } elseif ($lastActive->isSameDay($today)) {
                $newStreak = max(1, (int) $lockedUser->current_streak);
            } elseif ($lastActive->isSameDay($today->subDay())) {
                $newStreak = ((int) $lockedUser->current_streak) + 1;
            } else {
                $newStreak = 1;
            }

            $lockedUser->forceFill([
                'total_xp' => $newTotalXp,
                'current_level' => $newLevel,
                'current_streak' => $newStreak,
                'longest_streak' => max((int) $lockedUser->longest_streak, $newStreak),
                'last_activity_date' => $today->toDateString(),
            ])->save();

            return [
                'awarded' => true,
                'xp' => $xp,
                'leveled_up' => $newLevel > $previousLevel,
                'level' => $newLevel,
            ];
        });
    }

    /**
     * @return array{awarded: bool, xp: int, leveled_up: bool, level: int}|null
     */
    public function revoke(User $user, string $sourceType, int $sourceId): ?array
    {
        return DB::transaction(function () use ($user, $sourceType, $sourceId): ?array {
            $lockedUser = User::query()->lockForUpdate()->findOrFail($user->id);

            $log = XpLog::query()
                ->where('user_id', $lockedUser->id)
                ->where('source_type', $sourceType)
                ->where('source_id', $sourceId)
                ->first();

            if ($log === null) {
                return null;
            }

            $revokedXp = (int) $log->xp_amount;
            $log->delete();

            $newTotalXp = max(0, ((int) $lockedUser->total_xp) - $revokedXp);
            $newLevel = $this->levelForXp($newTotalXp);

            $updates = [
                'total_xp' => $newTotalXp,
                'current_level' => $newLevel,
            ];

            // Roll back today's streak bump if no other XP logs remain for today.
            $tz = $lockedUser->localTimezone();
            $today = $lockedUser->localNow()->startOfDay();
            if (
                $lockedUser->last_activity_date !== null
                && $lockedUser->last_activity_date->isSameDay($today)
                && ! XpLog::query()
                    ->where('user_id', $lockedUser->id)
                    ->where('created_at', '>=', $today->utc())
                    ->exists()
            ) {
                $previousLog = XpLog::query()
                    ->where('user_id', $lockedUser->id)
                    ->latest('created_at')
                    ->first(['created_at']);

                $previousDate = $previousLog?->created_at?->copy()->setTimezone($tz)->startOfDay();
                $rolledStreak = $previousDate !== null && $previousDate->isSameDay($today->subDay())
                    ? max(1, ((int) $lockedUser->current_streak) - 1)
                    : 0;

                $updates['last_activity_date'] = $previousDate?->toDateString();
                $updates['current_streak'] = $rolledStreak;

                if ((int) $lockedUser->longest_streak === (int) $lockedUser->current_streak) {
                    $updates['longest_streak'] = $rolledStreak;
                }
            }

            $lockedUser->forceFill($updates)->save();

            return [
                'awarded' => false,
                'xp' => -$revokedXp,
                'leveled_up' => false,
                'level' => $newLevel,
            ];
        });
    }
}
