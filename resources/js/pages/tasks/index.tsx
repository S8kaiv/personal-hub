import { CollapsibleReveal } from '@/components/gsap-motion';
import InputError from '@/components/input-error';
import { SwipeableRow } from '@/components/motion';
import { PriorityBadge } from '@/components/productivity/priority-badge';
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
    ArrowUp,
    Calendar,
    CalendarCheck2,
    CheckCircle2,
    ClipboardList,
    Inbox,
    Lock,
    Pencil,
    Plus,
    Repeat,
    SlidersHorizontal,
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
    const [filtersOpen, setFiltersOpen] = useState(Boolean(filters.subject_id));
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
            <div className="flex flex-1 flex-col gap-5 px-4 pt-1 pb-10 md:px-0">
                <header className="flex items-end justify-between gap-3">
                    <div className="min-w-0">
                        <p className="eyebrow-mono text-muted-foreground">Planner · +{hub.xp.task} XP</p>
                        <h1 className="mt-0.5 truncate text-2xl leading-[1.12] font-bold tracking-[-0.03em] sm:text-[32px]">
                            Tasks &amp; Habits
                        </h1>
                    </div>

                    <div className="surface-track inline-flex shrink-0 rounded-full p-1">
                        <span className="bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] rounded-full px-3.5 py-1.5 text-xs font-semibold">
                            Tasks
                        </span>
                        <Link
                            href={route('assignments.index')}
                            prefetch
                            className="text-muted-foreground hover:text-foreground rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150"
                        >
                            Assignments
                        </Link>
                    </div>
                </header>

                {/* Unified Spotlight-style Quick Capture Composer (matches Today & Money Quick Log) */}
                <Card>
                    <CardContent className="space-y-3 p-5 sm:p-5">
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <p className="eyebrow-mono text-muted-foreground">Quick capture</p>
                                <p className="mt-0.5 text-[15px] font-semibold tracking-[-0.015em]">
                                    {captureForm.data.recurrence !== 'none' ? 'Add a recurring habit' : 'Capture an action or habit'}
                                </p>
                            </div>
                            <Select
                                value={captureForm.data.subject_id || 'none'}
                                onValueChange={(v) => captureForm.setData('subject_id', v === 'none' ? '' : v)}
                            >
                                <SelectTrigger
                                    className="surface-tile h-8 w-auto max-w-[160px] shrink-0 gap-1.5 rounded-full border-0 px-3 text-xs font-medium"
                                    aria-label="Link subject"
                                >
                                    <SelectValue placeholder="No subject" />
                                </SelectTrigger>
                                <SelectContent align="end">
                                    <SelectItem value="none">No subject</SelectItem>
                                    {subjects.map((subject) => (
                                        <SelectItem key={subject.id} value={String(subject.id)}>
                                            {subject.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <form onSubmit={handleQuickCapture} className="space-y-3">
                            <div className="surface-tile flex items-center gap-2 rounded-full border border-transparent py-1.5 pr-1.5 pl-4 transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25">
                                <Plus className="text-primary size-4 shrink-0" />
                                <Input
                                    value={captureForm.data.title}
                                    onChange={(e) => captureForm.setData('title', e.target.value)}
                                    placeholder={
                                        captureForm.data.recurrence !== 'none'
                                            ? 'e.g., Solve 1 problem daily…'
                                            : 'Add a task and press Enter…'
                                    }
                                    maxLength={160}
                                    enterKeyHint="done"
                                    className="h-9 flex-1 border-0 bg-transparent px-0 shadow-none focus-visible:border-0 focus-visible:ring-0 focus-visible:ring-offset-0"
                                    aria-label="Quick capture action or habit"
                                    required
                                />
                                <Button
                                    type="submit"
                                    size="icon"
                                    disabled={captureForm.processing || !captureForm.data.title.trim()}
                                    className="size-9 shrink-0 rounded-full"
                                    aria-label={captureForm.data.recurrence !== 'none' ? 'Add habit' : 'Capture task'}
                                >
                                    <ArrowUp className="size-4 stroke-[2.25]" />
                                </Button>
                            </div>
                            <InputError message={captureForm.errors.title} />

                            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                                <div className="surface-track grid w-full grid-cols-4 items-center gap-0.5 rounded-full p-0.5 sm:inline-flex sm:w-auto">
                                    {CADENCE_OPTIONS.map((opt) => {
                                        const active = captureForm.data.recurrence === opt.value;
                                        return (
                                            <button
                                                key={opt.value}
                                                type="button"
                                                onClick={() =>
                                                    captureForm.setData({
                                                        ...captureForm.data,
                                                        recurrence: opt.value,
                                                        schedule_today: opt.value !== 'none' ? true : captureForm.data.schedule_today,
                                                    })
                                                }
                                                className={cn(
                                                    'pressable inline-flex items-center justify-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap sm:px-3 sm:py-1',
                                                    active
                                                        ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                                        : 'text-muted-foreground hover:text-foreground',
                                                )}
                                            >
                                                {opt.value !== 'none' && active && <Repeat className="size-3 shrink-0" />}
                                                {opt.label}
                                            </button>
                                        );
                                    })}
                                </div>

                                {captureForm.data.recurrence === 'none' && (
                                    <div className="flex items-center justify-between gap-2 sm:w-auto">
                                        <span className="text-muted-foreground pl-1 text-xs font-medium sm:hidden">Schedule for</span>
                                        <div className="surface-track inline-flex shrink-0 items-center gap-0.5 rounded-full p-0.5">
                                            <button
                                                type="button"
                                                onClick={() => captureForm.setData('schedule_today', true)}
                                                className={cn(
                                                    'pressable inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap sm:py-1',
                                                    captureForm.data.schedule_today
                                                        ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                                        : 'text-muted-foreground hover:text-foreground',
                                                )}
                                            >
                                                <Sun className="size-3 shrink-0" />
                                                Today
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => captureForm.setData('schedule_today', false)}
                                                className={cn(
                                                    'pressable inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap sm:py-1',
                                                    !captureForm.data.schedule_today
                                                        ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                                        : 'text-muted-foreground hover:text-foreground',
                                                )}
                                            >
                                                <Inbox className="size-3 shrink-0" />
                                                Inbox
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <CollapsibleReveal open={captureForm.data.recurrence !== 'none'}>
                                <Input
                                    value={captureForm.data.description}
                                    onChange={(e) => captureForm.setData('description', e.target.value)}
                                    placeholder="Trigger cue (e.g., After morning coffee)"
                                    className="surface-tile h-9 rounded-full border-transparent px-4 text-base sm:max-w-md sm:text-xs"
                                    maxLength={200}
                                    aria-label="Habit trigger cue"
                                />
                            </CollapsibleReveal>
                        </form>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="space-y-3 pb-4">
                        <div className="flex items-baseline justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <h2 className="text-[15px] font-semibold tracking-[-0.015em]">Your list</h2>
                                <span className="surface-tile text-muted-foreground tabular-num rounded-full px-2 py-0.5 text-[11px] font-semibold leading-none">
                                    {tasks.length}
                                </span>
                            </div>
                            {hasListFilters && (
                                <Button type="button" variant="ghost" size="sm" className="h-7 px-2.5 text-xs" onClick={clearFilters}>
                                    <X className="mr-1 size-3.5" />
                                    Clear
                                </Button>
                            )}
                        </div>

                        {/* Search + mobile filter toggle */}
                        <div className="flex items-center gap-2">
                            <SearchInput
                                value={searchInput}
                                onValueChange={handleSearchChange}
                                placeholder="Search tasks…"
                                containerClassName="h-9 flex-1"
                                aria-label="Search actions"
                            />

                            <div className="hidden sm:block">
                                <Select value={filters.subject_id || 'all'} onValueChange={(v) => applyFilters({ subject_id: v === 'all' ? '' : v })}>
                                    <SelectTrigger className="h-9 w-40 rounded-full text-xs" aria-label="Filter by subject">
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

                            <button
                                type="button"
                                onClick={() => setFiltersOpen((prev) => !prev)}
                                aria-expanded={filtersOpen}
                                aria-label="Toggle subject filter"
                                className={cn(
                                    'pressable inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold sm:hidden',
                                    filtersOpen || filters.subject_id
                                        ? 'border-primary/40 bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                        : 'surface-tile text-muted-foreground border-transparent',
                                )}
                            >
                                <SlidersHorizontal className="size-3.5" />
                                <span>Filter</span>
                                {filters.subject_id && (
                                    <span className="bg-primary text-primary-foreground tabular-num flex size-4 items-center justify-center rounded-full text-[10px]">
                                        1
                                    </span>
                                )}
                            </button>
                        </div>

                        <CollapsibleReveal open={filtersOpen} className="sm:hidden">
                            <Select value={filters.subject_id || 'all'} onValueChange={(v) => applyFilters({ subject_id: v === 'all' ? '' : v })}>
                                <SelectTrigger className="h-9 w-full rounded-xl text-xs" aria-label="Filter by subject">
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
                        </CollapsibleReveal>

                        {/* Horizontally scrollable 1-tap view tabs */}
                        <div className="no-scrollbar -mx-5 flex items-center gap-1.5 overflow-x-auto px-5 pb-0.5 sm:mx-0 sm:flex-wrap sm:px-0" role="tablist" aria-label="Action views">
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
                                            'pressable inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold',
                                            active
                                                ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                                : 'surface-tile text-muted-foreground hover:text-foreground',
                                        )}
                                    >
                                        <Icon className="size-3.5" />
                                        {tab.label}
                                        <span
                                            className={cn(
                                                'tabular-num rounded-full px-1.5 py-0.5 text-[10.5px] leading-none',
                                                active
                                                    ? 'bg-[var(--md-on-secondary-container)]/12'
                                                    : 'surface-track',
                                            )}
                                        >
                                            {tab.count}
                                        </span>
                                    </button>
                                );
                            })}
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
                                    const tones = task.subject
                                        ? harmonizeSubjectColor(task.subject.color, theme.seed, isDark, theme.harmonize)
                                        : null;

                                    return (
                                        <li key={task.id}>
                                            <SwipeableRow
                                                disabled={completed || locked}
                                                onComplete={() => handleToggleComplete(task, true)}
                                                completeLabel={`+${hub.xp.task} XP`}
                                            >
                                                <div
                                                    className={cn(
                                                        'surface-tile group flex items-start justify-between gap-3 rounded-2xl px-3.5 py-3',
                                                        completed && 'opacity-70',
                                                    )}
                                                    style={
                                                        overdue
                                                            ? {
                                                                  boxShadow: 'inset 0 0 0 1px color-mix(in srgb, var(--md-error) 55%, transparent)',
                                                                  backgroundColor: 'color-mix(in srgb, var(--md-error-container) 28%, var(--md-tile))',
                                                              }
                                                            : undefined
                                                    }
                                                >
                                                    <div className="flex min-w-0 flex-1 items-start gap-3">
                                                        <Checkbox
                                                            checked={completed}
                                                            disabled={locked}
                                                            onCheckedChange={(checked) => handleToggleComplete(task, checked === true)}
                                                            className="mt-0.5 size-5 shrink-0"
                                                            title={locked ? `Unlocks on ${formatDueDate(task.due_date)}` : undefined}
                                                            aria-label={
                                                                locked
                                                                    ? `"${task.title}" unlocks on ${formatDueDate(task.due_date)}`
                                                                    : `Mark "${task.title}" as ${completed ? 'incomplete' : 'completed'}`
                                                            }
                                                        />

                                                        <button
                                                            type="button"
                                                            onClick={() => openEditModal(task)}
                                                            className="min-w-0 flex-1 space-y-1.5 text-left focus-visible:outline-hidden"
                                                        >
                                                            <div className="flex flex-wrap items-center gap-1.5">
                                                                <span
                                                                    className={cn(
                                                                        'text-[14px] leading-snug font-medium tracking-[-0.01em]',
                                                                        completed && 'text-muted-foreground line-through',
                                                                    )}
                                                                >
                                                                    {task.title}
                                                                </span>

                                                                {locked && (
                                                                    <Badge variant="outline" className="text-muted-foreground text-[11px]">
                                                                        <Lock className="mr-1 size-3" />
                                                                        Unlocks {formatDueDate(task.due_date)}
                                                                    </Badge>
                                                                )}

                                                                {overdue && (
                                                                    <span
                                                                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold"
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

                                                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px]">
                                                                {task.subject && tones && (
                                                                    <span
                                                                        className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-semibold"
                                                                        style={{
                                                                            backgroundColor: `color-mix(in srgb, ${tones.container} 65%, transparent)`,
                                                                            color: tones.onContainer,
                                                                        }}
                                                                    >
                                                                        <span className="size-1.5 rounded-full" style={{ backgroundColor: tones.color }} />
                                                                        {task.subject.name}
                                                                    </span>
                                                                )}
                                                                {isHabit && (
                                                                    <span className="surface-track text-muted-foreground inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium">
                                                                        <Repeat className="size-2.5" />
                                                                        {RECURRENCE_LABELS[task.recurrence as Exclude<TaskRecurrence, 'none'>]}
                                                                    </span>
                                                                )}
                                                                {task.assignment && (
                                                                    <span className="surface-track text-muted-foreground inline-flex max-w-44 items-center gap-1 rounded-full px-2 py-0.5 font-medium">
                                                                        <ClipboardList className="size-2.5 shrink-0" />
                                                                        <span className="truncate">{task.assignment.title}</span>
                                                                    </span>
                                                                )}
                                                                {task.priority !== 'medium' && <PriorityBadge priority={task.priority} />}
                                                                {task.due_date && (
                                                                    <span
                                                                        className={cn(
                                                                            'inline-flex items-center gap-1',
                                                                            overdue ? 'text-destructive font-semibold' : 'text-muted-foreground',
                                                                        )}
                                                                    >
                                                                        <Calendar className="size-3" />
                                                                        {formatDueDate(task.due_date)}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </button>
                                                    </div>

                                                    <div className="flex shrink-0 items-center gap-1">
                                                        {activeView === 'inbox' && !completed && (
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                variant="secondary"
                                                                className="h-8 px-2.5 text-xs"
                                                                onClick={() => handleSchedule(task, todayYmd)}
                                                            >
                                                                <CalendarCheck2 className="size-3.5" />
                                                                <span className="hidden sm:inline">Do today</span>
                                                            </Button>
                                                        )}

                                                        {activeView === 'today' && !completed && !isHabit && (
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                variant="ghost"
                                                                className="text-muted-foreground hidden h-8 px-2.5 text-xs sm:inline-flex"
                                                                onClick={() => handleSchedule(task, null)}
                                                                title="Defer back to Inbox"
                                                            >
                                                                <Inbox className="size-3.5" />
                                                                Later
                                                            </Button>
                                                        )}

                                                        <div className="hidden items-center gap-0.5 sm:flex">
                                                            <Button
                                                                type="button"
                                                                size="icon"
                                                                variant="ghost"
                                                                className="size-8 rounded-full"
                                                                onClick={() => openEditModal(task)}
                                                                aria-label={`Edit ${task.title}`}
                                                            >
                                                                <Pencil className="size-3.5" />
                                                            </Button>
                                                            <Button
                                                                type="button"
                                                                size="icon"
                                                                variant="ghost"
                                                                className="size-8 rounded-full"
                                                                onClick={() => handleDelete(task)}
                                                                aria-label={`Delete ${task.title}`}
                                                            >
                                                                <Trash2 className="text-muted-foreground hover:text-destructive size-3.5" />
                                                            </Button>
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

                        <DialogFooter className="sm:justify-between">
                            {editingTask && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    className="text-destructive hover:bg-destructive/10 hover:text-destructive sm:mr-auto"
                                    onClick={() => {
                                        const target = editingTask;
                                        setEditingTask(null);
                                        handleDelete(target);
                                    }}
                                >
                                    <Trash2 className="mr-1.5 size-4" />
                                    Delete
                                </Button>
                            )}
                            <div className="flex flex-col-reverse gap-2 sm:flex-row">
                                <Button type="button" variant="ghost" onClick={() => setEditingTask(null)}>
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
