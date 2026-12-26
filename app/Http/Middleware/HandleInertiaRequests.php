<?php

namespace App\Http\Middleware;

use App\Services\ReminderService;
use Illuminate\Foundation\Inspiring;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        [$message, $author] = str(Inspiring::quotes()->random())->explode('-');

        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'quote' => ['message' => trim($message), 'author' => trim($author)],
            'auth' => [
                'user' => fn () => $request->user() ? [
                    ...$request->user()->only([
                        'id',
                        'name',
                        'email',
                        'email_verified_at',
                        'timezone',
                        'daily_digest_enabled',
                        'total_xp',
                        'current_level',
                        'current_streak',
                        'longest_streak',
                    ]),
                    'currency_code' => $request->user()->currency_code ?: config('hub.finance.default_currency'),
                ] : null,
            ],
            'notifications' => fn () => $this->shareNotifications($request),
            'hub' => fn () => [
                'colors' => config('hub.colors'),
                'xp' => config('hub.xp'),
                'study_session' => config('hub.study_session'),
                'subjects' => config('hub.subjects'),
                'assignments' => config('hub.assignments'),
                'habits' => config('hub.habits'),
                'notes' => config('hub.notes'),
                'dashboard' => config('hub.dashboard'),
                'finance' => [
                    'default_currency' => config('hub.finance.default_currency'),
                    'budget_warning_pct' => config('hub.finance.budget_warning_pct'),
                    'max_amount' => config('hub.finance.max_amount'),
                    'currencies' => config('hub.finance.currencies'),
                    'account_templates' => config('hub.finance.account_templates'),
                ],
                'exercises' => config('hub.exercises'),
            ],
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
                'xp' => fn () => $request->session()->get('xp'),
            ],
        ];
    }

    /**
     * @return array{unread_count: int, items: list<array<string, mixed>>}|null
     */
    private function shareNotifications(Request $request): ?array
    {
        $user = $request->user();
        if (! $user) {
            return null;
        }

        // Throttled live sync so opening the web app surfaces due alerts even between cron runs.
        if (Cache::add("pancake:reminders_sync:{$user->id}", 1, now()->addMinutes(5))) {
            app(ReminderService::class)->syncForUser($user, sendDigestEmail: false);
        }

        $items = $user->notifications()
            ->latest()
            ->limit(10)
            ->get()
            ->map(fn ($n) => [
                'id' => $n->id,
                'kind' => $n->data['kind'] ?? 'info',
                'title' => $n->data['title'] ?? 'Reminder',
                'body' => $n->data['body'] ?? '',
                'url' => $n->data['url'] ?? '/dashboard',
                'read_at' => $n->read_at?->toIso8601String(),
                'created_at' => $n->created_at?->toIso8601String(),
            ])
            ->all();

        return [
            'unread_count' => $user->unreadNotifications()->count(),
            'items' => $items,
        ];
    }
}
