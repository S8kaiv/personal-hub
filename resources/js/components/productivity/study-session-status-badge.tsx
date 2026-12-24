import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { type StudySessionStatus } from '@/types';

const STUDY_STATUS_STYLES: Record<StudySessionStatus, { label: string; className: string }> = {
    planned: {
        label: 'Planned',
        className: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-700 hover:bg-indigo-500/15 dark:text-indigo-300',
    },
    completed: {
        label: 'Completed',
        className: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300',
    },
    skipped: {
        label: 'Skipped',
        className: 'border-zinc-500/30 bg-zinc-500/10 text-zinc-700 hover:bg-zinc-500/15 dark:text-zinc-300',
    },
};

interface StudySessionStatusBadgeProps {
    status: StudySessionStatus;
    className?: string;
}

export function StudySessionStatusBadge({ status, className }: StudySessionStatusBadgeProps) {
    const config = STUDY_STATUS_STYLES[status];

    return (
        <Badge variant="outline" className={cn('font-medium', config.className, className)}>
            {config.label}
        </Badge>
    );
}
