import { type FlashData, type SharedData } from '@/types';
import { usePage } from '@inertiajs/react';
import { AlertCircle, CheckCircle2, RotateCcw, Sparkles, Trophy, X } from 'lucide-react';
import { useEffect, useState } from 'react';

export function XpToastBanner() {
    const { flash } = usePage<SharedData>().props;
    const [dismissedFlash, setDismissedFlash] = useState<FlashData | null>(null);

    const xpAwarded = Boolean(flash?.xp?.awarded && flash.xp.xp > 0);
    const xpRevoked = Boolean(flash?.xp && flash.xp.xp < 0);
    const leveledUp = Boolean(xpAwarded && flash?.xp?.leveled_up);
    const hasSuccess = Boolean(flash?.success);
    const hasError = Boolean(flash?.error);
    const hasContent = xpAwarded || xpRevoked || hasSuccess || hasError;
    const isVisible = hasContent && dismissedFlash !== flash;

    useEffect(() => {
        if (!isVisible) {
            return;
        }

        const durationMs = leveledUp ? 6500 : hasError ? 6000 : xpAwarded ? 4500 : 4000;
        const timeoutId = window.setTimeout(() => {
            setDismissedFlash(flash);
        }, durationMs);

        return () => window.clearTimeout(timeoutId);
    }, [flash, hasError, isVisible, leveledUp, xpAwarded]);

    if (!isVisible) {
        return null;
    }

    return (
        <div className="space-y-2 px-4 pt-4 md:px-6" role="status" aria-live="polite">
            {xpAwarded && flash.xp ? (
                <div
                    className={
                        leveledUp
                            ? 'flex items-center justify-between gap-3 rounded-lg border border-amber-500/40 bg-amber-500/15 px-4 py-3 text-sm text-amber-900 shadow-xs dark:text-amber-200'
                            : 'flex items-center justify-between gap-3 rounded-lg border border-indigo-500/35 bg-indigo-500/10 px-4 py-3 text-sm text-indigo-900 shadow-xs dark:text-indigo-200'
                    }
                >
                    <div className="flex flex-wrap items-center gap-2.5">
                        {leveledUp ? (
                            <Trophy className="size-5 shrink-0 text-amber-600 dark:text-amber-400" />
                        ) : (
                            <Sparkles className="size-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                        )}

                        {leveledUp ? (
                            <span className="font-bold tracking-tight">Level Up! You reached Level {flash.xp.level}</span>
                        ) : (
                            <span className="font-semibold">XP Earned!</span>
                        )}

                        <span
                            className={
                                leveledUp
                                    ? 'rounded-full bg-amber-500/25 px-2.5 py-0.5 text-xs font-bold text-amber-900 dark:text-amber-100'
                                    : 'rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-300'
                            }
                        >
                            +{flash.xp.xp} XP
                        </span>

                        {!leveledUp && <span className="text-xs opacity-80">Level {flash.xp.level}</span>}

                        {flash.success && <span className="text-muted-foreground text-xs sm:text-sm">· {flash.success}</span>}
                    </div>

                    <button
                        type="button"
                        onClick={() => setDismissedFlash(flash)}
                        className="rounded-md p-1 opacity-70 transition-opacity hover:opacity-100"
                        aria-label="Dismiss notification"
                    >
                        <X className="size-4" />
                    </button>
                </div>
            ) : xpRevoked && flash.xp ? (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-sm text-amber-900 shadow-xs dark:text-amber-200">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <RotateCcw className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                        <span className="font-semibold">XP Reversed</span>
                        <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-amber-800 dark:text-amber-200">
                            {flash.xp.xp} XP
                        </span>
                        <span className="text-xs opacity-80">Level {flash.xp.level}</span>
                        {flash.success && <span className="text-muted-foreground text-xs sm:text-sm">· {flash.success}</span>}
                    </div>
                    <button
                        type="button"
                        onClick={() => setDismissedFlash(flash)}
                        className="rounded-md p-1 opacity-70 transition-opacity hover:opacity-100"
                        aria-label="Dismiss notification"
                    >
                        <X className="size-4" />
                    </button>
                </div>
            ) : (
                hasSuccess && (
                    <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-300">
                        <div className="flex items-center gap-2.5">
                            <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                            <span>{flash.success}</span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setDismissedFlash(flash)}
                            className="rounded-md p-1 opacity-70 transition-opacity hover:opacity-100"
                            aria-label="Dismiss notification"
                        >
                            <X className="size-4" />
                        </button>
                    </div>
                )
            )}

            {hasError && (
                <div
                    role="alert"
                    className="flex items-center justify-between gap-3 rounded-lg border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-800 dark:text-rose-300"
                >
                    <div className="flex items-center gap-2.5">
                        <AlertCircle className="size-4 shrink-0 text-rose-600 dark:text-rose-400" />
                        <span>{flash.error}</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => setDismissedFlash(flash)}
                        className="rounded-md p-1 opacity-70 transition-opacity hover:opacity-100"
                        aria-label="Dismiss error notification"
                    >
                        <X className="size-4" />
                    </button>
                </div>
            )}
        </div>
    );
}
