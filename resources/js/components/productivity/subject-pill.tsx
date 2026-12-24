import { useAppearance } from '@/hooks/use-appearance';
import { harmonizeSubjectColor } from '@/lib/material-theme';
import { cn } from '@/lib/utils';
import { type SubjectSummary } from '@/types';
import { Link } from '@inertiajs/react';

interface SubjectPillProps {
    subject?: SubjectSummary | null;
    interactive?: boolean;
    className?: string;
}

export function SubjectPill({ subject, interactive = true, className }: SubjectPillProps) {
    const { theme, isDark } = useAppearance();

    if (!subject) {
        return null;
    }

    const tones = harmonizeSubjectColor(subject.color, theme.seed, isDark, theme.harmonize);

    const baseClasses = cn(
        'inline-flex max-w-44 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold',
        interactive && 'pressable',
        className,
    );

    const style = {
        backgroundColor: tones.container,
        color: tones.onContainer,
    };

    const inner = (
        <>
            <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: tones.color }} aria-hidden="true" />
            <span className="truncate">{subject.name}</span>
        </>
    );

    if (!interactive) {
        return (
            <span className={baseClasses} style={style}>
                {inner}
            </span>
        );
    }

    return (
        <Link href={route('subjects.show', subject.id)} className={baseClasses} style={style} title={`Open ${subject.name} workspace`}>
            {inner}
        </Link>
    );
}
