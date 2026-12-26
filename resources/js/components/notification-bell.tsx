import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { type NotificationItem, type SharedData } from '@/types';
import { router, usePage } from '@inertiajs/react';
import { Bell, BookOpen, CheckCheck, CheckSquare, Clock, Flame } from 'lucide-react';
import { useEffect, useState } from 'react';

let syncedTimezoneSession = false;

function kindIcon(kind: string) {
    if (kind.startsWith('assignment')) return BookOpen;
    if (kind.startsWith('task')) return CheckSquare;
    if (kind === 'study_session') return Clock;
    if (kind === 'streak') return Flame;
    return Bell;
}

function relativeTime(iso: string | null): string {
    if (!iso) return '';
    const diffMin = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    if (diffMin < 1) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.round(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    return `${Math.round(diffHr / 24)}d ago`;
}

export function NotificationBell() {
    const { auth, notifications } = usePage<SharedData>().props;
    const [open, setOpen] = useState(false);

    // Capture browser timezone once per session so due-today reminders & daily emails fire in local time.
    useEffect(() => {
        if (syncedTimezoneSession || !auth?.user) return;
        const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (!browserTz || auth.user.timezone === browserTz) {
            syncedTimezoneSession = true;
            return;
        }
        syncedTimezoneSession = true;
        router.patch(
            route('settings.timezone'),
            { timezone: browserTz },
            { preserveScroll: true, preserveState: true, only: ['auth'] },
        );
    }, [auth?.user]);

    if (!notifications) return null;

    const { unread_count: unreadCount, items } = notifications;

    const handleOpenItem = (item: NotificationItem) => {
        setOpen(false);
        if (!item.read_at) {
            router.post(
                route('notifications.read', item.id),
                {},
                {
                    preserveScroll: true,
                    onFinish: () => router.visit(item.url),
                },
            );
            return;
        }
        router.visit(item.url);
    };

    const handleMarkAllRead = () => {
        router.post(
            route('notifications.read-all'),
            {},
            { preserveScroll: true, only: ['notifications'] },
        );
    };

    return (
        <DropdownMenu open={open} onOpenChange={setOpen}>
            <DropdownMenuTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
                    className="pressable relative size-9 rounded-full"
                >
                    <Bell className="size-4.5" />
                    {unreadCount > 0 && (
                        <span className="bg-primary text-primary-foreground tabular-num absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-none font-bold">
                            {unreadCount > 9 ? '9+' : unreadCount}
                        </span>
                    )}
                </Button>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" sideOffset={8} className="w-[min(22rem,calc(100vw-2rem))] rounded-2xl p-0">
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                    <div className="flex items-center gap-2">
                        <span className="text-xs font-bold tracking-[-0.01em]">Notifications</span>
                        {unreadCount > 0 && (
                            <span className="bg-primary/15 text-primary tabular-num rounded-full px-1.5 py-0.5 text-[10px] font-bold">
                                {unreadCount}
                            </span>
                        )}
                    </div>
                    {unreadCount > 0 && (
                        <button
                            type="button"
                            onClick={handleMarkAllRead}
                            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-[11px] font-semibold transition-colors"
                        >
                            <CheckCheck className="size-3.5" />
                            Mark all read
                        </button>
                    )}
                </div>

                <DropdownMenuSeparator className="my-0" />

                {items.length === 0 ? (
                    <div className="px-4 py-8 text-center">
                        <p className="text-xs font-semibold">All caught up</p>
                        <p className="text-muted-foreground mt-1 text-[11px]">
                            Due assignments, tasks, study sessions, and streak nudges appear here.
                        </p>
                    </div>
                ) : (
                    <div className="max-h-80 divide-y divide-border/50 overflow-y-auto">
                        {items.map((item) => {
                            const Icon = kindIcon(item.kind);
                            const isUnread = !item.read_at;
                            const isUrgent = item.kind.endsWith('overdue');
                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => handleOpenItem(item)}
                                    className={cn(
                                        'hover:bg-accent/60 flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left transition-colors',
                                        isUnread && 'bg-primary/[0.04]',
                                    )}
                                >
                                    <span
                                        className={cn(
                                            'mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-xl',
                                            isUrgent
                                                ? 'bg-destructive/12 text-destructive'
                                                : 'bg-primary/12 text-primary',
                                        )}
                                    >
                                        <Icon className="size-3.5" />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="flex items-center justify-between gap-2">
                                            <span className="truncate text-xs font-semibold">{item.title}</span>
                                            <span className="text-muted-foreground shrink-0 text-[10px]">
                                                {relativeTime(item.created_at)}
                                            </span>
                                        </span>
                                        {item.body && (
                                            <span className="text-muted-foreground mt-0.5 line-clamp-2 block text-[11px] leading-snug">
                                                {item.body}
                                            </span>
                                        )}
                                    </span>
                                    {isUnread && <span className="bg-primary mt-2 size-1.5 shrink-0 rounded-full" />}
                                </button>
                            );
                        })}
                    </div>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
