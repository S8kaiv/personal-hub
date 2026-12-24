import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { type Priority } from '@/types';

const PRIORITY_STYLES: Record<Priority, { label: string; className: string }> = {
    low: {
        label: 'Low',
        className: 'border-slate-500/30 bg-slate-500/10 text-slate-700 hover:bg-slate-500/15 dark:text-slate-300',
    },
    medium: {
        label: 'Medium',
        className: 'border-sky-500/30 bg-sky-500/10 text-sky-700 hover:bg-sky-500/15 dark:text-sky-300',
    },
    high: {
        label: 'High',
        className: 'border-amber-500/30 bg-amber-500/10 text-amber-700 hover:bg-amber-500/15 dark:text-amber-300',
    },
    urgent: {
        label: 'Urgent',
        className: 'border-rose-500/30 bg-rose-500/10 text-rose-700 hover:bg-rose-500/15 dark:text-rose-300',
    },
};

interface PriorityBadgeProps {
    priority: Priority;
    className?: string;
}

export function PriorityBadge({ priority, className }: PriorityBadgeProps) {
    const config = PRIORITY_STYLES[priority];

    return (
        <Badge variant="outline" className={cn('font-medium', config.className, className)}>
            {config.label}
        </Badge>
    );
}
