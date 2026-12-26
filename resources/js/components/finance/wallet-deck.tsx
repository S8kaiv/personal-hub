import { ensureGsapEases, GSAP_EASE, prefersReducedMotion } from '@/components/gsap-motion';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { type FinanceAccount, type FinanceAccountKind } from '@/types';
import gsap from 'gsap';
import { ArrowLeftRight, Banknote, ChevronLeft, ChevronRight, Landmark, Pencil, Plus, RefreshCw, Smartphone, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

const KIND_META: Record<FinanceAccountKind, { label: string; Icon: typeof Landmark }> = {
    bank: { label: 'Bank', Icon: Landmark },
    ewallet: { label: 'E-Wallet', Icon: Smartphone },
    cash: { label: 'Cash', Icon: Banknote },
};

function formatSyncedAt(iso: string | null): string {
    if (!iso) return 'Not matched yet';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return 'Matched';
    const diffMins = Math.floor((Date.now() - date.getTime()) / 60000);
    if (diffMins < 1) return 'Matched just now';
    if (diffMins < 60) return `Matched ${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `Matched ${diffHours}h ago`;
    return `Matched ${new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(date)}`;
}

interface WalletDeckProps {
    accounts: FinanceAccount[];
    selectedAccountId: string;
    formatMoney: (cents: number) => string;
    onSelectAccount: (accountId: string) => void;
    onOpenTransfer: (fromAccountId?: number) => void;
    onAddAccount: () => void;
    onEditAccount: (account: FinanceAccount) => void;
    onDeleteAccount: (account: FinanceAccount) => void;
    onSyncBalance: (account: FinanceAccount) => void;
}

export function WalletDeck({
    accounts,
    selectedAccountId,
    formatMoney,
    onSelectAccount,
    onOpenTransfer,
    onAddAccount,
    onEditAccount,
    onDeleteAccount,
    onSyncBalance,
}: WalletDeckProps) {
    const [activeWalletSlide, setActiveWalletSlide] = useState(0);
    const walletCarouselRef = useRef<HTMLDivElement | null>(null);
    const walletSlideIndexRef = useRef(0);
    const walletScrollRafRef = useRef<number | null>(null);
    const walletScrollTweenRef = useRef<gsap.core.Tween | null>(null);
    const walletScrollTargetRef = useRef<number | null>(null);

    useEffect(() => {
        return () => {
            walletScrollTweenRef.current?.kill();
            if (walletScrollRafRef.current !== null) {
                window.cancelAnimationFrame(walletScrollRafRef.current);
            }
        };
    }, []);

    const cancelWalletScrollTween = () => {
        if (!walletScrollTweenRef.current) return;
        walletScrollTweenRef.current.kill();
        walletScrollTweenRef.current = null;
        walletScrollTargetRef.current = null;
        if (walletCarouselRef.current) {
            walletCarouselRef.current.style.scrollSnapType = '';
        }
    };

    const animateWalletCarouselTo = (targetLeft: number) => {
        const el = walletCarouselRef.current;
        if (!el) return;

        const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
        const clamped = Math.max(0, Math.min(maxScroll, targetLeft));

        if (prefersReducedMotion()) {
            cancelWalletScrollTween();
            el.scrollLeft = clamped;
            return;
        }

        ensureGsapEases();
        walletScrollTweenRef.current?.kill();
        walletScrollTargetRef.current = clamped;
        el.style.scrollSnapType = 'none';

        walletScrollTweenRef.current = gsap.to(el, {
            scrollLeft: clamped,
            duration: 0.42,
            ease: GSAP_EASE.out,
            overwrite: 'auto',
            onComplete: () => {
                walletScrollTweenRef.current = null;
                walletScrollTargetRef.current = null;
                el.style.scrollSnapType = '';
            },
        });
    };

    const handleWalletCarouselScroll = () => {
        if (typeof window === 'undefined' || window.innerWidth >= 640) return;
        if (walletScrollRafRef.current !== null) return;

        walletScrollRafRef.current = window.requestAnimationFrame(() => {
            walletScrollRafRef.current = null;
            const el = walletCarouselRef.current;
            if (!el) return;

            const slides = Array.from(el.children) as HTMLElement[];
            if (slides.length === 0) return;

            const containerCenter = el.scrollLeft + el.clientWidth / 2;
            let closestIndex = 0;
            let closestDist = Infinity;

            for (let index = 0; index < slides.length; index++) {
                const slide = slides[index];
                const slideCenter = slide.offsetLeft + slide.offsetWidth / 2;
                const dist = Math.abs(containerCenter - slideCenter);
                if (dist < closestDist) {
                    closestDist = dist;
                    closestIndex = index;
                }
            }

            if (closestIndex !== walletSlideIndexRef.current) {
                walletSlideIndexRef.current = closestIndex;
                setActiveWalletSlide(closestIndex);
            }
        });
    };

    const scrollWalletCarouselTo = (index: number) => {
        const el = walletCarouselRef.current;
        if (!el) return;
        const target = el.children[index] as HTMLElement | undefined;
        if (!target) return;

        const left = target.offsetLeft - (el.clientWidth - target.offsetWidth) / 2;
        walletSlideIndexRef.current = index;
        setActiveWalletSlide(index);
        animateWalletCarouselTo(left);
    };

    const stepWalletCarousel = (delta: -1 | 1) => {
        const el = walletCarouselRef.current;
        if (!el) return;
        const firstCard = el.children[0] as HTMLElement | undefined;
        const stepPx = (firstCard?.offsetWidth ?? 304) + 12;
        const baseLeft = walletScrollTargetRef.current ?? el.scrollLeft;
        animateWalletCarouselTo(baseLeft + delta * stepPx);
    };

    if (accounts.length === 0) return null;

    return (
        <section aria-label="Wallets and bank accounts" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-baseline gap-2">
                    <h2 className="eyebrow-mono text-muted-foreground">Wallets &amp; Bank Accounts</h2>
                    <span className="text-muted-foreground/75 tabular-num text-xs sm:hidden">
                        {Math.min(activeWalletSlide + 1, accounts.length + 1)}/{accounts.length + 1}
                    </span>
                </div>
                <div className="flex items-center gap-1.5">
                    {accounts.length >= 2 && (
                        <Button type="button" variant="ghost" size="sm" className="h-8 px-2.5 text-xs" onClick={() => onOpenTransfer()}>
                            <ArrowLeftRight className="mr-1.5 size-3.5" />
                            Transfer
                        </Button>
                    )}
                    <Button type="button" variant="secondary" size="sm" className="h-8 px-2.5 text-xs" onClick={onAddAccount}>
                        <Plus className="mr-1 size-3.5" />
                        Add
                    </Button>
                    <div className="hidden items-center gap-1 sm:inline-flex">
                        <Button
                            type="button"
                            variant="secondary"
                            size="icon"
                            className="size-7 rounded-full"
                            onClick={() => stepWalletCarousel(-1)}
                            aria-label="Scroll wallets left"
                        >
                            <ChevronLeft className="size-4" />
                        </Button>
                        <Button
                            type="button"
                            variant="secondary"
                            size="icon"
                            className="size-7 rounded-full"
                            onClick={() => stepWalletCarousel(1)}
                            aria-label="Scroll wallets right"
                        >
                            <ChevronRight className="size-4" />
                        </Button>
                    </div>
                </div>
            </div>

            <div
                ref={walletCarouselRef}
                onScroll={handleWalletCarouselScroll}
                onWheel={cancelWalletScrollTween}
                onTouchStart={cancelWalletScrollTween}
                className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-4 pb-1 sm:mx-0 sm:snap-none sm:px-0"
            >
                {accounts.map((account) => {
                    const meta = KIND_META[account.kind];
                    const Icon = meta.Icon;
                    const isSelected = selectedAccountId === String(account.id);

                    return (
                        <div
                            key={account.id}
                            className={cn(
                                'relative flex min-h-[188px] w-[calc(100%-1.5rem)] shrink-0 snap-center snap-always flex-col justify-between overflow-hidden rounded-[24px] border p-5 transition-[transform,border-color] duration-200 ease-[var(--ease-out)] sm:w-[304px] sm:snap-align-none',
                                isSelected && 'border-primary ring-2 ring-primary/25',
                            )}
                            style={{
                                contain: 'layout paint',
                                backgroundImage: `radial-gradient(circle at 92% 10%, color-mix(in srgb, ${account.color} 30%, transparent) 0%, transparent 56%), linear-gradient(150deg, color-mix(in srgb, ${account.color} 15%, var(--md-card)) 0%, var(--md-card) 72%)`,
                                borderColor: isSelected ? undefined : `color-mix(in srgb, ${account.color} 26%, var(--border))`,
                            }}
                        >
                            <div className="relative z-10 flex items-start justify-between gap-2">
                                <div className="flex min-w-0 items-center gap-3">
                                    <span
                                        className="flex size-10 shrink-0 items-center justify-center rounded-2xl text-white shadow-xs"
                                        style={{ backgroundColor: account.color }}
                                    >
                                        <Icon className="size-5" />
                                    </span>
                                    <div className="min-w-0">
                                        <p className="truncate text-[15px] leading-tight font-bold tracking-[-0.015em]">{account.name}</p>
                                        <p className="eyebrow-mono text-muted-foreground mt-0.5">{meta.label}</p>
                                    </div>
                                </div>
                                <div className="flex shrink-0 items-center gap-0.5">
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="size-8 rounded-full p-0"
                                        onClick={() => onEditAccount(account)}
                                        aria-label={`Edit ${account.name}`}
                                    >
                                        <Pencil className="size-3.5" />
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="size-8 rounded-full p-0"
                                        onClick={() => onDeleteAccount(account)}
                                        aria-label={`Remove ${account.name}`}
                                    >
                                        <Trash2 className="text-muted-foreground hover:text-destructive size-3.5" />
                                    </Button>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={() => onSelectAccount(isSelected ? '' : String(account.id))}
                                className="pressable relative z-10 my-4 rounded-xl text-left focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary/30"
                                aria-pressed={isSelected}
                            >
                                <p className="tabular-num truncate text-[28px] leading-none font-bold tracking-[-0.035em]">
                                    {formatMoney(account.current_balance_cents)}
                                </p>
                                <div className="mt-1.5 flex items-center gap-2 text-[11px]">
                                    <span className="text-muted-foreground">{formatSyncedAt(account.synced_at)}</span>
                                    <span
                                        className={cn(
                                            'rounded-full px-2 py-0.5 font-semibold',
                                            isSelected ? 'bg-primary text-primary-foreground' : 'text-muted-foreground/75',
                                        )}
                                    >
                                        {isSelected ? 'Filtered' : '· Tap to filter'}
                                    </span>
                                </div>
                            </button>

                            <div className="relative z-10 flex items-center gap-2">
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="secondary"
                                    className="h-9 flex-1 text-xs"
                                    onClick={() => onSyncBalance(account)}
                                >
                                    <RefreshCw className="mr-1.5 size-3.5" />
                                    Update Balance
                                </Button>
                                {accounts.length >= 2 && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="h-9 px-3.5 text-xs"
                                        onClick={() => onOpenTransfer(account.id)}
                                        aria-label={`Transfer from ${account.name}`}
                                    >
                                        <ArrowLeftRight className="mr-1 size-3.5" />
                                        Move
                                    </Button>
                                )}
                            </div>
                        </div>
                    );
                })}

                <button
                    type="button"
                    onClick={onAddAccount}
                    className="pressable hover:border-primary/50 hover:bg-muted/30 flex min-h-[188px] w-[calc(100%-1.5rem)] shrink-0 snap-center snap-always flex-col items-center justify-center gap-2.5 rounded-[24px] border border-dashed border-border/80 bg-card/40 p-5 text-center transition-[border-color,background-color,transform] duration-150 ease-[var(--ease-out)] sm:w-[220px] sm:snap-align-none"
                >
                    <span className="surface-tile flex size-11 items-center justify-center rounded-full">
                        <Plus className="text-primary size-5" />
                    </span>
                    <div className="space-y-0.5">
                        <p className="text-sm font-semibold">Add wallet</p>
                        <p className="text-muted-foreground text-xs">Bank, e-wallet, or cash</p>
                    </div>
                </button>
            </div>

            <div className="flex items-center justify-center gap-1.5 sm:hidden" role="tablist" aria-label="Wallet slides">
                {[...accounts.map((a) => ({ key: String(a.id), label: a.name })), { key: 'add', label: 'Add wallet' }].map((dot, idx) => {
                    const active = activeWalletSlide === idx;
                    return (
                        <button
                            key={dot.key}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            aria-label={`Show ${dot.label}`}
                            onClick={() => scrollWalletCarouselTo(idx)}
                            className={cn(
                                'h-1.5 rounded-full transition-[width,background-color] duration-200 ease-[var(--ease-out)]',
                                active ? 'bg-primary w-5' : 'bg-muted-foreground/30 w-1.5',
                            )}
                        />
                    );
                })}
            </div>
        </section>
    );
}
