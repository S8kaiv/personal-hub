import InputError from '@/components/input-error';
import { NoteContent } from '@/components/productivity/note-content';
import { NoteEditor } from '@/components/productivity/note-editor';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
import { type BreadcrumbItem, type Note, type NoteFilters, type SharedData, type SubjectSummary } from '@/types';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { BrainCircuit, FileText, LayoutTemplate, Lightbulb, Pencil, Pin, Plus, Trash2, X } from 'lucide-react';
import { type FormEventHandler, useEffect, useRef, useState } from 'react';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Today', href: '/dashboard' },
    { title: 'Notes', href: '/notes' },
];

function formatCompactDate(iso?: string): string {
    if (!iso) return 'Just now';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return 'Just now';
    const now = new Date();
    const sameDay =
        date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate();
    if (sameDay) {
        return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(date);
    }
    return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(date);
}

function formatFullTimestamp(iso?: string): string {
    if (!iso) return 'Just now';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return 'Just now';
    return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(date);
}

function previewPlainText(content: string): string {
    return content
        .replace(/^#{1,4}\s+/gm, '')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/\*([^*]+)\*/g, '$1')
        .replace(/^[-*•]\s+/gm, '• ')
        .replace(/\n{2,}/g, ' · ')
        .replace(/\n/g, ' ')
        .trim();
}

interface NotesIndexProps {
    notes: Note[];
    subjects: SubjectSummary[];
    filters: NoteFilters;
}

export default function NotesIndex({ notes, subjects, filters }: NotesIndexProps) {
    const { hub } = usePage<SharedData>().props;
    const { theme, isDark } = useAppearance();
    const { summary_max_length: summaryMax, content_max_length: contentMax, templates } = hub.notes;

    const [searchInput, setSearchInput] = useState(filters.search ?? '');
    const [createModalOpen, setCreateModalOpen] = useState(false);
    const [selectedNoteId, setSelectedNoteId] = useState<number | null>(() => notes[0]?.id ?? null);
    const [mobileViewingNoteId, setMobileViewingNoteId] = useState<number | null>(null);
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
        subject_id: filters.subject_id ?? '',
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

    const openCreateModal = () => {
        createForm.setData({
            ...createForm.data,
            subject_id: createForm.data.subject_id || (filters.subject_id ?? ''),
        });
        setCreateModalOpen(true);
    };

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
            onSuccess: () => {
                createForm.reset('title', 'summary', 'content', 'is_pinned');
                setCreateModalOpen(false);
            },
        });
    };

    const openEditModal = (note: Note) => {
        setMobileViewingNoteId(null);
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
        setMobileViewingNoteId(null);
        router.post(route('exercises.generate'), { note_id: note.id, count: hub.exercises.default_batch_size }, { preserveScroll: true });
    };

    const handleDelete = (note: Note) => {
        if (!window.confirm(`Delete note "${note.title}"?`)) return;
        router.delete(route('notes.destroy', note.id), {
            preserveScroll: true,
            onSuccess: () => {
                if (mobileViewingNoteId === note.id) setMobileViewingNoteId(null);
                if (editingNote?.id === note.id) setEditingNote(null);
                if (selectedNoteId === note.id) setSelectedNoteId(null);
            },
        });
    };

    const handleSelectNote = (note: Note) => {
        setSelectedNoteId(note.id);
        if (typeof window !== 'undefined' && window.innerWidth < 1024) {
            setMobileViewingNoteId(note.id);
        }
    };

    const selectedNote = notes.find((n) => n.id === selectedNoteId) ?? notes[0] ?? null;
    const mobileViewingNote = mobileViewingNoteId !== null ? (notes.find((n) => n.id === mobileViewingNoteId) ?? null) : null;

    const pinnedNotes = notes.filter((n) => n.is_pinned);
    const otherNotes = notes.filter((n) => !n.is_pinned);
    const noteGroups = filters.pinned === '1'
        ? [{ key: 'pinned', label: 'Pinned', items: notes }]
        : [
              ...(pinnedNotes.length > 0 ? [{ key: 'pinned', label: 'Pinned', items: pinnedNotes }] : []),
              ...(otherNotes.length > 0 ? [{ key: 'notes', label: pinnedNotes.length > 0 ? 'Notes' : '', items: otherNotes }] : []),
          ];

    const renderNoteItem = (note: Note) => {
        const isSelected = selectedNote?.id === note.id;
        const tone = note.subject ? harmonizeSubjectColor(note.subject.color, theme.seed, isDark, theme.harmonize) : null;
        const snippet = previewPlainText(note.content);

        return (
            <li key={note.id}>
                <button
                    type="button"
                    onClick={() => handleSelectNote(note)}
                    className={cn(
                        'pressable relative flex w-full flex-col gap-1.5 rounded-[20px] border p-4 text-left transition-[background-color,border-color,box-shadow] duration-150 ease-[var(--ease-out)]',
                        isSelected
                            ? 'bg-card border-border/70 lg:border-primary/45 lg:bg-[var(--md-secondary-container)]/35'
                            : 'bg-card border-border/60 hover:border-border',
                    )}
                >
                    {/* Quiet top metadata line: subject dot + name on left, date + subtle pin on right */}
                    <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex min-w-0 items-center gap-1.5">
                            {note.subject && tone ? (
                                <>
                                    <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: tone.color }} />
                                    <span className="text-muted-foreground truncate font-medium">{note.subject.name}</span>
                                </>
                            ) : (
                                <span className="text-muted-foreground/75 font-medium">General</span>
                            )}
                        </div>
                        <div className="text-muted-foreground/80 flex shrink-0 items-center gap-1.5 tabular-num text-[11px]">
                            {note.is_pinned && <Pin className="text-primary size-3 fill-current" aria-label="Pinned" />}
                            <span>{formatCompactDate(note.updated_at)}</span>
                        </div>
                    </div>

                    {/* Crisp editorial title */}
                    <h3 className="line-clamp-1 text-[15px] leading-snug font-semibold tracking-[-0.015em]">{note.title}</h3>

                    {/* Key takeaway or clean 2-line preview */}
                    {note.summary ? (
                        <p className="text-foreground/80 line-clamp-2 text-xs leading-relaxed">{note.summary}</p>
                    ) : (
                        <p className="text-muted-foreground line-clamp-2 text-xs leading-relaxed">{snippet}</p>
                    )}
                </button>
            </li>
        );
    };

    const renderReaderContent = (note: Note, inModal = false) => {
        const tone = note.subject ? harmonizeSubjectColor(note.subject.color, theme.seed, isDark, theme.harmonize) : null;

        return (
            <div className="flex h-full flex-col gap-5">
                {/* Metadata & quick action toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border/50 pb-4">
                    <div className="flex flex-wrap items-center gap-1.5">
                        {note.subject && tone && (
                            <span
                                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                                style={{ backgroundColor: tone.container, color: tone.onContainer }}
                            >
                                <span className="size-1.5 rounded-full" style={{ backgroundColor: tone.color }} />
                                {note.subject.name}
                            </span>
                        )}
                        <span className="text-muted-foreground tabular-num text-xs">Updated {formatFullTimestamp(note.updated_at)}</span>
                    </div>

                    <div className="flex items-center gap-1">
                        <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="size-8 rounded-full"
                            onClick={() => handleTogglePin(note)}
                            aria-label={note.is_pinned ? 'Unpin note' : 'Pin note'}
                            title={note.is_pinned ? 'Unpin' : 'Pin'}
                        >
                            <Pin className={cn('size-4', note.is_pinned ? 'text-primary fill-current' : 'text-muted-foreground')} />
                        </Button>
                        <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="size-8 rounded-full"
                            onClick={() => openEditModal(note)}
                            aria-label="Edit note"
                            title="Edit"
                        >
                            <Pencil className="size-4" />
                        </Button>
                        <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="text-destructive hover:text-destructive size-8 rounded-full"
                            onClick={() => handleDelete(note)}
                            aria-label="Delete note"
                            title="Delete"
                        >
                            <Trash2 className="size-4" />
                        </Button>
                    </div>
                </div>

                {/* Editorial document body */}
                <div className={cn('space-y-4', inModal ? 'max-h-[52dvh] overflow-y-auto overscroll-contain pr-1' : 'flex-1')}>
                    <h2 className="text-xl leading-snug font-bold tracking-[-0.025em] sm:text-2xl">{note.title}</h2>

                    {note.summary && (
                        <div className="surface-tile flex items-start gap-2.5 rounded-2xl border-l-2 border-primary px-4 py-3 text-xs leading-relaxed sm:text-sm">
                            <Lightbulb className="text-primary mt-0.5 size-4 shrink-0" />
                            <div>
                                <span className="eyebrow-mono text-muted-foreground block text-[10px]">Key takeaway</span>
                                <p className="mt-0.5 font-medium">{note.summary}</p>
                            </div>
                        </div>
                    )}

                    <div className="pt-1">
                        <NoteContent content={note.content} />
                    </div>
                </div>

                {/* Bottom Study Action Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-4">
                    <Button type="button" variant="outline" size="sm" className="h-9 rounded-full px-4 text-xs" onClick={() => openEditModal(note)}>
                        <Pencil className="size-3.5" />
                        Edit note
                    </Button>
                    <Button type="button" size="sm" className="h-9 rounded-full px-4 text-xs" onClick={() => handleQuizFromNote(note)}>
                        <BrainCircuit className="size-3.5" />
                        Quiz me on this note
                    </Button>
                </div>
            </div>
        );
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Notes" />
            <div className="flex flex-1 flex-col gap-5 px-4 pt-1 pb-10 md:px-0">
                {/* 1. Compact single-row page header */}
                <header className="flex items-end justify-between gap-3">
                    <div className="min-w-0">
                        <p className="eyebrow-mono text-muted-foreground">Learn</p>
                        <h1 className="mt-0.5 truncate text-2xl leading-[1.12] font-bold tracking-[-0.03em] sm:text-[32px]">Notes</h1>
                    </div>
                    <Button type="button" size="sm" className="h-9 shrink-0 rounded-full px-4 text-xs" onClick={openCreateModal}>
                        <Plus className="size-3.5" />
                        New note
                    </Button>
                </header>

                {/* 2. Directly-on-canvas Search + Folder Chips (no outer card wrapper!) */}
                <div className="space-y-3">
                    <SearchInput
                        value={searchInput}
                        onValueChange={handleSearchChange}
                        placeholder="Search notes & takeaways…"
                        aria-label="Search notes"
                        className="h-10"
                    />

                    <div className="no-scrollbar -mx-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-0.5 md:mx-0 md:px-0">
                        <button
                            type="button"
                            onClick={() => applyFilters({ subject_id: '', pinned: '' })}
                            className={cn(
                                'pressable shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold',
                                !filters.subject_id && !filters.pinned
                                    ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                    : 'surface-tile text-muted-foreground hover:text-foreground',
                            )}
                        >
                            All
                        </button>

                        <button
                            type="button"
                            onClick={() => applyFilters({ pinned: filters.pinned === '1' ? '' : '1' })}
                            className={cn(
                                'pressable inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold',
                                filters.pinned === '1'
                                    ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                    : 'surface-tile text-muted-foreground hover:text-foreground',
                            )}
                        >
                            <Pin className="size-3" />
                            Pinned
                        </button>

                        {subjects.map((subject) => {
                            const active = filters.subject_id === String(subject.id);
                            const tone = harmonizeSubjectColor(subject.color, theme.seed, isDark, theme.harmonize);
                            return (
                                <button
                                    key={subject.id}
                                    type="button"
                                    onClick={() => applyFilters({ subject_id: active ? '' : String(subject.id) })}
                                    className={cn(
                                        'pressable inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold',
                                        active
                                            ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                            : 'surface-tile text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: tone.color }} />
                                    {subject.name}
                                </button>
                            );
                        })}

                        {hasActiveFilters && (
                            <button
                                type="button"
                                onClick={clearFilters}
                                className="pressable text-muted-foreground hover:text-foreground inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium"
                            >
                                <X className="size-3" />
                                Clear
                            </button>
                        )}
                    </div>
                </div>

                {/* 3. Main Content: Grouped Note List (Mobile) / Apple Notes 2-Pane Split Reader (Desktop) */}
                {notes.length === 0 ? (
                    <Card>
                        <CardContent className="flex flex-col items-center gap-3 py-14 text-center">
                            <span className="surface-tile flex size-12 items-center justify-center rounded-full">
                                <FileText className="text-primary size-5" />
                            </span>
                            <div className="space-y-1">
                                <h2 className="text-base font-semibold">
                                    {hasActiveFilters ? 'No matching notes' : 'Your library is empty'}
                                </h2>
                                <p className="text-muted-foreground max-w-sm text-xs leading-relaxed sm:text-sm">
                                    {hasActiveFilters
                                        ? 'Try clearing your search or switching subject folders.'
                                        : 'Write clean study notes with starter layouts and turn any note into recall flashcards.'}
                                </p>
                            </div>
                            {hasActiveFilters ? (
                                <Button type="button" variant="secondary" className="mt-1 rounded-full" onClick={clearFilters}>
                                    Clear filters
                                </Button>
                            ) : (
                                <Button type="button" className="mt-1 rounded-full" onClick={openCreateModal}>
                                    <Plus className="size-4" />
                                    Write your first note
                                </Button>
                            )}
                        </CardContent>
                    </Card>
                ) : (
                    <div className="grid items-start gap-5 lg:grid-cols-12">
                        {/* Left Note List (full width on mobile, 4-col rail on desktop) */}
                        <div className="space-y-5 lg:col-span-5">
                            {noteGroups.map((group) => (
                                <section key={group.key} className="space-y-2.5">
                                    {group.label && (
                                        <div className="flex items-center gap-2 px-1">
                                            <h2 className="eyebrow-mono text-muted-foreground">{group.label}</h2>
                                            <span className="text-muted-foreground/70 tabular-num text-[11px] font-semibold">
                                                {group.items.length}
                                            </span>
                                        </div>
                                    )}
                                    <ul className="space-y-2.5">{group.items.map(renderNoteItem)}</ul>
                                </section>
                            ))}
                        </div>

                        {/* Desktop Live Reader Pane */}
                        <aside className="hidden lg:sticky lg:top-6 lg:col-span-7 lg:block">
                            <Card className="min-h-[460px]">
                                <CardContent className="p-6">
                                    {selectedNote ? (
                                        renderReaderContent(selectedNote, false)
                                    ) : (
                                        <p className="text-muted-foreground py-16 text-center text-sm">Select a note to read it here.</p>
                                    )}
                                </CardContent>
                            </Card>
                        </aside>
                    </div>
                )}
            </div>

            {/* Mobile Distraction-Free Reader Sheet */}
            <Dialog open={mobileViewingNote !== null} onOpenChange={(open) => !open && setMobileViewingNoteId(null)}>
                <DialogContent className="max-h-[88dvh] sm:max-w-2xl">
                    <DialogHeader className="sr-only">
                        <DialogTitle>{mobileViewingNote?.title ?? 'Note'}</DialogTitle>
                        <DialogDescription>Read, pin, edit, or quiz yourself on this note.</DialogDescription>
                    </DialogHeader>
                    {mobileViewingNote && renderReaderContent(mobileViewingNote, true)}
                </DialogContent>
            </Dialog>

            {/* New Note Studio Modal */}
            <Dialog open={createModalOpen} onOpenChange={setCreateModalOpen}>
                <DialogContent className="max-h-[90dvh] overflow-y-auto overscroll-contain sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>New note</DialogTitle>
                        <DialogDescription>Capture key takeaways with visual formatting or pick a starter layout.</DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleCreate} className="space-y-4">
                        <div className="grid gap-3 sm:grid-cols-3">
                            <div className="space-y-2 sm:col-span-2">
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
                        </div>

                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="note-summary">Key takeaway (optional)</Label>
                                <span className="text-muted-foreground tabular-num text-xs">
                                    {createForm.data.summary.length}/{summaryMax}
                                </span>
                            </div>
                            <Input
                                id="note-summary"
                                value={createForm.data.summary}
                                onChange={(e) => createForm.setData('summary', e.target.value)}
                                placeholder="Summarize the main point in 1 sentence…"
                                maxLength={summaryMax}
                            />
                            <InputError message={createForm.errors.summary} />
                        </div>

                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label>Starter layouts</Label>
                                <span className="text-muted-foreground text-[11px]">Tap to fill</span>
                            </div>
                            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                                {templates.map((tpl) => (
                                    <button
                                        key={tpl.id}
                                        type="button"
                                        className="surface-tile pressable inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium"
                                        onClick={() => applyTemplate(tpl.content)}
                                    >
                                        <LayoutTemplate className="size-3 opacity-75" />
                                        {tpl.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="note-content">Note details</Label>
                                <span className="text-muted-foreground tabular-num text-xs">
                                    {createForm.data.content.length}/{contentMax}
                                </span>
                            </div>

                            <NoteEditor
                                id="note-content"
                                value={createForm.data.content}
                                onChange={(next) => createForm.setData('content', next)}
                                placeholder="Write your notes here, or tap a starter layout above…"
                                minHeightClass="min-h-[200px]"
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

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setCreateModalOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={createForm.processing || !createForm.data.content.trim()}>
                                <Plus className="size-4" />
                                Save note
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Edit Note Modal */}
            <Dialog open={editingNote !== null} onOpenChange={(open) => !open && setEditingNote(null)}>
                <DialogContent className="max-h-[90dvh] overflow-y-auto overscroll-contain sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Edit note</DialogTitle>
                        <DialogDescription>Update your title, key takeaway, subject link, or formatted details.</DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleUpdate} className="space-y-4">
                        <div className="grid gap-3 sm:grid-cols-3">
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
                                <Label htmlFor="edit-note-summary">Key takeaway (optional)</Label>
                                <span className="text-muted-foreground tabular-num text-xs">
                                    {editForm.data.summary.length}/{summaryMax}
                                </span>
                            </div>
                            <Input
                                id="edit-note-summary"
                                value={editForm.data.summary}
                                onChange={(e) => editForm.setData('summary', e.target.value)}
                                placeholder="Main point in your own words…"
                                maxLength={summaryMax}
                            />
                            <InputError message={editForm.errors.summary} />
                        </div>

                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="edit-note-content">Note details</Label>
                                <span className="text-muted-foreground tabular-num text-xs">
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

                        <DialogFooter className="gap-2 sm:justify-between">
                            {editingNote && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    className="text-destructive hover:text-destructive justify-start px-2.5 sm:mr-auto"
                                    onClick={() => handleDelete(editingNote)}
                                >
                                    <Trash2 className="size-4" />
                                    Delete
                                </Button>
                            )}
                            <div className="flex items-center justify-end gap-2">
                                <Button type="button" variant="outline" onClick={() => setEditingNote(null)}>
                                    Cancel
                                </Button>
                                <Button type="submit" disabled={editForm.processing || !editForm.data.content.trim()}>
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
