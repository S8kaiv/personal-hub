import InputError from '@/components/input-error';
import { SegmentedXpBar, StaggerItem, SwipeableRow } from '@/components/motion';
import { DeadlineCountdown } from '@/components/productivity/deadline-countdown';
import { PriorityBadge } from '@/components/productivity/priority-badge';
import { StatusBadge } from '@/components/productivity/status-badge';
import { SubjectPill } from '@/components/productivity/subject-pill';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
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
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowRight,
    BookMarked,
    BrainCircuit,
    Calendar,
    CalendarClock,
    CheckCircle2,
    Clock,
    FileText,
    Flame,
    Play,
    Plus,
    Repeat,
    Timer,
    Wallet,
    Zap,
} from 'lucide-react';
import { type FormEventHandler } from 'react';

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Today', href: '/dashboard' }];

const RECURRENCE_LABELS: Record<Exclude<TaskRecurrence, 'none'>, string> = {
    daily: 'Daily',
    weekly: 'Weekly',
    monthly: 'Monthly',
};

function todayLocalYmd(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function greetingForHour(): string {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
}

function formattedTodayLabel(): string {
    return new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date());
}

function formatDateTime(iso: string | null, emptyLabel = 'No deadline'): string {
    if (!iso) return emptyLabel;
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? emptyLabel : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function formatDueDate(ymd: string | null): string {
    if (!ymd) return 'Anytime';
    if (ymd === todayLocalYmd()) return 'Today';
    const date = new Date(`${ymd}T00:00:00`);
    return Number.isNaN(date.getTime()) ? ymd : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

function formatDuration(minutes: number): string {
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    return remainder === 0 ? `${hours}h` : `${hours}h ${remainder}m`;
}

interface PracticeSnapshot {
    pending_count: number;
    weak_subject: {
        id: number;
        name: string;
        color: string;
        average_score: number | null;
    } | null;
}

interface FinanceSnapshot {
    accounts_count: number;
    total_balance_cents: number;
    budgeted_cents: number;
    budget_spent_cents: number;
    budget_remaining_cents: number;
}

interface DashboardProps {
    gamification: GamificationProgress;
    earnedXpToday: number;
    isNewUser: boolean;
    subjectsCount: number;
    notesCount: number;
    summaryDays: number;
    weeklyStudyMinutes: number;
    weeklyXp: number;
    upcomingAssignments: Assignment[];
    activeTasks: Task[];
    upcomingStudySessions: StudySession[];
    practiceSnapshot: PracticeSnapshot;
    financeSnapshot: FinanceSnapshot;
    recentXpLogs: XpLogItem[];
}

export default function Dashboard({
    gamification,
    earnedXpToday,
    isNewUser,
    subjectsCount,
    notesCount,
    summaryDays,
    weeklyStudyMinutes,
    weeklyXp,
    upcomingAssignments,
    activeTasks,
    upcomingStudySessions,
    practiceSnapshot,
    financeSnapshot,
    recentXpLogs,
}: DashboardProps) {
    const { auth, hub } = usePage<SharedData>().props;
    const todayYmd = todayLocalYmd();
    const currencyCode = auth.user.currency_code ?? hub.finance.default_currency;
    const warningPct = hub.finance.budget_warning_pct;
    const firstName = auth.user.name.trim().split(/\s+/)[0] || auth.user.name;
    const nextSession = upcomingStudySessions[0] ?? null;

    const quickTaskForm = useForm({ title: '' });

    const formatMoney = (cents: number): string =>
        new Intl.NumberFormat(undefined, {
            style: 'currency',
            currency: currencyCode,
        }).format(cents / 100);

    const handleQuickTask: FormEventHandler = (e) => {
        e.preventDefault();
        if (!quickTaskForm.data.title.trim()) return;
        quickTaskForm.transform((data) => ({
            title: data.title.trim(),
            due_date: todayYmd,
            priority: 'medium',
            recurrence: 'none',
            status: 'todo',
        }));
        quickTaskForm.post(route('tasks.store'), {
            preserveScroll: true,
            onSuccess: () => quickTaskForm.reset('title'),
        });
    };

    const completeAssignment = (assignmentId: number) => {
        router.patch(route('assignments.status', assignmentId), { status: 'completed' }, { preserveScroll: true });
    };

    const completeTask = (taskId: number) => {
        router.patch(route('tasks.status', taskId), { status: 'completed' }, { preserveScroll: true });
    };

    const completeStudySession = (sessionId: number) => {
        router.patch(route('study-sessions.status', sessionId), { status: 'completed' }, { preserveScroll: true });
    };

    const totalRemaining = activeTasks.length + upcomingAssignments.length;
    const budgetPct =
        financeSnapshot.budgeted_cents > 0
            ? Math.min(100, Math.round((financeSnapshot.budget_spent_cents / financeSnapshot.budgeted_cents) * 100))
            : 0;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Today" />
            <div className="flex flex-1 flex-col gap-6 px-4 pt-2 pb-10 md:px-0">
                {/* Editorial Greeting */}
                <div className="flex flex-col justify-between gap-4 pt-1 sm:flex-row sm:items-end">
                    <div>
                        <p className="eyebrow-mono text-muted-foreground">{formattedTodayLabel()}</p>
                        <h1 className="mt-1.5 text-3xl font-semibold tracking-[-0.04em] sm:text-5xl">
                            {greetingForHour()}, <span className="text-primary font-bold">{firstName}.</span>
                        </h1>
                        <p className="text-muted-foreground mt-1.5 text-base font-medium sm:text-lg">
                            {totalRemaining > 0 ? (
                                <>
                                    <span className="text-foreground font-semibold">{totalRemaining}</span>{' '}
                                    {totalRemaining === 1 ? 'item' : 'items'} on your radar ·{' '}
                                </>
                            ) : (
                                <>Your schedule is clear · </>
                            )}
                            <span className="text-foreground tabular-num font-semibold">{gamification.xp_needed_for_next} XP</span> to Level{' '}
                            {gamification.level + 1}
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="secondary" size="sm" asChild>
                            <Link href={route('study-sessions.index')}>
                                <Play className="size-3.5" />
                                Focus timer
                            </Link>
                        </Button>
                        <Button size="sm" asChild>
                            <Link href={route('exercises.index')}>
                                <BrainCircuit className="size-3.5" />
                                Practice
                            </Link>
                        </Button>
                    </div>
                </div>

                {isNewUser && (
                    <Card className="border-primary/30 bg-[var(--md-primary-container)]/35">
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base">Get started in 3 quick steps</CardTitle>
                            <CardDescription>Pick any step below — this guide disappears once you add your first item.</CardDescription>
                        </CardHeader>
                        <CardContent className="grid gap-2.5 sm:grid-cols-3">
                            <Link href={route('subjects.index')} className="bg-card pressable flex items-center gap-3 rounded-2xl border p-3.5">
                                <BookMarked className="text-primary size-5 shrink-0" />
                                <div className="min-w-0">
                                    <p className="text-sm font-semibold">1. Add a Subject</p>
                                    <p className="text-muted-foreground text-xs">Organize classes &amp; goals</p>
                                </div>
                            </Link>
                            <Link href={route('notes.index')} className="bg-card pressable flex items-center gap-3 rounded-2xl border p-3.5">
                                <FileText className="text-primary size-5 shrink-0" />
                                <div className="min-w-0">
                                    <p className="text-sm font-semibold">2. Write a Study Note</p>
                                    <p className="text-muted-foreground text-xs">Turn notes into flashcards</p>
                                </div>
                            </Link>
                            <Link href={route('finance.index')} className="bg-card pressable flex items-center gap-3 rounded-2xl border p-3.5">
                                <Wallet className="text-primary size-5 shrink-0" />
                                <div className="min-w-0">
                                    <p className="text-sm font-semibold">3. Set Up Wallets</p>
                                    <p className="text-muted-foreground text-xs">Track Cash, GCash &amp; Bank</p>
                                </div>
                            </Link>
                        </CardContent>
                    </Card>
                )}

                {/* Row 1: Hero XP Progress Material (8 cols) + Up Next Emphasis Card (4 cols) */}
                <div className="grid gap-4 lg:grid-cols-12">
                    <StaggerItem index={0} className="lg:col-span-8">
                        <div className="hero-material relative flex h-full flex-col justify-between overflow-hidden rounded-[26px] p-6 sm:p-7">
                            <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
                                <div>
                                    <span className="eyebrow-mono opacity-75">Level {gamification.level} · Progress</span>
                                    <div className="mt-2 flex items-baseline gap-2.5">
                                        <span className="tabular-num text-5xl leading-none font-semibold sm:text-7xl">
                                            {gamification.total_xp.toLocaleString()}
                                        </span>
                                        <span className="text-base font-medium opacity-75 sm:text-xl">XP total</span>
                                    </div>
                                    <p className="mt-2 text-sm font-medium opacity-90">
                                        {earnedXpToday > 0 ? (
                                            <>
                                                <span className="font-bold">+{earnedXpToday} XP</span> today · streak secured
                                            </>
                                        ) : (
                                            <>Complete 1 task or session today to lock in your streak</>
                                        )}
                                    </p>
                                </div>

                                <div
                                    className="inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold"
                                    style={{
                                        backgroundColor: 'color-mix(in srgb, var(--md-on-primary-container) 12%, transparent)',
                                    }}
                                >
                                    <Flame className="size-4" style={{ color: earnedXpToday > 0 ? 'var(--c-warn)' : 'currentColor' }} />
                                    <span className="tabular-num font-bold">
                                        {gamification.current_streak} {gamification.current_streak === 1 ? 'day' : 'days'}
                                    </span>
                                    <span className="opacity-70">· best {gamification.longest_streak}</span>
                                </div>
                            </div>

                            <SegmentedXpBar progressPct={gamification.progress_pct} segments={24} className="relative z-10 my-5" />

                            <div className="relative z-10 flex flex-wrap items-center gap-3 text-xs sm:text-sm">
                                <Link
                                    href={route('study-sessions.index')}
                                    className="pressable inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold"
                                    style={{
                                        backgroundColor: 'var(--md-on-primary-container)',
                                        color: 'var(--md-primary-container)',
                                    }}
                                >
                                    Start focus session
                                    <ArrowRight className="size-4" />
                                </Link>
                                <span className="opacity-80">
                                    <b className="tabular-num">+{weeklyXp} XP</b> in the last {summaryDays}d
                                </span>
                                <span className="hidden opacity-35 sm:inline">|</span>
                                <span className="opacity-80">
                                    Next: <b>Level {gamification.level + 1}</b>
                                </span>
                            </div>
                        </div>
                    </StaggerItem>

                    <StaggerItem index={1} className="lg:col-span-4">
                        <div className="emph-card relative flex h-full flex-col justify-between overflow-hidden rounded-[26px] p-6">
                            <div className="flex items-center justify-between gap-2">
                                <span className="eyebrow-mono opacity-65">Up next</span>
                                <span
                                    className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold"
                                    style={{ backgroundColor: 'color-mix(in srgb, var(--md-emph-on) 12%, transparent)' }}
                                >
                                    <span className="size-1.5 rounded-full" style={{ backgroundColor: 'var(--md-acc)' }} />
                                    {nextSession ? formatDuration(nextSession.duration_minutes) : 'Open slot'}
                                </span>
                            </div>

                            {nextSession ? (
                                <div className="my-5 space-y-2">
                                    <h2 className="text-xl leading-snug font-semibold tracking-[-0.025em]">{nextSession.title}</h2>
                                    <p className="text-xs opacity-65">
                                        {formatDateTime(nextSession.scheduled_at, 'Unscheduled')} · +{hub.xp.study_session} XP
                                    </p>
                                    {nextSession.subject && (
                                        <div className="pt-1">
                                            <SubjectPill subject={nextSession.subject} interactive={false} />
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className="my-6 space-y-1.5">
                                    <h2 className="text-xl font-semibold tracking-[-0.025em]">No study block queued</h2>
                                    <p className="text-xs opacity-65">Schedule a 25–45m focus block and earn +{hub.xp.study_session} XP.</p>
                                </div>
                            )}

                            <div className="flex flex-wrap items-center gap-2">
                                <Link
                                    href={route('study-sessions.index')}
                                    className="pressable inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
                                    style={{ backgroundColor: 'var(--md-acc)', color: 'var(--md-on-acc)' }}
                                >
                                    <Play className="size-3.5 fill-current" />
                                    {nextSession ? 'Start session' : 'Plan session'}
                                </Link>
                                {nextSession && (
                                    <button
                                        type="button"
                                        onClick={() => completeStudySession(nextSession.id)}
                                        className="pressable inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold"
                                        style={{ backgroundColor: 'color-mix(in srgb, var(--md-emph-on) 12%, transparent)' }}
                                    >
                                        <CheckCircle2 className="size-3.5" />
                                        Mark done
                                    </button>
                                )}
                            </div>
                        </div>
                    </StaggerItem>
                </div>

                {/* Row 2: Today's Tasks & Habits (7 cols) + Upcoming Deadlines (5 cols) */}
                <div className="grid gap-4 lg:grid-cols-12">
                    <StaggerItem index={2} className="lg:col-span-7">
                        <Card className="h-full">
                            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
                                <div>
                                    <CardTitle>Due soon · Tasks &amp; habits</CardTitle>
                                    <CardDescription>Swipe right on touch or tap the circle (+{hub.xp.task} XP each).</CardDescription>
                                </div>
                                <Button variant="ghost" size="sm" asChild>
                                    <Link href={route('tasks.index')}>
                                        View all
                                        <ArrowRight className="size-3.5" />
                                    </Link>
                                </Button>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                <form
                                    onSubmit={handleQuickTask}
                                    className="surface-tile flex items-center gap-2 rounded-full border border-input px-3 py-1.5 transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25"
                                >
                                    <Plus className="text-primary ml-1 size-4 shrink-0" />
                                    <Input
                                        value={quickTaskForm.data.title}
                                        onChange={(e) => quickTaskForm.setData('title', e.target.value)}
                                        placeholder="Quick add a task for today…"
                                        className="h-8 border-0 bg-transparent px-1 shadow-none focus-visible:border-0 focus-visible:ring-0 focus-visible:ring-offset-0"
                                        maxLength={160}
                                        aria-label="Quick add a task for today"
                                    />
                                    <Button type="submit" size="sm" disabled={quickTaskForm.processing || !quickTaskForm.data.title.trim()}>
                                        Add
                                    </Button>
                                </form>
                                <InputError message={quickTaskForm.errors.title} />

                                {activeTasks.length === 0 ? (
                                    <div className="py-8 text-center">
                                        <CheckCircle2 className="mx-auto mb-2 size-6" style={{ color: 'var(--c-ok)' }} />
                                        <p className="text-muted-foreground text-sm">All clear for today!</p>
                                    </div>
                                ) : (
                                    <ul className="divide-y divide-border/50">
                                        {activeTasks.map((task) => {
                                            const overdue = Boolean(task.due_date && task.due_date < todayYmd);

                                            return (
                                                <li key={task.id} className="py-1 first:pt-0 last:pb-0">
                                                    <SwipeableRow
                                                        onComplete={() => completeTask(task.id)}
                                                        completeLabel={`+${hub.xp.task} XP`}
                                                    >
                                                        <div className="flex items-start gap-3 px-1 py-2.5">
                                                            <Checkbox
                                                                checked={false}
                                                                onCheckedChange={(checked) => checked === true && completeTask(task.id)}
                                                                className="mt-0.5"
                                                                aria-label={`Complete "${task.title}"`}
                                                            />
                                                            <div className="min-w-0 flex-1 space-y-1.5">
                                                                <div className="flex flex-wrap items-center gap-2">
                                                                    <span className="text-sm font-semibold tracking-[-0.01em]">{task.title}</span>
                                                                    {task.recurrence !== 'none' && (
                                                                        <Badge variant="secondary" className="text-[11px]">
                                                                            <Repeat className="mr-1 size-3" />
                                                                            {RECURRENCE_LABELS[task.recurrence]}
                                                                        </Badge>
                                                                    )}
                                                                </div>
                                                                <div className="flex flex-wrap items-center gap-1.5">
                                                                    <SubjectPill subject={task.subject} />
                                                                    <PriorityBadge priority={task.priority} />
                                                                    <span
                                                                        className={cn(
                                                                            'inline-flex items-center gap-1 text-xs',
                                                                            overdue ? 'text-destructive font-semibold' : 'text-muted-foreground',
                                                                        )}
                                                                    >
                                                                        <Calendar className="size-3" />
                                                                        {formatDueDate(task.due_date)}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </SwipeableRow>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                            </CardContent>
                        </Card>
                    </StaggerItem>

                    <StaggerItem index={3} className="lg:col-span-5">
                        <Card className="h-full">
                            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
                                <div>
                                    <CardTitle>Upcoming deadlines</CardTitle>
                                    <CardDescription>Assignments (+{hub.xp.assignment} XP each).</CardDescription>
                                </div>
                                <Button variant="ghost" size="sm" asChild>
                                    <Link href={route('assignments.index')}>
                                        View all
                                        <ArrowRight className="size-3.5" />
                                    </Link>
                                </Button>
                            </CardHeader>
                            <CardContent>
                                {upcomingAssignments.length === 0 ? (
                                    <div className="py-8 text-center">
                                        <p className="text-muted-foreground text-sm">No upcoming assignments right now.</p>
                                        <Button variant="link" size="sm" asChild className="mt-1">
                                            <Link href={route('assignments.index')}>Add an assignment</Link>
                                        </Button>
                                    </div>
                                ) : (
                                    <ul className="divide-y divide-border/50">
                                        {upcomingAssignments.map((assignment) => {
                                            const overdue = Boolean(assignment.due_at) && new Date(assignment.due_at!).getTime() < Date.now();

                                            return (
                                                <li key={assignment.id} className="py-1 first:pt-0 last:pb-0">
                                                    <SwipeableRow
                                                        onComplete={() => completeAssignment(assignment.id)}
                                                        completeLabel={`+${hub.xp.assignment} XP`}
                                                    >
                                                        <div className="flex items-start justify-between gap-3 px-1 py-2.5">
                                                            <div className="min-w-0 flex-1 space-y-1.5">
                                                                <div className="flex flex-wrap items-center gap-2">
                                                                    <span className="text-sm font-semibold">{assignment.title}</span>
                                                                    <DeadlineCountdown dueAt={assignment.due_at} />
                                                                </div>
                                                                <div className="flex flex-wrap items-center gap-1.5">
                                                                    <SubjectPill subject={assignment.subject} />
                                                                    <PriorityBadge priority={assignment.priority} />
                                                                    {assignment.status === 'in_progress' && <StatusBadge status={assignment.status} />}
                                                                    <span
                                                                        className={cn(
                                                                            'inline-flex items-center gap-1 text-xs',
                                                                            overdue ? 'text-destructive font-semibold' : 'text-muted-foreground',
                                                                        )}
                                                                    >
                                                                        <CalendarClock className="size-3" />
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
                                                                <CheckCircle2 className="size-3.5" style={{ color: 'var(--c-ok)' }} />
                                                                Done
                                                            </Button>
                                                        </div>
                                                    </SwipeableRow>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                            </CardContent>
                        </Card>
                    </StaggerItem>
                </div>

                {/* Row 3: Money (4 cols dark) + Quick Practice (4 cols) + Recent Wins (4 cols) */}
                <div className="grid gap-4 lg:grid-cols-12">
                    <div className="emph-card flex flex-col justify-between rounded-[24px] p-5 sm:p-6 lg:col-span-4">
                        <div className="flex items-center justify-between gap-2">
                            <span className="eyebrow-mono opacity-65">Money snapshot</span>
                            <Link href={route('finance.index')} className="text-xs font-semibold opacity-80 hover:opacity-100">
                                Open →
                            </Link>
                        </div>

                        {financeSnapshot.accounts_count === 0 && financeSnapshot.budgeted_cents === 0 ? (
                            <div className="my-5 space-y-3">
                                <p className="text-sm opacity-75">No wallets set up yet.</p>
                                <Link
                                    href={route('finance.index')}
                                    className="pressable inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
                                    style={{ backgroundColor: 'var(--md-acc)', color: 'var(--md-on-acc)' }}
                                >
                                    <Wallet className="size-3.5" />
                                    Set up wallets
                                </Link>
                            </div>
                        ) : (
                            <div className="my-4 space-y-4">
                                <div>
                                    <p className="tabular-num text-4xl font-semibold tracking-[-0.04em]">
                                        {formatMoney(financeSnapshot.total_balance_cents)}
                                    </p>
                                    <p className="mt-1 text-xs opacity-65">
                                        Across {financeSnapshot.accounts_count} {financeSnapshot.accounts_count === 1 ? 'wallet' : 'wallets'}
                                    </p>
                                </div>

                                {financeSnapshot.budgeted_cents > 0 && (
                                    <div className="space-y-1.5">
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="opacity-70">Safe to spend</span>
                                            <span className="tabular-num font-semibold" style={{ color: 'var(--md-acc)' }}>
                                                {financeSnapshot.budget_remaining_cents >= 0
                                                    ? `${formatMoney(financeSnapshot.budget_remaining_cents)} left`
                                                    : `${formatMoney(Math.abs(financeSnapshot.budget_remaining_cents))} over`}
                                            </span>
                                        </div>
                                        <div
                                            className="h-2 w-full overflow-hidden rounded-full"
                                            style={{ backgroundColor: 'color-mix(in srgb, var(--md-emph-on) 15%, transparent)' }}
                                        >
                                            <div
                                                className="h-full rounded-full transition-[width] duration-300 ease-[var(--ease-out)]"
                                                style={{
                                                    width: `${budgetPct}%`,
                                                    backgroundColor:
                                                        financeSnapshot.budget_remaining_cents < 0 || budgetPct >= warningPct
                                                            ? 'var(--c-warn-dim)'
                                                            : 'var(--md-acc)',
                                                }}
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        <Link
                            href={route('finance.index')}
                            className="pressable flex items-center justify-between rounded-full px-3.5 py-2 text-xs font-medium"
                            style={{ backgroundColor: 'color-mix(in srgb, var(--md-emph-on) 10%, transparent)' }}
                        >
                            <span className="opacity-70">Quick log an expense…</span>
                            <span
                                className="flex size-6 items-center justify-center rounded-full"
                                style={{ backgroundColor: 'var(--md-acc)', color: 'var(--md-on-acc)' }}
                            >
                                <ArrowRight className="size-3.5" />
                            </span>
                        </Link>
                    </div>

                    <Card className="flex flex-col justify-between lg:col-span-4">
                        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
                            <div>
                                <CardTitle>Daily practice</CardTitle>
                                <CardDescription>
                                    Active recall (+{hub.xp.exercise.easy}–{hub.xp.exercise.hard} XP).
                                </CardDescription>
                            </div>
                            <span
                                className="rounded-full px-2.5 py-1 text-xs font-semibold"
                                style={{ backgroundColor: 'var(--md-primary-container)', color: 'var(--md-on-primary-container)' }}
                            >
                                {practiceSnapshot.pending_count} due
                            </span>
                        </CardHeader>
                        <CardContent className="flex flex-1 flex-col justify-between gap-4">
                            {practiceSnapshot.weak_subject ? (
                                <div
                                    className="flex items-center justify-between gap-2 rounded-2xl px-3.5 py-3 text-xs"
                                    style={{ backgroundColor: 'var(--c-warn-ctr)', color: 'var(--on-c-warn-ctr)' }}
                                >
                                    <div className="flex min-w-0 items-center gap-2">
                                        <AlertTriangle className="size-4 shrink-0" />
                                        <span className="truncate font-medium">
                                            <b>{practiceSnapshot.weak_subject.name}</b> needs review
                                            {practiceSnapshot.weak_subject.average_score !== null
                                                ? ` (${practiceSnapshot.weak_subject.average_score}%)`
                                                : ''}
                                        </span>
                                    </div>
                                    <Link
                                        href={route('exercises.index', { subject_id: practiceSnapshot.weak_subject.id })}
                                        className="shrink-0 font-bold underline"
                                    >
                                        Review
                                    </Link>
                                </div>
                            ) : (
                                <p className="text-muted-foreground text-sm">
                                    {practiceSnapshot.pending_count > 0
                                        ? `${practiceSnapshot.pending_count} ${practiceSnapshot.pending_count === 1 ? 'card' : 'cards'} ready in your deck.`
                                        : 'Deck is clear — generate fresh cards from your notes anytime.'}
                                </p>
                            )}

                            <div className="flex items-center justify-between gap-2">
                                <span className="text-muted-foreground text-xs">{notesCount} study notes available</span>
                                <Button size="sm" asChild>
                                    <Link href={route('exercises.index')}>
                                        {practiceSnapshot.pending_count > 0 ? 'Practice now' : 'Open practice'}
                                    </Link>
                                </Button>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="lg:col-span-4">
                        <CardHeader className="flex flex-row items-center justify-between pb-3">
                            <div>
                                <CardTitle>Recent wins</CardTitle>
                                <CardDescription>Latest XP earned across modules.</CardDescription>
                            </div>
                            <Zap className="text-primary size-4" />
                        </CardHeader>
                        <CardContent>
                            {recentXpLogs.length === 0 ? (
                                <p className="text-muted-foreground py-6 text-center text-sm">
                                    Check off a task or finish a flashcard to start earning XP.
                                </p>
                            ) : (
                                <ul className="divide-y divide-border/50">
                                    {recentXpLogs.slice(0, 5).map((log) => (
                                        <li key={log.id} className="flex items-center justify-between gap-2 py-2.5 text-sm first:pt-0 last:pb-0">
                                            <span className="truncate">{log.description}</span>
                                            <span
                                                className="tabular-num shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold"
                                                style={{ backgroundColor: 'var(--md-primary-container)', color: 'var(--md-on-primary-container)' }}
                                            >
                                                +{log.xp_amount} XP
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </CardContent>
                    </Card>
                </div>

                {/* Row 4: Bottom 4-stat summary strip */}
                <Card className="grid grid-cols-2 overflow-hidden sm:grid-cols-4">
                    <div className="p-5">
                        <span className="eyebrow-mono text-muted-foreground">Focus ({summaryDays}d)</span>
                        <div className="tabular-num mt-1.5 text-2xl font-semibold sm:text-3xl">{formatDuration(weeklyStudyMinutes)}</div>
                        <Link href={route('study-sessions.index')} className="text-muted-foreground mt-1 inline-flex items-center gap-1 text-xs hover:underline">
                            <Timer className="size-3" />
                            Study sessions
                        </Link>
                    </div>
                    <div className="border-l border-border/50 p-5">
                        <span className="eyebrow-mono text-muted-foreground">Streak</span>
                        <div className="tabular-num mt-1.5 text-2xl font-semibold sm:text-3xl">
                            {gamification.current_streak}{' '}
                            <span className="text-muted-foreground text-sm font-medium">
                                {gamification.current_streak === 1 ? 'day' : 'days'}
                            </span>
                        </div>
                        <p className="text-muted-foreground mt-1 text-xs">
                            Best {gamification.longest_streak} {gamification.longest_streak === 1 ? 'day' : 'days'}
                        </p>
                    </div>
                    <div className="border-t border-border/50 p-5 sm:border-t-0 sm:border-l">
                        <span className="eyebrow-mono text-muted-foreground">XP ({summaryDays}d)</span>
                        <div className="tabular-num mt-1.5 text-2xl font-semibold sm:text-3xl">+{weeklyXp}</div>
                        <p className="text-muted-foreground mt-1 text-xs">Level {gamification.level}</p>
                    </div>
                    <div className="border-t border-l border-border/50 p-5 sm:border-t-0">
                        <span className="eyebrow-mono text-muted-foreground">Knowledge base</span>
                        <div className="tabular-num mt-1.5 text-2xl font-semibold sm:text-3xl">
                            {subjectsCount}{' '}
                            <span className="text-muted-foreground text-sm font-medium">{subjectsCount === 1 ? 'subject' : 'subjects'}</span>
                        </div>
                        <p className="text-muted-foreground mt-1 text-xs">
                            <Link href={route('notes.index')} className="hover:underline">
                                {notesCount} {notesCount === 1 ? 'note' : 'notes'}
                            </Link>{' '}
                            ·{' '}
                            <Link href={route('study-sessions.index')} className="hover:underline">
                                <Clock className="mr-0.5 inline size-3" />
                                {upcomingStudySessions.length} planned
                            </Link>
                        </p>
                    </div>
                </Card>
            </div>
        </AppLayout>
    );
}
