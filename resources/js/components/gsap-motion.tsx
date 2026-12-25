import { cn } from '@/lib/utils';
import gsap from 'gsap';
import { CustomEase } from 'gsap/CustomEase';
import * as React from 'react';

export const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? React.useLayoutEffect : React.useEffect;

let easesRegistered = false;

export const GSAP_EASE = {
    out: 'pancakeOut',
    inOut: 'pancakeInOut',
    drawer: 'pancakeDrawer',
} as const;

export function ensureGsapEases(): void {
    if (easesRegistered || typeof window === 'undefined') return;
    gsap.registerPlugin(CustomEase);
    CustomEase.create(GSAP_EASE.out, '0.23, 1, 0.32, 1');
    CustomEase.create(GSAP_EASE.inOut, '0.77, 0, 0.175, 1');
    CustomEase.create(GSAP_EASE.drawer, '0.32, 0.72, 0, 1');
    easesRegistered = true;
}

export function prefersReducedMotion(): boolean {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

interface PageStageProps {
    pathname: string;
    children: React.ReactNode;
    className?: string;
}

/**
 * Larpr-inspired, non-blocking pathname-keyed page arrival:
 * - Only runs when the route pathname changes (ignores query/filter changes)
 * - Keeps the persistent shell rock-still while top-level bands glide softly into place
 * - Clears transform/opacity on complete so sticky panes remain functional
 */
export function PageStage({ pathname, children, className }: PageStageProps) {
    const stageRef = React.useRef<HTMLDivElement | null>(null);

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
                    gsap.fromTo(
                        stage,
                        { opacity: 0 },
                        { opacity: 1, duration: 0.24, ease: 'power2.out', clearProps: 'opacity' },
                    );
                    return;
                }

                const primaryContainer = stage.firstElementChild as HTMLElement | null;
                const directBands = primaryContainer
                    ? (Array.from(primaryContainer.children).filter(
                          (node): node is HTMLElement =>
                              node instanceof HTMLElement && window.getComputedStyle(node).display !== 'none',
                      ) as HTMLElement[])
                    : [];

                const targets = directBands.length >= 2 ? directBands : [stage];

                gsap.fromTo(
                    targets,
                    { opacity: 0, y: 16, scale: 0.992 },
                    {
                        opacity: 1,
                        y: 0,
                        scale: 1,
                        duration: 0.62,
                        stagger: (index) => Math.min(index, 3) * 0.075,
                        ease: GSAP_EASE.out,
                        clearProps: 'transform,opacity',
                    },
                );
            },
            stage,
        );

        return () => mm.revert();
    }, [pathname]);

    return (
        <div ref={stageRef} className={cn('flex flex-1 flex-col', className)}>
            {children}
        </div>
    );
}

interface CollapsibleRevealProps {
    open: boolean;
    children: React.ReactNode;
    className?: string;
}

/**
 * Interruptible GSAP height + opacity reveal for filter drawers and conditional form fields.
 * Clears height/overflow when open so nested selects and focus rings never clip.
 */
export function CollapsibleReveal({ open, children, className }: CollapsibleRevealProps) {
    const ref = React.useRef<HTMLDivElement | null>(null);
    const hasMountedRef = React.useRef(false);

    useIsomorphicLayoutEffect(() => {
        const el = ref.current;
        if (!el) return;

        ensureGsapEases();

        if (!hasMountedRef.current) {
            hasMountedRef.current = true;
            if (!open) {
                gsap.set(el, { display: 'none', height: 0, opacity: 0, overflow: 'hidden' });
            }
            return;
        }

        const reduce = prefersReducedMotion();
        gsap.killTweensOf(el);

        if (open) {
            if (reduce) {
                gsap.set(el, { display: 'block', height: 'auto', overflow: 'visible' });
                gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.15, ease: 'power2.out', clearProps: 'opacity' });
                return;
            }

            const startHeight = el.style.display === 'none' ? 0 : el.offsetHeight;
            const startOpacity = el.style.display === 'none' ? 0 : Number(gsap.getProperty(el, 'opacity')) || 0;

            gsap.set(el, { display: 'block', height: 'auto', overflow: 'hidden' });
            const targetHeight = el.scrollHeight;

            gsap.fromTo(
                el,
                { height: startHeight, opacity: startOpacity },
                {
                    height: targetHeight,
                    opacity: 1,
                    duration: 0.44,
                    ease: GSAP_EASE.out,
                    clearProps: 'height,overflow,opacity',
                },
            );
        } else {
            if (reduce) {
                gsap.to(el, {
                    opacity: 0,
                    duration: 0.18,
                    ease: 'power2.out',
                    onComplete: () => {
                        gsap.set(el, { display: 'none', height: 0, overflow: 'hidden' });
                    },
                });
                return;
            }

            gsap.set(el, { overflow: 'hidden', height: el.offsetHeight });
            gsap.to(el, {
                height: 0,
                opacity: 0,
                duration: 0.34,
                ease: GSAP_EASE.inOut,
                onComplete: () => {
                    gsap.set(el, { display: 'none' });
                },
            });
        }
    }, [open]);

    return (
        <div ref={ref} className={className} aria-hidden={!open}>
            {children}
        </div>
    );
}

interface HoldConfirmButtonProps {
    onConfirm: () => void;
    duration?: number;
    disabled?: boolean;
    className?: string;
    holdingLabel?: string;
    children: React.ReactNode;
}

/**
 * Tactile hold-to-confirm slip guard for irreversible destructive actions.
 * Linear progress fill while held; snappy ease-out snap-back if released early.
 */
export function HoldConfirmButton({
    onConfirm,
    duration = 1.8,
    disabled = false,
    className,
    holdingLabel = 'Keep holding…',
    children,
}: HoldConfirmButtonProps) {
    const fillRef = React.useRef<HTMLSpanElement | null>(null);
    const tweenRef = React.useRef<gsap.core.Tween | null>(null);
    const [holding, setHolding] = React.useState(false);

    React.useEffect(() => {
        return () => {
            tweenRef.current?.kill();
        };
    }, []);

    const startHold = () => {
        if (disabled || holding) return;
        const fill = fillRef.current;
        if (!fill) return;

        ensureGsapEases();
        tweenRef.current?.kill();
        setHolding(true);

        const reduce = prefersReducedMotion();

        if (reduce) {
            gsap.set(fill, { clipPath: 'inset(0 0% 0 0)', opacity: 0 });
            tweenRef.current = gsap.to(fill, {
                opacity: 1,
                duration,
                ease: 'none',
                onComplete: () => {
                    setHolding(false);
                    onConfirm();
                },
            });
            return;
        }

        gsap.set(fill, { opacity: 1 });
        tweenRef.current = gsap.fromTo(
            fill,
            { clipPath: 'inset(0 100% 0 0)' },
            {
                clipPath: 'inset(0 0% 0 0)',
                duration,
                ease: 'none',
                onComplete: () => {
                    setHolding(false);
                    onConfirm();
                },
            },
        );
    };

    const cancelHold = () => {
        if (!holding) return;
        const fill = fillRef.current;
        setHolding(false);
        tweenRef.current?.kill();

        if (!fill) return;
        ensureGsapEases();

        if (prefersReducedMotion()) {
            tweenRef.current = gsap.to(fill, { opacity: 0, duration: 0.18, ease: 'power2.out', overwrite: true });
        } else {
            tweenRef.current = gsap.to(fill, {
                clipPath: 'inset(0 100% 0 0)',
                duration: 0.24,
                ease: GSAP_EASE.out,
                overwrite: true,
            });
        }
    };

    const handleKeyDown: React.KeyboardEventHandler<HTMLButtonElement> = (event) => {
        if (event.repeat) return;
        if (event.key === ' ' || event.key === 'Enter') {
            event.preventDefault();
            startHold();
        }
    };

    const handleKeyUp: React.KeyboardEventHandler<HTMLButtonElement> = (event) => {
        if (event.key === ' ' || event.key === 'Enter') {
            event.preventDefault();
            cancelHold();
        }
    };

    return (
        <button
            type="button"
            disabled={disabled}
            onPointerDown={(e) => {
                if (e.button !== 0 && e.pointerType === 'mouse') return;
                startHold();
            }}
            onPointerUp={cancelHold}
            onPointerLeave={cancelHold}
            onPointerCancel={cancelHold}
            onBlur={cancelHold}
            onKeyDown={handleKeyDown}
            onKeyUp={handleKeyUp}
            className={cn(
                'relative inline-flex h-10 select-none items-center justify-center gap-2 overflow-hidden rounded-full bg-destructive/85 px-4 py-2 text-sm font-semibold tracking-[-0.01em] text-destructive-foreground transition-[transform,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.98] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50',
                className,
            )}
            aria-label={typeof children === 'string' ? `Hold to ${children.toLowerCase()}` : 'Hold to confirm deletion'}
        >
            <span
                ref={fillRef}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-destructive"
                style={{ clipPath: 'inset(0 100% 0 0)' }}
            />
            <span className="relative z-10 inline-flex items-center gap-2">{holding ? holdingLabel : children}</span>
        </button>
    );
}
