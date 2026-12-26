import AppLogo from '@/components/app-logo';
import BrandScope from '@/components/brand-scope';
import { ensureGsapEases, GSAP_EASE, useIsomorphicLayoutEffect } from '@/components/gsap-motion';
import { Button } from '@/components/ui/button';
import { useAppearance } from '@/hooks/use-appearance';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import gsap from 'gsap';
import { ArrowRight, Check, Copy, LifeBuoy, Mail, Moon, ShieldCheck, Sun, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';

type LegalPageKey = 'privacy' | 'terms' | 'support' | 'account-deletion';

interface LegalProps {
    page: LegalPageKey;
    supportEmail: string;
}

const NAV_TABS: { key: LegalPageKey; label: string; href: string }[] = [
    { key: 'privacy', label: 'Privacy', href: '/privacy' },
    { key: 'terms', label: 'Terms', href: '/terms' },
    { key: 'support', label: 'Support', href: '/support' },
    { key: 'account-deletion', label: 'Delete account', href: '/account-deletion' },
];

const PRIVACY_LABELS = [
    { k: 'Tracking', v: 'None', sub: 'Zero ad SDKs or trackers' },
    { k: 'Data sold', v: 'Never', sub: 'Private to your account' },
    { k: 'External APIs', v: '2 services', sub: 'Resend + FX rates' },
    { k: 'Erasure', v: 'Instant', sub: 'Self-serve in Profile' },
];

const PRIVACY_CLAUSES = [
    {
        plain: 'We only store what you deliberately add to Pancake so your tasks, notes, study sessions, and wallets sync across your devices.',
        heading: '1. Information we collect',
        formal: 'When you register and use Pancake, we store your name, email address, password hash, preferred currency, browser timezone, notification preferences, and the content you create (subjects, assignments, tasks, notes, study sessions, practice exercises, finance accounts, categories, transactions, and XP progress).',
    },
    {
        plain: 'We never run third-party ad trackers, never profile you for marketing, and never sell or rent your data to anyone.',
        heading: '2. How we use your information',
        formal: 'Your data is used solely to operate, secure, and synchronize your personal workspace, calculate progress and finance summaries, and send account or optional daily reminder emails that you control in Settings.',
    },
    {
        plain: 'Only two outside services ever touch a request: Resend sends your emails, and Frankfurter returns public currency exchange rates without knowing who you are.',
        heading: '3. Third-party services',
        formal: 'Transactional and optional daily digest emails are delivered via Resend. Live currency conversion queries the Frankfurter API using currency codes only — no personal identifiers, balances, or transaction descriptions are ever transmitted.',
    },
    {
        plain: 'Your data stays as long as your account is active. When you delete your account, everything is wiped immediately with no hidden retention window.',
        heading: '4. Data retention & deletion',
        formal: 'You may permanently delete your account and all associated database records at any time from Settings → Profile → Delete account, or by contacting support from your registered email address.',
    },
];

const DATA_MATRIX = [
    { service: 'Pancake Database', sent: 'Account profile, tasks, notes, study & finance logs', purpose: 'Core workspace sync across web & mobile' },
    { service: 'Resend (Email)', sent: 'Email address, name, auth or daily reminder text', purpose: 'Password resets & optional morning digest' },
    { service: 'Frankfurter FX API', sent: 'Currency codes only (zero personal data)', purpose: 'Live exchange-rate conversion in Settings' },
];

const TERMS_LABELS = [
    { k: 'License', v: 'Personal', sub: 'Built for everyday focus' },
    { k: 'Ownership', v: '100% yours', sub: 'You own everything you write' },
    { k: 'Core app', v: 'As-is', sub: 'No financial/legal advice' },
    { k: 'Leave anytime', v: 'No lock-in', sub: 'Delete account in seconds' },
];

const TERMS_CLAUSES = [
    {
        plain: 'Be honest with your account info, keep your password safe, and use Pancake for lawful personal productivity — not abuse or scraping.',
        heading: '1. Your account & acceptable use',
        formal: 'You are responsible for maintaining the confidentiality of your credentials and for all activity under your account. You agree not to misuse, disrupt, reverse-engineer, or attempt unauthorized access to Pancake or other users’ data.',
    },
    {
        plain: 'Everything you type into Pancake — notes, tasks, study plans, budgets — belongs to you. We only host it so the app works for you.',
        heading: '2. Content ownership',
        formal: 'You retain all rights to the content you create in Pancake. You grant us a limited license solely to store, process, and display your content back to you across your signed-in sessions.',
    },
    {
        plain: 'Pancake’s finance tools are a personal notebook for your numbers — not a bank, accountant, or regulated financial advisor.',
        heading: '3. Finance tracking & exchange rates',
        formal: 'Balances, safe-to-spend estimates, and live or fallback exchange rates are informational aids entered manually by you. Pancake does not connect to bank accounts, move money, or guarantee rate accuracy.',
    },
    {
        plain: 'We work hard to keep Pancake fast and reliable, and we’ll always give you a clear way out if you stop using it.',
        heading: '4. Service availability & termination',
        formal: 'Pancake is provided “as is” without warranties of uninterrupted availability. You may terminate your account at any time via Profile settings; we may suspend accounts involved in abuse or security threats.',
    },
];

const SUPPORT_CARDS = [
    {
        title: 'Account & password help',
        body: 'Forgot your password? Use “Forgot password?” on Sign in for a reset link, or email us if you lost access to your inbox.',
    },
    {
        title: 'Reminders & timezone',
        body: 'Pancake auto-detects your browser timezone so daily digest emails arrive in your morning. Toggle them anytime in Settings → Profile.',
    },
    {
        title: 'Bug reports & feedback',
        body: 'Spotted a rough edge or have a feature idea? Send your device/browser and a quick screenshot to our support email.',
    },
];

const PAGE_TITLES: Record<LegalPageKey, string> = {
    privacy: 'Privacy Policy',
    terms: 'Terms of Service',
    support: 'Support',
    'account-deletion': 'Delete Account',
};

export default function Legal({ page, supportEmail }: LegalProps) {
    const { auth } = usePage<SharedData>().props;
    const { isDark, updateAppearance } = useAppearance();
    const [copied, setCopied] = useState(false);
    const stageRef = useRef<HTMLElement | null>(null);

    const isEditorial = page === 'privacy' || page === 'terms';

    useIsomorphicLayoutEffect(() => {
        const stage = stageRef.current;
        if (!stage) return;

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
                    gsap.fromTo(stage, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: 'power2.out', clearProps: 'opacity' });
                    return;
                }

                const tl = gsap.timeline({ defaults: { ease: GSAP_EASE.out } });
                tl.fromTo(
                    stage.querySelectorAll('[data-legal-card]'),
                    { opacity: 0, y: 18, scale: 0.985 },
                    { opacity: 1, y: 0, scale: 1, duration: 0.56, clearProps: 'transform,opacity' },
                    0,
                ).fromTo(
                    stage.querySelectorAll('[data-legal-item]'),
                    { opacity: 0, y: 12 },
                    {
                        opacity: 1,
                        y: 0,
                        duration: 0.48,
                        stagger: (index) => Math.min(index, 6) * 0.045,
                        clearProps: 'transform,opacity',
                    },
                    0.1,
                );
            },
            stage,
        );

        return () => mm.revert();
    }, [page]);

    const copyEmail = async () => {
        try {
            await navigator.clipboard.writeText(supportEmail);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1800);
        } catch {
            window.location.href = `mailto:${supportEmail}`;
        }
    };

    return (
        <BrandScope className="relative flex min-h-dvh flex-col overflow-x-clip bg-[#FBF3E4] text-[#2D1A10] dark:bg-[#1E120B] dark:text-[#FFF1E0]">
            <Head title={PAGE_TITLES[page]} />

            {/* Subtle warm Pancake ambient backdrop (brand-locked; never leaks Material You seeds) */}
            <div
                aria-hidden="true"
                className="pointer-events-none fixed inset-0 dark:hidden"
                style={{
                    backgroundImage:
                        'radial-gradient(58% 46% at 86% 6%, rgba(179, 63, 83, 0.11), transparent 64%), radial-gradient(46% 38% at 10% 94%, rgba(180, 118, 42, 0.10), transparent 64%)',
                }}
            />
            <div
                aria-hidden="true"
                className="pointer-events-none fixed inset-0 hidden dark:block"
                style={{
                    backgroundImage:
                        'radial-gradient(58% 46% at 86% 6%, rgba(214, 90, 106, 0.16), transparent 64%), radial-gradient(46% 38% at 10% 94%, rgba(245, 203, 134, 0.08), transparent 64%)',
                }}
            />

            <header className="relative z-10 mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-3 px-6 py-6 md:px-10 lg:grid lg:grid-cols-[1fr_auto_1fr]">
                <Link href={route('home')} className="justify-self-start rounded-xl text-[#2D1A10] dark:text-[#FFF1E0]">
                    <AppLogo />
                </Link>

                <div className="order-3 flex w-full justify-center lg:order-2 lg:w-auto lg:justify-self-center">
                    <nav
                        aria-label="Legal and support pages"
                        className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-[#DFCBB0] bg-[#FFF9F0]/95 p-1 shadow-[0_6px_18px_-12px_rgba(45,26,16,0.22)] backdrop-blur-xs dark:border-[#4F382B] dark:bg-[#271912]/95"
                    >
                        {NAV_TABS.map((tab) => {
                            const active = tab.key === page;
                            return (
                                <Link
                                    key={tab.key}
                                    href={tab.href}
                                    preserveScroll={false}
                                    className={cn(
                                        'pressable shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150',
                                        active
                                            ? 'bg-[#B33F53] text-white shadow-xs'
                                            : 'text-[#553E30] hover:bg-[#F5E9D6] hover:text-[#2D1A10] dark:text-[#DFC9B4] dark:hover:bg-[#33221A] dark:hover:text-[#FFF1E0]',
                                    )}
                                >
                                    {tab.label}
                                </Link>
                            );
                        })}
                    </nav>
                </div>

                <div className="order-2 flex items-center gap-2 lg:order-3 lg:justify-self-end">
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => updateAppearance(isDark ? 'light' : 'dark')}
                        aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                        title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                        className="pressable rounded-full text-[#3A2316] hover:bg-[#F5E9D6] dark:text-[#FFF1E0] dark:hover:bg-[#33221A]"
                    >
                        {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
                    </Button>
                    {auth?.user ? (
                        <Button asChild className="bg-[#B33F53] text-white hover:bg-[#9E3547]">
                            <Link href={route('dashboard')}>Dashboard</Link>
                        </Button>
                    ) : (
                        <>
                            <Button
                                asChild
                                variant="ghost"
                                className="text-[#2D1A10] hover:bg-[#F5E9D6] dark:text-[#FFF1E0] dark:hover:bg-[#33221A]"
                            >
                                <Link href={route('login')}>Log in</Link>
                            </Button>
                            <Button asChild className="bg-[#B33F53] text-white hover:bg-[#9E3547]">
                                <Link href={route('register')}>Get started</Link>
                            </Button>
                        </>
                    )}
                </div>
            </header>

            <main
                ref={stageRef}
                className={cn(
                    'relative z-10 mx-auto w-full flex-1 px-4 pt-3 pb-14 sm:px-6 md:px-10',
                    isEditorial ? 'max-w-4xl' : 'max-w-[680px]',
                )}
            >
                {/* CONCEPT C (Privacy & Terms): Privacy Nutrition Labels + 2-Column Plain-English Split inside a crisp B sheet */}
                {isEditorial && (
                    <article
                        data-legal-card
                        className="rounded-[28px] border border-[#DFCBB0] bg-[#FFF9F0] p-5 text-[#2D1A10] shadow-[0_24px_56px_-28px_rgba(45,26,16,0.16)] sm:p-8 dark:border-[#4F382B] dark:bg-[#271912] dark:text-[#FFF1E0] dark:shadow-[0_28px_60px_-28px_rgba(0,0,0,0.72)]"
                    >
                        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#DFCBB0] pb-5 dark:border-[#4F382B]">
                            <div>
                                <p className="eyebrow-mono text-[11px] font-bold tracking-[0.12em] text-[#7C4D1E] uppercase dark:text-[#F5CB86]">
                                    {page === 'privacy' ? 'Privacy & Trust' : 'Terms & Ownership'}
                                </p>
                                <h1 className="mt-1 text-2xl font-extrabold tracking-[-0.03em] text-[#2D1A10] sm:text-3xl dark:text-[#FFF1E0]">
                                    {PAGE_TITLES[page]}
                                </h1>
                                <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-[#4E382B] dark:text-[#E3CEBA]">
                                    {page === 'privacy'
                                        ? 'Plain-English honesty alongside the formal policy required by Apple and Google — no dark patterns, no ad trackers.'
                                        : 'Clear, human-readable ground rules for using Pancake as your daily study, task, and finance hub.'}
                                </p>
                            </div>
                            <span className="eyebrow-mono rounded-full border border-[#DEC8AA] bg-[#F5E9D6] px-3 py-1 text-[11px] font-semibold text-[#4E382B] dark:border-[#5B4133] dark:bg-[#33221A] dark:text-[#E3CEBA]">
                                Effective Dec 2026
                            </span>
                        </div>

                        {/* 4 Apple-style summary label tiles */}
                        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                            {(page === 'privacy' ? PRIVACY_LABELS : TERMS_LABELS).map((tile) => (
                                <div
                                    key={tile.k}
                                    data-legal-item
                                    className="rounded-2xl border border-[#DEC8AA] bg-[#F5E9D6] p-3.5 dark:border-[#5B4133] dark:bg-[#33221A]"
                                >
                                    <p className="eyebrow-mono text-[10.5px] font-bold tracking-[0.1em] text-[#754719] uppercase dark:text-[#F5CB86]">
                                        {tile.k}
                                    </p>
                                    <p className="mt-1 text-base font-extrabold tracking-[-0.02em] text-[#2D1A10] dark:text-[#FFF1E0]">
                                        {tile.v}
                                    </p>
                                    <p className="mt-0.5 text-xs leading-snug text-[#4E382B] dark:text-[#E3CEBA]">{tile.sub}</p>
                                </div>
                            ))}
                        </div>

                        {/* 2-Column Plain-English Split rows */}
                        <div className="mt-6 space-y-3.5">
                            {(page === 'privacy' ? PRIVACY_CLAUSES : TERMS_CLAUSES).map((clause) => (
                                <section
                                    key={clause.heading}
                                    data-legal-item
                                    className="grid gap-3.5 rounded-2xl border border-[#DFCBB0] bg-[#FBF3E4]/85 p-4 md:grid-cols-[0.88fr_1.12fr] md:gap-5 md:p-5 dark:border-[#523A2D] dark:bg-[#1E120B]/75"
                                >
                                    <div className="rounded-xl border border-[#EAC6CC] border-l-[3px] border-l-[#B33F53] bg-[#FBE9EB] px-3.5 py-3 dark:border-[#6B333C] dark:border-l-[#F9A3AF] dark:bg-[#3E2024]">
                                        <p className="eyebrow-mono text-[10.5px] font-bold tracking-[0.11em] text-[#96283C] uppercase dark:text-[#FFB3BD]">
                                            In plain English
                                        </p>
                                        <p className="mt-1 text-[13.5px] leading-relaxed font-medium text-[#3A2316] dark:text-[#FFF1E0]">
                                            {clause.plain}
                                        </p>
                                    </div>
                                    <div className="flex flex-col justify-center">
                                        <h2 className="text-[15px] font-bold tracking-[-0.015em] text-[#2D1A10] dark:text-[#FFF1E0]">
                                            {clause.heading}
                                        </h2>
                                        <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#4E382B] dark:text-[#E3CEBA]">{clause.formal}</p>
                                    </div>
                                </section>
                            ))}
                        </div>

                        {/* Stripe-style Data & Third-Party Matrix on Privacy */}
                        {page === 'privacy' && (
                            <section data-legal-item className="mt-6">
                                <h2 className="mb-2.5 text-[15px] font-bold tracking-[-0.015em] text-[#2D1A10] dark:text-[#FFF1E0]">
                                    Data &amp; third-party overview
                                </h2>
                                <div className="overflow-x-auto rounded-2xl border border-[#DFCBB0] dark:border-[#523A2D]">
                                    <table className="w-full min-w-[480px] border-collapse text-left text-[13px]">
                                        <thead>
                                            <tr className="border-b border-[#DEC8AA] bg-[#F5E9D6] dark:border-[#5B4133] dark:bg-[#33221A]">
                                                <th className="eyebrow-mono px-4 py-2.5 text-[10.5px] font-bold tracking-[0.09em] text-[#754719] uppercase dark:text-[#F5CB86]">
                                                    Service
                                                </th>
                                                <th className="eyebrow-mono px-4 py-2.5 text-[10.5px] font-bold tracking-[0.09em] text-[#754719] uppercase dark:text-[#F5CB86]">
                                                    Data involved
                                                </th>
                                                <th className="eyebrow-mono px-4 py-2.5 text-[10.5px] font-bold tracking-[0.09em] text-[#754719] uppercase dark:text-[#F5CB86]">
                                                    Purpose
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-[#DFCBB0] bg-[#FFF9F0] dark:divide-[#4F382B] dark:bg-[#271912]">
                                            {DATA_MATRIX.map((row) => (
                                                <tr key={row.service}>
                                                    <td className="px-4 py-3 font-semibold text-[#2D1A10] dark:text-[#FFF1E0]">{row.service}</td>
                                                    <td className="px-4 py-3 text-[#4E382B] dark:text-[#E3CEBA]">{row.sent}</td>
                                                    <td className="px-4 py-3 text-[#4E382B] dark:text-[#E3CEBA]">{row.purpose}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </section>
                        )}

                        <div
                            data-legal-item
                            className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DEC8AA] bg-[#F5E9D6] px-4 py-3.5 dark:border-[#5B4133] dark:bg-[#33221A]"
                        >
                            <div className="flex items-center gap-2.5 text-[13px]">
                                <ShieldCheck className="size-4 shrink-0 text-[#9E2E42] dark:text-[#F9A3AF]" />
                                <span className="text-[#4E382B] dark:text-[#E3CEBA]">
                                    Questions about {page === 'privacy' ? 'your privacy' : 'these terms'}? Write to{' '}
                                    <a
                                        href={`mailto:${supportEmail}`}
                                        className="font-semibold text-[#2D1A10] underline underline-offset-4 dark:text-[#FFF1E0]"
                                    >
                                        {supportEmail}
                                    </a>
                                    .
                                </span>
                            </div>
                            <Link
                                href="/account-deletion"
                                className="text-[13px] font-bold text-[#9E2E42] hover:underline dark:text-[#F9A3AF]"
                            >
                                Delete account info →
                            </Link>
                        </div>
                    </article>
                )}

                {/* CONCEPT B (Support): Calm Centered Single-Column Sheet */}
                {page === 'support' && (
                    <section
                        data-legal-card
                        className="rounded-[28px] border border-[#DFCBB0] bg-[#FFF9F0] p-5 text-[#2D1A10] shadow-[0_24px_56px_-28px_rgba(45,26,16,0.16)] sm:p-8 dark:border-[#4F382B] dark:bg-[#271912] dark:text-[#FFF1E0] dark:shadow-[0_28px_60px_-28px_rgba(0,0,0,0.72)]"
                    >
                        <div className="flex items-start justify-between gap-3 border-b border-[#DFCBB0] pb-5 dark:border-[#4F382B]">
                            <div>
                                <p className="eyebrow-mono text-[11px] font-bold tracking-[0.12em] text-[#7C4D1E] uppercase dark:text-[#F5CB86]">
                                    Pancake Support
                                </p>
                                <h1 className="mt-1 text-2xl font-extrabold tracking-[-0.03em] text-[#2D1A10] sm:text-3xl dark:text-[#FFF1E0]">
                                    How can we help?
                                </h1>
                                <p className="mt-1.5 text-sm leading-relaxed text-[#4E382B] dark:text-[#E3CEBA]">
                                    Real human help without ticket portals — reach us directly by email or check the quick answers below.
                                </p>
                            </div>
                            <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl border border-[#EAC6CC] bg-[#FBE9EB] text-[#96283C] dark:border-[#6B333C] dark:bg-[#3E2024] dark:text-[#FFB3BD]">
                                <LifeBuoy className="size-5" />
                            </span>
                        </div>

                        <div
                            data-legal-item
                            className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAC6CC] bg-[#FBE9EB] p-4 dark:border-[#6B333C] dark:bg-[#3E2024]"
                        >
                            <div className="min-w-0">
                                <p className="eyebrow-mono text-[10.5px] font-bold tracking-[0.11em] text-[#96283C] uppercase dark:text-[#FFB3BD]">
                                    Direct email
                                </p>
                                <p className="mt-0.5 truncate text-[15px] font-bold text-[#2D1A10] dark:text-[#FFF1E0]">{supportEmail}</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={copyEmail}
                                    className="pressable rounded-full border-[#C9A896] bg-[#FFF9F0] text-[#2D1A10] hover:bg-[#F5E9D6] dark:border-[#7B5A49] dark:bg-[#271912] dark:text-[#FFF1E0] dark:hover:bg-[#36231A]"
                                >
                                    {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                                    {copied ? 'Copied' : 'Copy'}
                                </Button>
                                <Button asChild size="sm" className="pressable rounded-full bg-[#B33F53] font-bold text-white hover:bg-[#9E3547]">
                                    <a href={`mailto:${supportEmail}?subject=${encodeURIComponent('Pancake Support')}`}>
                                        <Mail className="size-3.5" />
                                        Email support
                                    </a>
                                </Button>
                            </div>
                        </div>

                        <div className="mt-5 space-y-3">
                            {SUPPORT_CARDS.map((item) => (
                                <div
                                    key={item.title}
                                    data-legal-item
                                    className="rounded-2xl border border-[#DEC8AA] bg-[#F5E9D6] p-4 dark:border-[#5B4133] dark:bg-[#33221A]"
                                >
                                    <h2 className="text-[15px] font-bold tracking-[-0.015em] text-[#2D1A10] dark:text-[#FFF1E0]">
                                        {item.title}
                                    </h2>
                                    <p className="mt-1 text-[13.5px] leading-relaxed text-[#4E382B] dark:text-[#E3CEBA]">{item.body}</p>
                                </div>
                            ))}
                        </div>

                        <div data-legal-item className="mt-5 flex flex-wrap items-center justify-between gap-2 pt-2 text-[13px]">
                            <Link
                                href="/privacy"
                                className="font-semibold text-[#553E30] hover:text-[#2D1A10] hover:underline dark:text-[#DFC9B4] dark:hover:text-[#FFF1E0]"
                            >
                                Read Privacy Policy
                            </Link>
                            <Link
                                href="/account-deletion"
                                className="font-semibold text-[#9E251A] hover:underline dark:text-[#FFB4AB]"
                            >
                                Need to delete your account? →
                            </Link>
                        </div>
                    </section>
                )}

                {/* CONCEPT B (Account Deletion — Google Play Public Deletion URL): Calm Centered Single-Column Sheet */}
                {page === 'account-deletion' && (
                    <section
                        data-legal-card
                        className="rounded-[28px] border border-[#DFCBB0] bg-[#FFF9F0] p-5 text-[#2D1A10] shadow-[0_24px_56px_-28px_rgba(45,26,16,0.16)] sm:p-8 dark:border-[#4F382B] dark:bg-[#271912] dark:text-[#FFF1E0] dark:shadow-[0_28px_60px_-28px_rgba(0,0,0,0.72)]"
                    >
                        <div className="flex items-start justify-between gap-3 border-b border-[#DFCBB0] pb-5 dark:border-[#4F382B]">
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <p className="eyebrow-mono text-[11px] font-bold tracking-[0.12em] text-[#7C4D1E] uppercase dark:text-[#F5CB86]">
                                        Account &amp; Data Erasure
                                    </p>
                                    <span className="eyebrow-mono rounded-full border border-[#E8C0BA] bg-[#FCEAE7] px-2.5 py-0.5 text-[10.5px] font-bold text-[#8F2016] uppercase dark:border-[#743832] dark:bg-[#3F211E] dark:text-[#FFC0B8]">
                                        Immediate · Irreversible
                                    </span>
                                </div>
                                <h1 className="mt-1.5 text-2xl font-extrabold tracking-[-0.03em] text-[#2D1A10] sm:text-3xl dark:text-[#FFF1E0]">
                                    Delete your Pancake account
                                </h1>
                                <p className="mt-1.5 text-sm leading-relaxed text-[#4E382B] dark:text-[#E3CEBA]">
                                    You can permanently remove your account and every piece of data linked to it at any time — no waiting period.
                                </p>
                            </div>
                            <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl border border-[#E8C0BA] bg-[#FCEAE7] text-[#8F2016] dark:border-[#743832] dark:bg-[#3F211E] dark:text-[#FFC0B8]">
                                <Trash2 className="size-5" />
                            </span>
                        </div>

                        <div className="mt-5 grid gap-3 sm:grid-cols-2">
                            <div
                                data-legal-item
                                className="rounded-2xl border border-[#DEC8AA] bg-[#F5E9D6] p-4 dark:border-[#5B4133] dark:bg-[#33221A]"
                            >
                                <p className="eyebrow-mono text-[10.5px] font-bold tracking-[0.1em] text-[#754719] uppercase dark:text-[#F5CB86]">
                                    Step 1 · Fastest
                                </p>
                                <h2 className="mt-1 text-[15px] font-bold tracking-[-0.015em] text-[#2D1A10] dark:text-[#FFF1E0]">
                                    Delete inside Pancake
                                </h2>
                                <p className="mt-1 text-[13.5px] leading-relaxed text-[#4E382B] dark:text-[#E3CEBA]">
                                    Sign in, open <strong className="text-[#2D1A10] dark:text-[#FFF1E0]">Settings → Profile → Delete account</strong>,
                                    and confirm with your password. Your session ends and all data is deleted immediately.
                                </p>
                            </div>

                            <div
                                data-legal-item
                                className="rounded-2xl border border-[#DEC8AA] bg-[#F5E9D6] p-4 dark:border-[#5B4133] dark:bg-[#33221A]"
                            >
                                <p className="eyebrow-mono text-[10.5px] font-bold tracking-[0.1em] text-[#754719] uppercase dark:text-[#F5CB86]">
                                    Step 2 · Complete wipe
                                </p>
                                <h2 className="mt-1 text-[15px] font-bold tracking-[-0.015em] text-[#2D1A10] dark:text-[#FFF1E0]">
                                    What gets permanently erased
                                </h2>
                                <p className="mt-1 text-[13.5px] leading-relaxed text-[#4E382B] dark:text-[#E3CEBA]">
                                    Profile, subjects, assignments, tasks, notes, study sessions, practice exercises, wallets, categories,
                                    transactions, XP logs, and notifications. Nothing is retained.
                                </p>
                            </div>
                        </div>

                        <div
                            data-legal-item
                            className="mt-3 rounded-2xl border border-[#DEC8AA] bg-[#F5E9D6] p-4 dark:border-[#5B4133] dark:bg-[#33221A]"
                        >
                            <h2 className="text-[15px] font-bold tracking-[-0.015em] text-[#2D1A10] dark:text-[#FFF1E0]">
                                Can&apos;t sign in to your account?
                            </h2>
                            <p className="mt-1 text-[13.5px] leading-relaxed text-[#4E382B] dark:text-[#E3CEBA]">
                                Email{' '}
                                <a
                                    href={`mailto:${supportEmail}?subject=${encodeURIComponent('Pancake Account Deletion Request')}`}
                                    className="font-semibold text-[#2D1A10] underline underline-offset-4 dark:text-[#FFF1E0]"
                                >
                                    {supportEmail}
                                </a>{' '}
                                from the email address registered to your Pancake account with the subject{' '}
                                <strong className="text-[#2D1A10] dark:text-[#FFF1E0]">&ldquo;Pancake Account Deletion Request&rdquo;</strong>, and we
                                will verify and permanently delete it within 7 days.
                            </p>
                        </div>

                        <div
                            data-legal-item
                            className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E8C0BA] bg-[#FCEAE7] p-4 dark:border-[#743832] dark:bg-[#3F211E]"
                        >
                            <p className="text-sm font-bold tracking-[-0.01em] text-[#6E1710] dark:text-[#FFD6D0]">
                                Ready to permanently erase your account?
                            </p>
                            <Button
                                asChild
                                size="sm"
                                className="pressable rounded-full bg-[#A8372B] px-4 font-bold text-white hover:bg-[#8E2B20] dark:bg-[#FFB4AB] dark:text-[#520907] dark:hover:bg-[#FFC7C0]"
                            >
                                <Link href={route('profile.edit')}>
                                    {auth?.user ? 'Open Profile Settings' : 'Sign in to delete'}
                                    <ArrowRight className="size-3.5" />
                                </Link>
                            </Button>
                        </div>
                    </section>
                )}
            </main>

            <footer className="relative z-10 mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-2 px-6 py-6 text-xs sm:flex-row md:px-10">
                <span className="text-[#553E30] dark:text-[#DFC9B4]">Pancake · a warm little hub.</span>
                <div className="flex flex-wrap items-center gap-4 text-[#553E30] dark:text-[#DFC9B4]">
                    {NAV_TABS.map((tab) => (
                        <Link
                            key={tab.key}
                            href={tab.href}
                            className={cn(
                                'transition-colors hover:text-[#2D1A10] dark:hover:text-[#FFF1E0]',
                                tab.key === page && 'font-semibold text-[#2D1A10] underline underline-offset-4 dark:text-[#FFF1E0]',
                            )}
                        >
                            {tab.label}
                        </Link>
                    ))}
                </div>
            </footer>
        </BrandScope>
    );
}
