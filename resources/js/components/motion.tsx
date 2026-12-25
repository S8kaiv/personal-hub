import { cn } from '@/lib/utils';
import { Check } from 'lucide-react';
import { animate, AnimatePresence, motion, type PanInfo, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import * as React from 'react';

export const SPRING_SETTLE = { type: 'spring', duration: 0.36, bounce: 0 } as const;
export const SPRING_GESTURE = { type: 'spring', duration: 0.34, bounce: 0.16 } as const;
export const SPRING_SHEET = { type: 'spring', duration: 0.32, bounce: 0.12 } as const;

interface StaggerItemProps {
    children: React.ReactNode;
    index?: number;
    className?: string;
}

const STAGGER_DELAYS = [0, 0.035, 0.065, 0.09, 0.11, 0.125];

export function StaggerItem({ children, index = 0, className }: StaggerItemProps) {
    const reduce = useReducedMotion();
    const delay = STAGGER_DELAYS[Math.min(index, STAGGER_DELAYS.length - 1)] ?? 0.125;

    return (
        <motion.div
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
            transition={
                reduce
                    ? { duration: 0.15, ease: 'easeOut' }
                    : { duration: 0.24, delay, ease: [0.23, 1, 0.32, 1] }
            }
            className={className}
        >
            {children}
        </motion.div>
    );
}

interface SpringRevealProps {
    open: boolean;
    children: React.ReactNode;
    className?: string;
}

export function SpringReveal({ open, children, className }: SpringRevealProps) {
    const reduce = useReducedMotion();

    return (
        <AnimatePresence initial={false}>
            {open && (
                <motion.div
                    initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 6 }}
                    animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
                    exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 4 }}
                    transition={reduce ? { duration: 0.15 } : SPRING_SETTLE}
                    className={className}
                >
                    {children}
                </motion.div>
            )}
        </AnimatePresence>
    );
}

interface SwipeableRowProps {
    children: React.ReactNode;
    onComplete?: () => void;
    completeLabel?: string;
    disabled?: boolean;
    className?: string;
}

/**
 * Touch & pointer 1:1 swipe-to-complete row:
 * - Zero setState per frame (MotionValue -> useTransform)
 * - Velocity OR distance threshold commit
 * - Rubber-band resistance past boundary + interruptible spring snap-back
 */
export function SwipeableRow({ children, onComplete, completeLabel = 'Done', disabled = false, className }: SwipeableRowProps) {
    const reduce = useReducedMotion();
    const x = useMotionValue(0);
    const actionOpacity = useTransform(x, [0, 32, 76], [0, 0.75, 1]);
    const iconScale = useTransform(x, [0, 84], [0.85, 1.05]);

    if (!onComplete || disabled || reduce) {
        return <div className={className}>{children}</div>;
    }

    const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
        const committed = info.offset.x >= 84 || (info.offset.x > 36 && info.velocity.x > 380);
        if (committed) {
            onComplete();
        }
        animate(x, 0, { ...SPRING_GESTURE, velocity: info.velocity.x });
    };

    return (
        <div className={cn('relative overflow-hidden rounded-2xl', className)}>
            <motion.div
                style={{ opacity: actionOpacity, backgroundColor: 'var(--c-ok)', color: 'var(--on-c-ok)' }}
                className="pointer-events-none absolute inset-y-0 left-0 flex w-28 items-center gap-1.5 rounded-l-2xl pl-4 text-xs font-semibold"
                aria-hidden="true"
            >
                <motion.span style={{ scale: iconScale }} className="flex items-center gap-1.5">
                    <Check className="size-4 stroke-[2.5]" />
                    {completeLabel}
                </motion.span>
            </motion.div>

            <motion.div
                drag="x"
                dragDirectionLock
                dragConstraints={{ left: 0, right: 112 }}
                dragElastic={{ left: 0.08, right: 0.35 }}
                style={{ x, touchAction: 'pan-y' }}
                onDragEnd={handleDragEnd}
                className="bg-card relative z-10 touch-pan-y"
            >
                {children}
            </motion.div>
        </div>
    );
}

interface AnimatedProgressRingProps {
    progressPct: number;
    size?: number;
    strokeWidth?: number;
    trackColor?: string;
    strokeColor?: string;
    className?: string;
    children?: React.ReactNode;
}

export function AnimatedProgressRing({
    progressPct,
    size = 176,
    strokeWidth = 10,
    trackColor = 'color-mix(in srgb, var(--md-emph-on) 15%, transparent)',
    strokeColor = 'var(--md-acc)',
    className,
    children,
}: AnimatedProgressRingProps) {
    const reduce = useReducedMotion();
    const clamped = Math.max(0, Math.min(100, progressPct));
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference * (1 - clamped / 100);

    return (
        <div className={cn('relative inline-flex items-center justify-center', className)} style={{ width: size, height: size }}>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
                <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={trackColor} strokeWidth={strokeWidth} />
                <motion.circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={strokeWidth}
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    initial={false}
                    animate={{ strokeDashoffset: offset }}
                    transition={reduce ? { duration: 0 } : SPRING_SETTLE}
                />
            </svg>
            {children && <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>}
        </div>
    );
}

interface SegmentedXpBarProps {
    progressPct: number;
    segments?: number;
    className?: string;
}

export function SegmentedXpBar({ progressPct, segments = 24, className }: SegmentedXpBarProps) {
    const filledCount = Math.round((Math.max(0, Math.min(100, progressPct)) / 100) * segments);

    return (
        <div
            className={cn('grid gap-[3px] sm:gap-1', className)}
            style={{ gridTemplateColumns: `repeat(${segments}, minmax(0, 1fr))` }}
            role="progressbar"
            aria-valuenow={Math.round(progressPct)}
            aria-valuemin={0}
            aria-valuemax={100}
        >
            {Array.from({ length: segments }).map((_, idx) => {
                const isFilled = idx < filledCount;
                const isCurrent = idx === filledCount && filledCount < segments;

                return (
                    <span
                        key={idx}
                        className="h-3.5 rounded-[4px] transition-[background-color,opacity] duration-200 ease-[var(--ease-out)] sm:h-5 sm:rounded-[5px]"
                        style={{
                            backgroundColor: isFilled
                                ? 'var(--md-on-primary-container)'
                                : isCurrent
                                  ? 'var(--hero-a)'
                                  : 'color-mix(in srgb, var(--md-on-primary-container) 15%, transparent)',
                            boxShadow: isCurrent ? 'inset 0 0 0 2px var(--md-on-primary-container)' : undefined,
                        }}
                    />
                );
            })}
        </div>
    );
}
