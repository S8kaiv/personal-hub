import InputError from '@/components/input-error';
import { NoteContent } from '@/components/productivity/note-content';
import { NoteEditor } from '@/components/productivity/note-editor';
import { SubjectPill } from '@/components/productivity/subject-pill';
import { Badge } from '@/components/ui/badge';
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
import { type BreadcrumbItem, type Note, type NoteFilters, type SharedData, type SubjectSummary } from '@/types';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { BrainCircuit, Clock, Eye, LayoutTemplate, Lightbulb, Pencil, Pin, Plus, Trash2, X } from 'lucide-react';
import { type FormEventHandler, useEffect, useRef, useState } from 'react';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Today', href: '/dashboard' },
    { title: 'Notes', href: '/notes' },
];

function formatTimestamp(iso?: string): string {
    if (!iso) return 'Just now';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return 'Just now';
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function previewPlainText(content: string): string {
    return content
        .replace(/^#{1,4}\s+/gm, '')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/\*([^*]+)\*/g, '$1')
        .replace(/^[-*•]\s+/gm, '• ');
}

interface NotesIndexProps {
    notes: Note[];
    subjects: SubjectSummary[];
    filters: NoteFilters;
}

export default function NotesIndex({ notes, subjects, filters }: NotesIndexProps) {
    const { hub } = usePage<SharedData>().props;
    const { summary_max_length: summaryMax, content_max_length: contentMax, templates } = hub.notes;

    const [searchInput, setSearchInput] = useState(filters.search ?? '');
    const [viewingNote, setViewingNote] = useState<Note | null>(null);
    const [editingNote, setEditingNote] = useState<Note | null>(null);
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
        summary: '',
        subject_id: '',
        content: '',
        is_pinned: false as boolean,
    });

    const editForm = useForm({
        title: '',
        summary: '',
        subject_id: '',
        content: '',
        is_pinned: false as boolean,
    });

    const applyFilters = (overrides: Partial<NoteFilters>) => {
        const next: NoteFilters = {
            subject_id: filters.subject_id ?? '',
            pinned: filters.pinned ?? '',
            search: searchInput.trim(),
            ...overrides,
        };
        const query = Object.fromEntries(Object.entries(next).filter(([, value]) => value !== ''));

        router.get(route('notes.index'), query, {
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
        router.get(route('notes.index'), {}, { preserveState: true, preserveScroll: true, replace: true });
    };

    const hasActiveFilters = Boolean(filters.subject_id || filters.pinned || searchInput.trim());

    const applyTemplate = (templateContent: string) => {
        if (createForm.data.content.trim() !== '' && !window.confirm('Replace your current note draft with this starter layout?')) {
            return;
        }
        createForm.setData('content', templateContent);
    };

    const handleCreate: FormEventHandler = (e) => {
        e.preventDefault();
        createForm.transform((data) => ({
            title: data.title.trim(),
            summary: data.summary.trim() === '' ? null : data.summary.trim(),
            subject_id: data.subject_id === '' ? null : Number(data.subject_id),
            content: data.content,
            is_pinned: data.is_pinned,
        }));
        createForm.post(route('notes.store'), {
            preserveScroll: true,
            onSuccess: () => createForm.reset('title', 'summary', 'content', 'is_pinned'),
        });
    };

    const openEditModal = (note: Note) => {
        setViewingNote(null);
        setEditingNote(note);
        editForm.setData({
            title: note.title,
            summary: note.summary ?? '',
            subject_id: note.subject_id ? String(note.subject_id) : '',
            content: note.content,
            is_pinned: note.is_pinned,
        });
        editForm.clearErrors();
    };

    const handleUpdate: FormEventHandler = (e) => {
        e.preventDefault();
        if (!editingNote) return;

        editForm.transform((data) => ({
            title: data.title.trim(),
            summary: data.summary.trim() === '' ? null : data.summary.trim(),
            subject_id: data.subject_id === '' ? null : Number(data.subject_id),
            content: data.content,
            is_pinned: data.is_pinned,
        }));
        editForm.patch(route('notes.update', editingNote.id), {
            preserveScroll: true,
            onSuccess: () => setEditingNote(null),
        });
    };

    const handleTogglePin = (note: Note) => {
        router.patch(route('notes.pin', note.id), {}, { preserveScroll: true });
    };

    const handleQuizFromNote = (note: Note) => {
        setViewingNote(null);
        router.post(route('exercises.generate'), { note_id: note.id, count: hub.exercises.default_batch_size }, { preserveScroll: true });
    };

    const handleDelete = (note: Note) => {
        if (!window.confirm(`Delete note "${note.title}"?`)) return;
        if (viewingNote?.id === note.id) {
            setViewingNote(null);
        }
        router.delete(route('notes.destroy', note.id), { preserveScroll: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Notes" />
            <div className="flex flex-1 flex-col gap-6 px-4 pt-2 pb-10 md:px-0">
                <div>
                    <p className="eyebrow-mono text-muted-foreground">Learn</p>
                    <h1 className="mt-1 text-3xl font-bold tracking-[-0.035em] sm:text-4xl">Notes</h1>
                    <p className="text-muted-foreground mt-1 text-sm">
                        Write cleanly with visual formatting and starter layouts, highlight your key takeaway, and turn any note into a quick quiz.
                    </p>
                </div>

                <div className="grid items-start gap-5 lg:grid-cols-12">
                    <Card className="lg:col-span-5">
                        <CardHeader>
                            <CardTitle>New Note</CardTitle>
                            <CardDescription>Format headings, bullets, and bold text visually as you type.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={handleCreate} className="space-y-4">
                                <div className="space-y-2">
                                    <Label htmlFor="note-title">Title</Label>
                                    <Input
                                        id="note-title"
                                        value={createForm.data.title}
                                        onChange={(e) => createForm.setData('title', e.target.value)}
                                        placeholder="e.g., Chapter 4: Photosynthesis"
                                        maxLength={160}
                                        required
                                    />
                                    <InputError message={createForm.errors.title} />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="note-subject">Subject</Label>
                                    <Select
                                        value={createForm.data.subject_id || 'none'}
                                        onValueChange={(v) => createForm.setData('subject_id', v === 'none' ? '' : v)}
                                    >
                                        <SelectTrigger id="note-subject">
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

                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <Label htmlFor="note-summary">Key Takeaway (Optional)</Label>
                                        <span className="text-muted-foreground text-xs">
                                            {createForm.data.summary.length}/{summaryMax}
                                        </span>
                                    </div>
                                    <Input
                                        id="note-summary"
                                        value={createForm.data.summary}
                                        onChange={(e) => createForm.setData('summary', e.target.value)}
                                        placeholder="Summarize the main point in 1 sentence in your own words..."
                                        maxLength={summaryMax}
                                    />
                                    <InputError message={createForm.errors.summary} />
                                </div>

                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <Label>Starter Layouts</Label>
                                        <span className="text-muted-foreground text-[11px]">Click to fill</span>
                                    </div>
                                    <div className="flex flex-wrap gap-1.5">
                                        {templates.map((tpl) => (
                                            <Button
                                                key={tpl.id}
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                className="h-7 px-2.5 text-xs"
                                                onClick={() => applyTemplate(tpl.content)}
                                            >
                                                <LayoutTemplate className="mr-1 size-3" />
                                                {tpl.label}
                                            </Button>
                                        ))}
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <Label htmlFor="note-content">Note Details</Label>
                                        <span className="text-muted-foreground text-xs">
                                            {createForm.data.content.length}/{contentMax}
                                        </span>
                                    </div>

                                    <NoteEditor
                                        id="note-content"
                                        value={createForm.data.content}
                                        onChange={(next) => createForm.setData('content', next)}
                                        placeholder="Write your notes here, or tap a Starter Layout above..."
                                    />
                                    <InputError message={createForm.errors.content} />
                                </div>

                                <div className="flex items-center gap-2">
                                    <Checkbox
                                        id="note-is-pinned"
                                        checked={createForm.data.is_pinned}
                                        onCheckedChange={(checked) => createForm.setData('is_pinned', checked === true)}
                                    />
                                    <Label htmlFor="note-is-pinned" className="cursor-pointer text-sm font-normal">
                                        Pin this note to the top
                                    </Label>
                                </div>

                                <Button type="submit" disabled={createForm.processing || !createForm.data.content.trim()} className="w-full">
                                    <Plus className="mr-2 size-4" />
                                    Save Note
                                </Button>
                            </form>
                        </CardContent>
                    </Card>

                    <Card className="lg:col-span-7">
                        <CardHeader className="space-y-4">
                            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                                <div>
                                    <CardTitle>Your Notes ({notes.length})</CardTitle>
                                    <CardDescription>Click any note to read cleanly or tap Quiz Me to test your memory.</CardDescription>
                                </div>
                                {hasActiveFilters && (
                                    <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
                                        <X className="mr-1.5 size-3.5" />
                                        Clear filters
                                    </Button>
                                )}
                            </div>

                            <div className="grid gap-2.5 sm:grid-cols-[1.4fr_1fr_1fr]">
                                <SearchInput
                                    value={searchInput}
                                    onValueChange={handleSearchChange}
                                    placeholder="Search notes & takeaways…"
                                    aria-label="Search notes"
                                />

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

                                <Select value={filters.pinned || 'all'} onValueChange={(v) => applyFilters({ pinned: v === 'all' ? '' : v })}>
                                    <SelectTrigger aria-label="Filter by pin status">
                                        <SelectValue placeholder="All Notes" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Notes</SelectItem>
                                        <SelectItem value="1">Pinned Only</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </CardHeader>

                        <CardContent>
                            {notes.length === 0 ? (
                                <p className="text-muted-foreground py-10 text-center text-sm">
                                    {hasActiveFilters
                                        ? 'No notes match your current search or filters.'
                                        : 'No notes yet. Pick a Starter Layout on the left to write your first study note!'}
                                </p>
                            ) : (
                                <div className="grid gap-3 sm:grid-cols-2">
                                    {notes.map((note) => (
                                        <article
                                            key={note.id}
                                            className={cn(
                                                'hover-lift flex flex-col justify-between rounded-[20px] border p-4',
                                                !note.is_pinned && 'surface-tile',
                                            )}
                                            style={
                                                note.is_pinned
                                                    ? {
                                                          backgroundColor: 'var(--md-tertiary-container)',
                                                          color: 'var(--md-on-tertiary-container)',
                                                          borderColor: 'var(--md-tertiary)',
                                                      }
                                                    : undefined
                                            }
                                        >
                                            <div className="space-y-2.5">
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0 flex-1 space-y-1">
                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                            {note.is_pinned && (
                                                                <span
                                                                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                                                                    style={{
                                                                        backgroundColor: 'color-mix(in srgb, currentColor 13%, transparent)',
                                                                    }}
                                                                >
                                                                    <Pin className="size-3" />
                                                                    Pinned
                                                                </span>
                                                            )}
                                                            <SubjectPill subject={note.subject} />
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => setViewingNote(note)}
                                                            className="line-clamp-2 text-left font-semibold hover:underline"
                                                        >
                                                            {note.title}
                                                        </button>
                                                    </div>

                                                    <div className="flex shrink-0 items-center gap-0.5">
                                                        <Button
                                                            type="button"
                                                            size="icon"
                                                            variant="ghost"
                                                            className="size-8"
                                                            onClick={() => handleTogglePin(note)}
                                                            aria-label={note.is_pinned ? `Unpin ${note.title}` : `Pin ${note.title}`}
                                                            title={note.is_pinned ? 'Unpin note' : 'Pin note'}
                                                        >
                                                            <Pin
                                                                className={cn(
                                                                    'size-4',
                                                                    note.is_pinned ? 'fill-current opacity-90' : 'text-muted-foreground',
                                                                )}
                                                            />
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            size="icon"
                                                            variant="ghost"
                                                            className="size-8"
                                                            onClick={() => openEditModal(note)}
                                                            aria-label={`Edit ${note.title}`}
                                                        >
                                                            <Pencil className="size-4" />
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            size="icon"
                                                            variant="ghost"
                                                            className="size-8"
                                                            onClick={() => handleDelete(note)}
                                                            aria-label={`Delete ${note.title}`}
                                                        >
                                                            <Trash2 className="text-destructive size-4" />
                                                        </Button>
                                                    </div>
                                                </div>

                                                {note.summary && (
                                                    <div
                                                        className={cn(
                                                            'flex items-start gap-2 rounded-xl border px-3 py-2 text-xs leading-relaxed',
                                                            !note.is_pinned && 'bg-card border-border/60',
                                                        )}
                                                        style={
                                                            note.is_pinned
                                                                ? {
                                                                      backgroundColor: 'color-mix(in srgb, currentColor 8%, transparent)',
                                                                      borderColor: 'color-mix(in srgb, currentColor 18%, transparent)',
                                                                  }
                                                                : undefined
                                                        }
                                                    >
                                                        <Lightbulb className="mt-0.5 size-3.5 shrink-0 opacity-85" />
                                                        <span className="line-clamp-2">{note.summary}</span>
                                                    </div>
                                                )}

                                                <p
                                                    className={cn(
                                                        'line-clamp-3 text-xs leading-relaxed whitespace-pre-wrap',
                                                        note.is_pinned ? 'opacity-80' : 'text-muted-foreground',
                                                    )}
                                                >
                                                    {previewPlainText(note.content)}
                                                </p>
                                            </div>

                                            <div
                                                className="mt-4 flex items-center justify-between gap-2 border-t pt-2.5 text-xs"
                                                style={note.is_pinned ? { borderColor: 'color-mix(in srgb, currentColor 16%, transparent)' } : undefined}
                                            >
                                                <span className={cn('inline-flex items-center gap-1', note.is_pinned ? 'opacity-75' : 'text-muted-foreground')}>
                                                    <Clock className="size-3" />
                                                    {formatTimestamp(note.updated_at)}
                                                </span>
                                                <div className="flex items-center gap-1">
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        className="h-7 px-2.5 text-xs"
                                                        onClick={() => setViewingNote(note)}
                                                    >
                                                        <Eye className="size-3.5" />
                                                        Read
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        variant="secondary"
                                                        size="sm"
                                                        className="h-7 px-2.5 text-xs"
                                                        style={
                                                            note.is_pinned
                                                                ? {
                                                                      backgroundColor: 'color-mix(in srgb, currentColor 14%, transparent)',
                                                                      color: 'inherit',
                                                                  }
                                                                : undefined
                                                        }
                                                        onClick={() => handleQuizFromNote(note)}
                                                    >
                                                        <BrainCircuit className="size-3.5" />
                                                        Quiz Me
                                                    </Button>
                                                </div>
                                            </div>
                                        </article>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>

            <Dialog open={viewingNote !== null} onOpenChange={(open) => !open && setViewingNote(null)}>
                <DialogContent className="sm:max-w-2xl">
                    {viewingNote && (
                        <>
                            <DialogHeader>
                                <div className="flex flex-wrap items-center gap-2 pb-1">
                                    {viewingNote.is_pinned && (
                                        <Badge variant="outline" className="border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300">
                                            <Pin className="mr-1 size-3" />
                                            Pinned
                                        </Badge>
                                    )}
                                    <SubjectPill subject={viewingNote.subject} />
                                </div>
                                <DialogTitle>{viewingNote.title}</DialogTitle>
                                <DialogDescription>Last updated {formatTimestamp(viewingNote.updated_at)}</DialogDescription>
                            </DialogHeader>

                            {viewingNote.summary && (
                                <div className="bg-primary/5 border-primary/20 flex items-start gap-2.5 rounded-md border px-3.5 py-2.5 text-sm">
                                    <Lightbulb className="text-primary mt-0.5 size-4 shrink-0" />
                                    <div>
                                        <span className="font-semibold">Key Takeaway: </span>
                                        <span>{viewingNote.summary}</span>
                                    </div>
                                </div>
                            )}

                            <div className="bg-muted/25 max-h-[55vh] overflow-y-auto rounded-md border p-4">
                                <NoteContent content={viewingNote.content} />
                            </div>

                            <DialogFooter className="flex-wrap gap-2 sm:justify-between">
                                <Button type="button" variant="outline" onClick={() => openEditModal(viewingNote)}>
                                    <Pencil className="mr-1.5 size-4" />
                                    Edit Note
                                </Button>
                                <div className="flex items-center gap-2">
                                    <Button type="button" variant="secondary" onClick={() => setViewingNote(null)}>
                                        Close
                                    </Button>
                                    <Button type="button" onClick={() => handleQuizFromNote(viewingNote)}>
                                        <BrainCircuit className="mr-1.5 size-4" />
                                        Quiz Me on This Note
                                    </Button>
                                </div>
                            </DialogFooter>
                        </>
                    )}
                </DialogContent>
            </Dialog>

            <Dialog open={editingNote !== null} onOpenChange={(open) => !open && setEditingNote(null)}>
                <DialogContent className="sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Edit Note</DialogTitle>
                        <DialogDescription>Update your title, key takeaway, subject link, or formatted details.</DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleUpdate} className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-3">
                            <div className="space-y-2 sm:col-span-2">
                                <Label htmlFor="edit-note-title">Title</Label>
                                <Input
                                    id="edit-note-title"
                                    value={editForm.data.title}
                                    onChange={(e) => editForm.setData('title', e.target.value)}
                                    maxLength={160}
                                    required
                                />
                                <InputError message={editForm.errors.title} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="edit-note-subject">Subject</Label>
                                <Select
                                    value={editForm.data.subject_id || 'none'}
                                    onValueChange={(v) => editForm.setData('subject_id', v === 'none' ? '' : v)}
                                >
                                    <SelectTrigger id="edit-note-subject">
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
                        </div>

                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="edit-note-summary">Key Takeaway (Optional)</Label>
                                <span className="text-muted-foreground text-xs">
                                    {editForm.data.summary.length}/{summaryMax}
                                </span>
                            </div>
                            <Input
                                id="edit-note-summary"
                                value={editForm.data.summary}
                                onChange={(e) => editForm.setData('summary', e.target.value)}
                                placeholder="Main point in your own words..."
                                maxLength={summaryMax}
                            />
                            <InputError message={editForm.errors.summary} />
                        </div>

                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="edit-note-content">Note Details</Label>
                                <span className="text-muted-foreground text-xs">
                                    {editForm.data.content.length}/{contentMax}
                                </span>
                            </div>

                            <NoteEditor
                                key={editingNote?.id ?? 'edit'}
                                id="edit-note-content"
                                value={editForm.data.content}
                                onChange={(next) => editForm.setData('content', next)}
                                minHeightClass="min-h-[220px]"
                            />
                            <InputError message={editForm.errors.content} />
                        </div>

                        <div className="flex items-center gap-2">
                            <Checkbox
                                id="edit-note-is-pinned"
                                checked={editForm.data.is_pinned}
                                onCheckedChange={(checked) => editForm.setData('is_pinned', checked === true)}
                            />
                            <Label htmlFor="edit-note-is-pinned" className="cursor-pointer text-sm font-normal">
                                Pin this note to the top
                            </Label>
                        </div>

                        <DialogFooter className="gap-2 sm:gap-0">
                            <Button type="button" variant="outline" onClick={() => setEditingNote(null)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={editForm.processing || !editForm.data.content.trim()}>
                                Save Changes
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
