import AppLogo from '@/components/app-logo';
import AppLogoIcon from '@/components/app-logo-icon';
import BrandScope from '@/components/brand-scope';
import { Button } from '@/components/ui/button';
import { type SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import { Check } from 'lucide-react';

const HIGHLIGHTS = [
    { title: 'Assignments & tasks', detail: 'Everything due today in one calm list.' },
    { title: 'Study sessions', detail: 'A gentle focus timer that logs your progress.' },
    { title: 'Notes & everyday wins', detail: 'XP, levels and streaks that cheer, never nag.' },
];

export default function Welcome() {
    const { auth } = usePage<SharedData>().props;

    return (
        <BrandScope className="bg-background text-foreground flex min-h-svh flex-col">
            <Head title="Welcome" />

            <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-6 py-6 md:px-10">
                <Link href={route('home')} className="rounded-xl">
                    <AppLogo />
                </Link>
                <nav className="flex items-center gap-2">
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

            <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-12 px-6 py-10 md:px-10 lg:grid-cols-[1.1fr_0.9fr] lg:py-16">
                <section className="max-w-xl">
                    <p className="eyebrow-mono mb-4 text-[#B33F53] dark:text-[#E58B96]">Your personal hub</p>
                    <h1 className="text-4xl leading-[1.05] font-extrabold tracking-[-0.04em] sm:text-5xl lg:text-6xl">
                        A warm little hub for getting things done.
                    </h1>
                    <p className="text-muted-foreground mt-5 text-base leading-relaxed sm:text-lg">
                        Pcake keeps your assignments, study sessions, notes and everyday wins in one cosy place. It cheers you on, and it never makes
                        you feel bad for taking a break.
                    </p>
                    <div className="mt-8 flex flex-wrap gap-3">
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
                            <li key={item.title} className="bg-card border-border rounded-3xl border p-4">
                                <p className="text-sm font-bold tracking-[-0.01em]">{item.title}</p>
                                <p className="text-muted-foreground mt-1 text-xs leading-relaxed">{item.detail}</p>
                            </li>
                        ))}
                    </ul>
                </section>

                <section
                    aria-label="A peek at Pcake"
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
                            <div key={row.label} className="flex items-center gap-3 rounded-2xl bg-white/[0.06] px-4 py-3">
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

                    <div className="mt-8 flex items-center justify-between rounded-2xl bg-[#3B151D] px-4 py-3">
                        <span className="text-sm font-semibold">Level 4</span>
                        <span className="eyebrow-mono text-[#FFDF8C]">120 XP to Level 5</span>
                    </div>
                </section>
            </main>

            <footer className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-2 px-6 py-6 text-xs sm:flex-row md:px-10">
                <span className="text-muted-foreground">Pcake · a warm little hub.</span>
                <span className="text-muted-foreground">Made for steady days, not perfect ones.</span>
            </footer>
        </BrandScope>
    );
}
