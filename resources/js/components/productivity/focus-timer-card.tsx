import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { type SharedData, type StudySession } from '@/types';
import { router, usePage } from '@inertiajs/react';
import { CheckCircle2, Coffee, Pause, Play, Timer, X } from 'lucide-react';
import { useEffect, useState } from 'react';

const STORAGE_KEY = 'personal_hub_focus_timer_v1';

export interface ActiveTimerState {
    mode: 'focus' | 'break';
    sessionId: number | null;
    title: string;
    subjectName: string | null;
    subjectColor: string | null;
    notes: string | null;
    totalSeconds: number;
    remainingSeconds: number;
    running: boolean;
    lastTickAt: number;
}

function formatClock(totalSeconds: number): string {
    const safe = Math.max(0, totalSeconds);
    const hours = Math.floor(safe / 3600);
    const mins = Math.floor((safe % 3600) / 60);
    const secs = safe % 60;
    const mm = String(mins).padStart(2, '0');
    const ss = String(secs).padStart(2, '0');
    return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function loadStoredTimer(): ActiveTimerState | null {
    if (typeof window === 'undefined') return null;

    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as ActiveTimerState;
        if (typeof parsed.totalSeconds !== 'number' || typeof parsed.remainingSeconds !== 'number') {
            return null;
        }
        if (parsed.running && typeof parsed.lastTickAt === 'number') {
            const elapsed = Math.floor((Date.now() - parsed.lastTickAt) / 1000);
            return {
                ...parsed,
                remainingSeconds: Math.max(0, parsed.remainingSeconds - Math.max(0, elapsed)),
                lastTickAt: Date.now(),
            };
        }
        return parsed;
    } catch {
        return null;
    }
}

export function saveStoredTimer(state: ActiveTimerState | null): void {
    if (typeof window === 'undefined') return;
    if (state === null) {
        window.localStorage.removeItem(STORAGE_KEY);
    } else {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }
}

export function createFocusTimerFromSession(session: StudySession): ActiveTimerState {
    const totalSeconds = Math.max(60, session.duration_minutes * 60);

    return {
        mode: 'focus',
        sessionId: session.id,
        title: session.title,
        subjectName: session.subject?.name ?? null,
        subjectColor: session.subject?.color ?? null,
        notes: session.notes,
        totalSeconds,
        remainingSeconds: totalSeconds,
        running: true,
        lastTickAt: Date.now(),
    };
}

interface FocusTimerCardProps {
    timer: ActiveTimerState;
    onUpdate: (next: ActiveTimerState | null) => void;
}

export function FocusTimerCard({ timer, onUpdate }: FocusTimerCardProps) {
    const { hub } = usePage<SharedData>().props;
    const breakMinutes = hub.study_session.break_minutes;
    const xpReward = hub.xp.study_session;
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        saveStoredTimer(timer);
    }, [timer]);

    useEffect(() => {
        if (!timer.running || timer.remainingSeconds <= 0) {
            return;
        }

        const intervalId = window.setInterval(() => {
            const now = Date.now();
            const delta = Math.max(1, Math.floor((now - timer.lastTickAt) / 1000));
            const nextRemaining = Math.max(0, timer.remainingSeconds - delta);

            onUpdate({
                ...timer,
                remainingSeconds: nextRemaining,
                running: nextRemaining > 0,
                lastTickAt: now,
            });
        }, 1000);

        return () => window.clearInterval(intervalId);
    }, [onUpdate, timer]);

    const elapsedSeconds = Math.max(0, timer.totalSeconds - timer.remainingSeconds);
    const progressPct = timer.totalSeconds > 0 ? Math.min(100, Math.round((elapsedSeconds / timer.totalSeconds) * 100)) : 0;
    const isBreak = timer.mode === 'break';
    const isFinished = timer.remainingSeconds === 0;

    const togglePause = () => {
        onUpdate({
            ...timer,
            running: !timer.running,
            lastTickAt: Date.now(),
        });
    };

    const startBreak = () => {
        const breakSeconds = Math.max(60, breakMinutes * 60);
        onUpdate({
            mode: 'break',
            sessionId: null,
            title: `${breakMinutes}-Minute Recharge Break`,
            subjectName: null,
            subjectColor: null,
            notes: 'Step away from your screen, stretch, or grab water before your next block.',
            totalSeconds: breakSeconds,
            remainingSeconds: breakSeconds,
            running: true,
            lastTickAt: Date.now(),
        });
    };

    const finishFocusSession = () => {
        if (timer.sessionId === null) {
            onUpdate(null);
            return;
        }

        const actualMinutes = Math.min(hub.study_session.max_minutes, Math.max(1, Math.round(elapsedSeconds / 60)));
        setSubmitting(true);

        router.patch(
            route('study-sessions.status', timer.sessionId),
            {
                status: 'completed',
                actual_minutes: actualMinutes,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setSubmitting(false);
                    startBreak();
                },
                onError: () => setSubmitting(false),
            },
        );
    };

    const dismiss = () => {
        saveStoredTimer(null);
        onUpdate(null);
    };

    return (
        <Card className={cn('border-2 shadow-sm', isBreak ? 'border-emerald-500/45 bg-emerald-500/5' : 'border-primary/45 bg-primary/5')}>
            <CardContent className="flex flex-col gap-4 pt-5 md:flex-row md:items-center md:justify-between">
                <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                        <Badge
                            variant="outline"
                            className={cn(
                                isBreak
                                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                                    : 'border-primary/40 bg-primary/15 text-primary',
                            )}
                        >
                            {isBreak ? <Coffee className="mr-1 size-3" /> : <Timer className="mr-1 size-3" />}
                            {isBreak ? 'Recharge Break' : isFinished ? 'Time Up — Great Focus!' : timer.running ? 'Focusing Now' : 'Paused'}
                        </Badge>
                        {timer.subjectName && (
                            <span className="bg-background/80 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium">
                                {timer.subjectColor && <span className="size-2 rounded-full" style={{ backgroundColor: timer.subjectColor }} />}
                                {timer.subjectName}
                            </span>
                        )}
                    </div>

                    <h2 className="text-lg font-semibold tracking-tight">{timer.title}</h2>
                    {timer.notes && <p className="text-muted-foreground text-xs">{timer.notes}</p>}

                    <div className="bg-secondary h-2 max-w-md overflow-hidden rounded-full">
                        <div
                            className={cn('h-full transition-all duration-500', isBreak ? 'bg-emerald-500' : 'bg-primary')}
                            style={{ width: `${progressPct}%` }}
                        />
                    </div>
                </div>

                <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
                    <div className="font-mono text-4xl font-bold tracking-tight tabular-nums">{formatClock(timer.remainingSeconds)}</div>

                    <div className="flex flex-wrap items-center gap-2">
                        {!isFinished && (
                            <Button type="button" size="sm" variant="outline" onClick={togglePause}>
                                {timer.running ? (
                                    <>
                                        <Pause className="mr-1.5 size-3.5" />
                                        Pause
                                    </>
                                ) : (
                                    <>
                                        <Play className="mr-1.5 size-3.5" />
                                        Resume
                                    </>
                                )}
                            </Button>
                        )}

                        {!isBreak ? (
                            <Button type="button" size="sm" disabled={submitting} onClick={finishFocusSession}>
                                <CheckCircle2 className="mr-1.5 size-3.5" />
                                Finish &amp; Claim +{xpReward} XP
                            </Button>
                        ) : (
                            <Button type="button" size="sm" variant="secondary" onClick={dismiss}>
                                Done with Break
                            </Button>
                        )}

                        <Button type="button" size="sm" variant="ghost" onClick={dismiss} aria-label="Close focus timer">
                            <X className="size-4" />
                        </Button>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}
