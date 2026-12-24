import { DeadlineCountdown } from '@/components/productivity/deadline-countdown';
import { PriorityBadge } from '@/components/productivity/priority-badge';
import { StatusBadge } from '@/components/productivity/status-badge';
import { StudySessionStatusBadge } from '@/components/productivity/study-session-status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
    return Number.isNaN(date.getTime()) ? fallback : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function formatDate(ymd: string | null): string {
    if (!ymd) return 'No due date';
    const date = new Date(`${ymd}T00:00:00`);
    return Number.isNaN(date.getTime()) ? ymd : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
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
        { title: 'Dashboard', href: '/dashboard' },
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
            <div className="flex flex-1 flex-col gap-6 px-4 pt-2 pb-10 md:px-0">
                <div className="overflow-hidden rounded-[26px] border" style={{ backgroundColor: tones.container, color: tones.onContainer }}>
                    <div className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-start">
                        <div className="space-y-1.5">
                            <span className="eyebrow-mono opacity-75">Subject hub</span>
                            <div className="flex flex-wrap items-center gap-2.5">
                                <span className="size-3.5 rounded-full" style={{ backgroundColor: tones.color }} />
                                <h1 className="text-3xl font-bold tracking-[-0.035em]">{subject.name}</h1>
                                {subject.is_archived && (
                                    <span className="rounded-full bg-black/10 px-2.5 py-0.5 text-xs font-semibold">Archived</span>
                                )}
                                {subject.needs_attention && (
                                    <span
                                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold"
                                        style={{ backgroundColor: 'var(--md-error-container)', color: 'var(--md-on-error-container)' }}
                                    >
                                        <AlertTriangle className="size-3" />
                                        Needs attention
                                    </span>
                                )}
                            </div>
                            <p className="text-sm opacity-80">
                                Unified subject workspace — deadlines, tasks, study sessions, notes, and practice drills in one place.
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <Link
                                href={route('subjects.index')}
                                className="pressable inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold"
                                style={{ backgroundColor: 'color-mix(in srgb, currentColor 11%, transparent)' }}
                            >
                                <ArrowLeft className="size-3.5" />
                                All subjects
                            </Link>
                            <button
                                type="button"
                                onClick={toggleArchive}
                                className="pressable inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold"
                                style={{ backgroundColor: 'color-mix(in srgb, currentColor 11%, transparent)' }}
                            >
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
                            </button>
                            <button
                                type="button"
                                onClick={generateDrills}
                                className="pressable inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
                                style={{ backgroundColor: tones.color, color: tones.onColor }}
                            >
                                <Zap className="size-3.5" />
                                Generate drills
                            </button>
                        </div>
                    </div>

                    <div
                        className="grid gap-4 border-t px-6 py-4 sm:grid-cols-3"
                        style={{
                            borderColor: 'color-mix(in srgb, currentColor 14%, transparent)',
                            backgroundColor: 'color-mix(in srgb, currentColor 5%, transparent)',
                        }}
                    >
                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                                <span className="opacity-75">Study time ({summaryDays}d)</span>
                                <span className="tabular-num font-semibold">
                                    {formatDuration(subject.weekly_study_minutes)}
                                    {target ? ` / ${formatDuration(target)}` : ''}
                                </span>
                            </div>
                            {targetPct !== null ? (
                                <div
                                    className="h-2 w-full overflow-hidden rounded-full"
                                    style={{ backgroundColor: 'color-mix(in srgb, currentColor 15%, transparent)' }}
                                >
                                    <div className="h-full rounded-full transition-[width] duration-300" style={{ width: `${targetPct}%`, backgroundColor: tones.color }} />
                                </div>
                            ) : (
                                <p className="text-xs opacity-70">No weekly target set</p>
                            )}
                        </div>

                        <div className="space-y-0.5">
                            <p className="text-xs opacity-75">Exercise mastery</p>
                            <p className="tabular-num text-xl font-bold">
                                {subject.exercise_avg_score !== null ? `${subject.exercise_avg_score}%` : 'No attempts yet'}
                            </p>
                            <p className="text-xs opacity-70">{subject.attempted_exercises_count} practiced drill(s)</p>
                        </div>

                        <div className="space-y-0.5">
                            <p className="text-xs opacity-75">Active workload</p>
                            <p className="tabular-num text-xl font-bold">{subject.open_assignments_count + subject.open_tasks_count} open item(s)</p>
                            <p className="text-xs opacity-70">
                                {subject.notes_count} notes · {subject.planned_sessions_count} planned sessions
                            </p>
                        </div>
                    </div>
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between gap-2">
                            <div>
                                <CardTitle>Assignments ({assignments.length})</CardTitle>
                                <CardDescription>Coursework linked to {subject.name}.</CardDescription>
                            </div>
                            <Button variant="ghost" size="sm" asChild>
                                <Link href={route('assignments.index', { subject_id: subject.id })}>
                                    Manage
                                    <ArrowRight className="ml-1 size-3.5" />
                                </Link>
                            </Button>
                        </CardHeader>
                        <CardContent>
                            {assignments.length === 0 ? (
                                <p className="text-muted-foreground py-4 text-center text-sm">No assignments linked yet.</p>
                            ) : (
                                <ul className="divide-y">
                                    {assignments.map((assignment) => {
                                        const completed = assignment.status === 'completed';

                                        return (
                                            <li key={assignment.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                                                <div className="min-w-0 flex-1 space-y-1">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <p className={cn('font-medium', completed && 'text-muted-foreground line-through')}>
                                                            {assignment.title}
                                                        </p>
                                                        <DeadlineCountdown dueAt={assignment.due_at} completed={completed} />
                                                    </div>
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <PriorityBadge priority={assignment.priority} />
                                                        <StatusBadge status={assignment.status} />
                                                        <span className="text-muted-foreground inline-flex items-center gap-1 text-xs">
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
                                                        onClick={() => completeAssignment(assignment.id)}
                                                    >
                                                        <CheckCircle2 className="mr-1 size-3.5 text-emerald-600 dark:text-emerald-400" />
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
                        <CardHeader className="flex flex-row items-center justify-between gap-2">
                            <div>
                                <CardTitle>Tasks ({tasks.length})</CardTitle>
                                <CardDescription>Action items and recurring habits.</CardDescription>
                            </div>
                            <Button variant="ghost" size="sm" asChild>
                                <Link href={route('tasks.index', { subject_id: subject.id })}>
                                    Manage
                                    <ArrowRight className="ml-1 size-3.5" />
                                </Link>
                            </Button>
                        </CardHeader>
                        <CardContent>
                            {tasks.length === 0 ? (
                                <p className="text-muted-foreground py-4 text-center text-sm">No tasks linked yet.</p>
                            ) : (
                                <ul className="divide-y">
                                    {tasks.map((task) => {
                                        const completed = task.status === 'completed';
                                        const locked = task.recurrence !== 'none' && !completed && Boolean(task.due_date && task.due_date > todayYmd);

                                        return (
                                            <li key={task.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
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
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <p className={cn('font-medium', completed && 'text-muted-foreground line-through')}>
                                                            {task.title}
                                                        </p>
                                                        {locked && (
                                                            <Badge variant="outline" className="text-muted-foreground text-xs">
                                                                <Lock className="mr-1 size-3" />
                                                                Unlocks {formatDate(task.due_date)}
                                                            </Badge>
                                                        )}
                                                    </div>
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <PriorityBadge priority={task.priority} />
                                                        <span className="text-muted-foreground inline-flex items-center gap-1 text-xs">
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
                        <CardHeader className="flex flex-row items-center justify-between gap-2">
                            <div>
                                <CardTitle>Study Sessions ({studySessions.length})</CardTitle>
                                <CardDescription>Scheduled and completed focus blocks.</CardDescription>
                            </div>
                            <Button variant="ghost" size="sm" asChild>
                                <Link href={route('study-sessions.index', { subject_id: subject.id })}>
                                    Manage
                                    <ArrowRight className="ml-1 size-3.5" />
                                </Link>
                            </Button>
                        </CardHeader>
                        <CardContent>
                            {studySessions.length === 0 ? (
                                <p className="text-muted-foreground py-4 text-center text-sm">No study sessions planned yet.</p>
                            ) : (
                                <ul className="divide-y">
                                    {studySessions.map((session) => (
                                        <li key={session.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                                            <div className="min-w-0 flex-1 space-y-1">
                                                <p className="font-medium">{session.title}</p>
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <StudySessionStatusBadge status={session.status} />
                                                    <Badge variant="secondary" className="text-xs">
                                                        <Clock className="mr-1 size-3" />
                                                        {formatDuration(session.duration_minutes)}
                                                    </Badge>
                                                    <span className="text-muted-foreground text-xs">
                                                        {formatDateTime(session.scheduled_at, 'Unscheduled')}
                                                    </span>
                                                </div>
                                            </div>
                                            {session.status === 'planned' && (
                                                <Button type="button" size="sm" variant="secondary" onClick={() => completeSession(session.id)}>
                                                    <CheckCircle2 className="mr-1 size-3.5 text-emerald-600 dark:text-emerald-400" />
                                                    Complete
                                                </Button>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between gap-2">
                            <div>
                                <CardTitle>Notes ({notes.length})</CardTitle>
                                <CardDescription>Pinned and recent study material.</CardDescription>
                            </div>
                            <Button variant="ghost" size="sm" asChild>
                                <Link href={route('notes.index', { subject_id: subject.id })}>
                                    Manage
                                    <ArrowRight className="ml-1 size-3.5" />
                                </Link>
                            </Button>
                        </CardHeader>
                        <CardContent>
                            {notes.length === 0 ? (
                                <p className="text-muted-foreground py-4 text-center text-sm">No notes saved for this subject yet.</p>
                            ) : (
                                <ul className="divide-y">
                                    {notes.map((note) => (
                                        <li key={note.id} className="space-y-1 py-3 first:pt-0 last:pb-0">
                                            <div className="flex items-center gap-2">
                                                {note.is_pinned && <Pin className="size-3.5 text-amber-500" />}
                                                <span className="font-medium">{note.title}</span>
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
                    <CardHeader className="flex flex-row items-center justify-between gap-2">
                        <div>
                            <CardTitle className="flex items-center gap-2">
                                <BrainCircuit className="size-4" />
                                Practice Exercises ({exercises.length})
                            </CardTitle>
                            <CardDescription>Recall drills generated from your {subject.name} notes and assignments.</CardDescription>
                        </div>
                        <Button variant="ghost" size="sm" asChild>
                            <Link href={route('exercises.index', { subject_id: subject.id })}>
                                Open Practice Queue
                                <ArrowRight className="ml-1 size-3.5" />
                            </Link>
                        </Button>
                    </CardHeader>
                    <CardContent>
                        {exercises.length === 0 ? (
                            <p className="text-muted-foreground py-4 text-center text-sm">
                                No practice exercises yet. Click <strong>Generate Drills</strong> above to create active-recall questions from your
                                notes.
                            </p>
                        ) : (
                            <ul className="divide-y">
                                {exercises.slice(0, hub.dashboard.widget_limit).map((exercise) => (
                                    <li key={exercise.id} className="flex items-center justify-between gap-3 py-2.5 text-sm first:pt-0 last:pb-0">
                                        <span className="min-w-0 truncate">{exercise.prompt}</span>
                                        <div className="flex shrink-0 items-center gap-1.5">
                                            <Badge variant="outline" className="text-xs capitalize">
                                                {exercise.difficulty}
                                            </Badge>
                                            {exercise.score !== null ? (
                                                <Badge
                                                    variant="outline"
                                                    className={cn(
                                                        'text-xs',
                                                        exercise.score >= weakThreshold
                                                            ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                                            : 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300',
                                                    )}
                                                >
                                                    {exercise.score}%
                                                </Badge>
                                            ) : (
                                                <Badge variant="secondary" className="text-xs">
                                                    Pending
                                                </Badge>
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
