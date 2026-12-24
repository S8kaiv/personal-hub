import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
    BrainCircuit,
    CheckSquare,
    ClipboardList,
    FileText,
    Pencil,
    Plus,
    Timer,
    Trash2,
} from 'lucide-react';
import { type FormEventHandler, useState } from 'react';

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

    const [editingSubject, setEditingSubject] = useState<Subject | null>(null);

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
            onSuccess: () => createForm.reset('name', 'weekly_target_minutes'),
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
        router.patch(route('subjects.archive', subject.id), {}, { preserveScroll: true });
    };

    const handleDelete = (subject: Subject) => {
        if (
            !window.confirm(`Delete "${subject.name}"? Linked items will be kept without a subject. Consider archiving instead to preserve context.`)
        ) {
            return;
        }
        router.delete(route('subjects.destroy', subject.id), { preserveScroll: true });
    };

    const toggleShowArchived = () => {
        router.get(route('subjects.index'), showArchived ? {} : { show_archived: 1 }, { preserveState: true, preserveScroll: true, replace: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Subjects" />
            <div className="flex flex-1 flex-col gap-6 px-4 pt-2 pb-10 md:px-0">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                    <div>
                        <p className="eyebrow-mono text-muted-foreground">Learn</p>
                        <h1 className="mt-1 text-3xl font-bold tracking-[-0.035em] sm:text-4xl">Subjects</h1>
                        <p className="text-muted-foreground mt-1 text-sm">
                            Open any subject for its unified workspace. Subject colors harmonize automatically with your theme seed.
                        </p>
                    </div>
                    {(archivedCount > 0 || showArchived) && (
                        <Button type="button" variant="secondary" size="sm" onClick={toggleShowArchived}>
                            {showArchived ? 'Hide archived' : `Show archived (${archivedCount})`}
                        </Button>
                    )}
                </div>

                <div className="grid items-start gap-5 lg:grid-cols-12">
                    <Card className="lg:col-span-4">
                        <CardHeader>
                            <CardTitle>Add Subject</CardTitle>
                            <CardDescription>Group assignments, tasks, notes, study sessions, and drills.</CardDescription>
                        </CardHeader>
                        <CardContent>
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
                                    <Label>Color Anchor</Label>
                                    <div className="flex flex-wrap gap-2">
                                        {colorPresets.map((hex) => (
                                            <button
                                                key={hex}
                                                type="button"
                                                onClick={() => createForm.setData('color', hex)}
                                                className={cn(
                                                    'size-7 rounded-full border-2 transition-transform',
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
                                        <Label htmlFor="subject-target">Weekly Study Goal (Optional)</Label>
                                        <span className="text-muted-foreground text-xs">minutes / {summaryDays}d</span>
                                    </div>
                                    <Input
                                        id="subject-target"
                                        type="number"
                                        min={minTarget}
                                        max={maxTarget}
                                        step={15}
                                        value={createForm.data.weekly_target_minutes}
                                        onChange={(e) => createForm.setData('weekly_target_minutes', e.target.value)}
                                        placeholder="Leave blank for no weekly goal"
                                    />
                                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                                        {targetPresets.map((preset) => (
                                            <Button
                                                key={preset}
                                                type="button"
                                                size="sm"
                                                variant={Number(createForm.data.weekly_target_minutes) === preset ? 'secondary' : 'outline'}
                                                className="h-7 px-2 text-xs"
                                                onClick={() => createForm.setData('weekly_target_minutes', String(preset))}
                                            >
                                                {formatDuration(preset)}
                                            </Button>
                                        ))}
                                    </div>
                                    <InputError message={createForm.errors.weekly_target_minutes} />
                                </div>

                                <Button type="submit" disabled={createForm.processing} className="w-full">
                                    <Plus className="mr-2 size-4" />
                                    Create Subject
                                </Button>
                            </form>
                        </CardContent>
                    </Card>

                    <div className="space-y-4 lg:col-span-8">
                        {subjects.length === 0 ? (
                            <Card>
                                <CardContent className="py-10 text-center">
                                    <p className="text-muted-foreground text-sm">
                                        No active subjects yet. Create your first subject on the left to organize your workspace.
                                    </p>
                                </CardContent>
                            </Card>
                        ) : (
                            <div className="grid gap-4 sm:grid-cols-2">
                                {subjects.map((subject) => {
                                    const target = subject.weekly_target_minutes;
                                    const targetPct =
                                        target && target > 0 ? Math.min(100, Math.round((subject.weekly_study_minutes / target) * 100)) : null;
                                    const tones = harmonizeSubjectColor(subject.color, theme.seed, isDark, theme.harmonize);

                                    return (
                                        <Card
                                            key={subject.id}
                                            className={cn(
                                                'hover-lift flex flex-col justify-between overflow-hidden',
                                                subject.is_archived && 'opacity-70',
                                            )}
                                        >
                                            <CardHeader className="space-y-2 pb-3">
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="flex min-w-0 items-start gap-2.5">
                                                        <span
                                                            className="mt-1 size-3 shrink-0 rounded-full"
                                                            style={{ backgroundColor: tones.color }}
                                                            aria-hidden="true"
                                                        />
                                                        <div className="min-w-0 space-y-1">
                                                            <Link
                                                                href={route('subjects.show', subject.id)}
                                                                className="block truncate text-base font-semibold hover:underline"
                                                            >
                                                                {subject.name}
                                                            </Link>
                                                            <div className="flex flex-wrap items-center gap-1.5">
                                                            {subject.is_archived && (
                                                                <Badge variant="outline" className="text-[11px]">
                                                                    Archived
                                                                </Badge>
                                                            )}
                                                            {subject.needs_attention && (
                                                                <Badge
                                                                    variant="outline"
                                                                    className="border-rose-500/40 bg-rose-500/15 text-[11px] text-rose-700 dark:text-rose-300"
                                                                >
                                                                    <AlertTriangle className="mr-1 size-3" />
                                                                    Needs Attention
                                                                </Badge>
                                                            )}
                                                            {subject.exercise_avg_score !== null && (
                                                                <Badge
                                                                    variant="outline"
                                                                    className={cn(
                                                                        'text-[11px]',
                                                                        subject.exercise_avg_score >= weakThreshold
                                                                            ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                                                            : 'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300',
                                                                    )}
                                                                >
                                                                    <BrainCircuit className="mr-1 size-3" />
                                                                    {subject.exercise_avg_score}% mastery
                                                                </Badge>
                                                            )}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="flex shrink-0 items-center gap-0.5">
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="ghost"
                                                            className="size-7 p-0"
                                                            onClick={() => openEditModal(subject)}
                                                            aria-label={`Edit ${subject.name}`}
                                                        >
                                                            <Pencil className="size-3.5" />
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="ghost"
                                                            className="size-7 p-0"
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
                                                            size="sm"
                                                            variant="ghost"
                                                            className="size-7 p-0"
                                                            onClick={() => handleDelete(subject)}
                                                            aria-label={`Delete ${subject.name}`}
                                                        >
                                                            <Trash2 className="text-destructive size-3.5" />
                                                        </Button>
                                                    </div>
                                                </div>
                                            </CardHeader>

                                            <CardContent className="space-y-4">
                                                <div className="space-y-1.5">
                                                    <div className="flex items-center justify-between text-xs">
                                                        <span className="text-muted-foreground">Focus ({summaryDays}d)</span>
                                                        <span className="font-medium">
                                                            {formatDuration(subject.weekly_study_minutes)}
                                                            {target ? ` / ${formatDuration(target)}` : ''}
                                                        </span>
                                                    </div>
                                                    {targetPct !== null && (
                                                        <div className="surface-track h-1.5 w-full overflow-hidden rounded-full">
                                                            <div
                                                                className="h-full rounded-full transition-[width] duration-200 ease-[var(--ease-out)]"
                                                                style={{ width: `${targetPct}%`, backgroundColor: tones.color }}
                                                            />
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="text-muted-foreground grid grid-cols-2 gap-2 text-xs">
                                                    <span className="inline-flex items-center gap-1.5">
                                                        <ClipboardList className="size-3.5" />
                                                        {subject.open_assignments_count} open assignments
                                                    </span>
                                                    <span className="inline-flex items-center gap-1.5">
                                                        <CheckSquare className="size-3.5" />
                                                        {subject.open_tasks_count} open tasks
                                                    </span>
                                                    <span className="inline-flex items-center gap-1.5">
                                                        <FileText className="size-3.5" />
                                                        {subject.notes_count} notes
                                                    </span>
                                                    <span className="inline-flex items-center gap-1.5">
                                                        <Timer className="size-3.5" />
                                                        {subject.planned_sessions_count} planned blocks
                                                    </span>
                                                </div>

                                                <Button variant="secondary" size="sm" asChild className="w-full">
                                                    <Link href={route('subjects.show', subject.id)}>
                                                        Open Workspace
                                                        <ArrowRight className="ml-1.5 size-3.5" />
                                                    </Link>
                                                </Button>
                                            </CardContent>
                                        </Card>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <Dialog open={editingSubject !== null} onOpenChange={(open) => !open && setEditingSubject(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Edit Subject</DialogTitle>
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
                            <Label>Color Anchor</Label>
                            <div className="flex flex-wrap gap-2">
                                {colorPresets.map((hex) => (
                                    <button
                                        key={hex}
                                        type="button"
                                        onClick={() => editForm.setData('color', hex)}
                                        className={cn(
                                            'size-6 rounded-full border-2',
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
                            <Label htmlFor="edit-subject-target">Weekly Study Goal (Minutes, Optional)</Label>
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
                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                                {targetPresets.map((preset) => (
                                    <Button
                                        key={preset}
                                        type="button"
                                        size="sm"
                                        variant={Number(editForm.data.weekly_target_minutes) === preset ? 'secondary' : 'outline'}
                                        className="h-7 px-2 text-xs"
                                        onClick={() => editForm.setData('weekly_target_minutes', String(preset))}
                                    >
                                        {formatDuration(preset)}
                                    </Button>
                                ))}
                            </div>
                            <InputError message={editForm.errors.weekly_target_minutes} />
                        </div>

                        <DialogFooter className="gap-2 sm:gap-0">
                            <Button type="button" variant="outline" onClick={() => setEditingSubject(null)}>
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
