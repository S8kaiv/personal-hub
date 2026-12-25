import { ensureGsapEases, GSAP_EASE, useIsomorphicLayoutEffect } from '@/components/gsap-motion';
import { AnimatedProgressRing } from '@/components/motion';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { type SharedData, type StudySession } from '@/types';
import { router, usePage } from '@inertiajs/react';
import gsap from 'gsap';
import { CheckCircle2, Coffee, Pause, Play, Plus, Timer, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

const STORAGE_KEY = 'pancake_focus_timer_v1';
const LEGACY_STORAGE_KEYS = ['pcake_focus_timer_v1', 'personal_hub_focus_timer_v1'] as const;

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
        let raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            for (const legacyKey of LEGACY_STORAGE_KEYS) {
                const legacy = window.localStorage.getItem(legacyKey);
                if (legacy) {
                    raw = legacy;
                    window.localStorage.setItem(STORAGE_KEY, legacy);
                    window.localStorage.removeItem(legacyKey);
                    break;
                }
            }
            if (!raw) return null;
        }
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
    const cardRef = useRef<HTMLDivElement | null>(null);

    useIsomorphicLayoutEffect(() => {
        const card = cardRef.current;
        if (!card) return;

        ensureGsapEases();

        const mm = gsap.matchMedia();
        mm.add(
            {
                normal: '(prefers-reduced-motion: no-preference)',
                reduce: '(prefers-reduced-motion: reduce)',
            },
            (context) => {
                const { reduce } = context.conditions as { normal: boolean; reduce: boolean };

                if (reduce) {
                    gsap.fromTo(card, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: 'power2.out', clearProps: 'opacity' });
                    return;
                }

                const parts = card.querySelectorAll<HTMLElement>('[data-timer-part]');
                const tl = gsap.timeline();
                tl.fromTo(
                    card,
                    { opacity: 0, y: 14, scale: 0.98 },
                    { opacity: 1, y: 0, scale: 1, duration: 0.62, ease: GSAP_EASE.out, clearProps: 'transform,opacity' },
                );
                if (parts.length > 0) {
                    tl.fromTo(
                        parts,
                        { opacity: 0, y: 10 },
                        { opacity: 1, y: 0, duration: 0.54, stagger: 0.08, ease: GSAP_EASE.out, clearProps: 'transform,opacity' },
                        0.08,
                    );
                }
            },
            card,
        );

        return () => mm.revert();
    }, [timer.mode, timer.sessionId]);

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
        onUpdate({ ...timer, running: !timer.running, lastTickAt: Date.now() });
    };

    const addFiveMinutes = () => {
        onUpdate({
            ...timer,
            totalSeconds: timer.totalSeconds + 300,
            remainingSeconds: timer.remainingSeconds + 300,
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
            { status: 'completed', actual_minutes: actualMinutes },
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
        <div ref={cardRef} className="emph-card relative overflow-hidden rounded-[26px] p-6 shadow-md">
            <div className="flex flex-col items-center gap-6 md:flex-row">
                <div data-timer-part className="shrink-0">
                    <AnimatedProgressRing
                        progressPct={progressPct}
                        size={164}
                        strokeWidth={10}
                        strokeColor={isBreak ? 'var(--c-ok)' : 'var(--md-acc)'}
                    >
                        <span className="tabular-num text-3xl leading-none font-medium">{formatClock(timer.remainingSeconds)}</span>
                        <span className="mt-1.5 text-[11px] opacity-60">of {formatClock(timer.totalSeconds)}</span>
                    </AnimatedProgressRing>
                </div>

                <div className="flex min-w-0 flex-1 flex-col items-center text-center md:items-start md:text-left">
                    <div data-timer-part className="flex flex-col items-center md:items-start">
                        <div className="flex flex-wrap items-center justify-center gap-2 md:justify-start">
                            <span
                                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
                                style={{ backgroundColor: 'color-mix(in srgb, var(--md-emph-on) 12%, transparent)' }}
                            >
                                {isBreak ? <Coffee className="size-3.5" /> : <Timer className="size-3.5" />}
                                {isBreak ? 'Recharge break' : isFinished ? 'Time up — great focus!' : timer.running ? 'Focusing now' : 'Paused'}
                            </span>
                            {timer.subjectName && (
                                <span
                                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
                                    style={{ backgroundColor: 'color-mix(in srgb, var(--md-emph-on) 12%, transparent)' }}
                                >
                                    {timer.subjectColor && <span className="size-2 rounded-full" style={{ backgroundColor: timer.subjectColor }} />}
                                    {timer.subjectName}
                                </span>
                            )}
                        </div>

                        <h2 className="mt-3 text-xl font-semibold tracking-[-0.025em] sm:text-2xl">{timer.title}</h2>
                        {timer.notes && <p className="mt-1 max-w-xl text-xs opacity-65">{timer.notes}</p>}
                    </div>

                    <div data-timer-part className="mt-5 flex flex-wrap items-center justify-center gap-2 md:justify-start">
                        {!isFinished && (
                            <button
                                type="button"
                                onClick={togglePause}
                                className="pressable inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-semibold"
                                style={{ backgroundColor: 'var(--md-acc)', color: 'var(--md-on-acc)' }}
                            >
                                {timer.running ? (
                                    <>
                                        <Pause className="size-4 fill-current" />
                                        Pause
                                    </>
                                ) : (
                                    <>
                                        <Play className="size-4 fill-current" />
                                        Resume
                                    </>
                                )}
                            </button>
                        )}

                        {!isBreak && !isFinished && (
                            <button
                                type="button"
                                onClick={addFiveMinutes}
                                className="pressable inline-flex items-center gap-1 rounded-full px-3.5 py-2.5 text-xs font-semibold"
                                style={{ backgroundColor: 'color-mix(in srgb, var(--md-emph-on) 12%, transparent)' }}
                            >
                                <Plus className="size-3.5" />5 min
                            </button>
                        )}

                        {!isBreak ? (
                            <button
                                type="button"
                                disabled={submitting}
                                onClick={finishFocusSession}
                                className={cn(
                                    'pressable inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold',
                                    submitting && 'opacity-60',
                                )}
                                style={{ backgroundColor: 'color-mix(in srgb, var(--md-emph-on) 14%, transparent)' }}
                            >
                                <CheckCircle2 className="size-4" />
                                Finish &amp; claim +{xpReward} XP
                            </button>
                        ) : (
                            <Button type="button" size="sm" variant="secondary" onClick={dismiss}>
                                Done with break
                            </Button>
                        )}

                        <button
                            type="button"
                            onClick={dismiss}
                            aria-label="Close focus timer"
                            className="pressable flex size-9 items-center justify-center rounded-full opacity-70 hover:opacity-100"
                            style={{ backgroundColor: 'color-mix(in srgb, var(--md-emph-on) 10%, transparent)' }}
                        >
                            <X className="size-4" />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
