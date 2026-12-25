import InputError from '@/components/input-error';
import { type ActiveTimerState, createFocusTimerFromSession, FocusTimerCard, loadStoredTimer } from '@/components/productivity/focus-timer-card';
import { StudySessionStatusBadge } from '@/components/productivity/study-session-status-badge';
import { SubjectPill } from '@/components/productivity/subject-pill';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SearchInput } from '@/components/ui/search-input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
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
import {
    AlertTriangle,
    CalendarClock,
    CheckCircle2,
    ClipboardList,
    Clock,
    Pencil,
    Play,
    Plus,
    RotateCcw,
    Trash2,
    X,
    Zap,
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
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function formatDuration(minutes: number): string {
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    return remainder === 0 ? `${hours}h` : `${hours}h ${remainder}m`;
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

    const groups: { key: string; label: string; description: string; items: StudySession[] }[] = [
        { key: 'missed', label: 'Needs Reschedule', description: 'Missed blocks — shift to today or tomorrow in one click.', items: [] },
        { key: 'today', label: 'Today', description: 'Scheduled focus blocks for today.', items: [] },
        { key: 'tomorrow', label: 'Tomorrow', description: 'Lined up for tomorrow.', items: [] },
        { key: 'upcoming', label: 'Upcoming', description: 'Planned later this week and beyond.', items: [] },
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
    const {
        min_minutes: minMinutes,
        max_minutes: maxMinutes,
        default_minutes: defaultMinutes,
        duration_presets: durationPresets,
    } = hub.study_session;

    const [activeTimer, setActiveTimer] = useState<ActiveTimerState | null>(() => loadStoredTimer());
    const [activeTab, setActiveTab] = useState<'planned' | 'history'>(() =>
        filters.status === 'completed' || filters.status === 'skipped' ? 'history' : 'planned',
    );
    const [searchInput, setSearchInput] = useState(filters.search ?? '');
    const [editingSession, setEditingSession] = useState<StudySession | null>(null);
    const searchTimeoutRef = useRef<number | null>(null);

    useEffect(() => {
        return () => {
            if (searchTimeoutRef.current !== null) {
                window.clearTimeout(searchTimeoutRef.current);
            }
        };
    }, []);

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
        router.get(route('study-sessions.index'), {}, { preserveState: true, preserveScroll: true, replace: true });
    };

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
                createForm.setData({
                    ...createForm.data,
                    title: '',
                    scheduled_at: defaultLocalDateTimeInput(),
                    notes: '',
                });
            },
        });
    };

    const scheduleSuggestion = (suggestion: StudySuggestion) => {
        router.post(
            route('study-sessions.store'),
            {
                title: suggestion.title,
                subject_id: suggestion.subject_id,
                assignment_id: suggestion.assignment_id,
                scheduled_at: toIsoString(defaultLocalDateTimeInput()),
                duration_minutes: suggestion.duration_minutes,
                notes: suggestion.reason,
            },
            {
                preserveScroll: true,
                onSuccess: () => setActiveTab('planned'),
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
        router.delete(route('study-sessions.destroy', session.id), { preserveScroll: true });
    };

    const plannedSessions = studySessions.filter((s) => s.status === 'planned');
    const historySessions = studySessions.filter((s) => s.status !== 'planned');
    const plannedGroups = groupPlannedSessions(plannedSessions);

    const renderSessionCard = (session: StudySession) => {
        const pastDue = isPastDue(session);
        const completed = session.status === 'completed';
        const skipped = session.status === 'skipped';
        const isRunningThis = activeTimer?.mode === 'focus' && activeTimer.sessionId === session.id;

        return (
            <li
                key={session.id}
                className={cn(
                    'space-y-3 rounded-2xl border p-4',
                    isRunningThis ? 'border-primary bg-[var(--md-primary-container)]/25' : completed || skipped ? 'surface-tile opacity-85' : 'bg-card',
                )}
                style={
                    pastDue && !isRunningThis
                        ? {
                              borderColor: 'var(--c-warn)',
                              backgroundColor: 'color-mix(in srgb, var(--c-warn-ctr) 24%, var(--card))',
                          }
                        : undefined
                }
            >
                <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                            <h4 className={cn('text-base font-semibold tracking-[-0.015em]', (completed || skipped) && 'text-muted-foreground line-through')}>
                                {session.title}
                            </h4>
                            {pastDue && (
                                <span
                                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                                    style={{ backgroundColor: 'var(--c-warn-ctr)', color: 'var(--on-c-warn-ctr)' }}
                                >
                                    <AlertTriangle className="size-3" />
                                    Missed window
                                </span>
                            )}
                        </div>
                        {session.notes && <p className="text-muted-foreground line-clamp-2 text-sm whitespace-pre-line">{session.notes}</p>}
                    </div>

                    <div className="flex shrink-0 items-center gap-0.5">
                        <Button type="button" size="icon" variant="ghost" className="size-8" onClick={() => openEditModal(session)} aria-label={`Edit ${session.title}`}>
                            <Pencil className="size-3.5" />
                        </Button>
                        <Button type="button" size="icon" variant="ghost" className="size-8" onClick={() => handleDelete(session)} aria-label={`Delete ${session.title}`}>
                            <Trash2 className="text-destructive size-3.5" />
                        </Button>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <SubjectPill subject={session.subject} />
                    {session.assignment && (
                        <Badge variant="outline" className="max-w-52 text-xs">
                            <ClipboardList className="mr-1 size-3 shrink-0" />
                            <span className="truncate">{session.assignment.title}</span>
                        </Badge>
                    )}
                    <StudySessionStatusBadge status={session.status} />
                    <Badge variant="secondary" className="text-xs font-medium">
                        <Clock className="mr-1 size-3" />
                        {completed && session.actual_minutes
                            ? `${formatDuration(session.actual_minutes)} focused`
                            : formatDuration(session.duration_minutes)}
                    </Badge>
                    <span
                        className={cn(
                            'inline-flex items-center gap-1 text-xs',
                            pastDue ? 'font-semibold' : 'text-muted-foreground',
                        )}
                        style={pastDue ? { color: 'var(--c-warn)' } : undefined}
                    >
                        <CalendarClock className="size-3.5" />
                        {formatScheduledAt(session.scheduled_at)}
                    </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-border/50 pt-3">
                    {pastDue && (
                        <>
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-8 px-3 text-xs"
                                onClick={() => handleQuickReschedule(session, 'later_today')}
                            >
                                Later today (+2h)
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-8 px-3 text-xs"
                                onClick={() => handleQuickReschedule(session, 'tomorrow')}
                            >
                                Tomorrow
                            </Button>
                        </>
                    )}

                    {session.status === 'planned' ? (
                        <>
                            <Button
                                type="button"
                                size="sm"
                                variant={isRunningThis ? 'secondary' : 'default'}
                                className="h-8 px-3.5 text-xs"
                                onClick={() => handleStartFocus(session)}
                            >
                                <Play className="size-3.5" />
                                {isRunningThis ? 'Focusing' : 'Start focus'}
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                className="ml-auto h-8 px-3.5 text-xs"
                                onClick={() => handleStatusChange(session, 'completed')}
                                title="Mark completed without using timer"
                            >
                                <CheckCircle2 className="size-3.5" style={{ color: 'var(--c-ok)' }} />
                                Done
                            </Button>
                        </>
                    ) : (
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-8 px-3 text-xs"
                            onClick={() => handleStatusChange(session, 'planned')}
                            title="Return to Planned"
                        >
                            <RotateCcw className="size-3.5" />
                            Replan
                        </Button>
                    )}
                </div>
            </li>
        );
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Study sessions" />
            <div className="flex flex-1 flex-col gap-6 px-4 pt-2 pb-10 md:px-0">
                <div>
                    <p className="eyebrow-mono text-muted-foreground">Focus</p>
                    <h1 className="mt-1 text-3xl font-bold tracking-[-0.035em] sm:text-4xl">Study sessions</h1>
                    <p className="text-muted-foreground mt-1 text-sm">
                        Plan focused study blocks, run the focus &amp; break timer, and earn{' '}
                        <span
                            className="rounded-full px-2 py-0.5 text-xs font-bold"
                            style={{ backgroundColor: 'var(--md-primary-container)', color: 'var(--md-on-primary-container)' }}
                        >
                            +{hub.xp.study_session} XP
                        </span>{' '}
                        per completed block.
                    </p>
                </div>

                {activeTimer && <FocusTimerCard timer={activeTimer} onUpdate={setActiveTimer} />}

                {suggestions.length > 0 && (
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="flex items-center gap-2 text-base">
                                <Zap className="text-primary size-4" />
                                Recommended Next Study Blocks
                            </CardTitle>
                            <CardDescription>
                                Adapted automatically from your upcoming deadlines, weak quiz areas, and weekly subject goals.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="grid gap-3 md:grid-cols-3">
                                {suggestions.map((suggestion) => (
                                    <div key={suggestion.key} className="surface-tile flex flex-col justify-between gap-3 rounded-2xl border p-4">
                                        <div className="space-y-1.5">
                                            <div className="flex items-center justify-between gap-2">
                                                {suggestion.subject_name ? (
                                                    <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                                                        {suggestion.subject_color && (
                                                            <span
                                                                className="size-2 rounded-full"
                                                                style={{ backgroundColor: suggestion.subject_color }}
                                                            />
                                                        )}
                                                        {suggestion.subject_name}
                                                    </span>
                                                ) : (
                                                    <span className="text-muted-foreground text-xs">General Study</span>
                                                )}
                                                <Badge variant="secondary" className="text-xs">
                                                    {formatDuration(suggestion.duration_minutes)}
                                                </Badge>
                                            </div>
                                            <p className="text-sm font-semibold">{suggestion.title}</p>
                                            <p className="text-muted-foreground text-xs">{suggestion.reason}</p>
                                        </div>

                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="secondary"
                                            className="w-full text-xs"
                                            onClick={() => scheduleSuggestion(suggestion)}
                                        >
                                            <Plus className="mr-1.5 size-3.5" />
                                            Add to Today
                                        </Button>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                )}

                <div className="grid items-start gap-5 lg:grid-cols-12">
                    <Card className="lg:col-span-4">
                        <CardHeader>
                            <CardTitle>Schedule Study Block</CardTitle>
                            <CardDescription>Pick a topic, tap a quick time slot, and choose how long to focus.</CardDescription>
                        </CardHeader>
                        <CardContent>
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
                                    <div className="flex flex-wrap gap-1.5">
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            className="h-7 px-2 text-xs"
                                            onClick={() => createForm.setData('scheduled_at', defaultLocalDateTimeInput())}
                                        >
                                            In 1 hour
                                        </Button>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            className="h-7 px-2 text-xs"
                                            onClick={() => createForm.setData('scheduled_at', tonightDateTimeInput())}
                                        >
                                            Tonight 7 PM
                                        </Button>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            className="h-7 px-2 text-xs"
                                            onClick={() => createForm.setData('scheduled_at', tomorrowMorningInput())}
                                        >
                                            Tomorrow 9 AM
                                        </Button>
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
                                        <Label htmlFor="session-duration">Focus Length (Minutes)</Label>
                                        <span className="text-muted-foreground text-xs">
                                            {minMinutes}–{maxMinutes} min
                                        </span>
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
                                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                                        {durationPresets.map((preset) => (
                                            <Button
                                                key={preset}
                                                type="button"
                                                size="sm"
                                                variant={Number(createForm.data.duration_minutes) === preset ? 'secondary' : 'outline'}
                                                className="h-7 px-2.5 text-xs"
                                                onClick={() => createForm.setData('duration_minutes', String(preset))}
                                            >
                                                {formatDuration(preset)}
                                            </Button>
                                        ))}
                                    </div>
                                    <InputError message={createForm.errors.duration_minutes} />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="session-notes">First Step / Goal (Optional)</Label>
                                    <textarea
                                        id="session-notes"
                                        rows={2}
                                        maxLength={2000}
                                        className={TEXTAREA_CLASS}
                                        value={createForm.data.notes}
                                        onChange={(e) => createForm.setData('notes', e.target.value)}
                                        placeholder="e.g., Open notes and answer 5 practice problems..."
                                    />
                                    <InputError message={createForm.errors.notes} />
                                </div>

                                <Button type="submit" disabled={createForm.processing} className="w-full">
                                    <Plus className="mr-2 size-4" />
                                    Schedule Study Block
                                </Button>
                            </form>
                        </CardContent>
                    </Card>

                    <Card className="lg:col-span-8">
                        <CardHeader className="space-y-4">
                            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                                <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Study plan views">
                                    <Button
                                        type="button"
                                        role="tab"
                                        aria-selected={activeTab === 'planned'}
                                        size="sm"
                                        variant={activeTab === 'planned' ? 'default' : 'outline'}
                                        onClick={() => setActiveTab('planned')}
                                    >
                                        Planned Schedule ({plannedSessions.length})
                                    </Button>
                                    <Button
                                        type="button"
                                        role="tab"
                                        aria-selected={activeTab === 'history'}
                                        size="sm"
                                        variant={activeTab === 'history' ? 'default' : 'outline'}
                                        onClick={() => setActiveTab('history')}
                                    >
                                        Completed &amp; Skipped ({historySessions.length})
                                    </Button>
                                </div>

                                {hasActiveFilters && (
                                    <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
                                        <X className="mr-1.5 size-3.5" />
                                        Clear filters
                                    </Button>
                                )}
                            </div>

                            <div className="grid gap-2.5 sm:grid-cols-2">
                                <SearchInput
                                    value={searchInput}
                                    onValueChange={handleSearchChange}
                                    placeholder="Search study topic…"
                                    aria-label="Search study sessions"
                                />

                                <Select value={filters.subject_id || 'all'} onValueChange={(v) => applyFilters({ subject_id: v === 'all' ? '' : v })}>
                                    <SelectTrigger aria-label="Filter by subject">
                                        <SelectValue placeholder="All Subjects" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Subjects</SelectItem>
                                        {subjects.map((subject) => (
                                            <SelectItem key={subject.id} value={String(subject.id)}>
                                                {subject.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </CardHeader>

                        <CardContent>
                            {activeTab === 'planned' ? (
                                plannedGroups.length === 0 ? (
                                    <p className="text-muted-foreground py-10 text-center text-sm">
                                        {hasActiveFilters
                                            ? 'No planned sessions match your filter.'
                                            : `No study blocks scheduled yet. Tap "Add to Today" on a recommendation above or schedule one on the left for +${hub.xp.study_session} XP!`}
                                    </p>
                                ) : (
                                    <div className="space-y-6">
                                        {plannedGroups.map((group) => (
                                            <section key={group.key} className="space-y-2.5">
                                                <div>
                                                    <h3 className="text-sm font-semibold tracking-tight">
                                                        {group.label} ({group.items.length})
                                                    </h3>
                                                    <p className="text-muted-foreground text-xs">{group.description}</p>
                                                </div>
                                                <ul className="space-y-2.5">{group.items.map(renderSessionCard)}</ul>
                                            </section>
                                        ))}
                                    </div>
                                )
                            ) : historySessions.length === 0 ? (
                                <p className="text-muted-foreground py-10 text-center text-sm">
                                    No completed or skipped study blocks yet. Start a focus session to log your first one!
                                </p>
                            ) : (
                                <ul className="space-y-2.5">{historySessions.map(renderSessionCard)}</ul>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>

            <Dialog open={editingSession !== null} onOpenChange={(open) => !open && setEditingSession(null)}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Edit Study Session</DialogTitle>
                        <DialogDescription>Update topic, subject, schedule, duration, or status.</DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleUpdate} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="edit-session-title">Focus Topic</Label>
                            <Input
                                id="edit-session-title"
                                value={editForm.data.title}
                                onChange={(e) => editForm.setData('title', e.target.value)}
                                maxLength={160}
                                required
                            />
                            <InputError message={editForm.errors.title} />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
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

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="edit-session-scheduled-at">Scheduled Date &amp; Time</Label>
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
                                <Label htmlFor="edit-session-duration">Duration (Minutes)</Label>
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
                            <Label htmlFor="edit-session-notes">Session Goals (Optional)</Label>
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

                        <DialogFooter className="gap-2 sm:gap-0">
                            <Button type="button" variant="outline" onClick={() => setEditingSession(null)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={editForm.processing}>
                                Save Changes
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
