import { cn } from '@/lib/utils';
import { type ReactNode } from 'react';

function renderInlineFormatting(text: string): ReactNode[] {
    const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);

    return parts.map((part, index) => {
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
            return (
                <strong key={index} className="text-foreground font-semibold">
                    {part.slice(2, -2)}
                </strong>
            );
        }

        if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
            return (
                <em key={index} className="italic">
                    {part.slice(1, -1)}
                </em>
            );
        }

        return <span key={index}>{part}</span>;
    });
}

interface NoteContentProps {
    content: string;
    className?: string;
}

export function NoteContent({ content, className }: NoteContentProps) {
    const lines = content.split(/\r?\n/);

    return (
        <div className={cn('space-y-2 text-sm leading-relaxed', className)}>
            {lines.map((rawLine, index) => {
                const line = rawLine.trim();
                if (line === '') {
                    return <div key={index} className="h-1" />;
                }

                const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
                if (headingMatch) {
                    return (
                        <h4 key={index} className="text-foreground pt-1 text-base font-semibold tracking-tight first:pt-0">
                            {renderInlineFormatting(headingMatch[1])}
                        </h4>
                    );
                }

                const orderedMatch = line.match(/^(\d+)\.\s+(.+)$/);
                if (orderedMatch) {
                    return (
                        <div key={index} className="flex items-start gap-2 pl-1">
                            <span className="text-muted-foreground min-w-4 shrink-0 text-xs font-semibold">{orderedMatch[1]}.</span>
                            <span>{renderInlineFormatting(orderedMatch[2])}</span>
                        </div>
                    );
                }

                const isBullet = /^[-*•]\s+/.test(line);
                const stripped = isBullet ? line.replace(/^[-*•]\s+/, '') : line;
                const pairMatch = stripped.match(/^\*{0,2}([^:*-]{2,60})\*{0,2}\s*(?::|—|–|\s-\s)\s*(.+)$/);

                if (pairMatch) {
                    return (
                        <div key={index} className="bg-background/70 flex flex-col gap-0.5 rounded-md border px-3 py-2 sm:flex-row sm:gap-2">
                            <span className="text-foreground shrink-0 font-semibold">{pairMatch[1].trim()}:</span>
                            <span className="text-muted-foreground">{renderInlineFormatting(pairMatch[2].trim())}</span>
                        </div>
                    );
                }

                if (isBullet) {
                    return (
                        <div key={index} className="flex items-start gap-2 pl-1">
                            <span className="text-primary mt-1.5 size-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
                            <span>{renderInlineFormatting(stripped)}</span>
                        </div>
                    );
                }

                return <p key={index}>{renderInlineFormatting(line)}</p>;
            })}
        </div>
    );
}
