import { DeadlineCountdown } from '@/components/productivity/deadline-countdown';
import { PriorityBadge } from '@/components/productivity/priority-badge';
import { StatusBadge } from '@/components/productivity/status-badge';
import { SubjectPill } from '@/components/productivity/subject-pill';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import AppLayout from '@/layouts/app-layout';
import { cn } from '@/lib/utils';
import {
    type Assignment,
    type BreadcrumbItem,
    type GamificationProgress,
    type SharedData,
    type StudySession,
    type Task,
    type TaskRecurrence,
    type XpLogItem,
} from '@/types';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { ArrowRight, Calendar, CalendarClock, CheckCircle2, Clock, Flame, Lock, Repeat, Sparkles, Timer, Trophy } from 'lucide-react';

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Dashboard', href: '/dashboard' }];

const RECURRENCE_LABELS: Record<Exclude<TaskRecurrence, 'none'>, string> = {
    daily: 'Daily',
    weekly: 'Weekly',
    monthly: 'Monthly',
};

function todayLocalYmd(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function formatDateTime(iso: string | null, emptyLabel = 'No deadline'): string {
    if (!iso) {
        return emptyLabel;
    }
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) {
        return emptyLabel;
    }
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function formatDueDate(ymd: string | null): string {
    if (!ymd) {
        return 'No due date';
    }
    const date = new Date(`${ymd}T00:00:00`);
    if (Number.isNaN(date.getTime())) {
        return ymd;
    }
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

function formatDuration(minutes: number): string {
    if (minutes < 60) {
        return `${minutes}m`;
    }
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    return remainder === 0 ? `${hours}h` : `${hours}h ${remainder}m`;
}

interface DashboardProps {
    gamification: GamificationProgress;
    subjectsCount: number;
    notesCount: number;
    summaryDays: number;
    weeklyStudyMinutes: number;
    weeklyXp: number;
    upcomingAssignments: Assignment[];
    activeTasks: Task[];
    upcomingStudySessions: StudySession[];
    recentXpLogs: XpLogItem[];
}

export default function Dashboard({
    gamification,
    subjectsCount,
    notesCount,
    summaryDays,
    weeklyStudyMinutes,
    weeklyXp,
    upcomingAssignments,
    activeTasks,
    upcomingStudySessions,
    recentXpLogs,
}: DashboardProps) {
    const { auth, hub } = usePage<SharedData>().props;
    const todayYmd = todayLocalYmd();

    const completeAssignment = (assignmentId: number) => {
        router.patch(route('assignments.status', assignmentId), { status: 'completed' }, { preserveScroll: true });
    };

    const completeTask = (taskId: number) => {
        router.patch(route('tasks.status', taskId), { status: 'completed' }, { preserveScroll: true });
    };

    const completeStudySession = (sessionId: number) => {
        router.patch(route('study-sessions.status', sessionId), { status: 'completed' }, { preserveScroll: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Dashboard" />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Welcome back, {auth.user.name}</h1>
                        <p className="text-muted-foreground text-sm">Track your progress, streaks, and daily focus.</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" asChild>
                            <Link href={route('study-sessions.index')}>Plan Study Session</Link>
                        </Button>
                        <Button asChild>
                            <Link href={route('tasks.index')}>Today &amp; Habits</Link>
                        </Button>
                    </div>
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Level & XP</CardTitle>
                            <Trophy className="text-muted-foreground size-4" />
                        </CardHeader>
                        <CardContent className="space-y-2">
                            <div className="flex items-baseline justify-between">
                                <span className="text-2xl font-bold">Level {gamification.level}</span>
                                <span className="text-muted-foreground text-xs">{gamification.total_xp} XP Total</span>
                            </div>
                            <div className="bg-secondary h-2 w-full overflow-hidden rounded-full">
                                <div className="bg-primary h-full transition-all duration-300" style={{ width: `${gamification.progress_pct}%` }} />
                            </div>
                            <p className="text-muted-foreground text-xs">
                                {gamification.xp_needed_for_next} XP to Level {gamification.level + 1} · +{weeklyXp} XP last {summaryDays}d
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Daily Streak</CardTitle>
                            <Flame className="text-muted-foreground size-4" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{gamification.current_streak} days</div>
                            <p className="text-muted-foreground text-xs">Longest streak: {gamification.longest_streak} days</p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Focus Time ({summaryDays}d)</CardTitle>
                            <Timer className="text-muted-foreground size-4" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{formatDuration(weeklyStudyMinutes)}</div>
                            <p className="text-muted-foreground text-xs">
                                {subjectsCount} subjects ·{' '}
                                <Link href={route('notes.index')} className="hover:underline">
                                    {notesCount} study notes →
                                </Link>
                            </p>
                        </CardContent>
                    </Card>
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between gap-2">
                            <div>
                                <CardTitle>Upcoming Assignments</CardTitle>
                                <CardDescription>
                                    Next {hub.dashboard.widget_limit} incomplete deadlines (+{hub.xp.assignment} XP each).
                                </CardDescription>
                            </div>
                            <Button variant="ghost" size="sm" asChild>
                                <Link href={route('assignments.index')}>
                                    View all
                                    <ArrowRight className="ml-1.5 size-3.5" />
                                </Link>
                            </Button>
                        </CardHeader>
                        <CardContent>
                            {upcomingAssignments.length === 0 ? (
                                <div className="py-6 text-center">
                                    <p className="text-muted-foreground text-sm">All caught up on assignments!</p>
                                    <Button variant="link" size="sm" asChild className="mt-1">
                                        <Link href={route('assignments.index')}>Add a new assignment</Link>
                                    </Button>
                                </div>
                            ) : (
                                <ul className="divide-y">
                                    {upcomingAssignments.map((assignment) => {
                                        const overdue = Boolean(assignment.due_at) && new Date(assignment.due_at!).getTime() < Date.now();

                                        return (
                                            <li key={assignment.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                                                <div className="min-w-0 flex-1 space-y-1.5">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span className="font-medium">{assignment.title}</span>
                                                        <DeadlineCountdown dueAt={assignment.due_at} />
                                                    </div>
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <SubjectPill subject={assignment.subject} />
                                                        <PriorityBadge priority={assignment.priority} />
                                                        {assignment.status === 'in_progress' && <StatusBadge status={assignment.status} />}
                                                        <span
                                                            className={cn(
                                                                'inline-flex items-center gap-1 text-xs',
                                                                overdue ? 'font-medium text-rose-600 dark:text-rose-400' : 'text-muted-foreground',
                                                            )}
                                                        >
                                                            <CalendarClock className="size-3.5" />
                                                            {formatDateTime(assignment.due_at)}
                                                        </span>
                                                    </div>
                                                </div>

                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="secondary"
                                                    onClick={() => completeAssignment(assignment.id)}
                                                    className="shrink-0"
                                                >
                                                    <CheckCircle2 className="mr-1.5 size-3.5 text-emerald-600 dark:text-emerald-400" />
                                                    Complete
                                                </Button>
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
                                <CardTitle>Active Tasks</CardTitle>
                                <CardDescription>
                                    Next {hub.dashboard.widget_limit} incomplete tasks and habits (+{hub.xp.task} XP each).
                                </CardDescription>
                            </div>
                            <Button variant="ghost" size="sm" asChild>
                                <Link href={route('tasks.index')}>
                                    View all
                                    <ArrowRight className="ml-1.5 size-3.5" />
                                </Link>
                            </Button>
                        </CardHeader>
                        <CardContent>
                            {activeTasks.length === 0 ? (
                                <div className="py-6 text-center">
                                    <p className="text-muted-foreground text-sm">No pending tasks right now.</p>
                                    <Button variant="link" size="sm" asChild className="mt-1">
                                        <Link href={route('tasks.index')}>Create a task or habit</Link>
                                    </Button>
                                </div>
                            ) : (
                                <ul className="divide-y">
                                    {activeTasks.map((task) => {
                                        const overdue = Boolean(task.due_date && task.due_date < todayYmd);
                                        const locked = task.recurrence !== 'none' && Boolean(task.due_date && task.due_date > todayYmd);

                                        return (
                                            <li key={task.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                                                <Checkbox
                                                    checked={false}
                                                    disabled={locked}
                                                    onCheckedChange={(checked) => checked === true && completeTask(task.id)}
                                                    className="mt-0.5"
                                                    title={locked ? `Unlocks on ${formatDueDate(task.due_date)}` : undefined}
                                                    aria-label={
                                                        locked
                                                            ? `"${task.title}" unlocks on ${formatDueDate(task.due_date)}`
                                                            : `Complete "${task.title}"`
                                                    }
                                                />
                                                <div className="min-w-0 flex-1 space-y-1.5">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span className="font-medium">{task.title}</span>
                                                        {task.recurrence !== 'none' && (
                                                            <Badge
                                                                variant="outline"
                                                                className="border-violet-500/35 bg-violet-500/10 text-violet-700 dark:text-violet-300"
                                                            >
                                                                <Repeat className="mr-1 size-3" />
                                                                {RECURRENCE_LABELS[task.recurrence]}
                                                            </Badge>
                                                        )}
                                                        {locked && (
                                                            <Badge variant="outline" className="text-muted-foreground text-xs">
                                                                <Lock className="mr-1 size-3" />
                                                                Unlocks {formatDueDate(task.due_date)}
                                                            </Badge>
                                                        )}
                                                    </div>
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <SubjectPill subject={task.subject} />
                                                        <PriorityBadge priority={task.priority} />
                                                        <span
                                                            className={cn(
                                                                'inline-flex items-center gap-1 text-xs',
                                                                overdue ? 'font-medium text-rose-600 dark:text-rose-400' : 'text-muted-foreground',
                                                            )}
                                                        >
                                                            <Calendar className="size-3.5" />
                                                            {formatDueDate(task.due_date)}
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
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between gap-2">
                            <div>
                                <CardTitle>Upcoming Study Sessions</CardTitle>
                                <CardDescription>
                                    Next {hub.dashboard.widget_limit} planned focus blocks (+{hub.xp.study_session} XP each).
                                </CardDescription>
                            </div>
                            <Button variant="ghost" size="sm" asChild>
                                <Link href={route('study-sessions.index')}>
                                    View all
                                    <ArrowRight className="ml-1.5 size-3.5" />
                                </Link>
                            </Button>
                        </CardHeader>
                        <CardContent>
                            {upcomingStudySessions.length === 0 ? (
                                <div className="py-6 text-center">
                                    <Timer className="text-muted-foreground/60 mx-auto mb-2 size-6" />
                                    <p className="text-muted-foreground text-sm">No study sessions scheduled yet.</p>
                                    <Button variant="link" size="sm" asChild className="mt-1">
                                        <Link href={route('study-sessions.index')}>Schedule a focus block</Link>
                                    </Button>
                                </div>
                            ) : (
                                <ul className="divide-y">
                                    {upcomingStudySessions.map((session) => (
                                        <li key={session.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                                            <div className="min-w-0 flex-1 space-y-1.5">
                                                <div className="font-medium">{session.title}</div>
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <SubjectPill subject={session.subject} />
                                                    <Badge variant="secondary" className="text-xs font-medium">
                                                        <Clock className="mr-1 size-3" />
                                                        {formatDuration(session.duration_minutes)}
                                                    </Badge>
                                                    <span className="text-muted-foreground inline-flex items-center gap-1 text-xs">
                                                        <CalendarClock className="size-3.5" />
                                                        {formatDateTime(session.scheduled_at, 'Unscheduled')}
                                                    </span>
                                                </div>
                                            </div>

                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="secondary"
                                                onClick={() => completeStudySession(session.id)}
                                                className="shrink-0"
                                            >
                                                <CheckCircle2 className="mr-1.5 size-3.5 text-emerald-600 dark:text-emerald-400" />
                                                Complete
                                            </Button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between">
                            <div>
                                <CardTitle>Recent XP Activity</CardTitle>
                                <CardDescription>Earned from completing assignments, tasks, and study sessions.</CardDescription>
                            </div>
                            <Sparkles className="text-muted-foreground size-4" />
                        </CardHeader>
                        <CardContent>
                            {recentXpLogs.length === 0 ? (
                                <p className="text-muted-foreground py-6 text-center text-sm">
                                    No XP earned yet. Complete your first task, assignment, or study session to start your streak!
                                </p>
                            ) : (
                                <ul className="divide-y">
                                    {recentXpLogs.map((log) => (
                                        <li key={log.id} className="flex items-center justify-between py-2.5 text-sm">
                                            <span>{log.description}</span>
                                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">+{log.xp_amount} XP</span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </AppLayout>
    );
}
