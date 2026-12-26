import AppLogo from '@/components/app-logo';
import AppLogoIcon from '@/components/app-logo-icon';
import BrandScope from '@/components/brand-scope';
import { cn } from '@/lib/utils';
import { Link } from '@inertiajs/react';
import { Check, Play } from 'lucide-react';
import { type ReactNode } from 'react';

export interface AuthSimpleLayoutProps {
    children: ReactNode;
    name?: string;
    eyebrow?: string;
    title?: string;
    description?: string;
    activeAuthTab?: 'login' | 'register';
    topSlot?: ReactNode;
    showcase?: ReactNode;
    accentColor?: string;
}

function DefaultReturningShowcase() {
    return (
        <>
            <div className="space-y-2.5">
                <p className="eyebrow-mono text-[#FFDF8C]">Warm personal hub</p>
                <h2 className="text-2xl leading-[1.15] font-extrabold tracking-[-0.035em] text-[#FFEBD2]">
                    One calm stack for your whole day.
                </h2>
                <p className="text-[13px] leading-relaxed text-[#FFEBD2]/70">
                    Tasks, deadlines, focus blocks, notes, and money — built for steady days, never nagging ones.
                </p>
            </div>

            <div className="space-y-2.5">
                <div className="flex items-center gap-3 rounded-2xl border border-[#FFEBD2]/8 bg-white/[0.055] px-3.5 py-3">
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#FFDF8C] text-[#3A2316]">
                        <Check className="size-3 stroke-[3]" />
                    </span>
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-[#FFEBD2]/55 line-through">Plan my week</p>
                        <p className="text-[11px] text-[#FFEBD2]/55">Today · Done</p>
                    </div>
                    <span className="eyebrow-mono shrink-0 rounded-full bg-[#FFDF8C]/15 px-2 py-0.5 text-[10px] text-[#FFDF8C]">+20 XP</span>
                </div>

                <div className="flex items-center gap-3 rounded-2xl border border-[#FFEBD2]/8 bg-white/[0.055] px-3.5 py-3">
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#FFEBD2]/12 text-[#FFEBD2]/80">
                        <Play className="ml-0.5 size-2.5 fill-current" />
                    </span>
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-[#FFEBD2]">Focus block · 25 min</p>
                        <p className="text-[11px] text-[#FFEBD2]/55">Ready when you are</p>
                    </div>
                    <span className="eyebrow-mono shrink-0 rounded-full bg-[#FFDF8C]/15 px-2 py-0.5 text-[10px] text-[#FFDF8C]">+30 XP</span>
                </div>
            </div>
        </>
    );
}

export default function AuthSimpleLayout({
    children,
    eyebrow,
    title,
    description,
    activeAuthTab,
    topSlot,
    showcase,
    accentColor = '#D65A6A',
}: AuthSimpleLayoutProps) {
    return (
        <BrandScope className="bg-background text-foreground relative flex min-h-dvh flex-col justify-center overflow-x-clip px-4 py-8 sm:px-6 md:px-10">
            {/* Subtle warm morning ambient backdrop */}
            <div
                aria-hidden="true"
                className="pointer-events-none fixed inset-0"
                style={{
                    backgroundImage: `radial-gradient(60% 45% at 88% 8%, color-mix(in srgb, ${accentColor} 16%, transparent), transparent 65%), radial-gradient(50% 40% at 12% 92%, rgba(255, 223, 140, 0.14), transparent 65%)`,
                }}
            />

            <div className="relative z-10 mx-auto grid w-full max-w-[920px] items-center gap-8 lg:grid-cols-[0.92fr_1.08fr]">
                {/* Desktop Left Showcase Panel */}
                <aside className="relative hidden min-h-[500px] flex-col justify-between gap-7 overflow-hidden rounded-[28px] border border-[#FFEBD2]/10 bg-[#1B100A] p-7 text-[#FFEBD2] shadow-[0_24px_60px_-28px_rgba(30,18,11,0.65)] lg:flex">
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-24 -right-24 size-64 rounded-full blur-3xl"
                        style={{ backgroundColor: `color-mix(in srgb, ${accentColor} 28%, transparent)` }}
                    />

                    <Link href={route('home')} className="relative z-10 inline-flex w-fit items-center rounded-xl text-[#FFEBD2]">
                        <AppLogo />
                    </Link>

                    <div className="relative z-10 flex flex-1 flex-col justify-between gap-6">{showcase ?? <DefaultReturningShowcase />}</div>

                    <p className="relative z-10 text-[11px] text-[#FFEBD2]/45">Pancake · Made for steady days, not perfect ones.</p>
                </aside>

                {/* Signature Pancake "Short Stack" Auth Card */}
                <div className="relative mx-auto w-full max-w-[420px] pb-4">
                    {/* Bottom stacked pancake layer 2 */}
                    <div
                        aria-hidden="true"
                        className="border-border/70 bg-muted/90 absolute right-6 bottom-0 left-6 h-10 rounded-b-[22px] border shadow-md dark:bg-[#23150F]"
                    />
                    {/* Middle stacked pancake layer 1 */}
                    <div
                        aria-hidden="true"
                        className="border-border/80 bg-secondary/90 absolute right-3 bottom-2 left-3 h-10 rounded-b-[24px] border dark:bg-[#342018]"
                    />

                    {/* Main card surface */}
                    <div className="bg-card border-border/80 relative z-10 overflow-hidden rounded-[26px] border shadow-[0_24px_56px_-24px_rgba(40,22,12,0.38)] dark:shadow-[0_24px_56px_-22px_rgba(0,0,0,0.72)]">
                        {/* Soft butter & berry radial crest glow */}
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-0 top-0 h-24"
                            style={{
                                background: `radial-gradient(75% 100% at 50% 0%, rgba(255, 223, 140, 0.16) 0%, color-mix(in srgb, ${accentColor} 10%, transparent) 55%, transparent 100%)`,
                            }}
                        />

                        <div className="relative z-10 p-6 sm:p-7">
                            {topSlot && <div className="mb-4">{topSlot}</div>}

                            <div className="mb-5 flex flex-col items-center gap-3 text-center lg:items-start lg:text-left">
                                <Link
                                    href={route('home')}
                                    aria-label="Pancake home"
                                    className="pressable inline-flex items-center justify-center rounded-[18px] border border-[#D65A6A]/25 bg-[#D65A6A]/12 p-1.5 lg:hidden"
                                >
                                    <AppLogoIcon className="size-9" />
                                </Link>

                                <div className="space-y-1">
                                    {eyebrow && (
                                        <p className="eyebrow-mono text-[#B33F53] dark:text-[#FFDF8C]">{eyebrow}</p>
                                    )}
                                    {title && <h1 className="text-[22px] leading-tight font-extrabold tracking-[-0.03em]">{title}</h1>}
                                    {description && <p className="text-muted-foreground text-xs leading-relaxed sm:text-[13px]">{description}</p>}
                                </div>
                            </div>

                            {/* Unified Log in | Sign up pill tabs */}
                            {activeAuthTab && (
                                <div
                                    role="tablist"
                                    aria-label="Authentication mode"
                                    className="bg-muted/80 border-border/70 mb-5 grid grid-cols-2 gap-1 rounded-full border p-1 dark:bg-[#20130D]"
                                >
                                    <Link
                                        href={route('login')}
                                        prefetch
                                        role="tab"
                                        aria-selected={activeAuthTab === 'login'}
                                        className={cn(
                                            'pressable rounded-full py-2 text-center text-xs font-bold transition-[background-color,color] duration-150',
                                            activeAuthTab === 'login'
                                                ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] shadow-xs'
                                                : 'text-muted-foreground hover:text-foreground',
                                        )}
                                    >
                                        Log in
                                    </Link>
                                    <Link
                                        href={route('register')}
                                        prefetch
                                        role="tab"
                                        aria-selected={activeAuthTab === 'register'}
                                        className={cn(
                                            'pressable rounded-full py-2 text-center text-xs font-bold transition-[background-color,color] duration-150',
                                            activeAuthTab === 'register'
                                                ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] shadow-xs'
                                                : 'text-muted-foreground hover:text-foreground',
                                        )}
                                    >
                                        Sign up
                                    </Link>
                                </div>
                            )}

                            {children}
                        </div>
                    </div>
                </div>
            </div>
        </BrandScope>
    );
}
