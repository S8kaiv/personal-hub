import { DeadlineCountdown } from '@/components/productivity/deadline-countdown';
import { PriorityBadge } from '@/components/productivity/priority-badge';
import { StatusBadge } from '@/components/productivity/status-badge';
import { StudySessionStatusBadge } from '@/components/productivity/study-session-status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { useAppearance } from '@/hooks/use-appearance';
import AppLayout from '@/layouts/app-layout';
import { harmonizeSubjectColor } from '@/lib/material-theme';
import { cn } from '@/lib/utils';
import { type Assignment, type BreadcrumbItem, type Exercise, type Note, type SharedData, type StudySession, type Subject, type Task } from '@/types';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    Archive,
    ArchiveRestore,
    ArrowLeft,
    ArrowRight,
    BrainCircuit,
    Calendar,
    CalendarClock,
    CheckCircle2,
    Clock,
    Lock,
    Pin,
    Zap,
} from 'lucide-react';

function formatDuration(minutes: number): string {
    if (minutes < 60) {
        return `${minutes}m`;
    }
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    return remainder === 0 ? `${hours}h` : `${hours}h ${remainder}m`;
}

function formatDateTime(iso: string | null, fallback = 'No deadline'): string {
    if (!iso) return fallback;
    const date = new Date(iso);
    return Number.isNaN(date.getTime())
        ? fallback
        : new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(date);
}

function formatDate(ymd: string | null): string {
    if (!ymd) return 'No due date';
    const date = new Date(`${ymd}T00:00:00`);
    return Number.isNaN(date.getTime()) ? ymd : new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(date);
}

function todayLocalYmd(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

interface SubjectShowProps {
    subject: Subject;
    summaryDays: number;
    assignments: Assignment[];
    tasks: Task[];
    notes: Note[];
    studySessions: StudySession[];
    exercises: Exercise[];
}

export default function SubjectShow({ subject, summaryDays, assignments, tasks, notes, studySessions, exercises }: SubjectShowProps) {
    const { hub } = usePage<SharedData>().props;
    const weakThreshold = hub.exercises.weak_area_threshold_pct;
    const todayYmd = todayLocalYmd();

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Today', href: '/dashboard' },
        { title: 'Subjects', href: '/subjects' },
        { title: subject.name, href: `/subjects/${subject.id}` },
    ];

    const target = subject.weekly_target_minutes;
    const targetPct = target && target > 0 ? Math.min(100, Math.round((subject.weekly_study_minutes / target) * 100)) : null;

    const completeAssignment = (id: number) => {
        router.patch(route('assignments.status', id), { status: 'completed' }, { preserveScroll: true });
    };

    const toggleTask = (task: Task, checked: boolean) => {
        router.patch(route('tasks.status', task.id), { status: checked ? 'completed' : 'todo' }, { preserveScroll: true });
    };

    const completeSession = (id: number) => {
        router.patch(route('study-sessions.status', id), { status: 'completed' }, { preserveScroll: true });
    };

    const generateDrills = () => {
        router.post(route('exercises.generate'), { subject_id: subject.id, count: hub.exercises.default_batch_size }, { preserveScroll: true });
    };

    const { theme, isDark } = useAppearance();
    const tones = harmonizeSubjectColor(subject.color, theme.seed, isDark, theme.harmonize);

    const toggleArchive = () => {
        router.patch(route('subjects.archive', subject.id), {}, { preserveScroll: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={subject.name} />
            <div className="flex flex-1 flex-col gap-5 px-4 pt-1 pb-10 md:px-0">
                {/* Compact top navigation + action strip */}
                <div className="flex items-center justify-between gap-2">
                    <Link
                        href={route('subjects.index')}
                        className="surface-tile pressable text-muted-foreground hover:text-foreground inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold"
                    >
                        <ArrowLeft className="size-3.5" />
                        Subjects
                    </Link>

                    <div className="flex items-center gap-2">
                        <Button type="button" variant="secondary" size="sm" className="h-9 rounded-full px-3.5 text-xs" onClick={toggleArchive}>
                            {subject.is_archived ? (
                                <>
                                    <ArchiveRestore className="size-3.5" />
                                    Restore
                                </>
                            ) : (
                                <>
                                    <Archive className="size-3.5" />
                                    Archive
                                </>
                            )}
                        </Button>
                        <button
                            type="button"
                            onClick={generateDrills}
                            className="pressable inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold sm:px-4"
                            style={{ backgroundColor: tones.color, color: tones.onColor }}
                        >
                            <Zap className="size-3.5" />
                            <span className="sm:hidden">Drills</span>
                            <span className="hidden sm:inline">Generate drills</span>
                        </button>
                    </div>
                </div>

                {/* Harmonized Hero Band — matches Today's Progress Band & Money's Hero Band */}
                <section
                    className="overflow-hidden rounded-[24px]"
                    style={{
                        backgroundColor: tones.container,
                        color: tones.onContainer,
                        backgroundImage: `radial-gradient(90% 80% at 100% 0%, color-mix(in srgb, ${tones.color} 22%, transparent), transparent 65%)`,
                    }}
                >
                    <div className="p-5 sm:p-6">
                        <span className="eyebrow-mono opacity-75">Subject workspace</span>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                            <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: tones.color }} />
                            <h1 className="text-2xl leading-[1.12] font-bold tracking-[-0.03em] sm:text-[32px]">{subject.name}</h1>
                            {subject.is_archived && (
                                <span
                                    className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                                    style={{ backgroundColor: 'color-mix(in srgb, currentColor 12%, transparent)' }}
                                >
                                    Archived
                                </span>
                            )}
                            {subject.needs_attention && (
                                <span
                                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                                    style={{ backgroundColor: 'var(--md-error-container)', color: 'var(--md-on-error-container)' }}
                                >
                                    <AlertTriangle className="size-3" />
                                    Needs attention
                                </span>
                            )}
                        </div>
                    </div>

                    <div
                        className="grid grid-cols-2 border-t sm:grid-cols-3"
                        style={{
                            borderColor: 'color-mix(in srgb, currentColor 14%, transparent)',
                            backgroundColor: 'color-mix(in srgb, currentColor 5%, transparent)',
                        }}
                    >
                        <div className="col-span-2 space-y-1.5 p-4 sm:col-span-1 sm:px-6">
                            <div className="flex items-center justify-between text-xs">
                                <span className="eyebrow-mono opacity-70">Study ({summaryDays}d)</span>
                                <span className="tabular-num font-semibold">
                                    {formatDuration(subject.weekly_study_minutes)}
                                    {target ? ` / ${formatDuration(target)}` : ''}
                                </span>
                            </div>
                            {targetPct !== null ? (
                                <div
                                    className="h-1.5 w-full overflow-hidden rounded-full"
                                    style={{ backgroundColor: 'color-mix(in srgb, currentColor 16%, transparent)' }}
                                >
                                    <div
                                        className="h-full rounded-full transition-[width] duration-300 ease-[var(--ease-out)]"
                                        style={{ width: `${targetPct}%`, backgroundColor: tones.color }}
                                    />
                                </div>
                            ) : (
                                <p className="text-xs opacity-70">No weekly goal</p>
                            )}
                        </div>

                        <div
                            className="border-t p-4 sm:border-t-0 sm:border-l sm:px-6"
                            style={{ borderColor: 'color-mix(in srgb, currentColor 14%, transparent)' }}
                        >
                            <p className="eyebrow-mono opacity-70">Recall mastery</p>
                            <p className="tabular-num mt-1 text-lg font-bold sm:text-xl">
                                {subject.exercise_avg_score !== null ? `${subject.exercise_avg_score}%` : '—'}
                            </p>
                            <p className="text-xs opacity-70">{subject.attempted_exercises_count} practiced</p>
                        </div>

                        <div
                            className="border-t border-l p-4 sm:border-t-0 sm:px-6"
                            style={{ borderColor: 'color-mix(in srgb, currentColor 14%, transparent)' }}
                        >
                            <p className="eyebrow-mono opacity-70">Open work</p>
                            <p className="tabular-num mt-1 text-lg font-bold sm:text-xl">
                                {subject.open_assignments_count + subject.open_tasks_count} items
                            </p>
                            <p className="text-xs opacity-70">
                                {subject.notes_count} notes · {subject.planned_sessions_count} blocks
                            </p>
                        </div>
                    </div>
                </section>

                <div className="grid gap-5 lg:grid-cols-2">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
                            <div>
                                <p className="eyebrow-mono text-muted-foreground">Coursework</p>
                                <div className="mt-0.5 flex items-center gap-2">
                                    <CardTitle className="text-[15px] font-semibold tracking-[-0.015em]">Assignments</CardTitle>
                                    <span className="surface-tile text-muted-foreground tabular-num rounded-full px-2 py-0.5 text-[11px] leading-none font-semibold">
                                        {assignments.length}
                                    </span>
                                </div>
                            </div>
                            <Button variant="ghost" size="sm" asChild className="h-8 rounded-full px-3 text-xs">
                                <Link href={route('assignments.index', { subject_id: subject.id })}>
                                    Manage
                                    <ArrowRight className="size-3.5" />
                                </Link>
                            </Button>
                        </CardHeader>
                        <CardContent>
                            {assignments.length === 0 ? (
                                <p className="text-muted-foreground py-6 text-center text-sm">No assignments linked yet.</p>
                            ) : (
                                <ul className="space-y-2">
                                    {assignments.map((assignment) => {
                                        const completed = assignment.status === 'completed';

                                        return (
                                            <li
                                                key={assignment.id}
                                                className={cn(
                                                    'surface-tile flex items-start justify-between gap-3 rounded-2xl p-3.5',
                                                    completed && 'opacity-70',
                                                )}
                                            >
                                                <div className="min-w-0 flex-1 space-y-1.5">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <p className={cn('text-sm leading-snug font-semibold', completed && 'text-muted-foreground line-through')}>
                                                            {assignment.title}
                                                        </p>
                                                        <DeadlineCountdown dueAt={assignment.due_at} completed={completed} />
                                                    </div>
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <PriorityBadge priority={assignment.priority} />
                                                        <StatusBadge status={assignment.status} />
                                                        <span className="text-muted-foreground inline-flex items-center gap-1 text-xs tabular-num">
                                                            <CalendarClock className="size-3" />
                                                            {formatDateTime(assignment.due_at)}
                                                        </span>
                                                    </div>
                                                </div>
                                                {!completed && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="secondary"
                                                        className="h-8 shrink-0 rounded-full px-3 text-xs"
                                                        onClick={() => completeAssignment(assignment.id)}
                                                    >
                                                        <CheckCircle2 className="size-3.5" style={{ color: 'var(--c-ok)' }} />
                                                        Done
                                                    </Button>
                                                )}
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
                            <div>
                                <p className="eyebrow-mono text-muted-foreground">Action items</p>
                                <div className="mt-0.5 flex items-center gap-2">
                                    <CardTitle className="text-[15px] font-semibold tracking-[-0.015em]">Tasks</CardTitle>
                                    <span className="surface-tile text-muted-foreground tabular-num rounded-full px-2 py-0.5 text-[11px] leading-none font-semibold">
                                        {tasks.length}
                                    </span>
                                </div>
                            </div>
                            <Button variant="ghost" size="sm" asChild className="h-8 rounded-full px-3 text-xs">
                                <Link href={route('tasks.index', { subject_id: subject.id })}>
                                    Manage
                                    <ArrowRight className="size-3.5" />
                                </Link>
                            </Button>
                        </CardHeader>
                        <CardContent>
                            {tasks.length === 0 ? (
                                <p className="text-muted-foreground py-6 text-center text-sm">No tasks linked yet.</p>
                            ) : (
                                <ul className="space-y-2">
                                    {tasks.map((task) => {
                                        const completed = task.status === 'completed';
                                        const locked = task.recurrence !== 'none' && !completed && Boolean(task.due_date && task.due_date > todayYmd);

                                        return (
                                            <li
                                                key={task.id}
                                                className={cn(
                                                    'surface-tile flex items-start gap-3 rounded-2xl p-3.5',
                                                    completed && 'opacity-70',
                                                )}
                                            >
                                                <Checkbox
                                                    checked={completed}
                                                    disabled={locked}
                                                    onCheckedChange={(checked) => toggleTask(task, checked === true)}
                                                    className="mt-0.5"
                                                    title={locked ? `Unlocks on ${formatDate(task.due_date)}` : undefined}
                                                    aria-label={
                                                        locked ? `"${task.title}" unlocks on ${formatDate(task.due_date)}` : `Toggle "${task.title}"`
                                                    }
                                                />
                                                <div className="min-w-0 flex-1 space-y-1">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <p className={cn('text-sm leading-snug font-semibold', completed && 'text-muted-foreground line-through')}>
                                                            {task.title}
                                                        </p>
                                                        {locked && (
                                                            <Badge variant="outline" className="text-muted-foreground text-[11px]">
                                                                <Lock className="mr-1 size-3" />
                                                                Unlocks {formatDate(task.due_date)}
                                                            </Badge>
                                                        )}
                                                    </div>
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <PriorityBadge priority={task.priority} />
                                                        <span className="text-muted-foreground inline-flex items-center gap-1 text-xs tabular-num">
                                                            <Calendar className="size-3" />
                                                            {formatDate(task.due_date)}
                                                        </span>
                                                    </div>
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
                            <div>
                                <p className="eyebrow-mono text-muted-foreground">Focus blocks</p>
                                <div className="mt-0.5 flex items-center gap-2">
                                    <CardTitle className="text-[15px] font-semibold tracking-[-0.015em]">Study sessions</CardTitle>
                                    <span className="surface-tile text-muted-foreground tabular-num rounded-full px-2 py-0.5 text-[11px] leading-none font-semibold">
                                        {studySessions.length}
                                    </span>
                                </div>
                            </div>
                            <Button variant="ghost" size="sm" asChild className="h-8 rounded-full px-3 text-xs">
                                <Link href={route('study-sessions.index', { subject_id: subject.id })}>
                                    Manage
                                    <ArrowRight className="size-3.5" />
                                </Link>
                            </Button>
                        </CardHeader>
                        <CardContent>
                            {studySessions.length === 0 ? (
                                <p className="text-muted-foreground py-6 text-center text-sm">No study sessions planned yet.</p>
                            ) : (
                                <ul className="space-y-2">
                                    {studySessions.map((session) => (
                                        <li key={session.id} className="surface-tile flex items-start justify-between gap-3 rounded-2xl p-3.5">
                                            <div className="min-w-0 flex-1 space-y-1.5">
                                                <p className="text-sm leading-snug font-semibold">{session.title}</p>
                                                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                                    <StudySessionStatusBadge status={session.status} />
                                                    <span className="text-muted-foreground inline-flex items-center gap-1 tabular-num">
                                                        <Clock className="size-3" />
                                                        {formatDuration(session.duration_minutes)}
                                                    </span>
                                                    <span className="text-muted-foreground/45">·</span>
                                                    <span className="text-muted-foreground tabular-num">
                                                        {formatDateTime(session.scheduled_at, 'Unscheduled')}
                                                    </span>
                                                </div>
                                            </div>
                                            {session.status === 'planned' && (
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="secondary"
                                                    className="h-8 shrink-0 rounded-full px-3 text-xs"
                                                    onClick={() => completeSession(session.id)}
                                                >
                                                    <CheckCircle2 className="size-3.5" style={{ color: 'var(--c-ok)' }} />
                                                    Done
                                                </Button>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
                            <div>
                                <p className="eyebrow-mono text-muted-foreground">Library</p>
                                <div className="mt-0.5 flex items-center gap-2">
                                    <CardTitle className="text-[15px] font-semibold tracking-[-0.015em]">Notes</CardTitle>
                                    <span className="surface-tile text-muted-foreground tabular-num rounded-full px-2 py-0.5 text-[11px] leading-none font-semibold">
                                        {notes.length}
                                    </span>
                                </div>
                            </div>
                            <Button variant="ghost" size="sm" asChild className="h-8 rounded-full px-3 text-xs">
                                <Link href={route('notes.index', { subject_id: subject.id })}>
                                    Manage
                                    <ArrowRight className="size-3.5" />
                                </Link>
                            </Button>
                        </CardHeader>
                        <CardContent>
                            {notes.length === 0 ? (
                                <p className="text-muted-foreground py-6 text-center text-sm">No notes saved for this subject yet.</p>
                            ) : (
                                <ul className="space-y-2">
                                    {notes.map((note) => (
                                        <li key={note.id} className="surface-tile space-y-1 rounded-2xl p-3.5">
                                            <div className="flex items-center gap-1.5">
                                                {note.is_pinned && <Pin className="size-3.5 shrink-0" style={{ color: 'var(--c-warn)' }} />}
                                                <span className="truncate text-sm font-semibold">{note.title}</span>
                                            </div>
                                            <p className="text-muted-foreground line-clamp-2 text-xs leading-relaxed whitespace-pre-wrap">
                                                {note.summary ?? note.content}
                                            </p>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </CardContent>
                    </Card>
                </div>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
                        <div>
                            <p className="eyebrow-mono text-muted-foreground">Active recall</p>
                            <div className="mt-0.5 flex items-center gap-2">
                                <CardTitle className="flex items-center gap-1.5 text-[15px] font-semibold tracking-[-0.015em]">
                                    <BrainCircuit className="size-4" />
                                    Practice drills
                                </CardTitle>
                                <span className="surface-tile text-muted-foreground tabular-num rounded-full px-2 py-0.5 text-[11px] leading-none font-semibold">
                                    {exercises.length}
                                </span>
                            </div>
                        </div>
                        <Button variant="ghost" size="sm" asChild className="h-8 rounded-full px-3 text-xs">
                            <Link href={route('exercises.index', { subject_id: subject.id })}>
                                Open queue
                                <ArrowRight className="size-3.5" />
                            </Link>
                        </Button>
                    </CardHeader>
                    <CardContent>
                        {exercises.length === 0 ? (
                            <p className="text-muted-foreground py-6 text-center text-sm">
                                No practice drills yet. Tap <strong>Generate drills</strong> above to create active-recall questions from your notes.
                            </p>
                        ) : (
                            <ul className="space-y-2">
                                {exercises.slice(0, hub.dashboard.widget_limit).map((exercise) => (
                                    <li
                                        key={exercise.id}
                                        className="surface-tile flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-sm"
                                    >
                                        <span className="min-w-0 truncate font-medium">{exercise.prompt}</span>
                                        <div className="flex shrink-0 items-center gap-1.5">
                                            <span className="surface-track text-muted-foreground rounded-full px-2 py-0.5 text-[11px] font-medium capitalize">
                                                {exercise.difficulty}
                                            </span>
                                            {exercise.score !== null ? (
                                                <span
                                                    className="tabular-num rounded-full px-2 py-0.5 text-[11px] font-semibold"
                                                    style={
                                                        exercise.score >= weakThreshold
                                                            ? { backgroundColor: 'var(--c-ok-ctr)', color: 'var(--on-c-ok-ctr)' }
                                                            : {
                                                                  backgroundColor: 'var(--md-error-container)',
                                                                  color: 'var(--md-on-error-container)',
                                                              }
                                                    }
                                                >
                                                    {exercise.score}%
                                                </span>
                                            ) : (
                                                <span className="surface-track text-muted-foreground rounded-full px-2 py-0.5 text-[11px] font-semibold">
                                                    Ready
                                                </span>
                                            )}
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
