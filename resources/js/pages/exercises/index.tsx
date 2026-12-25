import { ensureGsapEases, GSAP_EASE, useIsomorphicLayoutEffect } from '@/components/gsap-motion';
import InputError from '@/components/input-error';
import { SpringReveal } from '@/components/motion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAppearance } from '@/hooks/use-appearance';
import AppLayout from '@/layouts/app-layout';
import { harmonizeSubjectColor } from '@/lib/material-theme';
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
import gsap from 'gsap';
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
    Trash2,
    X,
    Zap,
} from 'lucide-react';
import { type FormEventHandler, useCallback, useEffect, useRef, useState } from 'react';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Today', href: '/dashboard' },
    { title: 'Practice', href: '/exercises' },
];

const TEXTAREA_CLASS =
    'border-input bg-background placeholder:text-muted-foreground/80 flex min-h-[88px] w-full rounded-xl border px-3.5 py-2.5 text-base transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/25 focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50 md:text-sm';

interface ExercisesIndexProps {
    exercises: Exercise[];
    subjects: SubjectSummary[];
    insights: SubjectExerciseInsight[];
    filters: ExerciseFilters;
}

function ratingBadge(score: number | null, weakThreshold: number): { label: string; style?: React.CSSProperties } {
    if (score === null) {
        return { label: 'Reviewed' };
    }
    if (score < weakThreshold) {
        return {
            label: 'Needs review',
            style: { backgroundColor: 'var(--c-warn-ctr)', color: 'var(--on-c-warn-ctr)' },
        };
    }
    if (score >= 90) {
        return {
            label: 'Easy',
            style: { backgroundColor: 'var(--c-ok-ctr)', color: 'var(--on-c-ok-ctr)' },
        };
    }
    return {
        label: 'Got it',
        style: { backgroundColor: 'var(--md-primary-container)', color: 'var(--md-on-primary-container)' },
    };
}

export default function ExercisesIndex({ exercises, subjects, insights, filters }: ExercisesIndexProps) {
    const { hub } = usePage<SharedData>().props;
    const { theme, isDark } = useAppearance();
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
    const cardDirectionRef = useRef(0);
    const cardStageRef = useRef<HTMLDivElement | null>(null);
    const hintRef = useRef<HTMLDivElement | null>(null);
    const completeCardRef = useRef<HTMLDivElement | null>(null);

    const safeIndex = pendingExercises.length > 0 ? Math.min(cardIndex, pendingExercises.length - 1) : 0;
    const currentCard = pendingExercises[safeIndex] ?? null;

    // Directional card swap on pointer Prev/Skip (never fires on keyboard 1/2/3 ratings)
    useIsomorphicLayoutEffect(() => {
        const dir = cardDirectionRef.current;
        const el = cardStageRef.current;
        if (!dir || !el || !currentCard) return;
        cardDirectionRef.current = 0;

        ensureGsapEases();

        const mm = gsap.matchMedia();
        mm.add(
            {
                normal: '(prefers-reduced-motion: no-preference)',
                reduce: '(prefers-reduced-motion: reduce)',
            },
            (context) => {
                const { reduce } = context.conditions as { normal: boolean; reduce: boolean };
                if (reduce) {
                    gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.18, ease: 'power2.out', clearProps: 'opacity' });
                } else {
                    gsap.fromTo(
                        el,
                        { opacity: 0, x: dir * 20, scale: 0.985 },
                        { opacity: 1, x: 0, scale: 1, duration: 0.48, ease: GSAP_EASE.out, clearProps: 'transform,opacity' },
                    );
                }
            },
            el,
        );

        return () => mm.revert();
    }, [currentCard?.id]);

    // Smooth hint reveal
    useIsomorphicLayoutEffect(() => {
        const el = hintRef.current;
        if (!showHint || !el) return;

        ensureGsapEases();

        const mm = gsap.matchMedia();
        mm.add(
            {
                normal: '(prefers-reduced-motion: no-preference)',
                reduce: '(prefers-reduced-motion: reduce)',
            },
            (context) => {
                const { reduce } = context.conditions as { normal: boolean; reduce: boolean };
                if (reduce) {
                    gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.16, ease: 'power2.out', clearProps: 'opacity' });
                } else {
                    gsap.fromTo(
                        el,
                        { opacity: 0, y: -6 },
                        { opacity: 1, y: 0, duration: 0.42, ease: GSAP_EASE.out, clearProps: 'transform,opacity' },
                    );
                }
            },
            el,
        );

        return () => mm.revert();
    }, [showHint]);

    // Rare deck-completion celebration ("You're all caught up!")
    const isDeckCaughtUp = activeTab === 'deck' && !currentCard && reviewedExercises.length > 0;
    useIsomorphicLayoutEffect(() => {
        const el = completeCardRef.current;
        if (!isDeckCaughtUp || !el) return;

        ensureGsapEases();

        const mm = gsap.matchMedia();
        mm.add(
            {
                normal: '(prefers-reduced-motion: no-preference)',
                reduce: '(prefers-reduced-motion: reduce)',
            },
            (context) => {
                const { reduce } = context.conditions as { normal: boolean; reduce: boolean };
                if (reduce) {
                    gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.18, ease: 'power2.out', clearProps: 'opacity' });
                    return;
                }

                const tl = gsap.timeline();
                tl.fromTo(
                    el.querySelectorAll('[data-complete-icon]'),
                    { opacity: 0, scale: 0.88 },
                    { opacity: 1, scale: 1, duration: 0.7, ease: 'back.out(1.4)', clearProps: 'transform,opacity' },
                    0,
                ).fromTo(
                    el.querySelectorAll('[data-complete-item]'),
                    { opacity: 0, y: 14 },
                    { opacity: 1, y: 0, duration: 0.6, stagger: 0.09, ease: GSAP_EASE.out, clearProps: 'transform,opacity' },
                    0.1,
                );
            },
            el,
        );

        return () => mm.revert();
    }, [isDeckCaughtUp]);

    const customForm = useForm({
        subject_id: filters.subject_id || '',
        difficulty: 'easy' as ExerciseDifficulty,
        prompt: '',
        hint: '',
        reference_answer: '',
    });

    const resetCardView = useCallback(() => {
        setIsRevealed(false);
        setShowHint(false);
        setDraftAnswer('');
    }, []);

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

    const rateCurrentCard = useCallback(
        (rating: ExerciseSelfRating) => {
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
        },
        [currentCard, draftAnswer, isSubmitting, resetCardView],
    );

    useEffect(() => {
        if (activeTab !== 'deck' || !currentCard || !isRevealed || createOpen) return;

        const onKeyDown = (event: KeyboardEvent) => {
            const target = event.target as HTMLElement | null;
            if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
            if (event.metaKey || event.ctrlKey || event.altKey) return;

            if (event.key === '1') rateCurrentCard('needs_review');
            else if (event.key === '2') rateCurrentCard('good');
            else if (event.key === '3') rateCurrentCard('mastered');
        };

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [activeTab, createOpen, currentCard, isRevealed, rateCurrentCard]);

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
        cardDirectionRef.current = delta;
        setCardIndex((prev) => (prev + delta + pendingExercises.length) % pendingExercises.length);
        resetCardView();
    };

    const activeSubject = filters.subject_id ? (subjects.find((s) => String(s.id) === filters.subject_id) ?? null) : null;
    const totalCards = pendingExercises.length + reviewedExercises.length;
    const reviewedPct = totalCards > 0 ? Math.round((reviewedExercises.length / totalCards) * 100) : 0;
    const potentialXp = pendingExercises.reduce((sum, item) => sum + hub.xp.exercise[item.difficulty], 0);
    const scoredReviewed = reviewedExercises.filter((item) => item.score !== null);
    const avgAccuracy =
        scoredReviewed.length > 0
            ? Math.round(scoredReviewed.reduce((sum, item) => sum + (item.score ?? 0), 0) / scoredReviewed.length)
            : null;
    const currentSubjectTone = currentCard?.subject
        ? harmonizeSubjectColor(currentCard.subject.color, theme.seed, isDark, theme.harmonize)
        : null;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Practice" />
            <div className="flex flex-1 flex-col gap-5 px-4 pt-1 pb-10 md:px-0">
                {/* Compact single-row page header */}
                <div className="flex items-end justify-between gap-3">
                    <div className="min-w-0">
                        <p className="eyebrow-mono text-muted-foreground">
                            Learn · +{hub.xp.exercise.easy}–{hub.xp.exercise.hard} XP
                        </p>
                        <h1 className="mt-1 truncate text-2xl leading-[1.12] font-bold tracking-[-0.03em] sm:text-[32px]">Practice</h1>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                        <Button type="button" size="sm" className="h-9 rounded-full px-3.5 text-xs sm:px-4" onClick={() => startSmartPractice()}>
                            <Zap className="size-3.5" />
                            <span className="sm:hidden">Smart</span>
                            <span className="hidden sm:inline">Smart practice</span>
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            className="h-9 rounded-full px-3.5 text-xs sm:px-4"
                            onClick={() => setCreateOpen(true)}
                        >
                            <Plus className="size-3.5" />
                            <span className="sm:hidden">New</span>
                            <span className="hidden sm:inline">New card</span>
                        </Button>
                    </div>
                </div>

                {/* Main 12-col Hierarchy: Primary Study Stage (8 cols) + Hero Snapshot & Subject Decks Rail (4 cols) */}
                <div className="grid items-start gap-5 lg:grid-cols-12">
                    {/* LEFT: Active Deck Stage */}
                    <div className="space-y-4 lg:col-span-8">
                        <div className="flex flex-wrap items-center justify-between gap-2.5">
                            <div className="surface-track inline-flex gap-1 rounded-full p-1">
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('deck')}
                                    className={cn(
                                        'pressable inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold',
                                        activeTab === 'deck'
                                            ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                            : 'text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    To practice
                                    <span className="tabular-num opacity-75">{pendingExercises.length}</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('reviewed')}
                                    className={cn(
                                        'pressable inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold',
                                        activeTab === 'reviewed'
                                            ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                            : 'text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    Reviewed
                                    <span className="tabular-num opacity-75">{reviewedExercises.length}</span>
                                </button>
                            </div>

                            <div className="flex items-center gap-2">
                                {activeSubject && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="h-8 rounded-full px-2.5 text-xs"
                                        onClick={() => filterBySubject('')}
                                    >
                                        <X className="size-3.5" />
                                        {activeSubject.name}
                                    </Button>
                                )}
                                {subjects.length > 0 && (
                                    <Select value={filters.subject_id || 'all'} onValueChange={(value) => filterBySubject(value === 'all' ? '' : value)}>
                                        <SelectTrigger aria-label="Filter flashcards by subject" className="h-9 w-40 rounded-full text-xs sm:w-44">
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
                                )}
                            </div>
                        </div>

                        {activeTab === 'deck' ? (
                            currentCard ? (
                                <Card className="overflow-hidden">
                                    <div ref={cardStageRef}>
                                    <CardHeader className="space-y-4 pb-4">
                                        {/* Deck progress + step controls */}
                                        <div className="space-y-2">
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="eyebrow-mono text-muted-foreground tabular-num">
                                                    Card {safeIndex + 1} of {pendingExercises.length}
                                                </span>
                                                {pendingExercises.length > 1 && (
                                                    <div className="flex items-center gap-1">
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="ghost"
                                                            className="h-7 rounded-full px-2.5 text-xs"
                                                            onClick={() => stepCard(-1)}
                                                            aria-label="Previous card"
                                                        >
                                                            <ChevronLeft className="size-3.5" />
                                                            Prev
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="ghost"
                                                            className="h-7 rounded-full px-2.5 text-xs"
                                                            onClick={() => stepCard(1)}
                                                            aria-label="Next card"
                                                        >
                                                            Skip
                                                            <ChevronRight className="size-3.5" />
                                                        </Button>
                                                    </div>
                                                )}
                                            </div>
                                            <div className="surface-track h-1.5 w-full overflow-hidden rounded-full">
                                                <div
                                                    className="bg-primary h-full rounded-full transition-[width] duration-200 ease-[var(--ease-out)]"
                                                    style={{ width: `${Math.round(((safeIndex + 1) / pendingExercises.length) * 100)}%` }}
                                                />
                                            </div>
                                        </div>

                                        {/* Card metadata row */}
                                        <div className="flex items-start justify-between gap-2 pt-0.5">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                {currentCard.subject && currentSubjectTone && (
                                                    <span
                                                        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                                                        style={{
                                                            backgroundColor: currentSubjectTone.container,
                                                            color: currentSubjectTone.onContainer,
                                                        }}
                                                    >
                                                        <span className="size-1.5 rounded-full" style={{ backgroundColor: currentSubjectTone.color }} />
                                                        {currentCard.subject.name}
                                                    </span>
                                                )}
                                                <span
                                                    className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize"
                                                    style={{
                                                        backgroundColor: 'var(--md-primary-container)',
                                                        color: 'var(--md-on-primary-container)',
                                                    }}
                                                >
                                                    {currentCard.difficulty} · +{hub.xp.exercise[currentCard.difficulty]} XP
                                                </span>
                                                {currentCard.source_note && (
                                                    <Badge variant="outline" className="text-muted-foreground text-[11px] font-normal">
                                                        <FileText className="mr-1 size-3" />
                                                        {currentCard.source_note.title}
                                                    </Badge>
                                                )}
                                            </div>
                                            <Button
                                                type="button"
                                                size="icon"
                                                variant="ghost"
                                                className="size-8 shrink-0 rounded-full"
                                                onClick={() => handleDelete(currentCard)}
                                                aria-label="Delete flashcard"
                                            >
                                                <Trash2 className="text-muted-foreground hover:text-destructive size-4" />
                                            </Button>
                                        </div>

                                        {/* Prompt */}
                                        <CardTitle className="pt-1 text-lg leading-snug font-semibold tracking-[-0.02em] sm:text-2xl">
                                            {currentCard.prompt}
                                        </CardTitle>
                                    </CardHeader>

                                    <CardContent className="space-y-4">
                                        {currentCard.hint && !isRevealed && (
                                            <div>
                                                {showHint ? (
                                                    <div ref={hintRef} className="surface-tile text-muted-foreground rounded-2xl px-4 py-3 text-xs leading-relaxed">
                                                        <span className="text-foreground font-semibold">Hint: </span>
                                                        {currentCard.hint}
                                                    </div>
                                                ) : (
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        className="text-muted-foreground h-8 rounded-full px-3 text-xs"
                                                        onClick={() => setShowHint(true)}
                                                    >
                                                        <HelpCircle className="size-3.5" />
                                                        Need a hint?
                                                    </Button>
                                                )}
                                            </div>
                                        )}

                                        {!isRevealed ? (
                                            <div className="space-y-3.5">
                                                <div className="space-y-1.5">
                                                    <Label htmlFor="practice-scratchpad" className="text-muted-foreground text-xs font-medium">
                                                        {currentCard.difficulty === 'easy'
                                                            ? 'Think of the answer, or jot a quick note (optional)'
                                                            : 'Jot a quick answer in your own words before peeking'}
                                                    </Label>
                                                    <textarea
                                                        id="practice-scratchpad"
                                                        rows={3}
                                                        maxLength={4000}
                                                        className={TEXTAREA_CLASS}
                                                        value={draftAnswer}
                                                        onChange={(e) => setDraftAnswer(e.target.value)}
                                                        placeholder="Type what you remember — or leave blank to flip right away…"
                                                    />
                                                </div>
                                                <Button type="button" className="w-full rounded-full" size="lg" onClick={() => setIsRevealed(true)}>
                                                    <Eye className="size-4" />
                                                    Show answer
                                                </Button>
                                            </div>
                                        ) : (
                                            <SpringReveal open={isRevealed}>
                                                <div className="space-y-4">
                                                    {draftAnswer.trim() !== '' && (
                                                        <div className="surface-tile space-y-1 rounded-2xl p-4">
                                                            <p className="eyebrow-mono text-muted-foreground">What you wrote</p>
                                                            <p className="text-sm leading-relaxed whitespace-pre-wrap">{draftAnswer.trim()}</p>
                                                        </div>
                                                    )}

                                                    <div
                                                        className="space-y-1.5 rounded-2xl p-4 sm:p-5"
                                                        style={{ backgroundColor: 'var(--c-ok-ctr)', color: 'var(--on-c-ok-ctr)' }}
                                                    >
                                                        <p className="eyebrow-mono opacity-80">Answer</p>
                                                        <p className="text-sm leading-relaxed whitespace-pre-wrap">{currentCard.reference_answer}</p>
                                                    </div>

                                                    <div className="space-y-2.5 pt-1">
                                                        <p className="text-muted-foreground text-center text-xs font-medium">
                                                            How well did you remember this?
                                                        </p>
                                                        <div className="grid grid-cols-3 gap-2">
                                                            <Button
                                                                type="button"
                                                                variant="outline"
                                                                className="rounded-full text-xs sm:text-sm"
                                                                disabled={isSubmitting}
                                                                onClick={() => rateCurrentCard('needs_review')}
                                                            >
                                                                Fuzzy
                                                                <kbd className="text-muted-foreground ml-1 hidden font-mono text-[10px] sm:inline">
                                                                    1
                                                                </kbd>
                                                            </Button>
                                                            <Button
                                                                type="button"
                                                                variant="secondary"
                                                                className="rounded-full text-xs sm:text-sm"
                                                                disabled={isSubmitting}
                                                                onClick={() => rateCurrentCard('good')}
                                                            >
                                                                Got it
                                                                <kbd className="ml-1 hidden font-mono text-[10px] opacity-70 sm:inline">2</kbd>
                                                            </Button>
                                                            <Button
                                                                type="button"
                                                                className="rounded-full text-xs sm:text-sm"
                                                                disabled={isSubmitting}
                                                                onClick={() => rateCurrentCard('mastered')}
                                                            >
                                                                <CheckCircle2 className="hidden size-4 sm:inline" />
                                                                Easy!
                                                                <kbd className="ml-1 hidden font-mono text-[10px] opacity-75 sm:inline">3</kbd>
                                                            </Button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </SpringReveal>
                                        )}
                                    </CardContent>
                                    </div>
                                </Card>
                            ) : (
                                <Card>
                                    <CardContent ref={completeCardRef} className="flex flex-col items-center gap-3 py-12 text-center">
                                        <CheckCircle2 data-complete-icon className="size-10" style={{ color: 'var(--c-ok)' }} />
                                        <div data-complete-item className="space-y-1">
                                            <h2 className="text-base font-semibold sm:text-lg">
                                                {reviewedExercises.length > 0 ? "You're all caught up!" : 'No flashcards in your deck yet'}
                                            </h2>
                                            <p className="text-muted-foreground max-w-md text-xs leading-relaxed sm:text-sm">
                                                {reviewedExercises.length > 0
                                                    ? 'Run Smart practice to generate fresh questions from your notes or recycle earlier cards.'
                                                    : 'Write a study note with key points and tap Smart practice, or create your own flashcard.'}
                                            </p>
                                        </div>
                                        <div data-complete-item className="flex flex-wrap justify-center gap-2 pt-2">
                                            <Button type="button" className="rounded-full" onClick={() => startSmartPractice()}>
                                                <Zap className="size-4" />
                                                Start smart practice
                                            </Button>
                                            <Button type="button" variant="secondary" className="rounded-full" onClick={() => setCreateOpen(true)}>
                                                <Plus className="size-4" />
                                                Create flashcard
                                            </Button>
                                        </div>
                                    </CardContent>
                                </Card>
                            )
                        ) : (
                            <Card>
                                <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
                                    <div>
                                        <p className="eyebrow-mono text-muted-foreground">History</p>
                                        <CardTitle className="mt-0.5 text-[15px] font-semibold tracking-[-0.015em]">Reviewed cards</CardTitle>
                                    </div>
                                    <span className="surface-tile text-muted-foreground tabular-num rounded-full px-2 py-0.5 text-[11px] leading-none font-semibold">
                                        {reviewedExercises.length}
                                    </span>
                                </CardHeader>
                                <CardContent>
                                    {reviewedExercises.length === 0 ? (
                                        <p className="text-muted-foreground py-10 text-center text-sm">
                                            No reviewed flashcards yet. Finish a card in &ldquo;To practice&rdquo; and it will appear here.
                                        </p>
                                    ) : (
                                        <div className="grid gap-3 sm:grid-cols-2">
                                            {reviewedExercises.map((exercise) => {
                                                const status = ratingBadge(exercise.score, weakThreshold);
                                                const tone = exercise.subject
                                                    ? harmonizeSubjectColor(exercise.subject.color, theme.seed, isDark, theme.harmonize)
                                                    : null;

                                                return (
                                                    <div key={exercise.id} className="surface-tile flex flex-col justify-between gap-3 rounded-2xl p-4">
                                                        <div className="space-y-2">
                                                            <div className="flex items-start justify-between gap-2">
                                                                <div className="flex flex-wrap items-center gap-1.5">
                                                                    {exercise.subject && tone && (
                                                                        <span
                                                                            className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium"
                                                                            style={{ backgroundColor: tone.container, color: tone.onContainer }}
                                                                        >
                                                                            <span className="size-1.5 rounded-full" style={{ backgroundColor: tone.color }} />
                                                                            {exercise.subject.name}
                                                                        </span>
                                                                    )}
                                                                    <span
                                                                        className="surface-track rounded-full px-2 py-0.5 text-[11px] font-semibold"
                                                                        style={status.style}
                                                                    >
                                                                        {status.label}
                                                                    </span>
                                                                </div>
                                                                <Button
                                                                    type="button"
                                                                    size="icon"
                                                                    variant="ghost"
                                                                    className="size-7 shrink-0 rounded-full"
                                                                    onClick={() => handleDelete(exercise)}
                                                                    aria-label="Delete flashcard"
                                                                >
                                                                    <Trash2 className="text-muted-foreground hover:text-destructive size-3.5" />
                                                                </Button>
                                                            </div>
                                                            <p className="text-sm leading-snug font-semibold">{exercise.prompt}</p>
                                                            <p className="text-muted-foreground line-clamp-3 text-xs leading-relaxed whitespace-pre-wrap">
                                                                {exercise.reference_answer}
                                                            </p>
                                                        </div>
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="secondary"
                                                            className="h-8 w-full rounded-full text-xs"
                                                            onClick={() => requeueCard(exercise)}
                                                        >
                                                            <RotateCcw className="size-3.5" />
                                                            Practice again
                                                        </Button>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        )}
                    </div>

                    {/* RIGHT: Hero Deck Snapshot & Subject Decks Rail */}
                    <div className="space-y-4 lg:col-span-4">
                        <section className="hero-material overflow-hidden rounded-[24px]">
                            <div className="p-5 sm:p-6">
                                <span className="eyebrow-mono opacity-75">{avgAccuracy !== null ? 'Session recall' : 'Deck snapshot'}</span>
                                <div className="mt-1.5 flex items-baseline gap-2">
                                    <span className="tabular-num text-3xl leading-none font-bold tracking-[-0.03em] sm:text-4xl">
                                        {avgAccuracy !== null ? `${avgAccuracy}%` : pendingExercises.length}
                                    </span>
                                    <span className="text-xs opacity-75">
                                        {avgAccuracy !== null
                                            ? `${reviewedExercises.length} of ${totalCards} reviewed`
                                            : pendingExercises.length === 1
                                              ? 'card ready'
                                              : 'cards ready'}
                                    </span>
                                </div>

                                <div
                                    className="mt-4 h-1.5 w-full overflow-hidden rounded-full"
                                    style={{ backgroundColor: 'color-mix(in srgb, currentColor 16%, transparent)' }}
                                >
                                    <div
                                        className="h-full rounded-full transition-[width] duration-200 ease-[var(--ease-out)]"
                                        style={{
                                            width: `${avgAccuracy !== null ? avgAccuracy : reviewedPct}%`,
                                            backgroundColor: 'currentColor',
                                        }}
                                    />
                                </div>

                                <button
                                    type="button"
                                    onClick={() => startSmartPractice()}
                                    className="pressable mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
                                    style={{
                                        backgroundColor: 'color-mix(in srgb, currentColor 14%, transparent)',
                                    }}
                                >
                                    <Zap className="size-3.5" />
                                    Generate from notes
                                </button>
                            </div>

                            <div
                                className="grid grid-cols-2 divide-x border-t text-xs"
                                style={{
                                    borderColor: 'color-mix(in srgb, currentColor 14%, transparent)',
                                }}
                            >
                                <div className="px-4 py-3">
                                    <p className="eyebrow-mono opacity-65">Ready</p>
                                    <p className="tabular-num mt-0.5 text-sm font-semibold">{pendingExercises.length} cards</p>
                                </div>
                                <div className="px-4 py-3" style={{ borderColor: 'color-mix(in srgb, currentColor 14%, transparent)' }}>
                                    <p className="eyebrow-mono opacity-65">Deck XP</p>
                                    <p className="tabular-num mt-0.5 text-sm font-semibold">+{potentialXp} XP</p>
                                </div>
                            </div>
                        </section>

                        {insights.length > 0 && (
                            <Card>
                                <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
                                    <div>
                                        <p className="eyebrow-mono text-muted-foreground">By subject</p>
                                        <CardTitle className="mt-0.5 text-[15px] font-semibold tracking-[-0.015em]">Subject decks</CardTitle>
                                    </div>
                                    <span className="surface-tile text-muted-foreground tabular-num rounded-full px-2 py-0.5 text-[11px] leading-none font-semibold">
                                        {insights.length}
                                    </span>
                                </CardHeader>
                                <CardContent className="space-y-2">
                                    {insights.map((insight) => {
                                        const isSelected = filters.subject_id === String(insight.subject_id);
                                        const tones = harmonizeSubjectColor(insight.subject_color, theme.seed, isDark, theme.harmonize);

                                        return (
                                            <div
                                                key={insight.subject_id}
                                                className={cn(
                                                    'flex items-center justify-between gap-2 rounded-2xl p-3 transition-[background-color,box-shadow] duration-150',
                                                    isSelected
                                                        ? 'bg-[var(--md-secondary-container)]/55 ring-1 ring-primary/40'
                                                        : 'surface-tile',
                                                )}
                                                style={
                                                    insight.is_weak_area && !isSelected
                                                        ? {
                                                              backgroundColor: 'color-mix(in srgb, var(--c-warn-ctr) 26%, var(--md-surface-2))',
                                                              boxShadow: 'inset 0 0 0 1px color-mix(in srgb, var(--c-warn) 38%, transparent)',
                                                          }
                                                        : undefined
                                                }
                                            >
                                                <button
                                                    type="button"
                                                    className="min-w-0 flex-1 text-left"
                                                    onClick={() => filterBySubject(isSelected ? '' : String(insight.subject_id))}
                                                >
                                                    <div className="flex items-center gap-2">
                                                        <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: tones.color }} />
                                                        <span className="truncate text-sm font-semibold">{insight.subject_name}</span>
                                                        {insight.is_weak_area && (
                                                            <AlertTriangle
                                                                className="size-3.5 shrink-0"
                                                                style={{ color: 'var(--c-warn)' }}
                                                                aria-label="Needs review"
                                                            />
                                                        )}
                                                    </div>
                                                    <p className="text-muted-foreground mt-0.5 truncate pl-4.5 text-xs">
                                                        {insight.average_score !== null ? `${insight.average_score}% recall` : 'Not practiced yet'}
                                                        {insight.pending_count > 0 ? ` · ${insight.pending_count} ready` : ''}
                                                    </p>
                                                </button>

                                                <Button
                                                    type="button"
                                                    size="icon"
                                                    variant={insight.is_weak_area ? 'default' : 'secondary'}
                                                    className="size-8 shrink-0 rounded-full"
                                                    onClick={() => startSmartPractice(insight.subject_id)}
                                                    aria-label={`Practice ${insight.subject_name}`}
                                                    title={`Practice ${insight.subject_name}`}
                                                >
                                                    <Zap className="size-3.5" />
                                                </Button>
                                            </div>
                                        );
                                    })}
                                </CardContent>
                            </Card>
                        )}
                    </div>
                </div>

                <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                    <DialogContent className="sm:max-w-lg">
                        <DialogHeader>
                            <DialogTitle>New flashcard</DialogTitle>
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
                                <Label htmlFor="custom-hint">Hint (optional)</Label>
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
                                    placeholder="Write the clear answer you want to remember…"
                                    required
                                />
                                <InputError message={customForm.errors.reference_answer} />
                            </div>

                            <DialogFooter>
                                <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
                                    Cancel
                                </Button>
                                <Button type="submit" disabled={customForm.processing}>
                                    Save flashcard
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>
            </div>
        </AppLayout>
    );
}
