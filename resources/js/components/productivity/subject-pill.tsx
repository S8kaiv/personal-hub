import { cn } from '@/lib/utils';
import { type SubjectSummary } from '@/types';
import { Link } from '@inertiajs/react';

interface SubjectPillProps {
    subject?: SubjectSummary | null;
    interactive?: boolean;
    className?: string;
}

export function SubjectPill({ subject, interactive = true, className }: SubjectPillProps) {
    if (!subject) {
        return null;
    }

    const baseClasses = cn(
        'bg-muted/60 text-foreground inline-flex max-w-44 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        interactive && 'hover:bg-muted transition-colors',
        className,
    );

    const inner = (
        <>
            <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: subject.color }} aria-hidden="true" />
            <span className="truncate">{subject.name}</span>
        </>
    );

    if (!interactive) {
        return <span className={baseClasses}>{inner}</span>;
    }

    return (
        <Link href={route('subjects.show', subject.id)} className={baseClasses} title={`Open ${subject.name} workspace`}>
            {inner}
        </Link>
    );
}
