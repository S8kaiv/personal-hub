import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { usePage } from '@inertiajs/react';
import { AlertTriangle, Clock } from 'lucide-react';

interface DeadlineCountdownProps {
    dueAt: string | null;
    completed?: boolean;
    className?: string;
}

export function isAssignmentDueSoon(dueAt: string | null, dueSoonDays: number): boolean {
    if (!dueAt) return false;
    const dueMs = new Date(dueAt).getTime();
    if (Number.isNaN(dueMs)) return false;
    return dueMs - Date.now() <= dueSoonDays * 86_400_000;
}

export function DeadlineCountdown({ dueAt, completed = false, className }: DeadlineCountdownProps) {
    const { due_soon_days: dueSoonDays } = usePage<SharedData>().props.hub.assignments;

    if (!dueAt || completed) {
        return null;
    }

    const dueMs = new Date(dueAt).getTime();
    if (Number.isNaN(dueMs)) {
        return null;
    }

    const diffMs = dueMs - Date.now();
    const absHours = Math.max(1, Math.floor(Math.abs(diffMs) / 3_600_000));
    const absDays = Math.ceil(Math.abs(diffMs) / 86_400_000);

    if (diffMs < 0) {
        const label = absHours < 24 ? `Overdue by ${absHours}h` : `Overdue by ${absDays}d`;

        return (
            <Badge variant="outline" className={cn('border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300', className)}>
                <AlertTriangle className="mr-1 size-3" />
                {label}
            </Badge>
        );
    }

    const dueSoon = diffMs <= dueSoonDays * 86_400_000;
    let label: string;
    if (diffMs < 3_600_000) {
        label = 'Due in < 1h';
    } else if (absHours < 24) {
        label = `Due in ${absHours}h`;
    } else if (absDays === 1) {
        label = 'Due tomorrow';
    } else {
        label = `Due in ${absDays} days`;
    }

    return (
        <Badge
            variant="outline"
            className={cn(
                dueSoon
                    ? 'border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300'
                    : 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
                className,
            )}
        >
            <Clock className="mr-1 size-3" />
            {label}
        </Badge>
    );
}
