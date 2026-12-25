import InputError from '@/components/input-error';
import { SwipeableRow } from '@/components/motion';
import { PriorityBadge } from '@/components/productivity/priority-badge';
import { SubjectPill } from '@/components/productivity/subject-pill';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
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
    type Priority,
    type SharedData,
    type SubjectSummary,
    type Task,
    type TaskRecurrence,
    type TaskViewCounts,
    type TaskViewFilters,
    type TaskViewTab,
    type WorkStatus,
} from '@/types';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    Calendar,
    CalendarCheck2,
    CheckCircle2,
    ClipboardList,
    Inbox,
    Lock,
    Pencil,
    Plus,
    Repeat,
    Sun,
    Trash2,
    TrendingUp,
    X,
} from 'lucide-react';
import { type FormEventHandler, useEffect, useRef, useState } from 'react';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Today', href: '/dashboard' },
    { title: 'Planner · Tasks', href: '/tasks' },
];

const RECURRENCE_LABELS: Record<Exclude<TaskRecurrence, 'none'>, string> = {
    daily: 'Daily',
    weekly: 'Weekly',
    monthly: 'Monthly',
};

const CADENCE_OPTIONS: { value: TaskRecurrence; label: string }[] = [
    { value: 'none', label: 'One-off' },
    { value: 'daily', label: 'Daily' },
    { value: 'weekly', label: 'Weekly' },
    { value: 'monthly', label: 'Monthly' },
];

function todayLocalYmd(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function formatDueDate(ymd: string | null): string {
    if (!ymd) return 'No date';
    const date = new Date(`${ymd}T00:00:00`);
    if (Number.isNaN(date.getTime())) return ymd;
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

function isTaskOverdue(task: Task, todayYmd: string): boolean {
    return task.status !== 'completed' && Boolean(task.due_date && task.due_date < todayYmd);
}

function isRecurringLocked(task: Task, todayYmd: string): boolean {
    return task.recurrence !== 'none' && task.status !== 'completed' && Boolean(task.due_date && task.due_date > todayYmd);
}

interface TasksIndexProps {
    tasks: Task[];
    subjects: SubjectSummary[];
    filters: TaskViewFilters;
    counts: TaskViewCounts;
    consistencyDays: number;
}

export default function TasksIndex({ tasks, subjects, filters, counts, consistencyDays }: TasksIndexProps) {
    const { hub } = usePage<SharedData>().props;
    const { theme, isDark } = useAppearance();
    const todayYmd = todayLocalYmd();
    const activeView = filters.view;

    const [searchInput, setSearchInput] = useState(filters.search ?? '');
    const [editingTask, setEditingTask] = useState<Task | null>(null);
    const searchTimeoutRef = useRef<number | null>(null);

    useEffect(() => {
        return () => {
            if (searchTimeoutRef.current !== null) {
                window.clearTimeout(searchTimeoutRef.current);
            }
        };
    }, []);

    const captureForm = useForm({
        title: '',
        subject_id: filters.subject_id ?? '',
        recurrence: (activeView === 'habits' ? 'daily' : 'none') as TaskRecurrence,
        schedule_today: (activeView !== 'inbox') as boolean,
        description: '',
    });

    const editForm = useForm({
        title: '',
        subject_id: '',
        priority: 'medium' as Priority,
        status: 'todo' as WorkStatus,
        due_date: '',
        recurrence: 'none' as TaskRecurrence,
        description: '',
    });

    const applyFilters = (overrides: Partial<TaskViewFilters>) => {
        const next: TaskViewFilters = {
            view: activeView,
            subject_id: filters.subject_id ?? '',
            search: searchInput.trim(),
            ...overrides,
        };

        const query = Object.fromEntries(Object.entries(next).filter(([key, value]) => value !== '' && !(key === 'view' && value === 'today')));

        router.get(route('tasks.index'), query, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const switchView = (nextView: TaskViewTab) => {
        if (nextView === 'habits' && captureForm.data.recurrence === 'none') {
            captureForm.setData({ ...captureForm.data, recurrence: 'daily', schedule_today: true });
        } else if (nextView === 'inbox') {
            captureForm.setData({ ...captureForm.data, recurrence: 'none', schedule_today: false });
        } else if (nextView === 'today') {
            captureForm.setData({ ...captureForm.data, schedule_today: true });
        }

        applyFilters({ view: nextView });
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
        applyFilters({ subject_id: '', search: '' });
    };

    const hasListFilters = Boolean(filters.subject_id || searchInput.trim());

    const handleQuickCapture: FormEventHandler = (e) => {
        e.preventDefault();
        if (!captureForm.data.title.trim()) return;

        captureForm.transform((data) => ({
            title: data.title.trim(),
            subject_id: data.subject_id === '' ? null : Number(data.subject_id),
            priority: 'medium' as Priority,
            due_date: data.schedule_today || data.recurrence !== 'none' ? todayYmd : null,
            recurrence: data.recurrence,
            description: data.description.trim() === '' ? null : data.description.trim(),
        }));
        captureForm.post(route('tasks.store'), {
            preserveScroll: true,
            onSuccess: () => captureForm.reset('title', 'description'),
        });
    };

    const openEditModal = (task: Task) => {
        setEditingTask(task);
        editForm.setData({
            title: task.title,
            subject_id: task.subject_id ? String(task.subject_id) : '',
            priority: task.priority,
            status: task.status,
            due_date: task.due_date ?? '',
            recurrence: task.recurrence,
            description: task.description ?? '',
        });
        editForm.clearErrors();
    };

    const handleUpdate: FormEventHandler = (e) => {
        e.preventDefault();
        if (!editingTask) return;

        editForm.transform((data) => ({
            title: data.title.trim(),
            subject_id: data.subject_id === '' ? null : Number(data.subject_id),
            priority: data.priority,
            status: data.status,
            due_date: data.due_date === '' ? null : data.due_date,
            recurrence: data.recurrence,
            description: data.description.trim() === '' ? null : data.description.trim(),
        }));
        editForm.patch(route('tasks.update', editingTask.id), {
            preserveScroll: true,
            onSuccess: () => setEditingTask(null),
        });
    };

    const handleToggleComplete = (task: Task, checked: boolean) => {
        const nextStatus: WorkStatus = checked ? 'completed' : 'todo';
        if (task.status === nextStatus) return;
        router.patch(route('tasks.status', task.id), { status: nextStatus }, { preserveScroll: true });
    };

    const handleSchedule = (task: Task, dueDate: string | null) => {
        router.patch(route('tasks.schedule', task.id), { due_date: dueDate }, { preserveScroll: true });
    };

    const handleDelete = (task: Task) => {
        if (!window.confirm(`Delete "${task.title}"?`)) return;
        router.delete(route('tasks.destroy', task.id), { preserveScroll: true });
    };

    const tabs: { id: TaskViewTab; label: string; count: number; icon: typeof Sun }[] = [
        { id: 'today', label: 'Today', count: counts.today, icon: Sun },
        { id: 'habits', label: 'Habits', count: counts.habits, icon: Repeat },
        { id: 'inbox', label: 'Inbox & Later', count: counts.inbox, icon: Inbox },
        { id: 'completed', label: 'Done', count: counts.completed, icon: CheckCircle2 },
    ];

    const emptyCopy: Record<TaskViewTab, string> = {
        today: 'Nothing left for Today! Capture a quick action above or pull an item from Inbox & Later.',
        habits: `No recurring habits yet. Pick Daily, Weekly, or Monthly above to build a consistent routine (+${hub.xp.task} XP each).`,
        inbox: 'Inbox is clear. Dump quick errands here with "Inbox" selected and pull them into Today when ready.',
        completed: 'No completed actions yet. Check off an item in Today or Habits to earn XP.',
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Planner · Tasks & Habits" />
            <div className="flex flex-1 flex-col gap-6 px-4 pt-2 pb-10 md:px-0">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                    <div>
                        <p className="eyebrow-mono text-muted-foreground">Planner</p>
                        <h1 className="mt-1 text-3xl font-bold tracking-[-0.035em] sm:text-4xl">Tasks &amp; Habits</h1>
                        <p className="text-muted-foreground mt-1 text-sm">
                            Quick-capture daily actions, triage Inbox into Today, and build habits for{' '}
                            <span
                                className="rounded-full px-2 py-0.5 text-xs font-bold"
                                style={{ backgroundColor: 'var(--md-primary-container)', color: 'var(--md-on-primary-container)' }}
                            >
                                +{hub.xp.task} XP
                            </span>
                        </p>
                    </div>

                    <div className="surface-track inline-flex self-start rounded-full p-1">
                        <span className="bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] rounded-full px-4 py-1.5 text-xs font-semibold">
                            Tasks
                        </span>
                        <Link
                            href={route('assignments.index')}
                            prefetch
                            className="text-muted-foreground hover:text-foreground rounded-full px-4 py-1.5 text-xs font-semibold"
                        >
                            Assignments
                        </Link>
                    </div>
                </div>

                <Card>
                    <CardContent className="p-4 sm:p-5">
                        <form onSubmit={handleQuickCapture} className="space-y-3">
                            <div className="surface-tile flex flex-col gap-2 rounded-2xl border border-transparent p-1.5 transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25 sm:flex-row sm:items-center sm:rounded-full sm:pl-4">
                                <Input
                                    value={captureForm.data.title}
                                    onChange={(e) => captureForm.setData('title', e.target.value)}
                                    placeholder={
                                        captureForm.data.recurrence !== 'none'
                                            ? 'Add a recurring habit (e.g., Solve 1 problem daily)…'
                                            : 'Quick-capture an action and press Enter…'
                                    }
                                    maxLength={160}
                                    className="h-9 flex-1 border-0 bg-transparent px-1 shadow-none focus-visible:border-0 focus-visible:ring-0 focus-visible:ring-offset-0"
                                    aria-label="Quick capture action or habit"
                                    required
                                />
                                <Button type="submit" size="sm" disabled={captureForm.processing || !captureForm.data.title.trim()} className="h-9 shrink-0 px-4">
                                    <Plus className="size-4" />
                                    {captureForm.data.recurrence !== 'none' ? 'Add habit' : 'Capture'}
                                </Button>
                            </div>
                            <InputError message={captureForm.errors.title} />

                            <div className="flex flex-wrap items-center gap-2">
                                <div className="flex flex-wrap items-center gap-1">
                                    {CADENCE_OPTIONS.map((opt) => (
                                        <Button
                                            key={opt.value}
                                            type="button"
                                            size="sm"
                                            variant={captureForm.data.recurrence === opt.value ? 'secondary' : 'outline'}
                                            className="h-7 px-3 text-xs"
                                            onClick={() =>
                                                captureForm.setData({
                                                    ...captureForm.data,
                                                    recurrence: opt.value,
                                                    schedule_today: opt.value !== 'none' ? true : captureForm.data.schedule_today,
                                                })
                                            }
                                        >
                                            {opt.value !== 'none' && <Repeat className="size-3" />}
                                            {opt.label}
                                        </Button>
                                    ))}
                                </div>

                                {captureForm.data.recurrence === 'none' && (
                                    <div className="flex items-center gap-1 border-l pl-2">
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant={captureForm.data.schedule_today ? 'secondary' : 'outline'}
                                            className="h-7 px-3 text-xs"
                                            onClick={() => captureForm.setData('schedule_today', true)}
                                        >
                                            <Sun className="size-3" />
                                            Today
                                        </Button>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant={!captureForm.data.schedule_today ? 'secondary' : 'outline'}
                                            className="h-7 px-3 text-xs"
                                            onClick={() => captureForm.setData('schedule_today', false)}
                                        >
                                            <Inbox className="size-3" />
                                            Inbox
                                        </Button>
                                    </div>
                                )}

                                <Select
                                    value={captureForm.data.subject_id || 'none'}
                                    onValueChange={(v) => captureForm.setData('subject_id', v === 'none' ? '' : v)}
                                >
                                    <SelectTrigger className="h-7 w-[160px] rounded-full text-xs" aria-label="Link subject">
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

                                {captureForm.data.recurrence !== 'none' && (
                                    <Input
                                        value={captureForm.data.description}
                                        onChange={(e) => captureForm.setData('description', e.target.value)}
                                        placeholder="Trigger cue (e.g., After morning coffee)"
                                        className="h-7 max-w-xs rounded-full text-xs"
                                        maxLength={200}
                                        aria-label="Habit trigger cue"
                                    />
                                )}
                            </div>
                        </form>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="space-y-4">
                        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
                            <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Action views">
                                {tabs.map((tab) => {
                                    const Icon = tab.icon;
                                    const active = activeView === tab.id;

                                    return (
                                        <button
                                            key={tab.id}
                                            type="button"
                                            role="tab"
                                            aria-selected={active}
                                            onClick={() => switchView(tab.id)}
                                            className={cn(
                                                'pressable inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold',
                                                active
                                                    ? 'bg-primary text-primary-foreground'
                                                    : 'surface-tile text-muted-foreground hover:text-foreground',
                                            )}
                                        >
                                            <Icon className="size-3.5" />
                                            {tab.label}
                                            <span
                                                className={cn(
                                                    'tabular-num rounded-full px-1.5 py-0.5 text-[10.5px] leading-none',
                                                    active ? 'bg-primary-foreground/20' : 'surface-track',
                                                )}
                                            >
                                                {tab.count}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <SearchInput
                                    value={searchInput}
                                    onValueChange={handleSearchChange}
                                    placeholder="Filter list…"
                                    containerClassName="h-9 w-full sm:w-56"
                                    aria-label="Search actions"
                                />

                                <Select value={filters.subject_id || 'all'} onValueChange={(v) => applyFilters({ subject_id: v === 'all' ? '' : v })}>
                                    <SelectTrigger className="h-9 w-[165px] rounded-full" aria-label="Filter by subject">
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

                                {hasListFilters && (
                                    <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
                                        <X className="size-3.5" />
                                        Clear
                                    </Button>
                                )}
                            </div>
                        </div>

                        {activeView === 'habits' && (
                            <CardDescription>
                                Rolling {consistencyDays}-day consistency tracks steady automaticity—missing a single day never wipes your progress.
                            </CardDescription>
                        )}
                    </CardHeader>

                    <CardContent>
                        {tasks.length === 0 ? (
                            <p className="text-muted-foreground py-10 text-center text-sm">
                                {hasListFilters ? 'No items match your current filter.' : emptyCopy[activeView]}
                            </p>
                        ) : (
                            <ul className="space-y-2">
                                {tasks.map((task) => {
                                    const completed = task.status === 'completed';
                                    const overdue = isTaskOverdue(task, todayYmd);
                                    const locked = isRecurringLocked(task, todayYmd);
                                    const isHabit = task.recurrence !== 'none';
                                    const barColor = task.subject
                                        ? harmonizeSubjectColor(task.subject.color, theme.seed, isDark, theme.harmonize).color
                                        : 'var(--md-outline-variant)';

                                    return (
                                        <li key={task.id}>
                                            <SwipeableRow
                                                disabled={completed || locked}
                                                onComplete={() => handleToggleComplete(task, true)}
                                                completeLabel={`+${hub.xp.task} XP`}
                                            >
                                                <div
                                                    className={cn(
                                                        'flex items-start justify-between gap-3 rounded-2xl border p-3.5',
                                                        completed ? 'surface-tile opacity-75' : 'bg-card',
                                                    )}
                                                    style={
                                                        overdue
                                                            ? {
                                                                  borderColor: 'var(--md-error)',
                                                                  backgroundColor: 'color-mix(in srgb, var(--md-error-container) 28%, var(--card))',
                                                              }
                                                            : undefined
                                                    }
                                                >
                                                    <div className="flex min-w-0 flex-1 items-start gap-3">
                                                        <span
                                                            className="mt-0.5 h-8 w-1 shrink-0 rounded-full"
                                                            style={{ backgroundColor: barColor }}
                                                            aria-hidden="true"
                                                        />

                                                        <Checkbox
                                                            checked={completed}
                                                            disabled={locked}
                                                            onCheckedChange={(checked) => handleToggleComplete(task, checked === true)}
                                                            className="mt-0.5"
                                                            title={locked ? `Unlocks on ${formatDueDate(task.due_date)}` : undefined}
                                                            aria-label={
                                                                locked
                                                                    ? `"${task.title}" unlocks on ${formatDueDate(task.due_date)}`
                                                                    : `Mark "${task.title}" as ${completed ? 'incomplete' : 'completed'}`
                                                            }
                                                        />

                                                        <div className="min-w-0 flex-1 space-y-1.5">
                                                            <div className="flex flex-wrap items-center gap-2">
                                                                <span
                                                                    className={cn(
                                                                        'text-sm font-semibold tracking-[-0.01em]',
                                                                        completed && 'text-muted-foreground line-through',
                                                                    )}
                                                                >
                                                                    {task.title}
                                                                </span>

                                                                {isHabit && (
                                                                    <Badge variant="secondary" className="text-[11px]">
                                                                        <Repeat className="mr-1 size-3" />
                                                                        {RECURRENCE_LABELS[task.recurrence as Exclude<TaskRecurrence, 'none'>]}
                                                                    </Badge>
                                                                )}

                                                                {locked && (
                                                                    <Badge variant="outline" className="text-muted-foreground text-xs">
                                                                        <Lock className="mr-1 size-3" />
                                                                        Unlocks {formatDueDate(task.due_date)}
                                                                    </Badge>
                                                                )}

                                                                {overdue && (
                                                                    <span
                                                                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                                                                        style={{
                                                                            backgroundColor: 'var(--md-error-container)',
                                                                            color: 'var(--md-on-error-container)',
                                                                        }}
                                                                    >
                                                                        <AlertTriangle className="size-3" />
                                                                        Overdue
                                                                    </span>
                                                                )}
                                                            </div>

                                                            {task.description && (
                                                                <p className="text-muted-foreground text-xs">
                                                                    {isHabit && <span className="font-semibold">Cue: </span>}
                                                                    {task.description}
                                                                </p>
                                                            )}

                                                            {isHabit && task.habit_consistency && activeView === 'habits' && (
                                                                <div className="max-w-sm space-y-1 pt-0.5">
                                                                    <div className="text-muted-foreground flex items-center justify-between text-[11px]">
                                                                        <span className="inline-flex items-center gap-1">
                                                                            <TrendingUp className="size-3" />
                                                                            {consistencyDays}-day consistency
                                                                        </span>
                                                                        <span className="text-foreground tabular-num font-semibold">
                                                                            {task.habit_consistency.completions}/{task.habit_consistency.expected} (
                                                                            {task.habit_consistency.pct}%)
                                                                        </span>
                                                                    </div>
                                                                    <div className="surface-track h-1.5 w-full overflow-hidden rounded-full">
                                                                        <div
                                                                            className="bg-primary h-full rounded-full transition-[width] duration-300 ease-[var(--ease-out)]"
                                                                            style={{ width: `${task.habit_consistency.pct}%` }}
                                                                        />
                                                                    </div>
                                                                </div>
                                                            )}

                                                            <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                                                <SubjectPill subject={task.subject} />
                                                                {task.assignment && (
                                                                    <Badge variant="outline" className="max-w-48 text-xs">
                                                                        <ClipboardList className="mr-1 size-3 shrink-0" />
                                                                        <span className="truncate">{task.assignment.title}</span>
                                                                    </Badge>
                                                                )}
                                                                {task.priority !== 'medium' && <PriorityBadge priority={task.priority} />}
                                                                {task.due_date && (
                                                                    <span
                                                                        className={cn(
                                                                            'inline-flex items-center gap-1 text-xs',
                                                                            overdue ? 'text-destructive font-semibold' : 'text-muted-foreground',
                                                                        )}
                                                                    >
                                                                        <Calendar className="size-3" />
                                                                        {formatDueDate(task.due_date)}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="flex shrink-0 items-center gap-1">
                                                        {activeView === 'inbox' && !completed && (
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                variant="secondary"
                                                                className="h-8 px-3 text-xs"
                                                                onClick={() => handleSchedule(task, todayYmd)}
                                                            >
                                                                <CalendarCheck2 className="size-3.5" />
                                                                Do today
                                                            </Button>
                                                        )}

                                                        {activeView === 'today' && !completed && !isHabit && (
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                variant="ghost"
                                                                className="text-muted-foreground h-8 px-2.5 text-xs"
                                                                onClick={() => handleSchedule(task, null)}
                                                                title="Defer back to Inbox"
                                                            >
                                                                <Inbox className="size-3.5" />
                                                                Later
                                                            </Button>
                                                        )}

                                                        <Button
                                                            type="button"
                                                            size="icon"
                                                            variant="ghost"
                                                            className="size-8"
                                                            onClick={() => openEditModal(task)}
                                                            aria-label={`Edit ${task.title}`}
                                                        >
                                                            <Pencil className="size-3.5" />
                                                        </Button>

                                                        <Button
                                                            type="button"
                                                            size="icon"
                                                            variant="ghost"
                                                            className="size-8"
                                                            onClick={() => handleDelete(task)}
                                                            aria-label={`Delete ${task.title}`}
                                                        >
                                                            <Trash2 className="text-destructive size-3.5" />
                                                        </Button>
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
            </div>

            <Dialog open={editingTask !== null} onOpenChange={(open) => !open && setEditingTask(null)}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>{editForm.data.recurrence !== 'none' ? 'Edit Habit' : 'Edit Action'}</DialogTitle>
                        <DialogDescription>Adjust title, trigger cue, schedule, cadence, or priority.</DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleUpdate} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="edit-task-title">Title</Label>
                            <Input
                                id="edit-task-title"
                                value={editForm.data.title}
                                onChange={(e) => editForm.setData('title', e.target.value)}
                                maxLength={160}
                                required
                            />
                            <InputError message={editForm.errors.title} />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="edit-task-subject">Subject</Label>
                                <Select
                                    value={editForm.data.subject_id || 'none'}
                                    onValueChange={(v) => editForm.setData('subject_id', v === 'none' ? '' : v)}
                                >
                                    <SelectTrigger id="edit-task-subject">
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
                                <Label htmlFor="edit-task-priority">Priority</Label>
                                <Select value={editForm.data.priority} onValueChange={(v) => editForm.setData('priority', v as Priority)}>
                                    <SelectTrigger id="edit-task-priority">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="low">Low</SelectItem>
                                        <SelectItem value="medium">Medium</SelectItem>
                                        <SelectItem value="high">High</SelectItem>
                                        <SelectItem value="urgent">Urgent</SelectItem>
                                    </SelectContent>
                                </Select>
                                <InputError message={editForm.errors.priority} />
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="edit-task-due-date">Scheduled Date (Optional)</Label>
                                <Input
                                    id="edit-task-due-date"
                                    type="date"
                                    value={editForm.data.due_date}
                                    onChange={(e) => editForm.setData('due_date', e.target.value)}
                                />
                                <InputError message={editForm.errors.due_date} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="edit-task-recurrence">Cadence</Label>
                                <Select value={editForm.data.recurrence} onValueChange={(v) => editForm.setData('recurrence', v as TaskRecurrence)}>
                                    <SelectTrigger id="edit-task-recurrence">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">One-off</SelectItem>
                                        <SelectItem value="daily">Daily</SelectItem>
                                        <SelectItem value="weekly">Weekly</SelectItem>
                                        <SelectItem value="monthly">Monthly</SelectItem>
                                    </SelectContent>
                                </Select>
                                <InputError message={editForm.errors.recurrence} />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="edit-task-description">
                                {editForm.data.recurrence !== 'none' ? 'Trigger Cue (Optional)' : 'Note (Optional)'}
                            </Label>
                            <Input
                                id="edit-task-description"
                                value={editForm.data.description}
                                onChange={(e) => editForm.setData('description', e.target.value)}
                                placeholder={editForm.data.recurrence !== 'none' ? 'e.g., After morning coffee' : 'Quick context...'}
                                maxLength={2000}
                            />
                            <InputError message={editForm.errors.description} />
                        </div>

                        <DialogFooter className="gap-2 sm:gap-0">
                            <Button type="button" variant="outline" onClick={() => setEditingTask(null)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={editForm.processing}>
                                Save changes
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
