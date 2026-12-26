import AppLogoIcon from '@/components/app-logo-icon';
import { type MascotMode, PancakeAuthMascot } from '@/components/auth/pancake-auth-mascot';
import { ensureGsapEases, GSAP_EASE, useIsomorphicLayoutEffect } from '@/components/gsap-motion';
import { useAppearance } from '@/hooks/use-appearance';
import { Link, usePage } from '@inertiajs/react';
import gsap from 'gsap';
import { Moon, Sun } from 'lucide-react';
import { type ReactNode, useRef } from 'react';

export interface AuthSimpleLayoutProps {
    children: ReactNode;
    name?: string;
    eyebrow?: string;
    title?: string;
    description?: string;
    activeAuthTab?: 'login' | 'register';
    topSlot?: ReactNode;
    accentColor?: string;
    showMascot?: boolean;
    mascotMode?: MascotMode;
    mascotLookProgress?: number;
    mascotErrorTick?: number;
}

export default function AuthSimpleLayout({
    children,
    eyebrow,
    title,
    description,
    topSlot,
    showMascot = true,
    mascotMode = 'idle',
    mascotLookProgress = 0.5,
    mascotErrorTick = 0,
}: AuthSimpleLayoutProps) {
    const { isDark, updateAppearance } = useAppearance();
    const { url } = usePage();
    const pathname = url.split('?')[0];
    const cardRef = useRef<HTMLDivElement | null>(null);

    const toggleTheme = () => {
        updateAppearance(isDark ? 'light' : 'dark');
    };

    useIsomorphicLayoutEffect(() => {
        const card = cardRef.current;
        if (!card) return;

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
                    gsap.fromTo(card, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: 'power2.out', clearProps: 'opacity' });
                    return;
                }

                const chrome = card.querySelectorAll('[data-auth-chrome]');
                const mascot = card.querySelectorAll('[data-auth-mascot]');
                const header = card.querySelectorAll('[data-auth-header]');
                const body = card.querySelector('[data-auth-body]');
                const form = body?.querySelector('form');
                const bodyItems = form
                    ? Array.from(form.children)
                    : body
                      ? Array.from(body.children)
                      : [];

                const tl = gsap.timeline({ defaults: { ease: GSAP_EASE.out } });

                tl.fromTo(
                    card,
                    { opacity: 0, y: 20, scale: 0.972 },
                    { opacity: 1, y: 0, scale: 1, duration: 0.56, clearProps: 'transform,opacity' },
                    0,
                );

                if (chrome.length) {
                    tl.fromTo(
                        chrome,
                        { opacity: 0, y: -6 },
                        { opacity: 1, y: 0, duration: 0.42, stagger: 0.05, clearProps: 'transform,opacity' },
                        0.08,
                    );
                }

                if (mascot.length) {
                    tl.fromTo(
                        mascot,
                        { opacity: 0, y: 12, scale: 0.94, transformOrigin: '50% 90%' },
                        { opacity: 1, y: 0, scale: 1, duration: 0.54, clearProps: 'transform,opacity' },
                        0.09,
                    );
                }

                if (header.length) {
                    tl.fromTo(
                        header,
                        { opacity: 0, y: 12 },
                        { opacity: 1, y: 0, duration: 0.48, stagger: 0.05, clearProps: 'transform,opacity' },
                        0.12,
                    );
                }

                if (bodyItems.length) {
                    tl.fromTo(
                        bodyItems,
                        { opacity: 0, y: 12 },
                        {
                            opacity: 1,
                            y: 0,
                            duration: 0.48,
                            stagger: (index) => Math.min(index, 5) * 0.048,
                            clearProps: 'transform,opacity',
                        },
                        0.17,
                    );
                }
            },
            card,
        );

        return () => mm.revert();
    }, [pathname]);

    return (
        <div className="auth-jam-scope bg-background text-foreground relative flex min-h-dvh flex-col justify-center overflow-x-clip px-4 py-8 sm:px-6">
            {/* Subtle ambient Strawberry Jam M3 backdrop */}
            <div
                aria-hidden="true"
                className="pointer-events-none fixed inset-0"
                style={{
                    backgroundImage:
                        'radial-gradient(60% 50% at 86% 10%, color-mix(in srgb, var(--hero-a) 28%, transparent), transparent 65%), radial-gradient(50% 42% at 12% 92%, color-mix(in srgb, var(--md-tertiary) 14%, transparent), transparent 65%)',
                }}
            />

            <div className="relative z-10 mx-auto w-full max-w-[396px]">
                <div
                    ref={cardRef}
                    className="bg-card border-border relative overflow-hidden rounded-[28px] border shadow-[0_24px_56px_-24px_rgba(86,29,37,0.18)] dark:shadow-[0_28px_60px_-24px_rgba(0,0,0,0.72)]"
                >
                    {showMascot ? (
                        <>
                            {/* Native Strawberry Jam M3 Tonal Mascot Header Stage */}
                            <div
                                className="relative h-[238px] overflow-hidden"
                                style={{
                                    backgroundImage:
                                        'radial-gradient(62% 72% at 50% 42%, color-mix(in srgb, var(--md-tertiary-container) 36%, transparent), transparent 72%), linear-gradient(180deg, color-mix(in srgb, var(--md-primary-container) 52%, var(--md-card)) 0%, color-mix(in srgb, var(--md-primary-container) 24%, var(--md-card)) 100%)',
                                }}
                            >
                                <Link
                                    href={route('home')}
                                    data-auth-chrome
                                    className="eyebrow-mono absolute top-4 left-4.5 z-10 inline-flex items-center gap-1.5 text-[10px] font-bold tracking-[0.12em] uppercase opacity-90 transition-opacity hover:opacity-100"
                                    style={{ color: 'var(--md-tertiary)' }}
                                >
                                    <span className="size-1.5 rounded-full" style={{ backgroundColor: 'var(--md-primary)' }} />
                                    Pancake
                                </Link>

                                <button
                                    type="button"
                                    data-auth-chrome
                                    onClick={toggleTheme}
                                    aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                                    title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                                    className="pressable text-muted-foreground hover:text-foreground border-border/60 bg-card/55 absolute top-3.5 right-3.5 z-10 flex size-8 items-center justify-center rounded-full border backdrop-blur-xs transition-colors"
                                >
                                    {isDark ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
                                </button>
                            </div>

                            {/* Curved overlapping M3 form sheet — mascot's y=695 ledge line locks cleanly onto top-0 */}
                            <div className="bg-card border-border/55 relative z-10 -mt-[26px] rounded-t-[28px] border-t px-6 pt-7 pb-6 dark:border-white/[0.08]">
                                <PancakeAuthMascot
                                    mode={mascotMode}
                                    lookProgress={mascotLookProgress}
                                    errorTick={mascotErrorTick}
                                />

                                {topSlot && (
                                    <div data-auth-header className="mb-4">
                                        {topSlot}
                                    </div>
                                )}

                                {(eyebrow || title || description) && (
                                    <div data-auth-header className="mb-5 space-y-1">
                                        {eyebrow && (
                                            <p
                                                className="eyebrow-mono text-[10px] font-bold tracking-[0.12em] uppercase"
                                                style={{ color: 'var(--md-tertiary)' }}
                                            >
                                                {eyebrow}
                                            </p>
                                        )}
                                        {title && <h1 className="text-[22px] leading-tight font-extrabold tracking-[-0.03em]">{title}</h1>}
                                        {description && <p className="text-muted-foreground text-xs leading-relaxed">{description}</p>}
                                    </div>
                                )}

                                <div data-auth-body>{children}</div>
                            </div>
                        </>
                    ) : (
                        /* Compact M3 Card Header (used by multi-step onboarding) */
                        <div className="relative p-6 sm:p-7">
                            {topSlot && (
                                <div data-auth-header className="mb-4">
                                    {topSlot}
                                </div>
                            )}

                            <div data-auth-header className="mb-5 flex flex-col items-center gap-3 text-center">
                                <Link
                                    href={route('home')}
                                    aria-label="Pancake home"
                                    className="pressable inline-flex items-center justify-center rounded-[18px] border border-[var(--md-outline-variant)] bg-[var(--md-primary-container)]/35 p-1.5"
                                >
                                    <AppLogoIcon className="size-9" />
                                </Link>

                                <div className="space-y-1">
                                    {eyebrow && (
                                        <p
                                            className="eyebrow-mono text-[10px] font-bold tracking-[0.12em] uppercase"
                                            style={{ color: 'var(--md-tertiary)' }}
                                        >
                                            {eyebrow}
                                        </p>
                                    )}
                                    {title && <h1 className="text-[22px] leading-tight font-extrabold tracking-[-0.03em]">{title}</h1>}
                                    {description && <p className="text-muted-foreground text-xs leading-relaxed sm:text-[13px]">{description}</p>}
                                </div>
                            </div>

                            <div data-auth-body>{children}</div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
