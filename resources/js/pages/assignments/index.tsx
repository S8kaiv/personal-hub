import InputError from '@/components/input-error';
import { DeadlineCountdown, isAssignmentDueSoon } from '@/components/productivity/deadline-countdown';
import { PriorityBadge } from '@/components/productivity/priority-badge';
import { StatusBadge } from '@/components/productivity/status-badge';
import { SubjectPill } from '@/components/productivity/subject-pill';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SearchInput } from '@/components/ui/search-input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { cn } from '@/lib/utils';
import {
    type Assignment,
    type AssignmentSubtask,
    type BreadcrumbItem,
    type Priority,
    type SharedData,
    type SubjectSummary,
    type WorkFilters,
    type WorkStatus,
} from '@/types';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { AlertTriangle, CalendarClock, CheckCircle2, Clock, ListChecks, Pencil, Plus, RotateCcw, Timer, Trash2, X } from 'lucide-react';
import { type FormEventHandler, useEffect, useRef, useState } from 'react';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Today', href: '/dashboard' },
    { title: 'Planner · Assignments', href: '/assignments' },
];

const TEXTAREA_CLASS =
    'border-input bg-background placeholder:text-muted-foreground/80 flex min-h-[84px] w-full rounded-xl border px-3.5 py-2.5 text-base transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/25 focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50 md:text-sm';

function defaultNextHourInput(): string {
    const next = new Date();
    next.setMinutes(0, 0, 0);
    next.setHours(next.getHours() + 1);
    const offsetMs = next.getTimezoneOffset() * 60_000;
    return new Date(next.getTime() - offsetMs).toISOString().slice(0, 16);
}

function toLocalDateTimeInput(iso: string | null): string {
    if (!iso) return '';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    const offsetMs = date.getTimezoneOffset() * 60_000;
    return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

function toIsoOrNull(localDateTime: string): string | null {
    if (!localDateTime) return null;
    const date = new Date(localDateTime);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function formatDueAt(iso: string | null): string {
    if (!iso) return 'No deadline';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return 'No deadline';
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function formatDuration(minutes: number): string {
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    return remainder === 0 ? `${hours}h` : `${hours}h ${remainder}m`;
}

function isOverdue(assignment: Assignment): boolean {
    if (assignment.status === 'completed' || !assignment.due_at) return false;
    const dueTime = new Date(assignment.due_at).getTime();
    return !Number.isNaN(dueTime) && dueTime < Date.now();
}

interface AssignmentsIndexProps {
    assignments: Assignment[];
    subjects: SubjectSummary[];
    filters: WorkFilters;
}

export default function AssignmentsIndex({ assignments, subjects, filters }: AssignmentsIndexProps) {
    const { hub } = usePage<SharedData>().props;
    const {
        min_estimated_minutes: minEstimated,
        max_estimated_minutes: maxEstimated,
        effort_presets: effortPresets,
        due_soon_days: dueSoonDays,
    } = hub.assignments;
    const {
        min_minutes: minSessionMinutes,
        max_minutes: maxSessionMinutes,
        default_minutes: defaultSessionMinutes,
        duration_presets: sessionPresets,
    } = hub.study_session;

    const [searchInput, setSearchInput] = useState(filters.search ?? '');
    const [editingAssignment, setEditingAssignment] = useState<Assignment | null>(null);
    const [schedulingAssignment, setSchedulingAssignment] = useState<Assignment | null>(null);
    const [stepDrafts, setStepDrafts] = useState<Record<number, string>>({});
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
        priority: 'medium' as Priority,
        due_at: '',
        estimated_minutes: '',
        description: '',
    });

    const editForm = useForm({
        title: '',
        subject_id: '',
        priority: 'medium' as Priority,
        status: 'todo' as WorkStatus,
        due_at: '',
        estimated_minutes: '',
        description: '',
    });

    const scheduleForm = useForm({
        title: '',
        subject_id: '',
        assignment_id: '',
        scheduled_at: defaultNextHourInput(),
        duration_minutes: String(defaultSessionMinutes),
        notes: '',
    });

    const applyFilters = (overrides: Partial<WorkFilters>) => {
        const next: WorkFilters = {
            status: filters.status ?? '',
            priority: filters.priority ?? '',
            subject_id: filters.subject_id ?? '',
            search: searchInput.trim(),
            ...overrides,
        };
        const query = Object.fromEntries(Object.entries(next).filter(([, value]) => value !== ''));

        router.get(route('assignments.index'), query, {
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
        router.get(route('assignments.index'), {}, { preserveState: true, preserveScroll: true, replace: true });
    };

    const hasActiveFilters = Boolean(filters.status || filters.priority || filters.subject_id || searchInput.trim());

    const handleCreate: FormEventHandler = (e) => {
        e.preventDefault();
        createForm.transform((data) => ({
            title: data.title,
            subject_id: data.subject_id === '' ? null : Number(data.subject_id),
            priority: data.priority,
            due_at: toIsoOrNull(data.due_at),
            estimated_minutes: data.estimated_minutes === '' ? null : Number(data.estimated_minutes),
            description: data.description.trim() === '' ? null : data.description.trim(),
        }));
        createForm.post(route('assignments.store'), {
            preserveScroll: true,
            onSuccess: () => createForm.reset('title', 'due_at', 'estimated_minutes', 'description'),
        });
    };

    const openEditModal = (assignment: Assignment) => {
        setEditingAssignment(assignment);
        editForm.setData({
            title: assignment.title,
            subject_id: assignment.subject_id ? String(assignment.subject_id) : '',
            priority: assignment.priority,
            status: assignment.status,
            due_at: toLocalDateTimeInput(assignment.due_at),
            estimated_minutes: assignment.estimated_minutes ? String(assignment.estimated_minutes) : '',
            description: assignment.description ?? '',
        });
        editForm.clearErrors();
    };

    const handleUpdate: FormEventHandler = (e) => {
        e.preventDefault();
        if (!editingAssignment) return;

        editForm.transform((data) => ({
            title: data.title,
            subject_id: data.subject_id === '' ? null : Number(data.subject_id),
            priority: data.priority,
            status: data.status,
            due_at: toIsoOrNull(data.due_at),
            estimated_minutes: data.estimated_minutes === '' ? null : Number(data.estimated_minutes),
            description: data.description.trim() === '' ? null : data.description.trim(),
        }));
        editForm.patch(route('assignments.update', editingAssignment.id), {
            preserveScroll: true,
            onSuccess: () => setEditingAssignment(null),
        });
    };

    const openScheduleModal = (assignment: Assignment) => {
        const covered = (assignment.completed_study_minutes ?? 0) + (assignment.planned_study_minutes ?? 0);
        const remaining = assignment.estimated_minutes ? Math.max(minSessionMinutes, assignment.estimated_minutes - covered) : defaultSessionMinutes;
        const suggestedDuration = Math.min(maxSessionMinutes, Math.max(minSessionMinutes, remaining));

        setSchedulingAssignment(assignment);
        scheduleForm.setData({
            title: `Work on: ${assignment.title}`,
            subject_id: assignment.subject_id ? String(assignment.subject_id) : '',
            assignment_id: String(assignment.id),
            scheduled_at: defaultNextHourInput(),
            duration_minutes: String(suggestedDuration),
            notes: '',
        });
        scheduleForm.clearErrors();
    };

    const handleScheduleSession: FormEventHandler = (e) => {
        e.preventDefault();
        scheduleForm.transform((data) => ({
            title: data.title.trim(),
            subject_id: data.subject_id === '' ? null : Number(data.subject_id),
            assignment_id: data.assignment_id === '' ? null : Number(data.assignment_id),
            scheduled_at: toIsoOrNull(data.scheduled_at) ?? data.scheduled_at,
            duration_minutes: Number(data.duration_minutes),
            notes: data.notes.trim() === '' ? null : data.notes.trim(),
        }));
        scheduleForm.post(route('study-sessions.store'), {
            preserveScroll: true,
            onSuccess: () => setSchedulingAssignment(null),
        });
    };

    const handleAddStep = (assignment: Assignment) => {
        const title = (stepDrafts[assignment.id] ?? '').trim();
        if (!title) return;

        router.post(
            route('tasks.store'),
            {
                title,
                subject_id: assignment.subject_id,
                assignment_id: assignment.id,
                priority: assignment.priority,
                recurrence: 'none',
            },
            {
                preserveScroll: true,
                onSuccess: () => setStepDrafts((prev) => ({ ...prev, [assignment.id]: '' })),
            },
        );
    };

    const handleToggleStep = (step: AssignmentSubtask, checked: boolean) => {
        router.patch(route('tasks.status', step.id), { status: checked ? 'completed' : 'todo' }, { preserveScroll: true });
    };

    const handleStatusChange = (assignment: Assignment, status: WorkStatus) => {
        if (assignment.status === status) return;
        router.patch(route('assignments.status', assignment.id), { status }, { preserveScroll: true });
    };

    const handleDelete = (assignment: Assignment) => {
        if (!window.confirm(`Delete assignment "${assignment.title}"? Linked steps and study sessions will stay intact.`)) return;
        router.delete(route('assignments.destroy', assignment.id), { preserveScroll: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Planner · Assignments" />
            <div className="flex flex-1 flex-col gap-6 px-4 pt-2 pb-10 md:px-0">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                    <div>
                        <p className="eyebrow-mono text-muted-foreground">Planner</p>
                        <h1 className="mt-1 text-3xl font-bold tracking-[-0.035em] sm:text-4xl">Assignments</h1>
                        <p className="text-muted-foreground mt-1 text-sm">
                            Break coursework into steps, block study time, and finish before deadlines for{' '}
                            <span
                                className="rounded-full px-2 py-0.5 text-xs font-bold"
                                style={{ backgroundColor: 'var(--md-primary-container)', color: 'var(--md-on-primary-container)' }}
                            >
                                +{hub.xp.assignment} XP
                            </span>
                        </p>
                    </div>
                    <div className="surface-track inline-flex self-start rounded-full p-1">
                        <Link
                            href={route('tasks.index')}
                            prefetch
                            className="text-muted-foreground hover:text-foreground rounded-full px-4 py-1.5 text-xs font-semibold"
                        >
                            Tasks
                        </Link>
                        <span className="bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] rounded-full px-4 py-1.5 text-xs font-semibold">
                            Assignments
                        </span>
                    </div>
                </div>

                <div className="grid items-start gap-5 lg:grid-cols-12">
                    <Card className="lg:col-span-4">
                        <CardHeader>
                            <CardTitle>New Assignment</CardTitle>
                            <CardDescription>Add a deadline, estimated effort, priority, and subject.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={handleCreate} className="space-y-4">
                                <div className="space-y-2">
                                    <Label htmlFor="assignment-title">Title</Label>
                                    <Input
                                        id="assignment-title"
                                        value={createForm.data.title}
                                        onChange={(e) => createForm.setData('title', e.target.value)}
                                        placeholder="e.g., B-Tree Indexing Project"
                                        maxLength={160}
                                        required
                                    />
                                    <InputError message={createForm.errors.title} />
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                                    <div className="space-y-2">
                                        <Label htmlFor="assignment-subject">Subject</Label>
                                        <Select
                                            value={createForm.data.subject_id || 'none'}
                                            onValueChange={(v) => createForm.setData('subject_id', v === 'none' ? '' : v)}
                                        >
                                            <SelectTrigger id="assignment-subject">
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
                                        <Label htmlFor="assignment-priority">Priority</Label>
                                        <Select value={createForm.data.priority} onValueChange={(v) => createForm.setData('priority', v as Priority)}>
                                            <SelectTrigger id="assignment-priority">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="low">Low</SelectItem>
                                                <SelectItem value="medium">Medium</SelectItem>
                                                <SelectItem value="high">High</SelectItem>
                                                <SelectItem value="urgent">Urgent</SelectItem>
                                            </SelectContent>
                                        </Select>
                                        <InputError message={createForm.errors.priority} />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="assignment-due-at">Deadline (Optional)</Label>
                                    <Input
                                        id="assignment-due-at"
                                        type="datetime-local"
                                        value={createForm.data.due_at}
                                        onChange={(e) => createForm.setData('due_at', e.target.value)}
                                    />
                                    <InputError message={createForm.errors.due_at} />
                                </div>

                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <Label htmlFor="assignment-effort">Estimated Effort (Optional)</Label>
                                        <span className="text-muted-foreground text-xs">minutes</span>
                                    </div>
                                    <Input
                                        id="assignment-effort"
                                        type="number"
                                        min={minEstimated}
                                        max={maxEstimated}
                                        step={15}
                                        value={createForm.data.estimated_minutes}
                                        onChange={(e) => createForm.setData('estimated_minutes', e.target.value)}
                                        placeholder="e.g., 180 for 3h"
                                    />
                                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                                        {effortPresets.map((preset) => (
                                            <Button
                                                key={preset}
                                                type="button"
                                                size="sm"
                                                variant={Number(createForm.data.estimated_minutes) === preset ? 'secondary' : 'outline'}
                                                className="h-7 px-2 text-xs"
                                                onClick={() => createForm.setData('estimated_minutes', String(preset))}
                                            >
                                                {formatDuration(preset)}
                                            </Button>
                                        ))}
                                    </div>
                                    <InputError message={createForm.errors.estimated_minutes} />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="assignment-description">Description (Optional)</Label>
                                    <textarea
                                        id="assignment-description"
                                        rows={3}
                                        maxLength={2000}
                                        className={TEXTAREA_CLASS}
                                        value={createForm.data.description}
                                        onChange={(e) => createForm.setData('description', e.target.value)}
                                        placeholder="Deliverables, rubric notes, or submission link..."
                                    />
                                    <InputError message={createForm.errors.description} />
                                </div>

                                <Button type="submit" disabled={createForm.processing} className="w-full">
                                    <Plus className="mr-2 size-4" />
                                    Add Assignment
                                </Button>
                            </form>
                        </CardContent>
                    </Card>

                    <Card className="lg:col-span-8">
                        <CardHeader className="space-y-4">
                            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                                <div>
                                    <CardTitle>Your Assignments ({assignments.length})</CardTitle>
                                    <CardDescription>Sorted by active status and nearest deadline first.</CardDescription>
                                </div>
                                {hasActiveFilters && (
                                    <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
                                        <X className="mr-1.5 size-3.5" />
                                        Clear filters
                                    </Button>
                                )}
                            </div>

                            <div className="space-y-2.5">
                                <SearchInput
                                    value={searchInput}
                                    onValueChange={handleSearchChange}
                                    placeholder="Search assignments…"
                                    aria-label="Search assignments"
                                />
                                <div className="grid gap-2 sm:grid-cols-3">
                                    <Select value={filters.status || 'all'} onValueChange={(v) => applyFilters({ status: v === 'all' ? '' : v })}>
                                    <SelectTrigger aria-label="Filter by status">
                                        <SelectValue placeholder="All Statuses" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Statuses</SelectItem>
                                        <SelectItem value="todo">To Do</SelectItem>
                                        <SelectItem value="in_progress">In Progress</SelectItem>
                                        <SelectItem value="completed">Completed</SelectItem>
                                    </SelectContent>
                                </Select>

                                <Select value={filters.priority || 'all'} onValueChange={(v) => applyFilters({ priority: v === 'all' ? '' : v })}>
                                    <SelectTrigger aria-label="Filter by priority">
                                        <SelectValue placeholder="All Priorities" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Priorities</SelectItem>
                                        <SelectItem value="low">Low</SelectItem>
                                        <SelectItem value="medium">Medium</SelectItem>
                                        <SelectItem value="high">High</SelectItem>
                                        <SelectItem value="urgent">Urgent</SelectItem>
                                    </SelectContent>
                                </Select>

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
                            </div>
                        </CardHeader>

                        <CardContent>
                            {assignments.length === 0 ? (
                                <p className="text-muted-foreground py-10 text-center text-sm">
                                    {hasActiveFilters
                                        ? 'No assignments match your current filters.'
                                        : `No assignments yet. Add your first assignment to start earning +${hub.xp.assignment} XP per submission!`}
                                </p>
                            ) : (
                                <ul className="space-y-4">
                                    {assignments.map((assignment) => {
                                        const overdue = isOverdue(assignment);
                                        const completed = assignment.status === 'completed';
                                        const steps = assignment.tasks ?? [];
                                        const stepsTotal = assignment.tasks_total_count ?? steps.length;
                                        const stepsDone = assignment.tasks_completed_count ?? 0;
                                        const stepsPct = stepsTotal > 0 ? Math.round((stepsDone / stepsTotal) * 100) : 0;

                                        const plannedMin = assignment.planned_study_minutes ?? 0;
                                        const loggedMin = assignment.completed_study_minutes ?? 0;
                                        const coveredMin = plannedMin + loggedMin;
                                        const estimatedMin = assignment.estimated_minutes;
                                        const coveragePct =
                                            estimatedMin && estimatedMin > 0 ? Math.min(100, Math.round((coveredMin / estimatedMin) * 100)) : null;
                                        const unscheduledRisk =
                                            !completed &&
                                            estimatedMin !== null &&
                                            estimatedMin > 0 &&
                                            coveredMin < estimatedMin &&
                                            isAssignmentDueSoon(assignment.due_at, dueSoonDays);

                                        return (
                                            <li
                                                key={assignment.id}
                                                className={cn(
                                                    'space-y-3 rounded-2xl border p-4',
                                                    completed ? 'surface-tile opacity-80' : 'bg-card',
                                                )}
                                                style={
                                                    overdue
                                                        ? {
                                                              borderColor: 'var(--md-error)',
                                                              backgroundColor: 'color-mix(in srgb, var(--md-error-container) 24%, var(--card))',
                                                          }
                                                        : undefined
                                                }
                                            >
                                                <div className="space-y-2.5">
                                                    <div className="flex items-start justify-between gap-3">
                                                        <div className="min-w-0 flex-1 space-y-1.5">
                                                            <div className="flex flex-wrap items-center gap-2">
                                                                <h3 className={cn('text-base font-semibold tracking-[-0.015em]', completed && 'text-muted-foreground line-through')}>
                                                                    {assignment.title}
                                                                </h3>
                                                                <DeadlineCountdown dueAt={assignment.due_at} completed={completed} />
                                                                {unscheduledRisk && (
                                                                    <span
                                                                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                                                                        style={{ backgroundColor: 'var(--c-warn-ctr)', color: 'var(--on-c-warn-ctr)' }}
                                                                    >
                                                                        <AlertTriangle className="size-3" />
                                                                        Unscheduled effort
                                                                    </span>
                                                                )}
                                                            </div>

                                                            {assignment.description && (
                                                                <p className="text-muted-foreground line-clamp-2 text-sm whitespace-pre-line">
                                                                    {assignment.description}
                                                                </p>
                                                            )}
                                                        </div>

                                                        <div className="flex shrink-0 items-center gap-0.5">
                                                            <Button
                                                                type="button"
                                                                size="icon"
                                                                variant="ghost"
                                                                className="size-8"
                                                                onClick={() => openEditModal(assignment)}
                                                                aria-label={`Edit ${assignment.title}`}
                                                            >
                                                                <Pencil className="size-3.5" />
                                                            </Button>
                                                            <Button
                                                                type="button"
                                                                size="icon"
                                                                variant="ghost"
                                                                className="size-8"
                                                                onClick={() => handleDelete(assignment)}
                                                                aria-label={`Delete ${assignment.title}`}
                                                            >
                                                                <Trash2 className="text-destructive size-3.5" />
                                                            </Button>
                                                        </div>
                                                    </div>

                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <SubjectPill subject={assignment.subject} />
                                                        <PriorityBadge priority={assignment.priority} />
                                                        <StatusBadge status={assignment.status} />
                                                        <span
                                                            className={cn(
                                                                'inline-flex items-center gap-1 text-xs',
                                                                overdue ? 'text-destructive font-semibold' : 'text-muted-foreground',
                                                            )}
                                                        >
                                                            <CalendarClock className="size-3.5" />
                                                            {formatDueAt(assignment.due_at)}
                                                        </span>
                                                    </div>

                                                    <div className="flex flex-wrap items-center gap-2 border-t border-border/50 pt-3">
                                                        {!completed && (
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                variant="outline"
                                                                className="h-8 px-3 text-xs"
                                                                onClick={() => openScheduleModal(assignment)}
                                                                title="Schedule a study focus block for this assignment"
                                                            >
                                                                <Timer className="size-3.5" />
                                                                Schedule block
                                                            </Button>
                                                        )}

                                                        <Select
                                                            value={assignment.status}
                                                            onValueChange={(v) => handleStatusChange(assignment, v as WorkStatus)}
                                                        >
                                                            <SelectTrigger
                                                                className="h-8 w-[132px] rounded-full text-xs"
                                                                aria-label={`Change status for ${assignment.title}`}
                                                            >
                                                                <SelectValue />
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                <SelectItem value="todo">To Do</SelectItem>
                                                                <SelectItem value="in_progress">In Progress</SelectItem>
                                                                <SelectItem value="completed">Completed</SelectItem>
                                                            </SelectContent>
                                                        </Select>

                                                        {completed ? (
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                variant="outline"
                                                                className="ml-auto h-8 px-3 text-xs"
                                                                onClick={() => handleStatusChange(assignment, 'todo')}
                                                                title="Reopen assignment"
                                                            >
                                                                <RotateCcw className="size-3.5" />
                                                                Reopen
                                                            </Button>
                                                        ) : (
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                variant="secondary"
                                                                className="ml-auto h-8 px-3.5 text-xs"
                                                                onClick={() => handleStatusChange(assignment, 'completed')}
                                                            >
                                                                <CheckCircle2 className="size-3.5" style={{ color: 'var(--c-ok)' }} />
                                                                Complete
                                                            </Button>
                                                        )}
                                                    </div>
                                                </div>

                                                {(estimatedMin !== null || coveredMin > 0) && (
                                                    <div className="bg-muted/35 space-y-1.5 rounded-md border px-3 py-2 text-xs">
                                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                                            <span className="text-muted-foreground inline-flex items-center gap-1.5 font-medium">
                                                                <Clock className="size-3.5" />
                                                                Effort Coverage
                                                            </span>
                                                            <span className="font-medium">
                                                                {formatDuration(coveredMin)}
                                                                {estimatedMin ? ` / ${formatDuration(estimatedMin)}` : ' allocated'}
                                                                <span className="text-muted-foreground ml-1.5 font-normal">
                                                                    ({formatDuration(loggedMin)} done · {formatDuration(plannedMin)} planned)
                                                                </span>
                                                            </span>
                                                        </div>
                                                        {coveragePct !== null && (
                                                            <div className="bg-secondary h-1.5 w-full overflow-hidden rounded-full">
                                                                <div
                                                                    className={cn(
                                                                        'h-full transition-all',
                                                                        unscheduledRisk ? 'bg-amber-500' : 'bg-emerald-500',
                                                                    )}
                                                                    style={{ width: `${coveragePct}%` }}
                                                                />
                                                            </div>
                                                        )}
                                                    </div>
                                                )}

                                                <div className="space-y-2 border-t pt-3">
                                                    <div className="flex items-center justify-between text-xs">
                                                        <span className="text-muted-foreground inline-flex items-center gap-1.5 font-medium">
                                                            <ListChecks className="size-3.5" />
                                                            Deliverable Steps ({stepsDone}/{stepsTotal})
                                                        </span>
                                                        {stepsTotal > 0 && <span className="text-muted-foreground">{stepsPct}%</span>}
                                                    </div>

                                                    {stepsTotal > 0 && (
                                                        <div className="bg-secondary h-1.5 w-full overflow-hidden rounded-full">
                                                            <div className="bg-primary h-full transition-all" style={{ width: `${stepsPct}%` }} />
                                                        </div>
                                                    )}

                                                    {steps.length > 0 && (
                                                        <ul className="space-y-1.5">
                                                            {steps.map((step) => {
                                                                const stepDone = step.status === 'completed';

                                                                return (
                                                                    <li key={step.id} className="flex items-center gap-2 text-sm">
                                                                        <Checkbox
                                                                            checked={stepDone}
                                                                            onCheckedChange={(checked) => handleToggleStep(step, checked === true)}
                                                                            aria-label={`Toggle step "${step.title}"`}
                                                                        />
                                                                        <span className={cn(stepDone && 'text-muted-foreground line-through')}>
                                                                            {step.title}
                                                                        </span>
                                                                    </li>
                                                                );
                                                            })}
                                                        </ul>
                                                    )}

                                                    {!completed && (
                                                        <form
                                                            onSubmit={(e) => {
                                                                e.preventDefault();
                                                                handleAddStep(assignment);
                                                            }}
                                                            className="flex items-center gap-2 pt-1"
                                                        >
                                                            <Input
                                                                value={stepDrafts[assignment.id] ?? ''}
                                                                onChange={(e) => setStepDrafts({ ...stepDrafts, [assignment.id]: e.target.value })}
                                                                placeholder="Break down a step (syncs with Tasks)..."
                                                                className="h-8 text-xs"
                                                                maxLength={160}
                                                                aria-label={`Add deliverable step for ${assignment.title}`}
                                                            />
                                                            <Button
                                                                type="submit"
                                                                size="sm"
                                                                variant="outline"
                                                                className="h-8 shrink-0 px-2.5 text-xs"
                                                                disabled={!(stepDrafts[assignment.id] ?? '').trim()}
                                                            >
                                                                <Plus className="mr-1 size-3.5" />
                                                                Add Step
                                                            </Button>
                                                        </form>
                                                    )}
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>

            <Dialog open={editingAssignment !== null} onOpenChange={(open) => !open && setEditingAssignment(null)}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Edit Assignment</DialogTitle>
                        <DialogDescription>Update assignment details, deadline, estimated effort, priority, or status.</DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleUpdate} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="edit-assignment-title">Title</Label>
                            <Input
                                id="edit-assignment-title"
                                value={editForm.data.title}
                                onChange={(e) => editForm.setData('title', e.target.value)}
                                maxLength={160}
                                required
                            />
                            <InputError message={editForm.errors.title} />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-3">
                            <div className="space-y-2">
                                <Label htmlFor="edit-assignment-subject">Subject</Label>
                                <Select
                                    value={editForm.data.subject_id || 'none'}
                                    onValueChange={(v) => editForm.setData('subject_id', v === 'none' ? '' : v)}
                                >
                                    <SelectTrigger id="edit-assignment-subject">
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
                                <Label htmlFor="edit-assignment-priority">Priority</Label>
                                <Select value={editForm.data.priority} onValueChange={(v) => editForm.setData('priority', v as Priority)}>
                                    <SelectTrigger id="edit-assignment-priority">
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

                            <div className="space-y-2">
                                <Label htmlFor="edit-assignment-status">Status</Label>
                                <Select value={editForm.data.status} onValueChange={(v) => editForm.setData('status', v as WorkStatus)}>
                                    <SelectTrigger id="edit-assignment-status">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="todo">To Do</SelectItem>
                                        <SelectItem value="in_progress">In Progress</SelectItem>
                                        <SelectItem value="completed">Completed</SelectItem>
                                    </SelectContent>
                                </Select>
                                <InputError message={editForm.errors.status} />
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="edit-assignment-due-at">Deadline (Optional)</Label>
                                <Input
                                    id="edit-assignment-due-at"
                                    type="datetime-local"
                                    value={editForm.data.due_at}
                                    onChange={(e) => editForm.setData('due_at', e.target.value)}
                                />
                                <InputError message={editForm.errors.due_at} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="edit-assignment-effort">Estimated Effort (Min)</Label>
                                <Input
                                    id="edit-assignment-effort"
                                    type="number"
                                    min={minEstimated}
                                    max={maxEstimated}
                                    step={15}
                                    value={editForm.data.estimated_minutes}
                                    onChange={(e) => editForm.setData('estimated_minutes', e.target.value)}
                                />
                                <InputError message={editForm.errors.estimated_minutes} />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="edit-assignment-description">Description (Optional)</Label>
                            <textarea
                                id="edit-assignment-description"
                                rows={3}
                                maxLength={2000}
                                className={TEXTAREA_CLASS}
                                value={editForm.data.description}
                                onChange={(e) => editForm.setData('description', e.target.value)}
                            />
                            <InputError message={editForm.errors.description} />
                        </div>

                        <DialogFooter className="gap-2 sm:gap-0">
                            <Button type="button" variant="outline" onClick={() => setEditingAssignment(null)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={editForm.processing}>
                                Save Changes
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={schedulingAssignment !== null} onOpenChange={(open) => !open && setSchedulingAssignment(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Schedule Focus Block</DialogTitle>
                        <DialogDescription>
                            Commit a concrete time block in Study Planner for <strong>{schedulingAssignment?.title}</strong>.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleScheduleSession} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="block-title">Session Title</Label>
                            <Input
                                id="block-title"
                                value={scheduleForm.data.title}
                                onChange={(e) => scheduleForm.setData('title', e.target.value)}
                                maxLength={160}
                                required
                            />
                            <InputError message={scheduleForm.errors.title} />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="block-scheduled-at">When</Label>
                                <Input
                                    id="block-scheduled-at"
                                    type="datetime-local"
                                    value={scheduleForm.data.scheduled_at}
                                    onChange={(e) => scheduleForm.setData('scheduled_at', e.target.value)}
                                    required
                                />
                                <InputError message={scheduleForm.errors.scheduled_at} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="block-duration">Duration (Min)</Label>
                                <Input
                                    id="block-duration"
                                    type="number"
                                    min={minSessionMinutes}
                                    max={maxSessionMinutes}
                                    step={5}
                                    value={scheduleForm.data.duration_minutes}
                                    onChange={(e) => scheduleForm.setData('duration_minutes', e.target.value)}
                                    required
                                />
                                <InputError message={scheduleForm.errors.duration_minutes} />
                            </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                            {sessionPresets.map((preset) => (
                                <Button
                                    key={preset}
                                    type="button"
                                    size="sm"
                                    variant={Number(scheduleForm.data.duration_minutes) === preset ? 'secondary' : 'outline'}
                                    className="h-7 px-2 text-xs"
                                    onClick={() => scheduleForm.setData('duration_minutes', String(preset))}
                                >
                                    {formatDuration(preset)}
                                </Button>
                            ))}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="block-notes">First Micro-Action (Optional)</Label>
                            <Input
                                id="block-notes"
                                value={scheduleForm.data.notes}
                                onChange={(e) => scheduleForm.setData('notes', e.target.value)}
                                placeholder="e.g., Open repo and write section 1 outline"
                                maxLength={2000}
                            />
                            <InputError message={scheduleForm.errors.notes} />
                        </div>

                        <DialogFooter className="gap-2 sm:gap-0">
                            <Button type="button" variant="outline" onClick={() => setSchedulingAssignment(null)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={scheduleForm.processing}>
                                Schedule Session
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
