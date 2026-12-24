import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { type WorkStatus } from '@/types';

const STATUS_STYLES: Record<WorkStatus, { label: string; className: string }> = {
    todo: {
        label: 'To Do',
        className: 'border-zinc-500/30 bg-zinc-500/10 text-zinc-700 hover:bg-zinc-500/15 dark:text-zinc-300',
    },
    in_progress: {
        label: 'In Progress',
        className: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-700 hover:bg-indigo-500/15 dark:text-indigo-300',
    },
    completed: {
        label: 'Completed',
        className: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300',
    },
};

interface StatusBadgeProps {
    status: WorkStatus;
    className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
    const config = STATUS_STYLES[status];

    return (
        <Badge variant="outline" className={cn('font-medium', config.className, className)}>
            {config.label}
        </Badge>
    );
}
