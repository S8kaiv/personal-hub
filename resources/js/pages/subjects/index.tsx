import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAppearance } from '@/hooks/use-appearance';
import AppLayout from '@/layouts/app-layout';
import { harmonizeSubjectColor } from '@/lib/material-theme';
import { cn } from '@/lib/utils';
import { type BreadcrumbItem, type SharedData, type Subject } from '@/types';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    Archive,
    ArchiveRestore,
    ArrowRight,
    BookOpen,
    BrainCircuit,
    CheckSquare,
    ChevronLeft,
    ChevronRight,
    ClipboardList,
    FileText,
    Pencil,
    Plus,
    Timer,
    Trash2,
} from 'lucide-react';
import { type FormEventHandler, useRef, useState } from 'react';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Today', href: '/dashboard' },
    { title: 'Subjects', href: '/subjects' },
];

function formatDuration(minutes: number): string {
    if (minutes < 60) {
        return `${minutes}m`;
    }
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    return remainder === 0 ? `${hours}h` : `${hours}h ${remainder}m`;
}

function pluralize(count: number, singular: string, plural = `${singular}s`): string {
    return `${count} ${count === 1 ? singular : plural}`;
}

interface SubjectsIndexProps {
    subjects: Subject[];
    archivedCount: number;
    showArchived: boolean;
    summaryDays: number;
}

export default function SubjectsIndex({ subjects, archivedCount, showArchived, summaryDays }: SubjectsIndexProps) {
    const { hub } = usePage<SharedData>().props;
    const { theme, isDark } = useAppearance();
    const colorPresets = hub.colors;
    const { min_weekly_target_minutes: minTarget, max_weekly_target_minutes: maxTarget, weekly_target_presets: targetPresets } = hub.subjects;
    const weakThreshold = hub.exercises.weak_area_threshold_pct;

    const [createModalOpen, setCreateModalOpen] = useState(false);
    const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
    const [activeSlide, setActiveSlide] = useState(0);
    const carouselRef = useRef<HTMLDivElement | null>(null);

    const createForm = useForm({
        name: '',
        color: colorPresets[0],
        weekly_target_minutes: '',
    });

    const editForm = useForm({
        name: '',
        color: colorPresets[0],
        weekly_target_minutes: '',
    });

    const handleCreate: FormEventHandler = (e) => {
        e.preventDefault();
        createForm.transform((data) => ({
            name: data.name.trim(),
            color: data.color,
            weekly_target_minutes: data.weekly_target_minutes === '' ? null : Number(data.weekly_target_minutes),
        }));
        createForm.post(route('subjects.store'), {
            preserveScroll: true,
            onSuccess: () => {
                createForm.reset('name', 'weekly_target_minutes');
                setCreateModalOpen(false);
            },
        });
    };

    const openEditModal = (subject: Subject) => {
        setEditingSubject(subject);
        editForm.setData({
            name: subject.name,
            color: subject.color,
            weekly_target_minutes: subject.weekly_target_minutes ? String(subject.weekly_target_minutes) : '',
        });
        editForm.clearErrors();
    };

    const handleUpdate: FormEventHandler = (e) => {
        e.preventDefault();
        if (!editingSubject) return;

        editForm.transform((data) => ({
            name: data.name.trim(),
            color: data.color,
            weekly_target_minutes: data.weekly_target_minutes === '' ? null : Number(data.weekly_target_minutes),
        }));
        editForm.patch(route('subjects.update', editingSubject.id), {
            preserveScroll: true,
            onSuccess: () => setEditingSubject(null),
        });
    };

    const handleToggleArchive = (subject: Subject) => {
        router.patch(
            route('subjects.archive', subject.id),
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    if (editingSubject?.id === subject.id) {
                        setEditingSubject(null);
                    }
                },
            },
        );
    };

    const handleDelete = (subject: Subject) => {
        if (
            !window.confirm(`Delete "${subject.name}"? Linked items will be kept without a subject. Consider archiving instead to preserve context.`)
        ) {
            return;
        }
        router.delete(route('subjects.destroy', subject.id), {
            preserveScroll: true,
            onSuccess: () => {
                if (editingSubject?.id === subject.id) {
                    setEditingSubject(null);
                }
            },
        });
    };

    const toggleShowArchived = () => {
        router.get(route('subjects.index'), showArchived ? {} : { show_archived: 1 }, { preserveState: true, preserveScroll: true, replace: true });
    };

    const handleCarouselScroll = () => {
        const el = carouselRef.current;
        if (!el) return;
        const slides = Array.from(el.children) as HTMLElement[];
        if (slides.length === 0) return;

        const containerCenter = el.scrollLeft + el.clientWidth / 2;
        let closestIndex = 0;
        let closestDist = Infinity;

        slides.forEach((slide, index) => {
            const slideCenter = slide.offsetLeft + slide.offsetWidth / 2;
            const dist = Math.abs(containerCenter - slideCenter);
            if (dist < closestDist) {
                closestDist = dist;
                closestIndex = index;
            }
        });

        setActiveSlide(closestIndex);
    };

    const scrollCarouselTo = (index: number) => {
        const el = carouselRef.current;
        if (!el) return;
        const target = el.children[index] as HTMLElement | undefined;
        if (!target) return;

        const left = target.offsetLeft - (el.clientWidth - target.offsetWidth) / 2;
        el.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
        setActiveSlide(index);
    };

    const stepCarousel = (delta: -1 | 1) => {
        const el = carouselRef.current;
        if (!el) return;
        const firstCard = el.children[0] as HTMLElement | undefined;
        const stepPx = (firstCard?.offsetWidth ?? 320) + 12;
        el.scrollBy({ left: delta * stepPx, behavior: 'smooth' });
    };

    const totalWeeklyMinutes = subjects.reduce((sum, s) => sum + s.weekly_study_minutes, 0);
    const totalOpenAssignments = subjects.reduce((sum, s) => sum + s.open_assignments_count, 0);
    const totalOpenTasks = subjects.reduce((sum, s) => sum + s.open_tasks_count, 0);
    const totalNotes = subjects.reduce((sum, s) => sum + s.notes_count, 0);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Subjects" />
            <div className="flex flex-1 flex-col gap-5 px-4 pt-1 pb-10 md:px-0">
                {/* Compact single-row page header */}
                <header className="flex items-end justify-between gap-3">
                    <div className="min-w-0">
                        <p className="eyebrow-mono text-muted-foreground">Learn</p>
                        <h1 className="mt-1 truncate text-2xl leading-[1.12] font-bold tracking-[-0.03em] sm:text-[32px]">Subjects</h1>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                        {(archivedCount > 0 || showArchived) && (
                            <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                className="h-9 rounded-full px-3.5 text-xs"
                                onClick={toggleShowArchived}
                            >
                                {showArchived ? 'Hide archived' : `Archived (${archivedCount})`}
                            </Button>
                        )}
                        <Button type="button" size="sm" className="h-9 rounded-full px-3.5 text-xs sm:px-4" onClick={() => setCreateModalOpen(true)}>
                            <Plus className="size-3.5" />
                            <span className="sm:hidden">New</span>
                            <span className="hidden sm:inline">Add subject</span>
                        </Button>
                    </div>
                </header>

                {subjects.length === 0 ? (
                    <Card>
                        <CardContent className="flex flex-col items-center gap-3 py-14 text-center">
                            <span className="surface-tile flex size-12 items-center justify-center rounded-full">
                                <BookOpen className="text-primary size-5" />
                            </span>
                            <div className="space-y-1">
                                <h2 className="text-base font-semibold">No subjects yet</h2>
                                <p className="text-muted-foreground max-w-sm text-xs leading-relaxed sm:text-sm">
                                    Create your first subject to group assignments, tasks, notes, study blocks, and flashcards in one workspace.
                                </p>
                            </div>
                            <Button type="button" className="mt-1 rounded-full" onClick={() => setCreateModalOpen(true)}>
                                <Plus className="size-4" />
                                Add your first subject
                            </Button>
                        </CardContent>
                    </Card>
                ) : (
                    <>
                        {/* Full-bleed horizontal snap carousel — mirrors Money's Wallets & Bank Accounts */}
                        <section aria-label="Your subjects" className="space-y-3">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-baseline gap-2">
                                    <h2 className="eyebrow-mono text-muted-foreground">Your subjects</h2>
                                    <span className="text-muted-foreground/75 tabular-num text-xs sm:hidden">
                                        {Math.min(activeSlide + 1, subjects.length + 1)}/{subjects.length + 1}
                                    </span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        size="sm"
                                        className="h-8 rounded-full px-2.5 text-xs"
                                        onClick={() => setCreateModalOpen(true)}
                                    >
                                        <Plus className="size-3.5" />
                                        Add
                                    </Button>
                                    <div className="hidden items-center gap-1 sm:inline-flex">
                                        <Button
                                            type="button"
                                            variant="secondary"
                                            size="icon"
                                            className="size-7 rounded-full"
                                            onClick={() => stepCarousel(-1)}
                                            aria-label="Scroll subjects left"
                                        >
                                            <ChevronLeft className="size-4" />
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="secondary"
                                            size="icon"
                                            className="size-7 rounded-full"
                                            onClick={() => stepCarousel(1)}
                                            aria-label="Scroll subjects right"
                                        >
                                            <ChevronRight className="size-4" />
                                        </Button>
                                    </div>
                                </div>
                            </div>

                            <div
                                ref={carouselRef}
                                onScroll={handleCarouselScroll}
                                className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-4 pb-1 sm:mx-0 sm:px-0"
                            >
                                {subjects.map((subject) => {
                                    const target = subject.weekly_target_minutes;
                                    const targetPct =
                                        target && target > 0 ? Math.min(100, Math.round((subject.weekly_study_minutes / target) * 100)) : null;
                                    const tones = harmonizeSubjectColor(subject.color, theme.seed, isDark, theme.harmonize);

                                    return (
                                        <article
                                            key={subject.id}
                                            className={cn(
                                                'relative flex min-h-[224px] w-[calc(100%-1.5rem)] shrink-0 snap-center snap-always flex-col justify-between overflow-hidden rounded-[24px] border p-5 transition-[border-color,box-shadow,transform] duration-200 ease-[var(--ease-out)] sm:w-[320px] sm:snap-start',
                                                subject.is_archived && 'opacity-75',
                                            )}
                                            style={{
                                                backgroundImage: `radial-gradient(circle at 92% 10%, color-mix(in srgb, ${tones.color} 28%, transparent) 0%, transparent 56%), linear-gradient(150deg, color-mix(in srgb, ${tones.color} 14%, var(--md-card)) 0%, var(--md-card) 72%)`,
                                                borderColor: `color-mix(in srgb, ${tones.color} 26%, var(--border))`,
                                            }}
                                        >
                                            {/* Top row: Subject badge + title + actions */}
                                            <div className="relative z-10 flex items-start justify-between gap-2">
                                                <div className="flex min-w-0 items-center gap-3">
                                                    <span
                                                        className="flex size-10 shrink-0 items-center justify-center rounded-2xl shadow-xs"
                                                        style={{ backgroundColor: tones.color, color: tones.onColor }}
                                                    >
                                                        <BookOpen className="size-5" />
                                                    </span>
                                                    <div className="min-w-0">
                                                        <Link
                                                            href={route('subjects.show', subject.id)}
                                                            className="block truncate text-[16px] leading-tight font-bold tracking-[-0.015em] hover:underline"
                                                        >
                                                            {subject.name}
                                                        </Link>
                                                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                                            {subject.is_archived ? (
                                                                <span className="eyebrow-mono text-muted-foreground">Archived</span>
                                                            ) : subject.needs_attention ? (
                                                                <span
                                                                    className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                                                                    style={{
                                                                        backgroundColor: 'var(--md-error-container)',
                                                                        color: 'var(--md-on-error-container)',
                                                                    }}
                                                                >
                                                                    <AlertTriangle className="size-2.5" />
                                                                    Needs attention
                                                                </span>
                                                            ) : subject.exercise_avg_score !== null ? (
                                                                <span
                                                                    className="tabular-num inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                                                                    style={
                                                                        subject.exercise_avg_score >= weakThreshold
                                                                            ? {
                                                                                  backgroundColor: 'var(--c-ok-ctr)',
                                                                                  color: 'var(--on-c-ok-ctr)',
                                                                              }
                                                                            : {
                                                                                  backgroundColor: 'var(--c-warn-ctr)',
                                                                                  color: 'var(--on-c-warn-ctr)',
                                                                              }
                                                                    }
                                                                >
                                                                    <BrainCircuit className="size-2.5" />
                                                                    {subject.exercise_avg_score}% recall
                                                                </span>
                                                            ) : (
                                                                <span className="eyebrow-mono text-muted-foreground">Workspace</span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="flex shrink-0 items-center gap-0.5">
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        className="size-8 rounded-full"
                                                        onClick={() => openEditModal(subject)}
                                                        aria-label={`Edit ${subject.name}`}
                                                    >
                                                        <Pencil className="size-3.5" />
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        className="hidden size-8 rounded-full sm:inline-flex"
                                                        onClick={() => handleToggleArchive(subject)}
                                                        aria-label={subject.is_archived ? `Restore ${subject.name}` : `Archive ${subject.name}`}
                                                        title={subject.is_archived ? 'Restore subject' : 'Archive subject'}
                                                    >
                                                        {subject.is_archived ? (
                                                            <ArchiveRestore className="size-3.5" />
                                                        ) : (
                                                            <Archive className="size-3.5" />
                                                        )}
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        className="hidden size-8 rounded-full sm:inline-flex"
                                                        onClick={() => handleDelete(subject)}
                                                        aria-label={`Delete ${subject.name}`}
                                                    >
                                                        <Trash2 className="text-muted-foreground hover:text-destructive size-3.5" />
                                                    </Button>
                                                </div>
                                            </div>

                                            {/* Center: Focus hero metric + progress + workload counts */}
                                            <div className="relative z-10 my-4 space-y-3">
                                                <div className="space-y-1.5">
                                                    <div className="flex items-baseline justify-between gap-2">
                                                        <span className="eyebrow-mono text-muted-foreground">Focus ({summaryDays}d)</span>
                                                        <div className="tabular-num flex items-baseline gap-1">
                                                            <span className="text-xl leading-none font-bold tracking-[-0.03em]">
                                                                {formatDuration(subject.weekly_study_minutes)}
                                                            </span>
                                                            {target && (
                                                                <span className="text-muted-foreground text-xs font-medium">
                                                                    / {formatDuration(target)}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                    {targetPct !== null && (
                                                        <div className="surface-track h-1.5 w-full overflow-hidden rounded-full">
                                                            <div
                                                                className="h-full rounded-full transition-[width] duration-300 ease-[var(--ease-out)]"
                                                                style={{ width: `${targetPct}%`, backgroundColor: tones.color }}
                                                            />
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="text-muted-foreground grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                                                    <span className="inline-flex items-center gap-1.5 tabular-num">
                                                        <ClipboardList className="size-3.5 opacity-75" />
                                                        {pluralize(subject.open_assignments_count, 'assignment')}
                                                    </span>
                                                    <span className="inline-flex items-center gap-1.5 tabular-num">
                                                        <CheckSquare className="size-3.5 opacity-75" />
                                                        {pluralize(subject.open_tasks_count, 'task')}
                                                    </span>
                                                    <span className="inline-flex items-center gap-1.5 tabular-num">
                                                        <FileText className="size-3.5 opacity-75" />
                                                        {pluralize(subject.notes_count, 'note')}
                                                    </span>
                                                    <span className="inline-flex items-center gap-1.5 tabular-num">
                                                        <Timer className="size-3.5 opacity-75" />
                                                        {pluralize(subject.planned_sessions_count, 'block')}
                                                    </span>
                                                </div>
                                            </div>

                                            {/* Bottom action bar */}
                                            <Button variant="secondary" size="sm" asChild className="relative z-10 h-9 w-full rounded-full text-xs">
                                                <Link href={route('subjects.show', subject.id)}>
                                                    Open workspace
                                                    <ArrowRight className="size-3.5" />
                                                </Link>
                                            </Button>
                                        </article>
                                    );
                                })}

                                {/* Final slide: Add another subject */}
                                <button
                                    type="button"
                                    onClick={() => setCreateModalOpen(true)}
                                    className="pressable hover:border-primary/50 hover:bg-muted/30 flex min-h-[224px] w-[calc(100%-1.5rem)] shrink-0 snap-center snap-always flex-col items-center justify-center gap-2.5 rounded-[24px] border border-dashed border-border/80 bg-card/40 p-5 text-center transition-[border-color,background-color,transform] duration-150 ease-[var(--ease-out)] sm:w-[230px] sm:snap-start"
                                >
                                    <span className="surface-tile flex size-11 items-center justify-center rounded-full">
                                        <Plus className="text-primary size-5" />
                                    </span>
                                    <div className="space-y-0.5">
                                        <p className="text-sm font-semibold">Add subject</p>
                                        <p className="text-muted-foreground text-xs">Course, topic, or project</p>
                                    </div>
                                </button>
                            </div>

                            {/* Mobile morphing pagination dots */}
                            <div className="flex items-center justify-center gap-1.5 sm:hidden" role="tablist" aria-label="Subject slides">
                                {[...subjects.map((s) => ({ key: String(s.id), label: s.name })), { key: 'add', label: 'Add subject' }].map(
                                    (dot, idx) => {
                                        const active = activeSlide === idx;
                                        return (
                                            <button
                                                key={dot.key}
                                                type="button"
                                                role="tab"
                                                aria-selected={active}
                                                aria-label={`Show ${dot.label}`}
                                                onClick={() => scrollCarouselTo(idx)}
                                                className={cn(
                                                    'h-1.5 rounded-full transition-[width,background-color] duration-200 ease-[var(--ease-out)]',
                                                    active ? 'bg-primary w-5' : 'bg-muted-foreground/30 w-1.5',
                                                )}
                                            />
                                        );
                                    },
                                )}
                            </div>
                        </section>

                        {/* Compact semester overview bar */}
                        <Card className="overflow-hidden">
                            <div className="grid grid-cols-2 divide-border/60 sm:grid-cols-4 sm:divide-x">
                                <div className="border-b border-r border-border/60 p-4 sm:border-b-0 sm:border-r-0">
                                    <p className="eyebrow-mono text-muted-foreground">Focus ({summaryDays}d)</p>
                                    <p className="tabular-num mt-1 text-lg font-bold tracking-[-0.02em]">{formatDuration(totalWeeklyMinutes)}</p>
                                </div>
                                <div className="border-b border-border/60 p-4 sm:border-b-0">
                                    <p className="eyebrow-mono text-muted-foreground">Assignments</p>
                                    <p className="tabular-num mt-1 text-lg font-bold tracking-[-0.02em]">{totalOpenAssignments} open</p>
                                </div>
                                <div className="border-r border-border/60 p-4 sm:border-r-0">
                                    <p className="eyebrow-mono text-muted-foreground">Tasks</p>
                                    <p className="tabular-num mt-1 text-lg font-bold tracking-[-0.02em]">{totalOpenTasks} open</p>
                                </div>
                                <div className="p-4">
                                    <p className="eyebrow-mono text-muted-foreground">Library</p>
                                    <p className="tabular-num mt-1 text-lg font-bold tracking-[-0.02em]">{pluralize(totalNotes, 'note')}</p>
                                </div>
                            </div>
                        </Card>
                    </>
                )}
            </div>

            {/* Add Subject Modal */}
            <Dialog open={createModalOpen} onOpenChange={setCreateModalOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Add subject</DialogTitle>
                        <DialogDescription>Group coursework, notes, focus blocks, and flashcards under one subject.</DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleCreate} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="subject-name">Name</Label>
                            <Input
                                id="subject-name"
                                value={createForm.data.name}
                                onChange={(e) => createForm.setData('name', e.target.value)}
                                placeholder="e.g., Data Structures"
                                maxLength={80}
                                required
                            />
                            <InputError message={createForm.errors.name} />
                        </div>

                        <div className="space-y-2">
                            <Label>Color anchor</Label>
                            <div className="flex flex-wrap gap-2">
                                {colorPresets.map((hex) => (
                                    <button
                                        key={hex}
                                        type="button"
                                        onClick={() => createForm.setData('color', hex)}
                                        className={cn(
                                            'pressable size-7 rounded-full border-2 transition-transform',
                                            createForm.data.color === hex
                                                ? 'border-foreground scale-110'
                                                : 'border-transparent opacity-80 hover:opacity-100',
                                        )}
                                        style={{ backgroundColor: hex }}
                                        aria-label={`Select color ${hex}`}
                                    />
                                ))}
                            </div>
                            <InputError message={createForm.errors.color} />
                        </div>

                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="subject-target">Weekly study goal</Label>
                                <span className="text-muted-foreground text-xs">min / {summaryDays}d</span>
                            </div>
                            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                                {targetPresets.map((preset) => {
                                    const active = Number(createForm.data.weekly_target_minutes) === preset;
                                    return (
                                        <button
                                            key={preset}
                                            type="button"
                                            onClick={() => createForm.setData('weekly_target_minutes', String(preset))}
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
                                id="subject-target"
                                type="number"
                                min={minTarget}
                                max={maxTarget}
                                step={15}
                                value={createForm.data.weekly_target_minutes}
                                onChange={(e) => createForm.setData('weekly_target_minutes', e.target.value)}
                                placeholder="Optional"
                            />
                            <InputError message={createForm.errors.weekly_target_minutes} />
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setCreateModalOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={createForm.processing}>
                                <Plus className="size-4" />
                                Create subject
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Edit Subject Modal */}
            <Dialog open={editingSubject !== null} onOpenChange={(open) => !open && setEditingSubject(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Edit subject</DialogTitle>
                        <DialogDescription>Update subject name, color anchor, or weekly study target.</DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleUpdate} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="edit-subject-name">Name</Label>
                            <Input
                                id="edit-subject-name"
                                value={editForm.data.name}
                                onChange={(e) => editForm.setData('name', e.target.value)}
                                maxLength={80}
                                required
                            />
                            <InputError message={editForm.errors.name} />
                        </div>

                        <div className="space-y-2">
                            <Label>Color anchor</Label>
                            <div className="flex flex-wrap gap-2">
                                {colorPresets.map((hex) => (
                                    <button
                                        key={hex}
                                        type="button"
                                        onClick={() => editForm.setData('color', hex)}
                                        className={cn(
                                            'pressable size-7 rounded-full border-2 transition-transform',
                                            editForm.data.color === hex ? 'border-foreground scale-110' : 'border-transparent opacity-80',
                                        )}
                                        style={{ backgroundColor: hex }}
                                        aria-label={`Edit color ${hex}`}
                                    />
                                ))}
                            </div>
                            <InputError message={editForm.errors.color} />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="edit-subject-target">Weekly study goal (minutes, optional)</Label>
                            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                                {targetPresets.map((preset) => {
                                    const active = Number(editForm.data.weekly_target_minutes) === preset;
                                    return (
                                        <button
                                            key={preset}
                                            type="button"
                                            onClick={() => editForm.setData('weekly_target_minutes', String(preset))}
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
                                id="edit-subject-target"
                                type="number"
                                min={minTarget}
                                max={maxTarget}
                                step={15}
                                value={editForm.data.weekly_target_minutes}
                                onChange={(e) => editForm.setData('weekly_target_minutes', e.target.value)}
                                placeholder="Leave blank for no weekly goal"
                            />
                            <InputError message={editForm.errors.weekly_target_minutes} />
                        </div>

                        <DialogFooter className="gap-2 sm:justify-between">
                            {editingSubject && (
                                <div className="flex items-center gap-1 sm:mr-auto">
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="px-2.5 text-xs"
                                        onClick={() => handleToggleArchive(editingSubject)}
                                    >
                                        {editingSubject.is_archived ? (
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
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="text-destructive hover:text-destructive px-2.5 text-xs"
                                        onClick={() => handleDelete(editingSubject)}
                                    >
                                        <Trash2 className="size-3.5" />
                                        Delete
                                    </Button>
                                </div>
                            )}
                            <div className="flex items-center justify-end gap-2">
                                <Button type="button" variant="outline" onClick={() => setEditingSubject(null)}>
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
