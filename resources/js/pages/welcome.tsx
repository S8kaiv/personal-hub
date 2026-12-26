import AppLogo from '@/components/app-logo';
import AppLogoIcon from '@/components/app-logo-icon';
import BrandScope from '@/components/brand-scope';
import { ensureGsapEases, GSAP_EASE, useIsomorphicLayoutEffect } from '@/components/gsap-motion';
import { Button } from '@/components/ui/button';
import { useAppearance } from '@/hooks/use-appearance';
import { type SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import gsap from 'gsap';
import { Check, Moon, Sun } from 'lucide-react';
import { useRef } from 'react';

const HIGHLIGHTS = [
    { title: 'Assignments & tasks', detail: 'Everything due today in one calm list.' },
    { title: 'Study sessions', detail: 'A gentle focus timer that logs your progress.' },
    { title: 'Notes & everyday wins', detail: 'XP, levels and streaks that cheer, never nag.' },
];

export default function Welcome() {
    const { auth } = usePage<SharedData>().props;
    const { isDark, updateAppearance } = useAppearance();
    const mainRef = useRef<HTMLElement | null>(null);

    useIsomorphicLayoutEffect(() => {
        const main = mainRef.current;
        if (!main) return;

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
                    gsap.fromTo(main, { opacity: 0 }, { opacity: 1, duration: 0.22, ease: 'power2.out', clearProps: 'opacity' });
                    return;
                }

                const tl = gsap.timeline({ defaults: { ease: GSAP_EASE.out } });
                tl.fromTo(
                    main.querySelectorAll('[data-hero-copy]'),
                    { opacity: 0, y: 20 },
                    { opacity: 1, y: 0, duration: 0.78, stagger: 0.1, clearProps: 'transform,opacity' },
                    0,
                )
                    .fromTo(
                        main.querySelectorAll('[data-hero-preview]'),
                        { opacity: 0, y: 22, scale: 0.97 },
                        { opacity: 1, y: 0, scale: 1, duration: 0.84, clearProps: 'transform,opacity' },
                        0.18,
                    )
                    .fromTo(
                        main.querySelectorAll('[data-hero-highlight]'),
                        { opacity: 0, y: 16 },
                        { opacity: 1, y: 0, duration: 0.66, stagger: 0.09, clearProps: 'transform,opacity' },
                        0.34,
                    )
                    .fromTo(
                        main.querySelectorAll('[data-hero-preview-row]'),
                        { opacity: 0, y: 12 },
                        { opacity: 1, y: 0, duration: 0.62, stagger: 0.09, clearProps: 'transform,opacity' },
                        0.42,
                    );
            },
            main,
        );

        return () => mm.revert();
    }, []);

    return (
        <BrandScope className="bg-background text-foreground flex min-h-svh flex-col">
            <Head title="Welcome" />

            <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-6 py-6 md:px-10">
                <Link href={route('home')} className="rounded-xl">
                    <AppLogo />
                </Link>
                <nav className="flex items-center gap-2">
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => updateAppearance(isDark ? 'light' : 'dark')}
                        aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                        title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                        className="pressable rounded-full"
                    >
                        {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
                    </Button>
                    {auth.user ? (
                        <Button asChild>
                            <Link href={route('dashboard')}>Dashboard</Link>
                        </Button>
                    ) : (
                        <>
                            <Button asChild variant="ghost">
                                <Link href={route('login')}>Log in</Link>
                            </Button>
                            <Button asChild>
                                <Link href={route('register')}>Get started</Link>
                            </Button>
                        </>
                    )}
                </nav>
            </header>

            <main ref={mainRef} className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-12 px-6 py-10 md:px-10 lg:grid-cols-[1.1fr_0.9fr] lg:py-16">
                <section className="max-w-xl">
                    <p data-hero-copy className="eyebrow-mono mb-4 text-[#B33F53] dark:text-[#E58B96]">
                        Your personal hub
                    </p>
                    <h1 data-hero-copy className="text-4xl leading-[1.05] font-extrabold tracking-[-0.04em] sm:text-5xl lg:text-6xl">
                        A warm little hub for getting things done.
                    </h1>
                    <p data-hero-copy className="text-muted-foreground mt-5 text-base leading-relaxed sm:text-lg">
                        Pancake keeps your assignments, study sessions, notes and everyday wins in one cosy place. It cheers you on, and it never makes
                        you feel bad for taking a break.
                    </p>
                    <div data-hero-copy className="mt-8 flex flex-wrap gap-3">
                        {auth.user ? (
                            <Button asChild size="lg">
                                <Link href={route('dashboard')}>Open dashboard</Link>
                            </Button>
                        ) : (
                            <>
                                <Button asChild size="lg">
                                    <Link href={route('register')}>Get started</Link>
                                </Button>
                                <Button asChild size="lg" variant="outline">
                                    <Link href={route('login')}>Log in</Link>
                                </Button>
                            </>
                        )}
                    </div>

                    <ul className="mt-10 grid gap-4 sm:grid-cols-3">
                        {HIGHLIGHTS.map((item) => (
                            <li key={item.title} data-hero-highlight className="bg-card border-border rounded-3xl border p-4">
                                <p className="text-sm font-bold tracking-[-0.01em]">{item.title}</p>
                                <p className="text-muted-foreground mt-1 text-xs leading-relaxed">{item.detail}</p>
                            </li>
                        ))}
                    </ul>
                </section>

                <section
                    data-hero-preview
                    aria-label="A peek at Pancake"
                    className="relative overflow-hidden rounded-[2rem] bg-[#1E120B] p-8 text-[#FFEBD2] shadow-[0_24px_60px_-28px_rgba(58,35,22,0.5)] dark:bg-[#2A1A14]"
                >
                    <div className="pointer-events-none absolute -top-24 -right-20 size-64 rounded-full bg-[#D65A6A]/25 blur-3xl" />
                    <div className="flex items-center gap-4">
                        <AppLogoIcon className="size-16 shrink-0" />
                        <div>
                            <p className="eyebrow-mono text-[#FFDF8C]">Today</p>
                            <p className="mt-1 text-xl font-extrabold tracking-[-0.03em]">One thing at a time.</p>
                        </div>
                    </div>

                    <div className="mt-8 space-y-3">
                        {[
                            { label: 'Finish reading notes', meta: 'Done · +20 XP', done: true },
                            { label: 'Study session · 25 min', meta: 'In progress · Algorithms', done: false },
                            { label: 'Plan tomorrow', meta: '2 tasks', done: false },
                        ].map((row) => (
                            <div key={row.label} data-hero-preview-row className="flex items-center gap-3 rounded-2xl bg-white/[0.06] px-4 py-3">
                                <span
                                    className={
                                        row.done
                                            ? 'flex size-6 shrink-0 items-center justify-center rounded-full bg-[#FFDF8C] text-[#3A2316]'
                                            : 'flex size-6 shrink-0 items-center justify-center rounded-full border-2 border-[#FFEBD2]/35'
                                    }
                                >
                                    {row.done && <Check className="size-3.5 stroke-[3]" />}
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span
                                        className={
                                            row.done
                                                ? 'block truncate text-sm font-semibold text-[#FFEBD2]/60 line-through'
                                                : 'block truncate text-sm font-semibold'
                                        }
                                    >
                                        {row.label}
                                    </span>
                                    <span className="block truncate text-xs text-[#FFEBD2]/60">{row.meta}</span>
                                </span>
                            </div>
                        ))}
                    </div>

                    <div data-hero-preview-row className="mt-8 flex items-center justify-between rounded-2xl bg-[#3B151D] px-4 py-3">
                        <span className="text-sm font-semibold">Level 4</span>
                        <span className="eyebrow-mono text-[#FFDF8C]">120 XP to Level 5</span>
                    </div>
                </section>
            </main>

            <footer className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-2 px-6 py-6 text-xs sm:flex-row md:px-10">
                <span className="text-muted-foreground">Pancake · a warm little hub.</span>
                <div className="text-muted-foreground flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
                    <Link href={route('legal.privacy')} className="hover:text-foreground transition-colors">
                        Privacy
                    </Link>
                    <Link href={route('legal.terms')} className="hover:text-foreground transition-colors">
                        Terms
                    </Link>
                    <Link href={route('legal.support')} className="hover:text-foreground transition-colors">
                        Support
                    </Link>
                    <Link href={route('legal.account-deletion')} className="hover:text-foreground transition-colors">
                        Delete account
                    </Link>
                </div>
            </footer>
        </BrandScope>
    );
}
