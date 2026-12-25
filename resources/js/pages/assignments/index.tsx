import { CollapsibleReveal } from '@/components/gsap-motion';
import InputError from '@/components/input-error';
import { DeadlineCountdown, isAssignmentDueSoon } from '@/components/productivity/deadline-countdown';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import {
    ArrowUp,
    CalendarClock,
    Check,
    ChevronRight,
    ClipboardList,
    Clock,
    ListChecks,
    Pencil,
    Plus,
    SlidersHorizontal,
    Timer,
    Trash2,
    X,
} from 'lucide-react';
import { type FormEventHandler, useEffect, useRef, useState } from 'react';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Today', href: '/dashboard' },
    { title: 'Planner · Assignments', href: '/assignments' },
];

const TEXTAREA_CLASS =
    'border-input bg-background placeholder:text-muted-foreground/80 flex min-h-[84px] w-full rounded-xl border px-3.5 py-2.5 text-base transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/25 focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50 md:text-sm';

const STATUS_OPTIONS: { value: WorkStatus; label: string }[] = [
    { value: 'todo', label: 'To Do' },
    { value: 'in_progress', label: 'In Progress' },
    { value: 'completed', label: 'Done' },
];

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

function formatDueCompact(iso: string | null): string {
    if (!iso) return 'No deadline';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return 'No deadline';
    return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(date);
}

function formatShortCountdown(iso: string | null): string | null {
    if (!iso) return null;
    const diffMs = new Date(iso).getTime() - Date.now();
    if (Number.isNaN(diffMs)) return null;
    if (diffMs < 0) return 'Overdue';
    const hours = Math.ceil(diffMs / 3_600_000);
    if (hours < 24) return `${hours}h left`;
    const days = Math.ceil(diffMs / 86_400_000);
    return `${days}d left`;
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

function groupAssignments(assignments: Assignment[], dueSoonDays: number) {
    const groups: { key: string; label: string; items: Assignment[] }[] = [
        { key: 'overdue', label: 'Overdue', items: [] },
        { key: 'due_soon', label: 'Due soon', items: [] },
        { key: 'upcoming', label: 'Upcoming', items: [] },
        { key: 'completed', label: 'Completed', items: [] },
    ];

    for (const assignment of assignments) {
        if (assignment.status === 'completed') {
            groups[3].items.push(assignment);
        } else if (isOverdue(assignment)) {
            groups[0].items.push(assignment);
        } else if (isAssignmentDueSoon(assignment.due_at, dueSoonDays)) {
            groups[1].items.push(assignment);
        } else {
            groups[2].items.push(assignment);
        }
    }

    return groups.filter((group) => group.items.length > 0);
}

interface AssignmentsIndexProps {
    assignments: Assignment[];
    subjects: SubjectSummary[];
    filters: WorkFilters;
}

export default function AssignmentsIndex({ assignments, subjects, filters }: AssignmentsIndexProps) {
    const { hub } = usePage<SharedData>().props;
    const { theme, isDark } = useAppearance();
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
    const [filtersOpen, setFiltersOpen] = useState(Boolean(filters.priority || filters.subject_id));
    const [createModalOpen, setCreateModalOpen] = useState(false);
    const [selectedAssignmentId, setSelectedAssignmentId] = useState<number | null>(() => {
        const firstOpen = assignments.find((a) => a.status !== 'completed');
        return firstOpen?.id ?? assignments[0]?.id ?? null;
    });
    const [mobileSheetAssignmentId, setMobileSheetAssignmentId] = useState<number | null>(null);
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
        setFiltersOpen(false);
        router.get(route('assignments.index'), {}, { preserveState: true, preserveScroll: true, replace: true });
    };

    const extraFilterCount = (filters.priority ? 1 : 0) + (filters.subject_id ? 1 : 0);
    const hasActiveFilters = Boolean(filters.status || filters.priority || filters.subject_id || searchInput.trim());

    const handleCreate: FormEventHandler = (e) => {
        e.preventDefault();
        createForm.transform((data) => ({
            title: data.title.trim(),
            subject_id: data.subject_id === '' ? null : Number(data.subject_id),
            priority: data.priority,
            due_at: toIsoOrNull(data.due_at),
            estimated_minutes: data.estimated_minutes === '' ? null : Number(data.estimated_minutes),
            description: data.description.trim() === '' ? null : data.description.trim(),
        }));
        createForm.post(route('assignments.store'), {
            preserveScroll: true,
            onSuccess: () => {
                createForm.reset('title', 'due_at', 'estimated_minutes', 'description');
                setCreateModalOpen(false);
            },
        });
    };

    const openEditModal = (assignment: Assignment) => {
        setMobileSheetAssignmentId(null);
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
            title: data.title.trim(),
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

        setMobileSheetAssignmentId(null);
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
        router.delete(route('assignments.destroy', assignment.id), {
            preserveScroll: true,
            onSuccess: () => {
                if (editingAssignment?.id === assignment.id) setEditingAssignment(null);
                if (mobileSheetAssignmentId === assignment.id) setMobileSheetAssignmentId(null);
                if (selectedAssignmentId === assignment.id) setSelectedAssignmentId(null);
            },
        });
    };

    const handleSelectAssignment = (assignment: Assignment) => {
        setSelectedAssignmentId(assignment.id);
        if (typeof window !== 'undefined' && window.innerWidth < 1024) {
            setMobileSheetAssignmentId(assignment.id);
        }
    };

    const selectedAssignment =
        assignments.find((a) => a.id === selectedAssignmentId) ??
        assignments.find((a) => a.status !== 'completed') ??
        assignments[0] ??
        null;
    const mobileSheetAssignment =
        mobileSheetAssignmentId !== null ? (assignments.find((a) => a.id === mobileSheetAssignmentId) ?? null) : null;

    const groupedSections = filters.status ? [{ key: filters.status, label: '', items: assignments }] : groupAssignments(assignments, dueSoonDays);

    const renderAssignmentRow = (assignment: Assignment) => {
        const completed = assignment.status === 'completed';
        const overdue = isOverdue(assignment);
        const dueSoon = !completed && isAssignmentDueSoon(assignment.due_at, dueSoonDays);
        const isSelected = selectedAssignment?.id === assignment.id;
        const subtasks = assignment.tasks ?? [];
        const completedSteps = assignment.tasks_completed_count ?? subtasks.filter((step) => step.status === 'completed').length;
        const totalSteps = assignment.tasks_total_count ?? subtasks.length;
        const stepProgressPct = totalSteps > 0 ? Math.round((completedSteps / totalSteps) * 100) : null;
        const subjectTone = assignment.subject
            ? harmonizeSubjectColor(assignment.subject.color, theme.seed, isDark, theme.harmonize)
            : null;
        const shortCountdown = !completed ? formatShortCountdown(assignment.due_at) : null;

        return (
            <li
                key={assignment.id}
                className={cn(
                    'flex items-start gap-3 rounded-2xl p-3.5 transition-[background-color,box-shadow] duration-150 ease-[var(--ease-out)]',
                    isSelected
                        ? 'surface-tile lg:bg-[var(--md-secondary-container)]/45 lg:ring-1 lg:ring-primary/40'
                        : 'surface-tile',
                    completed && 'opacity-70',
                )}
            >
                {/* 1-tap completion circle */}
                <button
                    type="button"
                    onClick={() => handleStatusChange(assignment, completed ? 'todo' : 'completed')}
                    aria-label={completed ? `Reopen "${assignment.title}"` : `Complete "${assignment.title}"`}
                    className={cn(
                        'pressable mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition-[background-color,border-color,transform] duration-150',
                        completed ? 'border-transparent text-white' : 'border-muted-foreground/40 hover:border-primary',
                    )}
                    style={
                        completed
                            ? { backgroundColor: 'var(--c-ok)' }
                            : overdue
                              ? { borderColor: 'var(--md-error)' }
                              : assignment.priority === 'urgent'
                                ? { borderColor: 'var(--c-warn)' }
                                : undefined
                    }
                >
                    {completed && <Check className="size-3.5 stroke-[2.75]" />}
                </button>

                {/* Main row content — tap to open Inspector / Sheet */}
                <button
                    type="button"
                    onClick={() => handleSelectAssignment(assignment)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left focus-visible:outline-hidden"
                >
                    <div className="min-w-0 flex-1 space-y-1">
                        {/* Title + single subtle urgency/status cue */}
                        <div className="flex items-start justify-between gap-2">
                            <span
                                className={cn(
                                    'text-[15px] leading-snug font-semibold tracking-[-0.015em]',
                                    completed && 'text-muted-foreground line-through',
                                )}
                            >
                                {assignment.title}
                            </span>

                            {overdue ? (
                                <span
                                    className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                                    style={{
                                        backgroundColor: 'var(--md-error-container)',
                                        color: 'var(--md-on-error-container)',
                                    }}
                                >
                                    Overdue
                                </span>
                            ) : dueSoon && shortCountdown ? (
                                <span
                                    className="tabular-num shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                                    style={{
                                        backgroundColor: 'var(--c-warn-ctr)',
                                        color: 'var(--on-c-warn-ctr)',
                                    }}
                                >
                                    {shortCountdown}
                                </span>
                            ) : assignment.status === 'in_progress' ? (
                                <span
                                    className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                                    style={{
                                        backgroundColor: 'var(--md-primary-container)',
                                        color: 'var(--md-on-primary-container)',
                                    }}
                                >
                                    Active
                                </span>
                            ) : null}
                        </div>

                        {/* Single quiet dot-separated metadata line */}
                        <div className="text-muted-foreground flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
                            {assignment.subject && subjectTone && (
                                <span className="inline-flex items-center gap-1.5 font-medium text-foreground/85">
                                    <span className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: subjectTone.color }} />
                                    <span className="truncate max-w-[140px]">{assignment.subject.name}</span>
                                </span>
                            )}
                            {assignment.subject && assignment.due_at && <span className="opacity-45">·</span>}
                            {assignment.due_at && (
                                <span
                                    className="tabular-num"
                                    style={overdue ? { color: 'var(--md-error)', fontWeight: 600 } : undefined}
                                >
                                    {formatDueCompact(assignment.due_at)}
                                </span>
                            )}
                            {!completed && (assignment.priority === 'urgent' || assignment.priority === 'high') && (
                                <>
                                    <span className="opacity-45">·</span>
                                    <span
                                        className="font-semibold capitalize"
                                        style={{
                                            color: assignment.priority === 'urgent' ? 'var(--md-error)' : 'var(--c-warn)',
                                        }}
                                    >
                                        {assignment.priority}
                                    </span>
                                </>
                            )}
                        </div>

                        {/* Compact progress hairline — only shown when steps exist */}
                        {stepProgressPct !== null && (
                            <div className="flex items-center gap-2 pt-1">
                                <div className="surface-track h-1 flex-1 overflow-hidden rounded-full">
                                    <div
                                        className="bg-primary h-full rounded-full transition-[width] duration-300 ease-[var(--ease-out)]"
                                        style={{ width: `${stepProgressPct}%` }}
                                    />
                                </div>
                                <span className="text-muted-foreground tabular-num text-[11px] font-medium">
                                    {completedSteps}/{totalSteps} steps
                                </span>
                            </div>
                        )}
                    </div>

                    <ChevronRight className="text-muted-foreground/45 size-4 shrink-0" />
                </button>
            </li>
        );
    };

    const renderInspectorBody = (assignment: Assignment) => {
        const completed = assignment.status === 'completed';
        const subtasks = assignment.tasks ?? [];
        const completedSteps = subtasks.filter((step) => step.status === 'completed').length;
        const stepPct = subtasks.length > 0 ? Math.round((completedSteps / subtasks.length) * 100) : 0;
        const completedMinutes = assignment.completed_study_minutes ?? 0;
        const plannedMinutes = assignment.planned_study_minutes ?? 0;
        const coveredMinutes = completedMinutes + plannedMinutes;
        const effortPct =
            assignment.estimated_minutes && assignment.estimated_minutes > 0
                ? Math.min(100, Math.round((coveredMinutes / assignment.estimated_minutes) * 100))
                : null;
        const stepDraft = stepDrafts[assignment.id] ?? '';
        const subjectTone = assignment.subject
            ? harmonizeSubjectColor(assignment.subject.color, theme.seed, isDark, theme.harmonize)
            : null;

        return (
            <div className="space-y-5">
                {/* Header metadata + title */}
                <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                        {assignment.subject && subjectTone && (
                            <span
                                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                                style={{ backgroundColor: subjectTone.container, color: subjectTone.onContainer }}
                            >
                                <span className="size-1.5 rounded-full" style={{ backgroundColor: subjectTone.color }} />
                                {assignment.subject.name}
                            </span>
                        )}
                        <DeadlineCountdown dueAt={assignment.due_at} completed={completed} />
                        <span className="surface-tile text-muted-foreground rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize">
                            {assignment.priority} priority
                        </span>
                    </div>

                    <h2 className={cn('text-lg leading-snug font-bold tracking-[-0.02em]', completed && 'text-muted-foreground line-through')}>
                        {assignment.title}
                    </h2>

                    <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                        <span className="inline-flex items-center gap-1.5 tabular-num">
                            <CalendarClock className="size-3.5" />
                            {formatDueCompact(assignment.due_at)}
                        </span>
                        {assignment.estimated_minutes && (
                            <span className="inline-flex items-center gap-1.5 tabular-num">
                                <Clock className="size-3.5" />
                                {formatDuration(assignment.estimated_minutes)} est.
                            </span>
                        )}
                    </div>

                    {assignment.description && (
                        <p className="surface-tile text-muted-foreground rounded-2xl p-3.5 text-xs leading-relaxed whitespace-pre-line">
                            {assignment.description}
                        </p>
                    )}
                </div>

                {/* 1-tap Status Segmented Control */}
                <div className="space-y-1.5">
                    <p className="eyebrow-mono text-muted-foreground">Status</p>
                    <div className="surface-track grid grid-cols-3 gap-1 rounded-full p-1">
                        {STATUS_OPTIONS.map((opt) => {
                            const active = assignment.status === opt.value;
                            return (
                                <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => handleStatusChange(assignment, opt.value)}
                                    className={cn(
                                        'pressable rounded-full py-1.5 text-xs font-semibold',
                                        active
                                            ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                            : 'text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    {opt.label}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Study effort coverage (only when effort target is set) */}
                {effortPct !== null && assignment.estimated_minutes && (
                    <div className="surface-tile space-y-1.5 rounded-2xl p-3.5">
                        <div className="flex items-center justify-between text-xs">
                            <span className="text-muted-foreground font-medium">Focus time covered</span>
                            <span className="tabular-num font-semibold">
                                {formatDuration(coveredMinutes)} / {formatDuration(assignment.estimated_minutes)}
                            </span>
                        </div>
                        <div className="surface-track h-1.5 w-full overflow-hidden rounded-full">
                            <div
                                className="bg-primary h-full rounded-full transition-[width] duration-300 ease-[var(--ease-out)]"
                                style={{ width: `${effortPct}%` }}
                            />
                        </div>
                    </div>
                )}

                {/* Deliverable Steps Checklist */}
                <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                        <span className="eyebrow-mono text-muted-foreground inline-flex items-center gap-1.5">
                            <ListChecks className="size-3.5" />
                            Deliverable steps
                        </span>
                        {subtasks.length > 0 && (
                            <span className="surface-tile text-muted-foreground tabular-num rounded-full px-2 py-0.5 text-[11px] font-semibold">
                                {completedSteps}/{subtasks.length}
                            </span>
                        )}
                    </div>

                    {subtasks.length > 0 && (
                        <div className="space-y-2">
                            <div className="surface-track h-1 w-full overflow-hidden rounded-full">
                                <div
                                    className="bg-primary h-full rounded-full transition-[width] duration-300 ease-[var(--ease-out)]"
                                    style={{ width: `${stepPct}%` }}
                                />
                            </div>
                            <ul className="space-y-1.5">
                                {subtasks.map((step) => {
                                    const stepDone = step.status === 'completed';
                                    return (
                                        <li
                                            key={step.id}
                                            className="surface-tile flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs"
                                        >
                                            <Checkbox
                                                checked={stepDone}
                                                onCheckedChange={(checked) => handleToggleStep(step, checked === true)}
                                                aria-label={`Toggle step "${step.title}"`}
                                            />
                                            <span className={cn('min-w-0 flex-1 leading-snug', stepDone && 'text-muted-foreground line-through')}>
                                                {step.title}
                                            </span>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    )}

                    {/* Spotlight-style concise Add Step pill */}
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            handleAddStep(assignment);
                        }}
                        className="surface-track flex items-center gap-2 rounded-full py-1 pr-1 pl-3.5 transition-[box-shadow] duration-150 focus-within:ring-2 focus-within:ring-primary/25"
                    >
                        <Plus className="text-muted-foreground size-3.5 shrink-0" />
                        <input
                            type="text"
                            value={stepDraft}
                            onChange={(e) => setStepDrafts((prev) => ({ ...prev, [assignment.id]: e.target.value }))}
                            placeholder="Add a step…"
                            maxLength={160}
                            aria-label={`Add step for ${assignment.title}`}
                            className="placeholder:text-muted-foreground/75 h-8 min-w-0 flex-1 bg-transparent text-base outline-hidden sm:text-xs"
                        />
                        <button
                            type="submit"
                            disabled={!stepDraft.trim()}
                            aria-label="Add step"
                            className="bg-primary text-primary-foreground pressable flex size-7 shrink-0 items-center justify-center rounded-full transition-opacity duration-150 disabled:opacity-35"
                        >
                            <ArrowUp className="size-3.5 stroke-[2.5]" />
                        </button>
                    </form>
                </div>

                {/* Action row */}
                <div className="flex flex-wrap items-center gap-2 border-t border-border/50 pt-4">
                    <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        className="h-9 flex-1 rounded-full text-xs"
                        onClick={() => openScheduleModal(assignment)}
                    >
                        <Timer className="size-3.5" />
                        Schedule focus
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-9 rounded-full px-3.5 text-xs"
                        onClick={() => openEditModal(assignment)}
                    >
                        <Pencil className="size-3.5" />
                        Edit
                    </Button>
                    <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="text-destructive hover:text-destructive size-9 rounded-full"
                        onClick={() => handleDelete(assignment)}
                        aria-label={`Delete ${assignment.title}`}
                    >
                        <Trash2 className="size-4" />
                    </Button>
                </div>
            </div>
        );
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Planner · Assignments" />
            <div className="flex flex-1 flex-col gap-5 px-4 pt-1 pb-10 md:px-0">
                {/* Compact single-row page header */}
                <header className="flex items-end justify-between gap-3">
                    <div className="min-w-0">
                        <p className="eyebrow-mono text-muted-foreground">Planner · +{hub.xp.assignment} XP</p>
                        <h1 className="mt-0.5 truncate text-2xl leading-[1.12] font-bold tracking-[-0.03em] sm:text-[32px]">Assignments</h1>
                    </div>
                    <div className="surface-track inline-flex shrink-0 rounded-full p-1">
                        <Link
                            href={route('tasks.index')}
                            prefetch
                            className="text-muted-foreground hover:text-foreground rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150"
                        >
                            Tasks
                        </Link>
                        <span className="bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] rounded-full px-3.5 py-1.5 text-xs font-semibold">
                            Assignments
                        </span>
                    </div>
                </header>

                {/* Master-Detail Split on Desktop (7 + 5), Calm Agenda + Bottom Sheet on Mobile */}
                <div className="grid items-start gap-5 lg:grid-cols-12">
                    <Card className="min-w-0 lg:col-span-7">
                        <CardHeader className="space-y-3 pb-4">
                            <div className="flex items-center justify-between gap-2">
                                <div>
                                    <p className="eyebrow-mono text-muted-foreground">Deadlines</p>
                                    <div className="mt-0.5 flex items-center gap-2">
                                        <CardTitle className="text-[15px] font-semibold tracking-[-0.015em]">Your assignments</CardTitle>
                                        <span className="surface-tile text-muted-foreground tabular-num rounded-full px-2 py-0.5 text-[11px] leading-none font-semibold">
                                            {assignments.length}
                                        </span>
                                    </div>
                                </div>

                                <Button
                                    type="button"
                                    size="sm"
                                    className="h-8 shrink-0 rounded-full px-3.5 text-xs"
                                    onClick={() => setCreateModalOpen(true)}
                                >
                                    <Plus className="size-3.5" />
                                    New
                                </Button>
                            </div>

                            {/* Search + collapsible Filter pill */}
                            <div className="flex items-center gap-2">
                                <SearchInput
                                    value={searchInput}
                                    onValueChange={handleSearchChange}
                                    placeholder="Search assignments…"
                                    aria-label="Search assignments"
                                    className="h-9 flex-1"
                                />
                                <button
                                    type="button"
                                    onClick={() => setFiltersOpen((open) => !open)}
                                    aria-expanded={filtersOpen}
                                    className={cn(
                                        'pressable inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold',
                                        filtersOpen || extraFilterCount > 0
                                            ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                            : 'surface-tile text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    <SlidersHorizontal className="size-3.5" />
                                    Filter
                                    {extraFilterCount > 0 && (
                                        <span className="bg-primary text-primary-foreground tabular-num inline-flex size-4 items-center justify-center rounded-full text-[10px]">
                                            {extraFilterCount}
                                        </span>
                                    )}
                                </button>
                            </div>

                            {/* 1-tap Status Segmented Pills */}
                            <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
                                <div className="surface-track inline-flex shrink-0 gap-1 rounded-full p-1">
                                    {[
                                        { value: '', label: 'All' },
                                        { value: 'todo', label: 'To Do' },
                                        { value: 'in_progress', label: 'Active' },
                                        { value: 'completed', label: 'Done' },
                                    ].map((tab) => {
                                        const active = (filters.status ?? '') === tab.value;
                                        return (
                                            <button
                                                key={tab.label}
                                                type="button"
                                                onClick={() => applyFilters({ status: tab.value })}
                                                className={cn(
                                                    'pressable rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap',
                                                    active
                                                        ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                                        : 'text-muted-foreground hover:text-foreground',
                                                )}
                                            >
                                                {tab.label}
                                            </button>
                                        );
                                    })}
                                </div>

                                {hasActiveFilters && (
                                    <button
                                        type="button"
                                        onClick={clearFilters}
                                        className="pressable text-muted-foreground hover:text-foreground inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium"
                                    >
                                        <X className="size-3" />
                                        Reset
                                    </button>
                                )}
                            </div>

                            <CollapsibleReveal open={filtersOpen}>
                                <div className="grid gap-2 pt-0.5 sm:grid-cols-2">
                                    <Select value={filters.priority || 'all'} onValueChange={(v) => applyFilters({ priority: v === 'all' ? '' : v })}>
                                        <SelectTrigger aria-label="Filter by priority" className="h-9 rounded-full text-xs">
                                            <SelectValue placeholder="All priorities" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All priorities</SelectItem>
                                            <SelectItem value="low">Low</SelectItem>
                                            <SelectItem value="medium">Medium</SelectItem>
                                            <SelectItem value="high">High</SelectItem>
                                            <SelectItem value="urgent">Urgent</SelectItem>
                                        </SelectContent>
                                    </Select>

                                    <Select
                                        value={filters.subject_id || 'all'}
                                        onValueChange={(v) => applyFilters({ subject_id: v === 'all' ? '' : v })}
                                    >
                                        <SelectTrigger aria-label="Filter by subject" className="h-9 rounded-full text-xs">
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
                                </div>
                            </CollapsibleReveal>
                        </CardHeader>

                        <CardContent>
                            {assignments.length === 0 ? (
                                <div className="flex flex-col items-center gap-2.5 py-12 text-center">
                                    <span className="surface-tile flex size-11 items-center justify-center rounded-full">
                                        <ClipboardList className="text-muted-foreground size-5" />
                                    </span>
                                    <p className="text-muted-foreground max-w-xs text-sm">
                                        {hasActiveFilters
                                            ? 'No assignments match your current filter.'
                                            : `No assignments tracked yet. Add your next deadline for +${hub.xp.assignment} XP.`}
                                    </p>
                                    {!hasActiveFilters && (
                                        <Button type="button" size="sm" className="mt-1 rounded-full" onClick={() => setCreateModalOpen(true)}>
                                            <Plus className="size-3.5" />
                                            Add assignment
                                        </Button>
                                    )}
                                </div>
                            ) : (
                                <div className="space-y-5">
                                    {groupedSections.map((group) => (
                                        <section key={group.key} className="space-y-2">
                                            {group.label && (
                                                <div className="flex items-center gap-2">
                                                    <h3 className="eyebrow-mono text-muted-foreground">{group.label}</h3>
                                                    <span className="surface-tile text-muted-foreground tabular-num rounded-full px-2 py-0.5 text-[10px] leading-none font-semibold">
                                                        {group.items.length}
                                                    </span>
                                                </div>
                                            )}
                                            <ul className="space-y-2">{group.items.map(renderAssignmentRow)}</ul>
                                        </section>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Desktop Live Inspector Rail */}
                    <aside className="hidden lg:sticky lg:top-6 lg:col-span-5 lg:block">
                        <Card>
                            <CardHeader className="pb-3">
                                <p className="eyebrow-mono text-muted-foreground">Inspector</p>
                                <CardTitle className="mt-0.5 text-[15px] font-semibold tracking-[-0.015em]">
                                    {selectedAssignment ? 'Assignment details' : 'Select an assignment'}
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                {selectedAssignment ? (
                                    renderInspectorBody(selectedAssignment)
                                ) : (
                                    <p className="text-muted-foreground py-8 text-center text-sm">
                                        Pick an assignment from the list to view steps, schedule focus blocks, or update status.
                                    </p>
                                )}
                            </CardContent>
                        </Card>
                    </aside>
                </div>
            </div>

            {/* Mobile Assignment Detail Sheet */}
            <Dialog open={mobileSheetAssignment !== null} onOpenChange={(open) => !open && setMobileSheetAssignmentId(null)}>
                <DialogContent className="max-h-[85dvh] overflow-y-auto overscroll-contain sm:max-w-lg">
                    <DialogHeader className="sr-only">
                        <DialogTitle>{mobileSheetAssignment?.title ?? 'Assignment details'}</DialogTitle>
                        <DialogDescription>Inspect steps, update status, or schedule a focus session.</DialogDescription>
                    </DialogHeader>
                    {mobileSheetAssignment && renderInspectorBody(mobileSheetAssignment)}
                </DialogContent>
            </Dialog>

            {/* New Assignment Modal */}
            <Dialog open={createModalOpen} onOpenChange={setCreateModalOpen}>
                <DialogContent className="max-h-[88dvh] overflow-y-auto overscroll-contain sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>New assignment</DialogTitle>
                        <DialogDescription>Track a deadline, priority, and effort estimate. Earns +{hub.xp.assignment} XP on completion.</DialogDescription>
                    </DialogHeader>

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

                        <div className="grid gap-3 sm:grid-cols-2">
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
                            <Label htmlFor="assignment-due-at">Due date &amp; time</Label>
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
                                <Label htmlFor="assignment-estimated">Estimated effort (minutes)</Label>
                                <span className="text-muted-foreground text-xs">Optional</span>
                            </div>
                            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                                {effortPresets.map((preset) => {
                                    const active = Number(createForm.data.estimated_minutes) === preset;
                                    return (
                                        <button
                                            key={preset}
                                            type="button"
                                            onClick={() => createForm.setData('estimated_minutes', String(preset))}
                                            className={cn(
                                                'pressable shrink-0 rounded-full px-3 py-1 text-xs font-semibold tabular-num',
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
                                id="assignment-estimated"
                                type="number"
                                min={minEstimated}
                                max={maxEstimated}
                                step={15}
                                value={createForm.data.estimated_minutes}
                                onChange={(e) => createForm.setData('estimated_minutes', e.target.value)}
                                placeholder="e.g., 120"
                            />
                            <InputError message={createForm.errors.estimated_minutes} />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="assignment-description">Details (optional)</Label>
                            <textarea
                                id="assignment-description"
                                rows={3}
                                maxLength={2000}
                                className={TEXTAREA_CLASS}
                                value={createForm.data.description}
                                onChange={(e) => createForm.setData('description', e.target.value)}
                                placeholder="Deliverables, rubric notes, submission link…"
                            />
                            <InputError message={createForm.errors.description} />
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setCreateModalOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={createForm.processing}>
                                <Plus className="size-4" />
                                Add assignment
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Schedule Focus Block Modal */}
            <Dialog open={schedulingAssignment !== null} onOpenChange={(open) => !open && setSchedulingAssignment(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Schedule study block</DialogTitle>
                        <DialogDescription>
                            Link a focused session directly to{' '}
                            <span className="text-foreground font-medium">{schedulingAssignment?.title}</span>.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleScheduleSession} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="schedule-title">Focus topic</Label>
                            <Input
                                id="schedule-title"
                                value={scheduleForm.data.title}
                                onChange={(e) => scheduleForm.setData('title', e.target.value)}
                                maxLength={160}
                                required
                            />
                            <InputError message={scheduleForm.errors.title} />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="schedule-at">When</Label>
                            <Input
                                id="schedule-at"
                                type="datetime-local"
                                value={scheduleForm.data.scheduled_at}
                                onChange={(e) => scheduleForm.setData('scheduled_at', e.target.value)}
                                required
                            />
                            <InputError message={scheduleForm.errors.scheduled_at} />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="schedule-duration">Duration (minutes)</Label>
                            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                                {sessionPresets.map((preset) => {
                                    const active = Number(scheduleForm.data.duration_minutes) === preset;
                                    return (
                                        <button
                                            key={preset}
                                            type="button"
                                            onClick={() => scheduleForm.setData('duration_minutes', String(preset))}
                                            className={cn(
                                                'pressable shrink-0 rounded-full px-3 py-1 text-xs font-semibold tabular-num',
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
                                id="schedule-duration"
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

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setSchedulingAssignment(null)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={scheduleForm.processing}>
                                <Timer className="size-4" />
                                Schedule block
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Edit Assignment Modal */}
            <Dialog open={editingAssignment !== null} onOpenChange={(open) => !open && setEditingAssignment(null)}>
                <DialogContent className="max-h-[88dvh] overflow-y-auto overscroll-contain sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Edit assignment</DialogTitle>
                        <DialogDescription>Update deadline, priority, effort estimate, status, or details.</DialogDescription>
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

                        <div className="grid gap-3 sm:grid-cols-3">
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
                                        <SelectItem value="completed">Done</SelectItem>
                                    </SelectContent>
                                </Select>
                                <InputError message={editForm.errors.status} />
                            </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="edit-assignment-due-at">Due date &amp; time</Label>
                                <Input
                                    id="edit-assignment-due-at"
                                    type="datetime-local"
                                    value={editForm.data.due_at}
                                    onChange={(e) => editForm.setData('due_at', e.target.value)}
                                />
                                <InputError message={editForm.errors.due_at} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="edit-assignment-estimated">Estimated effort (minutes)</Label>
                                <Input
                                    id="edit-assignment-estimated"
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
                            <Label htmlFor="edit-assignment-description">Details (optional)</Label>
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

                        <DialogFooter className="gap-2 sm:justify-between">
                            {editingAssignment && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    className="text-destructive hover:text-destructive justify-start px-2.5 sm:mr-auto"
                                    onClick={() => handleDelete(editingAssignment)}
                                >
                                    <Trash2 className="size-4" />
                                    Delete
                                </Button>
                            )}
                            <div className="flex items-center justify-end gap-2">
                                <Button type="button" variant="outline" onClick={() => setEditingAssignment(null)}>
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
