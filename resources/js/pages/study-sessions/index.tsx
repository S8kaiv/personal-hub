import { CollapsibleReveal, ensureGsapEases, GSAP_EASE, useIsomorphicLayoutEffect } from '@/components/gsap-motion';
import InputError from '@/components/input-error';
import { type ActiveTimerState, createFocusTimerFromSession, FocusTimerCard, loadStoredTimer } from '@/components/productivity/focus-timer-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SearchInput } from '@/components/ui/search-input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAppearance } from '@/hooks/use-appearance';
import AppLayout from '@/layouts/app-layout';
import { harmonizeSubjectColor } from '@/lib/material-theme';
import { cn } from '@/lib/utils';
import {
    type BreadcrumbItem,
    type SharedData,
    type StudySession,
    type StudySessionFilters,
    type StudySessionStatus,
    type StudySuggestion,
    type SubjectSummary,
} from '@/types';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import gsap from 'gsap';
import {
    AlertTriangle,
    CalendarClock,
    Check,
    CheckCircle2,
    ClipboardList,
    Clock,
    Play,
    Plus,
    RotateCcw,
    SlidersHorizontal,
    Trash2,
    X,
} from 'lucide-react';
import { type FormEventHandler, useEffect, useRef, useState } from 'react';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Today', href: '/dashboard' },
    { title: 'Study sessions', href: '/study-sessions' },
];

const TEXTAREA_CLASS =
    'border-input bg-background placeholder:text-muted-foreground/80 flex min-h-[80px] w-full rounded-xl border px-3.5 py-2.5 text-base transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/25 focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50 md:text-sm';

function dateToLocalInput(date: Date): string {
    const offsetMs = date.getTimezoneOffset() * 60_000;
    return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

function defaultLocalDateTimeInput(): string {
    const next = new Date();
    next.setMinutes(0, 0, 0);
    next.setHours(next.getHours() + 1);
    return dateToLocalInput(next);
}

function tonightDateTimeInput(): string {
    const tonight = new Date();
    if (tonight.getHours() >= 19) {
        tonight.setHours(tonight.getHours() + 1, 0, 0, 0);
    } else {
        tonight.setHours(19, 0, 0, 0);
    }
    return dateToLocalInput(tonight);
}

function tomorrowMorningInput(): string {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(9, 0, 0, 0);
    return dateToLocalInput(tomorrow);
}

function toLocalDateTimeInput(iso: string | null): string {
    if (!iso) return '';
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? '' : dateToLocalInput(date);
}

function toIsoString(localDateTime: string): string {
    const date = new Date(localDateTime);
    return Number.isNaN(date.getTime()) ? localDateTime : date.toISOString();
}

function formatScheduledAt(iso: string): string {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(date);
}

function formatDuration(minutes: number): string {
    if (minutes <= 0) return '0m';
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    return remainder === 0 ? `${hours}h` : `${hours}h ${remainder}m`;
}

function pluralize(count: number, singular: string, plural = `${singular}s`): string {
    return `${count} ${count === 1 ? singular : plural}`;
}

function isPastDue(session: StudySession): boolean {
    if (session.status !== 'planned') return false;
    const scheduledMs = new Date(session.scheduled_at).getTime();
    return !Number.isNaN(scheduledMs) && scheduledMs + session.duration_minutes * 60_000 < Date.now();
}

function startOfDay(date: Date): number {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function groupPlannedSessions(sessions: StudySession[]) {
    const todayStart = startOfDay(new Date());
    const tomorrowStart = todayStart + 86_400_000;
    const dayAfterStart = tomorrowStart + 86_400_000;

    const groups: { key: string; label: string; items: StudySession[] }[] = [
        { key: 'missed', label: 'Needs reschedule', items: [] },
        { key: 'today', label: 'Today', items: [] },
        { key: 'tomorrow', label: 'Tomorrow', items: [] },
        { key: 'upcoming', label: 'Upcoming', items: [] },
    ];

    for (const session of sessions) {
        if (isPastDue(session)) {
            groups[0].items.push(session);
            continue;
        }
        const dayMs = startOfDay(new Date(session.scheduled_at));
        if (dayMs <= todayStart) {
            groups[1].items.push(session);
        } else if (dayMs < dayAfterStart) {
            groups[2].items.push(session);
        } else {
            groups[3].items.push(session);
        }
    }

    return groups.filter((group) => group.items.length > 0);
}

interface StudySessionsIndexProps {
    studySessions: StudySession[];
    subjects: SubjectSummary[];
    suggestions: StudySuggestion[];
    filters: StudySessionFilters;
}

export default function StudySessionsIndex({ studySessions, subjects, suggestions, filters }: StudySessionsIndexProps) {
    const { hub } = usePage<SharedData>().props;
    const { theme, isDark } = useAppearance();
    const {
        min_minutes: minMinutes,
        max_minutes: maxMinutes,
        default_minutes: defaultMinutes,
        duration_presets: durationPresets,
    } = hub.study_session;

    const plannedSessions = studySessions.filter((s) => s.status === 'planned');
    const historySessions = studySessions.filter((s) => s.status !== 'planned');
    const completedSessions = studySessions.filter((s) => s.status === 'completed');

    const [activeTimer, setActiveTimer] = useState<ActiveTimerState | null>(() => loadStoredTimer());
    const [activeTab, setActiveTab] = useState<'planned' | 'history'>(() => {
        if (filters.status === 'completed' || filters.status === 'skipped') return 'history';
        if (plannedSessions.length === 0 && historySessions.length > 0) return 'history';
        return 'planned';
    });
    const [quickDuration, setQuickDuration] = useState<number>(defaultMinutes);
    const [planModalOpen, setPlanModalOpen] = useState(false);
    const [searchInput, setSearchInput] = useState(filters.search ?? '');
    const [filtersOpen, setFiltersOpen] = useState(Boolean(filters.subject_id));
    const [editingSession, setEditingSession] = useState<StudySession | null>(null);
    const searchTimeoutRef = useRef<number | null>(null);
    const pendingAutoStartTitleRef = useRef<string | null>(null);
    const launcherRef = useRef<HTMLElement | null>(null);
    const hadActiveTimerRef = useRef(Boolean(activeTimer));

    useIsomorphicLayoutEffect(() => {
        if (activeTimer) {
            hadActiveTimerRef.current = true;
            return;
        }
        if (!hadActiveTimerRef.current || !launcherRef.current) return;
        hadActiveTimerRef.current = false;

        const el = launcherRef.current;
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
                    gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: 'power2.out', clearProps: 'opacity' });
                } else {
                    gsap.fromTo(
                        el,
                        { opacity: 0, y: 14, scale: 0.985 },
                        { opacity: 1, y: 0, scale: 1, duration: 0.58, ease: GSAP_EASE.out, clearProps: 'transform,opacity' },
                    );
                }
            },
            el,
        );

        return () => mm.revert();
    }, [activeTimer]);

    useEffect(() => {
        return () => {
            if (searchTimeoutRef.current !== null) {
                window.clearTimeout(searchTimeoutRef.current);
            }
        };
    }, []);

    // When a 1-tap "Start focus" creates a session, auto-launch its timer as soon as Inertia refreshes the list
    useEffect(() => {
        const targetTitle = pendingAutoStartTitleRef.current;
        if (!targetTitle) return;

        const match = studySessions.find((s) => s.status === 'planned' && s.title === targetTitle);
        if (match) {
            pendingAutoStartTitleRef.current = null;
            setActiveTimer(createFocusTimerFromSession(match));
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    }, [studySessions]);

    const createForm = useForm({
        title: '',
        subject_id: '',
        scheduled_at: defaultLocalDateTimeInput(),
        duration_minutes: String(defaultMinutes),
        notes: '',
    });

    const editForm = useForm({
        title: '',
        subject_id: '',
        scheduled_at: '',
        duration_minutes: String(defaultMinutes),
        status: 'planned' as StudySessionStatus,
        notes: '',
    });

    const applyFilters = (overrides: Partial<StudySessionFilters>) => {
        const next: StudySessionFilters = {
            status: filters.status ?? '',
            subject_id: filters.subject_id ?? '',
            search: searchInput.trim(),
            ...overrides,
        };
        const query = Object.fromEntries(Object.entries(next).filter(([, value]) => value !== ''));

        router.get(route('study-sessions.index'), query, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const handleSearchChange = (value: string) => {
        setSearchInput(value);
        if (searchTimeoutRef.current !== null) {
            window.clearTimeout(searchTimeoutRef.current);
        }
        searchTimeoutRef.current = window.setTimeout(() => {
            applyFilters({ search: value.trim() });
        }, 300);
    };

    const clearFilters = () => {
        if (searchTimeoutRef.current !== null) {
            window.clearTimeout(searchTimeoutRef.current);
        }
        setSearchInput('');
        setFiltersOpen(false);
        router.get(route('study-sessions.index'), {}, { preserveState: true, preserveScroll: true, replace: true });
    };

    const activeFilterCount = filters.subject_id ? 1 : 0;
    const hasActiveFilters = Boolean(filters.subject_id || searchInput.trim());

    const handleCreate: FormEventHandler = (e) => {
        e.preventDefault();
        createForm.transform((data) => ({
            title: data.title.trim(),
            subject_id: data.subject_id === '' ? null : Number(data.subject_id),
            scheduled_at: toIsoString(data.scheduled_at),
            duration_minutes: Number(data.duration_minutes),
            notes: data.notes.trim() === '' ? null : data.notes.trim(),
        }));
        createForm.post(route('study-sessions.store'), {
            preserveScroll: true,
            onSuccess: () => {
                setActiveTab('planned');
                setPlanModalOpen(false);
                createForm.setData({
                    ...createForm.data,
                    title: '',
                    scheduled_at: defaultLocalDateTimeInput(),
                    notes: '',
                });
            },
        });
    };

    const scheduleSuggestion = (suggestion: StudySuggestion, autoStart = false) => {
        if (autoStart) {
            pendingAutoStartTitleRef.current = suggestion.title;
        }
        router.post(
            route('study-sessions.store'),
            {
                title: suggestion.title,
                subject_id: suggestion.subject_id,
                assignment_id: suggestion.assignment_id,
                scheduled_at: autoStart ? new Date().toISOString() : toIsoString(defaultLocalDateTimeInput()),
                duration_minutes: suggestion.duration_minutes,
                notes: suggestion.reason,
            },
            {
                preserveScroll: true,
                onSuccess: () => setActiveTab('planned'),
                onError: () => {
                    pendingAutoStartTitleRef.current = null;
                },
            },
        );
    };

    const startQuickFocus = (durationMinutes: number) => {
        const title = `${formatDuration(durationMinutes)} Focus Session`;
        pendingAutoStartTitleRef.current = title;
        router.post(
            route('study-sessions.store'),
            {
                title,
                subject_id: null,
                scheduled_at: new Date().toISOString(),
                duration_minutes: durationMinutes,
                notes: null,
            },
            {
                preserveScroll: true,
                onSuccess: () => setActiveTab('planned'),
                onError: () => {
                    pendingAutoStartTitleRef.current = null;
                },
            },
        );
    };

    const openEditModal = (session: StudySession) => {
        setEditingSession(session);
        editForm.setData({
            title: session.title,
            subject_id: session.subject_id ? String(session.subject_id) : '',
            scheduled_at: toLocalDateTimeInput(session.scheduled_at),
            duration_minutes: String(session.duration_minutes),
            status: session.status,
            notes: session.notes ?? '',
        });
        editForm.clearErrors();
    };

    const handleUpdate: FormEventHandler = (e) => {
        e.preventDefault();
        if (!editingSession) return;

        editForm.transform((data) => ({
            title: data.title.trim(),
            subject_id: data.subject_id === '' ? null : Number(data.subject_id),
            scheduled_at: toIsoString(data.scheduled_at),
            duration_minutes: Number(data.duration_minutes),
            status: data.status,
            notes: data.notes.trim() === '' ? null : data.notes.trim(),
        }));
        editForm.patch(route('study-sessions.update', editingSession.id), {
            preserveScroll: true,
            onSuccess: () => setEditingSession(null),
        });
    };

    const handleStatusChange = (session: StudySession, status: StudySessionStatus) => {
        if (session.status === status) return;
        router.patch(route('study-sessions.status', session.id), { status }, { preserveScroll: true });
    };

    const handleQuickReschedule = (session: StudySession, target: 'later_today' | 'tomorrow') => {
        const next = new Date();
        if (target === 'later_today') {
            next.setHours(next.getHours() + 2, 0, 0, 0);
        } else {
            next.setDate(next.getDate() + 1);
            next.setHours(9, 0, 0, 0);
        }

        router.patch(route('study-sessions.reschedule', session.id), { scheduled_at: next.toISOString() }, { preserveScroll: true });
    };

    const handleStartFocus = (session: StudySession) => {
        setActiveTimer(createFocusTimerFromSession(session));
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleDelete = (session: StudySession) => {
        if (!window.confirm(`Delete study session "${session.title}"?`)) return;
        if (activeTimer?.sessionId === session.id) {
            setActiveTimer(null);
        }
        router.delete(route('study-sessions.destroy', session.id), {
            preserveScroll: true,
            onSuccess: () => {
                if (editingSession?.id === session.id) {
                    setEditingSession(null);
                }
            },
        });
    };

    const plannedGroups = groupPlannedSessions(plannedSessions);
    const nextPlanned = plannedSessions[0] ?? null;
    const heroSuggestion = !nextPlanned ? (suggestions[0] ?? null) : null;
    const secondarySuggestions = heroSuggestion ? suggestions.slice(1) : suggestions;

    const totalFocusedMinutes = completedSessions.reduce((sum, s) => sum + (s.actual_minutes ?? s.duration_minutes), 0);
    const totalPlannedMinutes = plannedSessions.reduce((sum, s) => sum + s.duration_minutes, 0);

    const visibleItems = activeTab === 'planned' ? plannedSessions : historySessions;
    const showSearchBar = visibleItems.length > 0 || hasActiveFilters;

    const renderSessionRow = (session: StudySession) => {
        const pastDue = isPastDue(session);
        const completed = session.status === 'completed';
        const skipped = session.status === 'skipped';
        const isRunningThis = activeTimer?.mode === 'focus' && activeTimer.sessionId === session.id;
        const subjectTone = session.subject ? harmonizeSubjectColor(session.subject.color, theme.seed, isDark, theme.harmonize) : null;

        return (
            <li
                key={session.id}
                className={cn(
                    'space-y-2.5 rounded-2xl p-3.5 transition-[background-color,box-shadow] duration-150',
                    isRunningThis
                        ? 'bg-[var(--md-primary-container)]/35 ring-1 ring-primary/45'
                        : completed || skipped
                          ? 'surface-tile opacity-80'
                          : 'surface-tile',
                )}
                style={
                    pastDue && !isRunningThis
                        ? {
                              backgroundColor: 'color-mix(in srgb, var(--c-warn-ctr) 24%, var(--md-surface-2))',
                              boxShadow: 'inset 0 0 0 1px color-mix(in srgb, var(--c-warn) 36%, transparent)',
                          }
                        : undefined
                }
            >
                <div className="flex items-center gap-3">
                    {/* Left status / 1-tap start button */}
                    {session.status === 'planned' ? (
                        <button
                            type="button"
                            onClick={() => handleStartFocus(session)}
                            aria-label={`Start focus for ${session.title}`}
                            className={cn(
                                'pressable flex size-9 shrink-0 items-center justify-center rounded-full transition-transform',
                                isRunningThis
                                    ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                    : 'bg-primary text-primary-foreground',
                            )}
                        >
                            <Play className="ml-0.5 size-3.5 fill-current" />
                        </button>
                    ) : (
                        <span
                            className="flex size-9 shrink-0 items-center justify-center rounded-full"
                            style={
                                completed
                                    ? { backgroundColor: 'var(--c-ok-ctr)', color: 'var(--on-c-ok-ctr)' }
                                    : { backgroundColor: 'var(--md-surface-3)' }
                            }
                        >
                            {completed ? <Check className="size-4 stroke-[2.5]" /> : <Clock className="text-muted-foreground size-4" />}
                        </span>
                    )}

                    {/* Center: Tap to edit */}
                    <button type="button" onClick={() => openEditModal(session)} className="min-w-0 flex-1 space-y-1 text-left">
                        <div className="flex items-center gap-2">
                            <span
                                className={cn(
                                    'truncate text-[15px] leading-snug font-semibold tracking-[-0.015em]',
                                    (completed || skipped) && 'text-muted-foreground',
                                )}
                            >
                                {session.title}
                            </span>
                            {pastDue && (
                                <span
                                    className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                                    style={{ backgroundColor: 'var(--c-warn-ctr)', color: 'var(--on-c-warn-ctr)' }}
                                >
                                    <AlertTriangle className="size-2.5" />
                                    Missed
                                </span>
                            )}
                        </div>

                        <div className="text-muted-foreground flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
                            {session.subject && subjectTone && (
                                <span className="text-foreground/85 inline-flex items-center gap-1.5 font-medium">
                                    <span className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: subjectTone.color }} />
                                    <span className="max-w-[130px] truncate">{session.subject.name}</span>
                                </span>
                            )}
                            {session.subject && <span className="opacity-45">·</span>}
                            <span
                                className="tabular-num"
                                style={pastDue ? { color: 'var(--c-warn)', fontWeight: 600 } : undefined}
                            >
                                {formatScheduledAt(session.scheduled_at)}
                            </span>
                            <span className="opacity-45">·</span>
                            <span className="tabular-num">
                                {completed && session.actual_minutes
                                    ? `${formatDuration(session.actual_minutes)} focused`
                                    : formatDuration(session.duration_minutes)}
                            </span>
                            {session.assignment && (
                                <Badge variant="outline" className="ml-0.5 max-w-40 text-[10px] font-normal">
                                    <ClipboardList className="mr-1 size-2.5 shrink-0" />
                                    <span className="truncate">{session.assignment.title}</span>
                                </Badge>
                            )}
                        </div>
                    </button>

                    {/* Right quick action */}
                    {session.status === 'planned' ? (
                        <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="size-8 shrink-0 rounded-full"
                            onClick={() => handleStatusChange(session, 'completed')}
                            aria-label={`Mark ${session.title} done`}
                            title="Mark completed"
                        >
                            <CheckCircle2 className="size-4" style={{ color: 'var(--c-ok)' }} />
                        </Button>
                    ) : (
                        <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="text-muted-foreground h-8 shrink-0 rounded-full px-2.5 text-xs"
                            onClick={() => handleStatusChange(session, 'planned')}
                            title="Return to Planned"
                        >
                            <RotateCcw className="size-3.5" />
                            <span className="hidden sm:inline">Replan</span>
                        </Button>
                    )}
                </div>

                {pastDue && (
                    <div className="flex items-center gap-2 pl-12">
                        <button
                            type="button"
                            onClick={() => handleQuickReschedule(session, 'later_today')}
                            className="surface-track pressable rounded-full px-3 py-1 text-[11px] font-semibold"
                        >
                            Move +2h today
                        </button>
                        <button
                            type="button"
                            onClick={() => handleQuickReschedule(session, 'tomorrow')}
                            className="surface-track pressable rounded-full px-3 py-1 text-[11px] font-semibold"
                        >
                            Tomorrow 9 AM
                        </button>
                    </div>
                )}
            </li>
        );
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Study sessions" />
            <div className="flex flex-1 flex-col gap-5 px-4 pt-1 pb-10 md:px-0">
                {/* 1. Compact single-row page header */}
                <header className="flex items-end justify-between gap-3">
                    <div className="min-w-0">
                        <p className="eyebrow-mono text-muted-foreground">Focus · +{hub.xp.study_session} XP</p>
                        <h1 className="mt-0.5 truncate text-2xl leading-[1.12] font-bold tracking-[-0.03em] sm:text-[32px]">Study sessions</h1>
                    </div>
                    <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        className="h-9 shrink-0 rounded-full px-3.5 text-xs sm:px-4"
                        onClick={() => setPlanModalOpen(true)}
                    >
                        <Plus className="size-3.5" />
                        Plan block
                    </Button>
                </header>

                {/* 2. Hero Focus Stage — either Live Timer OR 1-tap Motivating Focus Launcher */}
                {activeTimer ? (
                    <FocusTimerCard timer={activeTimer} onUpdate={setActiveTimer} />
                ) : (
                    <section ref={launcherRef} aria-label="Focus launcher" className="hero-material overflow-hidden rounded-[24px]">
                        <div className="p-5 sm:px-6 sm:py-5">
                            {nextPlanned ? (
                                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                                    <div className="min-w-0 space-y-1.5">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="eyebrow-mono opacity-75">
                                                {isPastDue(nextPlanned) ? 'Ready to catch up' : 'Up next'}
                                            </span>
                                            {nextPlanned.subject && (
                                                <span
                                                    className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                                                    style={{
                                                        backgroundColor: 'color-mix(in srgb, var(--md-on-primary-container) 12%, transparent)',
                                                    }}
                                                >
                                                    <span
                                                        className="size-1.5 rounded-full"
                                                        style={{
                                                            backgroundColor: harmonizeSubjectColor(
                                                                nextPlanned.subject.color,
                                                                theme.seed,
                                                                isDark,
                                                                theme.harmonize,
                                                            ).color,
                                                        }}
                                                    />
                                                    {nextPlanned.subject.name}
                                                </span>
                                            )}
                                        </div>
                                        <h2 className="text-xl leading-snug font-bold tracking-[-0.025em] sm:text-2xl">{nextPlanned.title}</h2>
                                        <p className="inline-flex items-center gap-1.5 text-xs opacity-80 tabular-num">
                                            <CalendarClock className="size-3.5" />
                                            {formatScheduledAt(nextPlanned.scheduled_at)} · {formatDuration(nextPlanned.duration_minutes)}
                                        </p>
                                    </div>

                                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => handleStartFocus(nextPlanned)}
                                            className="pressable inline-flex h-10 items-center gap-2 rounded-full px-5 text-sm font-semibold"
                                            style={{
                                                backgroundColor: 'var(--md-on-primary-container)',
                                                color: 'var(--md-primary-container)',
                                            }}
                                        >
                                            <Play className="size-4 fill-current" />
                                            Start {formatDuration(nextPlanned.duration_minutes)}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleStatusChange(nextPlanned, 'completed')}
                                            className="pressable inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-xs font-semibold"
                                            style={{
                                                backgroundColor: 'color-mix(in srgb, var(--md-on-primary-container) 13%, transparent)',
                                            }}
                                        >
                                            <CheckCircle2 className="size-4" />
                                            Done
                                        </button>
                                    </div>
                                </div>
                            ) : heroSuggestion ? (
                                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                                    <div className="min-w-0 space-y-1.5">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="eyebrow-mono opacity-75">Ready when you are</span>
                                            {heroSuggestion.subject_name && (
                                                <span
                                                    className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                                                    style={{
                                                        backgroundColor: 'color-mix(in srgb, var(--md-on-primary-container) 12%, transparent)',
                                                    }}
                                                >
                                                    {heroSuggestion.subject_color && (
                                                        <span
                                                            className="size-1.5 rounded-full"
                                                            style={{
                                                                backgroundColor: harmonizeSubjectColor(
                                                                    heroSuggestion.subject_color,
                                                                    theme.seed,
                                                                    isDark,
                                                                    theme.harmonize,
                                                                ).color,
                                                            }}
                                                        />
                                                    )}
                                                    {heroSuggestion.subject_name}
                                                </span>
                                            )}
                                        </div>
                                        <h2 className="text-xl leading-snug font-bold tracking-[-0.025em] sm:text-2xl">{heroSuggestion.title}</h2>
                                        <p className="text-xs opacity-80">
                                            {formatDuration(heroSuggestion.duration_minutes)} deep focus · +{hub.xp.study_session} XP on completion
                                        </p>
                                    </div>

                                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => scheduleSuggestion(heroSuggestion, true)}
                                            className="pressable inline-flex h-10 items-center gap-2 rounded-full px-5 text-sm font-semibold"
                                            style={{
                                                backgroundColor: 'var(--md-on-primary-container)',
                                                color: 'var(--md-primary-container)',
                                            }}
                                        >
                                            <Play className="size-4 fill-current" />
                                            Start {formatDuration(heroSuggestion.duration_minutes)}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => scheduleSuggestion(heroSuggestion, false)}
                                            className="pressable inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-xs font-semibold"
                                            style={{
                                                backgroundColor: 'color-mix(in srgb, var(--md-on-primary-container) 13%, transparent)',
                                            }}
                                        >
                                            <Plus className="size-3.5" />
                                            Queue
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                                    <div className="space-y-2.5">
                                        <span className="eyebrow-mono opacity-75">Quick focus</span>
                                        <h2 className="text-xl leading-snug font-bold tracking-[-0.025em] sm:text-2xl">
                                            Pick a block and dive in
                                        </h2>
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            {durationPresets.slice(0, 4).map((preset) => {
                                                const active = quickDuration === preset;
                                                return (
                                                    <button
                                                        key={preset}
                                                        type="button"
                                                        onClick={() => setQuickDuration(preset)}
                                                        className="pressable rounded-full px-3 py-1 text-xs font-semibold tabular-num"
                                                        style={{
                                                            backgroundColor: active
                                                                ? 'var(--md-on-primary-container)'
                                                                : 'color-mix(in srgb, var(--md-on-primary-container) 13%, transparent)',
                                                            color: active ? 'var(--md-primary-container)' : 'inherit',
                                                        }}
                                                    >
                                                        {formatDuration(preset)}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => startQuickFocus(quickDuration)}
                                        className="pressable inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold"
                                        style={{
                                            backgroundColor: 'var(--md-on-primary-container)',
                                            color: 'var(--md-primary-container)',
                                        }}
                                    >
                                        <Play className="size-4 fill-current" />
                                        Start {formatDuration(quickDuration)}
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Hairline-divided Focus Momentum Footer */}
                        <div
                            className="grid grid-cols-3 border-t text-xs"
                            style={{
                                borderColor: 'color-mix(in srgb, var(--md-on-primary-container) 14%, transparent)',
                                backgroundColor: 'color-mix(in srgb, var(--md-on-primary-container) 5%, transparent)',
                            }}
                        >
                            <div className="px-4 py-3 sm:px-6">
                                <p className="eyebrow-mono opacity-70">Focused</p>
                                <p className="tabular-num mt-0.5 text-sm font-bold sm:text-base">{formatDuration(totalFocusedMinutes)}</p>
                            </div>
                            <div
                                className="border-l px-4 py-3 sm:px-6"
                                style={{ borderColor: 'color-mix(in srgb, var(--md-on-primary-container) 14%, transparent)' }}
                            >
                                <p className="eyebrow-mono opacity-70">Completed</p>
                                <p className="tabular-num mt-0.5 text-sm font-bold sm:text-base">{pluralize(completedSessions.length, 'block')}</p>
                            </div>
                            <div
                                className="border-l px-4 py-3 sm:px-6"
                                style={{ borderColor: 'color-mix(in srgb, var(--md-on-primary-container) 14%, transparent)' }}
                            >
                                <p className="eyebrow-mono opacity-70">Queued</p>
                                <p className="tabular-num mt-0.5 text-sm font-bold sm:text-base">
                                    {totalPlannedMinutes > 0 ? formatDuration(totalPlannedMinutes) : 'None'}
                                </p>
                            </div>
                        </div>
                    </section>
                )}

                {/* 3. Main Content Grid: Clean Timeline/Log + Compact Quick-Start Ideas */}
                <div className={cn('grid items-start gap-5', secondarySuggestions.length > 0 && 'lg:grid-cols-12')}>
                    {/* Secondary Quick-Start Suggestions — lightweight rows directly on canvas (no card-in-card!) */}
                    {secondarySuggestions.length > 0 && (
                        <section aria-label="More focus ideas" className="space-y-2.5 lg:order-2 lg:col-span-5">
                            <div className="flex items-center justify-between px-0.5">
                                <h2 className="eyebrow-mono text-muted-foreground">More focus ideas</h2>
                                <span className="text-muted-foreground/75 tabular-num text-xs">{secondarySuggestions.length}</span>
                            </div>
                            <ul className="space-y-2">
                                {secondarySuggestions.map((suggestion) => {
                                    const tone = suggestion.subject_color
                                        ? harmonizeSubjectColor(suggestion.subject_color, theme.seed, isDark, theme.harmonize)
                                        : null;
                                    return (
                                        <li
                                            key={suggestion.key}
                                            className="bg-card flex items-center gap-3 rounded-2xl border border-border/60 p-3.5"
                                        >
                                            <button
                                                type="button"
                                                onClick={() => scheduleSuggestion(suggestion, true)}
                                                aria-label={`Start ${suggestion.title}`}
                                                className="pressable flex size-9 shrink-0 items-center justify-center rounded-full"
                                                style={{
                                                    backgroundColor: tone ? tone.container : 'var(--md-primary-container)',
                                                    color: tone ? tone.onContainer : 'var(--md-on-primary-container)',
                                                }}
                                            >
                                                <Play className="ml-0.5 size-3.5 fill-current" />
                                            </button>

                                            <div className="min-w-0 flex-1">
                                                <p className="truncate text-sm leading-snug font-semibold">{suggestion.title}</p>
                                                <div className="text-muted-foreground mt-0.5 flex items-center gap-1.5 text-xs">
                                                    {suggestion.subject_name && (
                                                        <>
                                                            {tone && (
                                                                <span
                                                                    className="size-1.5 shrink-0 rounded-full"
                                                                    style={{ backgroundColor: tone.color }}
                                                                />
                                                            )}
                                                            <span className="truncate">{suggestion.subject_name}</span>
                                                            <span className="opacity-45">·</span>
                                                        </>
                                                    )}
                                                    <span className="tabular-num shrink-0 font-medium">
                                                        {formatDuration(suggestion.duration_minutes)}
                                                    </span>
                                                </div>
                                            </div>

                                            <Button
                                                type="button"
                                                size="icon"
                                                variant="secondary"
                                                className="size-8 shrink-0 rounded-full"
                                                onClick={() => scheduleSuggestion(suggestion, false)}
                                                aria-label={`Queue ${suggestion.title} for today`}
                                                title="Queue for today"
                                            >
                                                <Plus className="size-4" />
                                            </Button>
                                        </li>
                                    );
                                })}
                            </ul>
                        </section>
                    )}

                    {/* Schedule & History Card */}
                    <Card className={cn('min-w-0', secondarySuggestions.length > 0 && 'lg:order-1 lg:col-span-7')}>
                        <CardHeader className="space-y-3 pb-4">
                            <div className="flex flex-wrap items-center justify-between gap-2.5">
                                <div>
                                    <p className="eyebrow-mono text-muted-foreground">Timeline</p>
                                    <CardTitle className="mt-0.5 text-[15px] font-semibold tracking-[-0.015em]">
                                        {activeTab === 'planned' ? 'Scheduled blocks' : 'Focus log'}
                                    </CardTitle>
                                </div>

                                <div className="surface-track inline-flex gap-1 rounded-full p-1" role="tablist" aria-label="Study session views">
                                    <button
                                        type="button"
                                        role="tab"
                                        aria-selected={activeTab === 'planned'}
                                        onClick={() => setActiveTab('planned')}
                                        className={cn(
                                            'pressable inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold',
                                            activeTab === 'planned'
                                                ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                                : 'text-muted-foreground hover:text-foreground',
                                        )}
                                    >
                                        Planned
                                        <span className="tabular-num opacity-75">{plannedSessions.length}</span>
                                    </button>
                                    <button
                                        type="button"
                                        role="tab"
                                        aria-selected={activeTab === 'history'}
                                        onClick={() => setActiveTab('history')}
                                        className={cn(
                                            'pressable inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold',
                                            activeTab === 'history'
                                                ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                                : 'text-muted-foreground hover:text-foreground',
                                        )}
                                    >
                                        History
                                        <span className="tabular-num opacity-75">{historySessions.length}</span>
                                    </button>
                                </div>
                            </div>

                            {showSearchBar && (
                                <>
                                    <div className="flex items-center gap-2">
                                        <SearchInput
                                            value={searchInput}
                                            onValueChange={handleSearchChange}
                                            placeholder="Search sessions…"
                                            aria-label="Search study sessions"
                                            className="h-9 flex-1"
                                        />

                                        <button
                                            type="button"
                                            onClick={() => setFiltersOpen((prev) => !prev)}
                                            className={cn(
                                                'pressable inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold',
                                                filtersOpen || activeFilterCount > 0
                                                    ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                                    : 'surface-tile text-muted-foreground hover:text-foreground',
                                            )}
                                            aria-expanded={filtersOpen}
                                        >
                                            <SlidersHorizontal className="size-3.5" />
                                            Filter
                                            {activeFilterCount > 0 && (
                                                <span className="bg-primary text-primary-foreground tabular-num inline-flex size-4 items-center justify-center rounded-full text-[10px]">
                                                    {activeFilterCount}
                                                </span>
                                            )}
                                        </button>
                                    </div>

                                    <CollapsibleReveal open={filtersOpen}>
                                        <div className="flex items-center gap-2">
                                            <Select
                                                value={filters.subject_id || 'all'}
                                                onValueChange={(v) => applyFilters({ subject_id: v === 'all' ? '' : v })}
                                            >
                                                <SelectTrigger aria-label="Filter by subject" className="h-9 flex-1 rounded-full text-xs">
                                                    <SelectValue placeholder="All subjects" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="all">All subjects</SelectItem>
                                                    {subjects.map((subject) => (
                                                        <SelectItem key={subject.id} value={String(subject.id)}>
                                                            {subject.name}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            {hasActiveFilters && (
                                                <Button type="button" variant="ghost" size="sm" className="h-9 shrink-0 rounded-full px-3 text-xs" onClick={clearFilters}>
                                                    <X className="size-3.5" />
                                                    Reset
                                                </Button>
                                            )}
                                        </div>
                                    </CollapsibleReveal>
                                </>
                            )}
                        </CardHeader>

                        <CardContent>
                            {activeTab === 'planned' ? (
                                plannedGroups.length === 0 ? (
                                    <div className="flex flex-col items-center justify-between gap-3 py-6 text-center sm:flex-row sm:text-left">
                                        <p className="text-muted-foreground text-sm">
                                            {hasActiveFilters
                                                ? 'No planned blocks match your filter.'
                                                : 'Nothing queued later — start right from the hero above or plan a future block.'}
                                        </p>
                                        {!hasActiveFilters && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="secondary"
                                                className="shrink-0 rounded-full text-xs"
                                                onClick={() => setPlanModalOpen(true)}
                                            >
                                                <Plus className="size-3.5" />
                                                Plan block
                                            </Button>
                                        )}
                                    </div>
                                ) : (
                                    <div className="space-y-5">
                                        {plannedGroups.map((group) => (
                                            <section key={group.key} className="space-y-2">
                                                <div className="flex items-center gap-2">
                                                    <h3 className="eyebrow-mono text-muted-foreground">{group.label}</h3>
                                                    <span className="surface-tile text-muted-foreground tabular-num rounded-full px-2 py-0.5 text-[10px] leading-none font-semibold">
                                                        {group.items.length}
                                                    </span>
                                                </div>
                                                <ul className="space-y-2">{group.items.map(renderSessionRow)}</ul>
                                            </section>
                                        ))}
                                    </div>
                                )
                            ) : historySessions.length === 0 ? (
                                <p className="text-muted-foreground py-8 text-center text-sm">
                                    No completed blocks yet. Finish your first focus timer to log it here for +{hub.xp.study_session} XP.
                                </p>
                            ) : (
                                <ul className="space-y-2">{historySessions.map(renderSessionRow)}</ul>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>

            {/* Plan Study Block Modal */}
            <Dialog open={planModalOpen} onOpenChange={setPlanModalOpen}>
                <DialogContent className="max-h-[88dvh] overflow-y-auto overscroll-contain sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Plan study block</DialogTitle>
                        <DialogDescription>Pick a topic, tap a quick time slot, and choose how long to focus.</DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleCreate} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="session-title">What will you study?</Label>
                            <Input
                                id="session-title"
                                value={createForm.data.title}
                                onChange={(e) => createForm.setData('title', e.target.value)}
                                placeholder="e.g., Review Chapter 3 flashcards"
                                maxLength={160}
                                required
                            />
                            <InputError message={createForm.errors.title} />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="session-subject">Subject</Label>
                            <Select
                                value={createForm.data.subject_id || 'none'}
                                onValueChange={(v) => createForm.setData('subject_id', v === 'none' ? '' : v)}
                            >
                                <SelectTrigger id="session-subject">
                                    <SelectValue placeholder="No subject" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="none">No subject</SelectItem>
                                    {subjects.map((subject) => (
                                        <SelectItem key={subject.id} value={String(subject.id)}>
                                            {subject.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={createForm.errors.subject_id} />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="session-scheduled-at">When</Label>
                            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                                <button
                                    type="button"
                                    className="surface-tile pressable shrink-0 rounded-full px-3 py-1.5 text-xs font-medium"
                                    onClick={() => createForm.setData('scheduled_at', defaultLocalDateTimeInput())}
                                >
                                    In 1 hour
                                </button>
                                <button
                                    type="button"
                                    className="surface-tile pressable shrink-0 rounded-full px-3 py-1.5 text-xs font-medium"
                                    onClick={() => createForm.setData('scheduled_at', tonightDateTimeInput())}
                                >
                                    Tonight 7 PM
                                </button>
                                <button
                                    type="button"
                                    className="surface-tile pressable shrink-0 rounded-full px-3 py-1.5 text-xs font-medium"
                                    onClick={() => createForm.setData('scheduled_at', tomorrowMorningInput())}
                                >
                                    Tomorrow 9 AM
                                </button>
                            </div>
                            <Input
                                id="session-scheduled-at"
                                type="datetime-local"
                                value={createForm.data.scheduled_at}
                                onChange={(e) => createForm.setData('scheduled_at', e.target.value)}
                                required
                            />
                            <InputError message={createForm.errors.scheduled_at} />
                        </div>

                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="session-duration">Focus length</Label>
                                <span className="text-muted-foreground tabular-num text-xs">
                                    {minMinutes}–{maxMinutes} min
                                </span>
                            </div>
                            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                                {durationPresets.map((preset) => {
                                    const active = Number(createForm.data.duration_minutes) === preset;
                                    return (
                                        <button
                                            key={preset}
                                            type="button"
                                            onClick={() => createForm.setData('duration_minutes', String(preset))}
                                            className={cn(
                                                'pressable shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold tabular-num',
                                                active
                                                    ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                                    : 'surface-tile text-muted-foreground hover:text-foreground',
                                            )}
                                        >
                                            {formatDuration(preset)}
                                        </button>
                                    );
                                })}
                            </div>
                            <Input
                                id="session-duration"
                                type="number"
                                min={minMinutes}
                                max={maxMinutes}
                                step={5}
                                value={createForm.data.duration_minutes}
                                onChange={(e) => createForm.setData('duration_minutes', e.target.value)}
                                required
                            />
                            <InputError message={createForm.errors.duration_minutes} />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="session-notes">First step / goal (optional)</Label>
                            <textarea
                                id="session-notes"
                                rows={2}
                                maxLength={2000}
                                className={TEXTAREA_CLASS}
                                value={createForm.data.notes}
                                onChange={(e) => createForm.setData('notes', e.target.value)}
                                placeholder="e.g., Open notes and answer 5 practice problems…"
                            />
                            <InputError message={createForm.errors.notes} />
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setPlanModalOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={createForm.processing}>
                                <Plus className="size-4" />
                                Schedule block
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Edit Study Session Modal */}
            <Dialog open={editingSession !== null} onOpenChange={(open) => !open && setEditingSession(null)}>
                <DialogContent className="max-h-[88dvh] overflow-y-auto overscroll-contain sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Edit study session</DialogTitle>
                        <DialogDescription>Update topic, subject, schedule, duration, or status.</DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleUpdate} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="edit-session-title">Focus topic</Label>
                            <Input
                                id="edit-session-title"
                                value={editForm.data.title}
                                onChange={(e) => editForm.setData('title', e.target.value)}
                                maxLength={160}
                                required
                            />
                            <InputError message={editForm.errors.title} />
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="edit-session-subject">Subject</Label>
                                <Select
                                    value={editForm.data.subject_id || 'none'}
                                    onValueChange={(v) => editForm.setData('subject_id', v === 'none' ? '' : v)}
                                >
                                    <SelectTrigger id="edit-session-subject">
                                        <SelectValue placeholder="No subject" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">No subject</SelectItem>
                                        {subjects.map((subject) => (
                                            <SelectItem key={subject.id} value={String(subject.id)}>
                                                {subject.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={editForm.errors.subject_id} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="edit-session-status">Status</Label>
                                <Select value={editForm.data.status} onValueChange={(v) => editForm.setData('status', v as StudySessionStatus)}>
                                    <SelectTrigger id="edit-session-status">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="planned">Planned</SelectItem>
                                        <SelectItem value="completed">Completed</SelectItem>
                                        <SelectItem value="skipped">Skipped</SelectItem>
                                    </SelectContent>
                                </Select>
                                <InputError message={editForm.errors.status} />
                            </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="edit-session-scheduled-at">Scheduled date &amp; time</Label>
                                <Input
                                    id="edit-session-scheduled-at"
                                    type="datetime-local"
                                    value={editForm.data.scheduled_at}
                                    onChange={(e) => editForm.setData('scheduled_at', e.target.value)}
                                    required
                                />
                                <InputError message={editForm.errors.scheduled_at} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="edit-session-duration">Duration (minutes)</Label>
                                <Input
                                    id="edit-session-duration"
                                    type="number"
                                    min={minMinutes}
                                    max={maxMinutes}
                                    step={5}
                                    value={editForm.data.duration_minutes}
                                    onChange={(e) => editForm.setData('duration_minutes', e.target.value)}
                                    required
                                />
                                <InputError message={editForm.errors.duration_minutes} />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="edit-session-notes">Session goals (optional)</Label>
                            <textarea
                                id="edit-session-notes"
                                rows={3}
                                maxLength={2000}
                                className={TEXTAREA_CLASS}
                                value={editForm.data.notes}
                                onChange={(e) => editForm.setData('notes', e.target.value)}
                            />
                            <InputError message={editForm.errors.notes} />
                        </div>

                        <DialogFooter className="gap-2 sm:justify-between">
                            {editingSession && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    className="text-destructive hover:text-destructive justify-start px-2.5 sm:mr-auto"
                                    onClick={() => handleDelete(editingSession)}
                                >
                                    <Trash2 className="size-4" />
                                    Delete
                                </Button>
                            )}
                            <div className="flex items-center justify-end gap-2">
                                <Button type="button" variant="outline" onClick={() => setEditingSession(null)}>
                                    Cancel
                                </Button>
                                <Button type="submit" disabled={editForm.processing}>
                                    Save changes
                                </Button>
                            </div>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
