import InputError from '@/components/input-error';
import { SubjectPill } from '@/components/productivity/subject-pill';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { cn } from '@/lib/utils';
import {
    type BreadcrumbItem,
    type Exercise,
    type ExerciseDifficulty,
    type ExerciseFilters,
    type ExerciseSelfRating,
    type SharedData,
    type SubjectExerciseInsight,
    type SubjectSummary,
} from '@/types';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Eye,
    FileText,
    HelpCircle,
    Plus,
    RotateCcw,
    Sparkles,
    Trash2,
    X,
} from 'lucide-react';
import { type FormEventHandler, useState } from 'react';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Practice', href: '/exercises' },
];

const TEXTAREA_CLASS =
    'border-input bg-background ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring flex min-h-[84px] w-full rounded-md border px-3 py-2 text-base focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50 md:text-sm';

const DIFFICULTY_STYLES: Record<ExerciseDifficulty, string> = {
    easy: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
    medium: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
    hard: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
};

interface ExercisesIndexProps {
    exercises: Exercise[];
    subjects: SubjectSummary[];
    insights: SubjectExerciseInsight[];
    filters: ExerciseFilters;
}

function ratingBadge(score: number | null, weakThreshold: number): { label: string; className: string } {
    if (score === null) {
        return { label: 'Reviewed', className: 'border-muted-foreground/30 text-muted-foreground' };
    }
    if (score < weakThreshold) {
        return {
            label: 'Needs Review',
            className: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
        };
    }
    if (score >= 90) {
        return {
            label: 'Easy!',
            className: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
        };
    }
    return {
        label: 'Got It',
        className: 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300',
    };
}

export default function ExercisesIndex({ exercises, subjects, insights, filters }: ExercisesIndexProps) {
    const { hub } = usePage<SharedData>().props;
    const weakThreshold = hub.exercises.weak_area_threshold_pct;

    const pendingExercises = exercises.filter((item) => item.status === 'pending');
    const reviewedExercises = exercises.filter((item) => item.status === 'attempted');

    const [activeTab, setActiveTab] = useState<'deck' | 'reviewed'>(filters.status === 'attempted' ? 'reviewed' : 'deck');
    const [cardIndex, setCardIndex] = useState(0);
    const [isRevealed, setIsRevealed] = useState(false);
    const [showHint, setShowHint] = useState(false);
    const [draftAnswer, setDraftAnswer] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [createOpen, setCreateOpen] = useState(false);

    const safeIndex = pendingExercises.length > 0 ? Math.min(cardIndex, pendingExercises.length - 1) : 0;
    const currentCard = pendingExercises[safeIndex] ?? null;

    const customForm = useForm({
        subject_id: filters.subject_id || '',
        difficulty: 'easy' as ExerciseDifficulty,
        prompt: '',
        hint: '',
        reference_answer: '',
    });

    const resetCardView = () => {
        setIsRevealed(false);
        setShowHint(false);
        setDraftAnswer('');
    };

    const filterBySubject = (subjectId: string) => {
        resetCardView();
        setCardIndex(0);
        const query = subjectId ? { subject_id: subjectId } : {};
        router.get(route('exercises.index'), query, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const startSmartPractice = (subjectId?: number) => {
        resetCardView();
        setCardIndex(0);
        setActiveTab('deck');
        router.post(
            route('exercises.generate'),
            {
                subject_id: subjectId ?? (filters.subject_id ? Number(filters.subject_id) : null),
                count: hub.exercises.default_batch_size,
            },
            { preserveScroll: true },
        );
    };

    const rateCurrentCard = (rating: ExerciseSelfRating) => {
        if (!currentCard || isSubmitting) return;
        setIsSubmitting(true);
        router.patch(
            route('exercises.attempt', currentCard.id),
            {
                user_answer: draftAnswer.trim() === '' ? null : draftAnswer.trim(),
                self_rating: rating,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    resetCardView();
                },
                onFinish: () => setIsSubmitting(false),
            },
        );
    };

    const requeueCard = (exercise: Exercise) => {
        router.patch(
            route('exercises.requeue', exercise.id),
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    resetCardView();
                    setCardIndex(0);
                    setActiveTab('deck');
                },
            },
        );
    };

    const handleDelete = (exercise: Exercise) => {
        if (!window.confirm('Delete this flashcard?')) return;
        router.delete(route('exercises.destroy', exercise.id), {
            preserveScroll: true,
            onSuccess: () => resetCardView(),
        });
    };

    const handleCreateCustom: FormEventHandler = (e) => {
        e.preventDefault();
        customForm.transform((data) => ({
            subject_id: data.subject_id === '' ? null : Number(data.subject_id),
            difficulty: data.difficulty,
            prompt: data.prompt.trim(),
            hint: data.hint.trim() === '' ? null : data.hint.trim(),
            reference_answer: data.reference_answer.trim(),
        }));
        customForm.post(route('exercises.store'), {
            preserveScroll: true,
            onSuccess: () => {
                customForm.reset('prompt', 'hint', 'reference_answer');
                setCreateOpen(false);
                setActiveTab('deck');
                resetCardView();
            },
        });
    };

    const stepCard = (delta: number) => {
        if (pendingExercises.length <= 1) return;
        setCardIndex((prev) => (prev + delta + pendingExercises.length) % pendingExercises.length);
        resetCardView();
    };

    const activeSubject = filters.subject_id ? (subjects.find((s) => String(s.id) === filters.subject_id) ?? null) : null;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Practice" />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Practice</h1>
                        <p className="text-muted-foreground text-sm">
                            Quick flashcards made from your notes — flip one card at a time and earn{' '}
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                +{hub.xp.exercise.easy}–{hub.xp.exercise.hard} XP
                            </span>{' '}
                            for each new card you review.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button type="button" onClick={() => startSmartPractice()}>
                            <Sparkles className="mr-1.5 size-4" />
                            Smart Practice
                        </Button>
                        <Button type="button" variant="outline" onClick={() => setCreateOpen(true)}>
                            <Plus className="mr-1.5 size-4" />
                            New Flashcard
                        </Button>
                    </div>
                </div>

                {insights.length > 0 && (
                    <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">Practice by Subject</p>
                            {activeSubject && (
                                <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => filterBySubject('')}>
                                    <X className="mr-1 size-3.5" />
                                    Showing {activeSubject.name} · Show All
                                </Button>
                            )}
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                            {insights.map((insight) => {
                                const isSelected = filters.subject_id === String(insight.subject_id);
                                return (
                                    <div
                                        key={insight.subject_id}
                                        className={cn(
                                            'flex flex-col justify-between gap-3 rounded-lg border p-3.5 transition-colors',
                                            isSelected
                                                ? 'border-primary bg-primary/5'
                                                : insight.is_weak_area
                                                  ? 'border-amber-500/45 bg-amber-500/5'
                                                  : 'bg-card',
                                        )}
                                    >
                                        <button
                                            type="button"
                                            className="space-y-1 text-left"
                                            onClick={() => filterBySubject(isSelected ? '' : String(insight.subject_id))}
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <div className="flex min-w-0 items-center gap-2">
                                                    <span
                                                        className="size-2.5 shrink-0 rounded-full"
                                                        style={{ backgroundColor: insight.subject_color }}
                                                    />
                                                    <span className="truncate text-sm font-semibold">{insight.subject_name}</span>
                                                </div>
                                                {insight.is_weak_area && (
                                                    <Badge
                                                        variant="outline"
                                                        className="border-amber-500/40 bg-amber-500/15 text-[10px] text-amber-700 dark:text-amber-300"
                                                    >
                                                        <AlertTriangle className="mr-1 size-3" />
                                                        Needs Review
                                                    </Badge>
                                                )}
                                            </div>
                                            <p className="text-muted-foreground text-xs">
                                                {insight.average_score !== null
                                                    ? `${insight.average_score}% recall · ${insight.attempted_count} reviewed`
                                                    : 'Not practiced yet'}
                                                {insight.pending_count > 0 ? ` · ${insight.pending_count} ready` : ''}
                                            </p>
                                        </button>

                                        <Button
                                            type="button"
                                            size="sm"
                                            variant={insight.is_weak_area ? 'default' : 'secondary'}
                                            className="h-7 w-full text-xs"
                                            onClick={() => startSmartPractice(insight.subject_id)}
                                        >
                                            <Sparkles className="mr-1.5 size-3.5" />
                                            {insight.is_weak_area ? 'Boost This Subject' : 'Practice Subject'}
                                        </Button>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
                    <div className="flex items-center gap-2">
                        <Button type="button" size="sm" variant={activeTab === 'deck' ? 'default' : 'ghost'} onClick={() => setActiveTab('deck')}>
                            To Practice
                            <Badge variant="secondary" className="ml-2 px-1.5 py-0 text-[11px]">
                                {pendingExercises.length}
                            </Badge>
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant={activeTab === 'reviewed' ? 'default' : 'ghost'}
                            onClick={() => setActiveTab('reviewed')}
                        >
                            Reviewed
                            <Badge variant="secondary" className="ml-2 px-1.5 py-0 text-[11px]">
                                {reviewedExercises.length}
                            </Badge>
                        </Button>
                    </div>

                    {subjects.length > 0 && (
                        <div className="w-full sm:w-52">
                            <Select value={filters.subject_id || 'all'} onValueChange={(value) => filterBySubject(value === 'all' ? '' : value)}>
                                <SelectTrigger aria-label="Filter flashcards by subject" className="h-8 text-xs">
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
                    )}
                </div>

                {activeTab === 'deck' ? (
                    currentCard ? (
                        <div className="mx-auto w-full max-w-2xl space-y-4">
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between text-xs">
                                    <span className="text-muted-foreground font-medium">
                                        Card {safeIndex + 1} of {pendingExercises.length}
                                    </span>
                                    {pendingExercises.length > 1 && (
                                        <div className="flex items-center gap-1">
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="ghost"
                                                className="h-7 px-2 text-xs"
                                                onClick={() => stepCard(-1)}
                                                aria-label="Previous card"
                                            >
                                                <ChevronLeft className="size-4" />
                                                Prev
                                            </Button>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="ghost"
                                                className="h-7 px-2 text-xs"
                                                onClick={() => stepCard(1)}
                                                aria-label="Next card"
                                            >
                                                Skip
                                                <ChevronRight className="size-4" />
                                            </Button>
                                        </div>
                                    )}
                                </div>
                                <div className="bg-muted h-1.5 w-full overflow-hidden rounded-full">
                                    <div
                                        className="bg-primary h-full rounded-full transition-all duration-300"
                                        style={{ width: `${Math.round(((safeIndex + 1) / pendingExercises.length) * 100)}%` }}
                                    />
                                </div>
                            </div>

                            <Card className="shadow-sm">
                                <CardHeader className="space-y-3 pb-4">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <SubjectPill subject={currentCard.subject} />
                                            {currentCard.source_note && (
                                                <Badge variant="outline" className="text-muted-foreground font-normal">
                                                    <FileText className="mr-1 size-3" />
                                                    From: {currentCard.source_note.title}
                                                </Badge>
                                            )}
                                            <Badge variant="outline" className={cn('capitalize', DIFFICULTY_STYLES[currentCard.difficulty])}>
                                                {currentCard.difficulty} · +{hub.xp.exercise[currentCard.difficulty]} XP
                                            </Badge>
                                        </div>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="ghost"
                                            onClick={() => handleDelete(currentCard)}
                                            aria-label="Delete flashcard"
                                        >
                                            <Trash2 className="text-muted-foreground hover:text-destructive size-4" />
                                        </Button>
                                    </div>

                                    <CardTitle className="text-lg leading-snug sm:text-xl">{currentCard.prompt}</CardTitle>
                                </CardHeader>

                                <CardContent className="space-y-4">
                                    {currentCard.hint && !isRevealed && (
                                        <div>
                                            {showHint ? (
                                                <p className="text-muted-foreground bg-muted/50 rounded-md px-3 py-2 text-xs">{currentCard.hint}</p>
                                            ) : (
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    className="h-7 px-2 text-xs"
                                                    onClick={() => setShowHint(true)}
                                                >
                                                    <HelpCircle className="mr-1 size-3.5" />
                                                    Need a hint?
                                                </Button>
                                            )}
                                        </div>
                                    )}

                                    {!isRevealed ? (
                                        <div className="space-y-3">
                                            <div className="space-y-1.5">
                                                <Label htmlFor="practice-scratchpad" className="text-muted-foreground text-xs">
                                                    {currentCard.difficulty === 'easy'
                                                        ? 'Think of the answer, or jot a quick note (optional)'
                                                        : 'Jot a quick answer in your own words before peeking (recommended)'}
                                                </Label>
                                                <textarea
                                                    id="practice-scratchpad"
                                                    rows={3}
                                                    maxLength={4000}
                                                    className={TEXTAREA_CLASS}
                                                    value={draftAnswer}
                                                    onChange={(e) => setDraftAnswer(e.target.value)}
                                                    placeholder="Type what you remember — or leave blank to flip right away..."
                                                />
                                            </div>
                                            <Button type="button" className="w-full" size="lg" onClick={() => setIsRevealed(true)}>
                                                <Eye className="mr-2 size-4" />
                                                Show Answer
                                            </Button>
                                        </div>
                                    ) : (
                                        <div className="space-y-4">
                                            {draftAnswer.trim() !== '' && (
                                                <div className="bg-muted/40 space-y-1 rounded-lg border p-3.5">
                                                    <p className="text-muted-foreground text-[11px] font-semibold tracking-wide uppercase">
                                                        What You Wrote
                                                    </p>
                                                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{draftAnswer.trim()}</p>
                                                </div>
                                            )}

                                            <div className="space-y-1 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-4">
                                                <p className="text-[11px] font-semibold tracking-wide text-emerald-700 uppercase dark:text-emerald-300">
                                                    Answer
                                                </p>
                                                <p className="text-sm leading-relaxed whitespace-pre-wrap">{currentCard.reference_answer}</p>
                                            </div>

                                            <div className="space-y-2.5 pt-1">
                                                <p className="text-muted-foreground text-center text-xs font-medium">
                                                    How well did you remember this?
                                                </p>
                                                <div className="grid gap-2 sm:grid-cols-3">
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        disabled={isSubmitting}
                                                        className="border-amber-500/40 hover:bg-amber-500/10"
                                                        onClick={() => rateCurrentCard('needs_review')}
                                                    >
                                                        Still Fuzzy
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        disabled={isSubmitting}
                                                        className="border-sky-500/40 hover:bg-sky-500/10"
                                                        onClick={() => rateCurrentCard('good')}
                                                    >
                                                        Got It
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        disabled={isSubmitting}
                                                        className="bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                                                        onClick={() => rateCurrentCard('mastered')}
                                                    >
                                                        <CheckCircle2 className="mr-1.5 size-4" />
                                                        Easy!
                                                    </Button>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        </div>
                    ) : (
                        <Card className="mx-auto w-full max-w-xl">
                            <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
                                <CheckCircle2 className="size-10 text-emerald-500" />
                                <div className="space-y-1">
                                    <h2 className="text-lg font-semibold">
                                        {reviewedExercises.length > 0 ? "You're all caught up!" : 'No flashcards in your deck yet'}
                                    </h2>
                                    <p className="text-muted-foreground max-w-md text-sm">
                                        {reviewedExercises.length > 0
                                            ? 'Click Smart Practice to pull fresh cards from your notes or review older cards again.'
                                            : 'Write a study note with key points and click Smart Practice, or add your own flashcard.'}
                                    </p>
                                </div>
                                <div className="flex flex-wrap justify-center gap-2 pt-2">
                                    <Button type="button" onClick={() => startSmartPractice()}>
                                        <Sparkles className="mr-1.5 size-4" />
                                        Start Smart Practice
                                    </Button>
                                    <Button type="button" variant="outline" onClick={() => setCreateOpen(true)}>
                                        <Plus className="mr-1.5 size-4" />
                                        Create Flashcard
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    )
                ) : reviewedExercises.length === 0 ? (
                    <Card>
                        <CardContent className="text-muted-foreground py-12 text-center text-sm">
                            No reviewed flashcards yet. Finish a card in &ldquo;To Practice&rdquo; and it will appear here.
                        </CardContent>
                    </Card>
                ) : (
                    <div className="grid gap-3 md:grid-cols-2">
                        {reviewedExercises.map((exercise) => {
                            const status = ratingBadge(exercise.score, weakThreshold);
                            return (
                                <Card key={exercise.id} className="flex flex-col justify-between">
                                    <CardHeader className="space-y-2 pb-3">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <SubjectPill subject={exercise.subject} />
                                                <Badge variant="outline" className={status.className}>
                                                    {status.label}
                                                </Badge>
                                                {exercise.source_note && (
                                                    <Badge variant="outline" className="text-muted-foreground font-normal">
                                                        {exercise.source_note.title}
                                                    </Badge>
                                                )}
                                            </div>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="ghost"
                                                onClick={() => handleDelete(exercise)}
                                                aria-label="Delete flashcard"
                                            >
                                                <Trash2 className="text-muted-foreground hover:text-destructive size-4" />
                                            </Button>
                                        </div>
                                        <CardTitle className="text-base leading-snug">{exercise.prompt}</CardTitle>
                                    </CardHeader>
                                    <CardContent className="space-y-3 pt-0">
                                        <p className="text-muted-foreground bg-muted/35 rounded-md border p-3 text-xs leading-relaxed whitespace-pre-wrap">
                                            {exercise.reference_answer}
                                        </p>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="secondary"
                                            className="w-full text-xs"
                                            onClick={() => requeueCard(exercise)}
                                        >
                                            <RotateCcw className="mr-1.5 size-3.5" />
                                            Practice Again
                                        </Button>
                                    </CardContent>
                                </Card>
                            );
                        })}
                    </div>
                )}

                <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                    <DialogContent className="sm:max-w-lg">
                        <DialogHeader>
                            <DialogTitle>New Flashcard</DialogTitle>
                            <DialogDescription>Add your own question and answer to practice anytime.</DialogDescription>
                        </DialogHeader>
                        <form onSubmit={handleCreateCustom} className="space-y-4">
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label htmlFor="custom-subject">Subject</Label>
                                    <Select
                                        value={customForm.data.subject_id || 'none'}
                                        onValueChange={(v) => customForm.setData('subject_id', v === 'none' ? '' : v)}
                                    >
                                        <SelectTrigger id="custom-subject">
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
                                    <InputError message={customForm.errors.subject_id} />
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="custom-difficulty">Level</Label>
                                    <Select
                                        value={customForm.data.difficulty}
                                        onValueChange={(v) => customForm.setData('difficulty', v as ExerciseDifficulty)}
                                    >
                                        <SelectTrigger id="custom-difficulty">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="easy">Easy (+{hub.xp.exercise.easy} XP)</SelectItem>
                                            <SelectItem value="medium">Medium (+{hub.xp.exercise.medium} XP)</SelectItem>
                                            <SelectItem value="hard">Hard (+{hub.xp.exercise.hard} XP)</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <InputError message={customForm.errors.difficulty} />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="custom-prompt">Question</Label>
                                <textarea
                                    id="custom-prompt"
                                    rows={2}
                                    maxLength={1000}
                                    className={TEXTAREA_CLASS}
                                    value={customForm.data.prompt}
                                    onChange={(e) => customForm.setData('prompt', e.target.value)}
                                    placeholder="What do you want to test yourself on?"
                                    required
                                />
                                <InputError message={customForm.errors.prompt} />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="custom-hint">Hint (Optional)</Label>
                                <Input
                                    id="custom-hint"
                                    maxLength={500}
                                    value={customForm.data.hint}
                                    onChange={(e) => customForm.setData('hint', e.target.value)}
                                    placeholder="A short clue if you get stuck"
                                />
                                <InputError message={customForm.errors.hint} />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="custom-reference">Answer</Label>
                                <textarea
                                    id="custom-reference"
                                    rows={3}
                                    maxLength={4000}
                                    className={TEXTAREA_CLASS}
                                    value={customForm.data.reference_answer}
                                    onChange={(e) => customForm.setData('reference_answer', e.target.value)}
                                    placeholder="Write the clear answer you want to remember..."
                                    required
                                />
                                <InputError message={customForm.errors.reference_answer} />
                            </div>

                            <DialogFooter>
                                <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
                                    Cancel
                                </Button>
                                <Button type="submit" disabled={customForm.processing}>
                                    Save Flashcard
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>
            </div>
        </AppLayout>
    );
}
