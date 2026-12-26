import { PANCAKE_MASCOT_SVG } from '@/components/auth/pancake-mascot-svg';
import gsap from 'gsap';
import { memo, useEffect, useRef } from 'react';

export type MascotMode = 'idle' | 'email' | 'cover' | 'peek';

interface PancakeAuthMascotProps {
    mode: MascotMode;
    /** 0..1 horizontal caret ratio while typing in email/name inputs. */
    lookProgress?: number;
    /** Increment whenever a validation error occurs to trigger a tactile shake. */
    errorTick?: number;
}

const MASCOT_SVG_HTML = { __html: PANCAKE_MASCOT_SVG };

const StaticMascotSvg = memo(function StaticMascotSvg() {
    return <div data-auth-mascot className="h-full w-full" dangerouslySetInnerHTML={MASCOT_SVG_HTML} />;
});

interface LedgeTrackers {
    charSkew: gsap.QuickToFunc;
    beretX: gsap.QuickToFunc;
    beretY: gsap.QuickToFunc;
    beretRot: gsap.QuickToFunc;
}

type PoseKey = 'ledge' | 'cover' | 'peek';

const modeToPose = (mode: MascotMode): PoseKey => {
    if (mode === 'cover') return 'cover';
    if (mode === 'peek') return 'peek';
    return 'ledge';
};

export function PancakeAuthMascot({ mode, lookProgress = 0.5, errorTick = 0 }: PancakeAuthMascotProps) {
    const frameRef = useRef<HTMLDivElement | null>(null);
    const trackersRef = useRef<LedgeTrackers | null>(null);
    const transitionTlRef = useRef<gsap.core.Timeline | null>(null);
    const blinkTlRef = useRef<gsap.core.Timeline | null>(null);
    const modeRef = useRef<MascotMode>(mode);
    const prevPoseRef = useRef<PoseKey>(modeToPose(mode));
    const reducedMotionRef = useRef(false);
    const lastErrorTickRef = useRef(errorTick);

    modeRef.current = mode;

    const applyGaze = (nx: number, ny: number) => {
        if (reducedMotionRef.current) return;
        const t = trackersRef.current;
        if (!t) return;

        // skewX around y=695 leans her head smoothly toward cursor/caret while keeping
        // her gripping hands 100% locked at 0.00px drift and her eye patches 100% seamless
        t.charSkew(-nx * 2.4);
        t.beretX(-nx * 6);
        t.beretY(ny * 3);
        t.beretRot(nx * 4.2);
    };

    // Initialize GSAP origins, ambient life loops, natural blinking, and pointer tracking once
    useEffect(() => {
        const root = frameRef.current;
        if (!root) return;

        const mm = gsap.matchMedia();

        mm.add(
            {
                reduce: '(prefers-reduced-motion: reduce)',
                motion: '(prefers-reduced-motion: no-preference)',
            },
            (context) => {
                const isReduced = Boolean(context.conditions?.reduce);
                reducedMotionRef.current = isReduced;

                const q = (sel: string) => root.querySelector(sel);
                const poseLedge = q('#pose-ledge');
                const poseCover = q('#pose-cover');
                const posePeek = q('#pose-peek');
                const coverMotion = q('#pose-cover-motion');
                const peekMotion = q('#pose-peek-motion');

                const ledgeChar = q('#ledge-character');
                const ledgeEyes = q('#ledge-eyes');
                const ledgeEyesClosed = q('#ledge-eyes-closed');
                const ledgeEyeL = q('#ledge-eye-left');
                const ledgeEyeR = q('#ledge-eye-right');
                const ledgeBeret = q('#ledge-beret');
                const ledgeDrip = q('#ledge-beret-drip');

                const coverBeret = q('#cover-beret');
                const coverDrip = q('#cover-beret-drip');
                const peekBeret = q('#peek-beret');
                const peekDrip = q('#peek-beret-drip');

                if (!poseLedge || !poseCover || !posePeek || !coverMotion || !peekMotion) {
                    return;
                }

                // Lock native 704x774 pivots cleanly to the card ledge line (y=695)
                gsap.set(poseLedge, { svgOrigin: '352 695' });
                gsap.set([coverMotion, peekMotion], { svgOrigin: '362 695' });

                if (ledgeChar) gsap.set(ledgeChar, { svgOrigin: '352 695' });
                if (ledgeEyes) gsap.set(ledgeEyes, { autoAlpha: 1 });
                if (ledgeEyesClosed) gsap.set(ledgeEyesClosed, { autoAlpha: 0 });
                if (ledgeEyeL) gsap.set(ledgeEyeL, { svgOrigin: '289 299', scaleY: 1 });
                if (ledgeEyeR) gsap.set(ledgeEyeR, { svgOrigin: '435 325', scaleY: 1 });
                if (ledgeBeret) gsap.set(ledgeBeret, { svgOrigin: '504 152' });
                if (ledgeDrip) gsap.set(ledgeDrip, { svgOrigin: '526 246' });

                // Relative transformOrigin inside scaled child groups keeps pivots exact across browsers
                if (coverBeret) gsap.set(coverBeret, { transformOrigin: '55% 65%' });
                if (peekBeret) gsap.set(peekBeret, { transformOrigin: '55% 65%' });
                if (coverDrip) gsap.set(coverDrip, { transformOrigin: '50% 10%' });
                if (peekDrip) gsap.set(peekDrip, { transformOrigin: '50% 10%' });

                // Sync initial visibility to starting mode without animating on mount
                const initialPose = modeToPose(modeRef.current);
                prevPoseRef.current = initialPose;
                gsap.set(poseLedge, { autoAlpha: initialPose === 'ledge' ? 1 : 0, y: 0, scaleX: 1, scaleY: 1 });
                gsap.set(poseCover, { autoAlpha: initialPose === 'cover' ? 1 : 0 });
                gsap.set(posePeek, { autoAlpha: initialPose === 'peek' ? 1 : 0 });
                gsap.set([coverMotion, peekMotion], { y: 0, rotation: 0, scaleX: 1, scaleY: 1 });

                if (isReduced) {
                    trackersRef.current = null;
                    return;
                }

                if (ledgeChar && ledgeBeret) {
                    trackersRef.current = {
                        charSkew: gsap.quickTo(ledgeChar, 'skewX', { duration: 0.42, ease: 'power3.out' }),
                        beretX: gsap.quickTo(ledgeBeret, 'x', { duration: 0.52, ease: 'power2.out' }),
                        beretY: gsap.quickTo(ledgeBeret, 'y', { duration: 0.52, ease: 'power2.out' }),
                        beretRot: gsap.quickTo(ledgeBeret, 'rotation', { duration: 0.54, ease: 'power2.out' }),
                    };
                }

                // Gentle breathing anchored to y=695 so hands and chest never lift off the form sheet
                if (ledgeChar) {
                    gsap.to(ledgeChar, {
                        scaleY: 1.012,
                        duration: 2.6,
                        ease: 'sine.inOut',
                        repeat: -1,
                        yoyo: true,
                    });
                }

                // Subtle syrup drop bob across all 3 poses
                const drips = [ledgeDrip, coverDrip, peekDrip].filter(Boolean);
                if (drips.length) {
                    gsap.to(drips, {
                        y: 3,
                        scaleX: 0.96,
                        scaleY: 1.07,
                        duration: 1.75,
                        ease: 'sine.inOut',
                        repeat: -1,
                        yoyo: true,
                    });
                }

                // Gentle ambient beret wobble on cover & peek poses
                const staticBerets = [coverBeret, peekBeret].filter(Boolean);
                if (staticBerets.length) {
                    gsap.fromTo(
                        staticBerets,
                        { rotation: -1.6 },
                        {
                            rotation: 1.8,
                            duration: 2.4,
                            ease: 'sine.inOut',
                            repeat: -1,
                            yoyo: true,
                        },
                    );
                }

                // Natural organic blink using the dedicated closed-eyes SVG layer (never sticks shut)
                let blinkTimer: number | null = null;
                let blinkCount = 0;
                const resetEyesOpen = () => {
                    blinkTlRef.current?.kill();
                    blinkTlRef.current = null;
                    if (ledgeEyes) gsap.set(ledgeEyes, { autoAlpha: 1 });
                    if (ledgeEyesClosed) gsap.set(ledgeEyesClosed, { autoAlpha: 0 });
                    if (ledgeEyeL && ledgeEyeR) {
                        gsap.set([ledgeEyeL, ledgeEyeR], { scaleY: 1 });
                    }
                };

                const appendBlinkBeat = (tl: gsap.core.Timeline, offset = 0) => {
                    if (!ledgeEyeL || !ledgeEyeR) return;
                    const eyes = [ledgeEyeL, ledgeEyeR];
                    if (ledgeEyes && ledgeEyesClosed) {
                        tl.fromTo(eyes, { scaleY: 1 }, { scaleY: 0.16, duration: 0.05, ease: 'power2.in' }, offset)
                            .set(ledgeEyes, { autoAlpha: 0 })
                            .set(ledgeEyesClosed, { autoAlpha: 1 })
                            .set(ledgeEyesClosed, { autoAlpha: 0 }, '+=0.095')
                            .set(ledgeEyes, { autoAlpha: 1 })
                            .fromTo(eyes, { scaleY: 0.22 }, { scaleY: 1, duration: 0.08, ease: 'power2.out' });
                    } else {
                        tl.fromTo(eyes, { scaleY: 1 }, { scaleY: 0.06, duration: 0.075, ease: 'power2.in' }, offset).to(
                            eyes,
                            { scaleY: 1, duration: 0.09, ease: 'power2.out' },
                        );
                    }
                };

                const scheduleBlink = () => {
                    const delayMs = 3100 + Math.random() * 2300;
                    blinkTimer = window.setTimeout(() => {
                        if (
                            !document.hidden &&
                            ledgeEyeL &&
                            ledgeEyeR &&
                            modeToPose(modeRef.current) === 'ledge'
                        ) {
                            blinkCount += 1;
                            const isDouble = blinkCount % 4 === 0;
                            blinkTlRef.current?.kill();
                            const tl = gsap.timeline({ onInterrupt: resetEyesOpen });
                            blinkTlRef.current = tl;
                            appendBlinkBeat(tl, 0);
                            if (isDouble) {
                                appendBlinkBeat(tl, tl.duration() + 0.09);
                            }
                        }
                        scheduleBlink();
                    }, delayMs);
                };
                scheduleBlink();

                const handleVisibility = () => {
                    if (!document.hidden) resetEyesOpen();
                };
                document.addEventListener('visibilitychange', handleVisibility);

                // Desktop cursor gaze tracking during idle
                const pointerHandler = (e: PointerEvent) => {
                    if (modeRef.current !== 'idle') return;
                    const rect = root.getBoundingClientRect();
                    const cx = rect.left + rect.width * 0.5;
                    const cy = rect.top + rect.height * 0.44;
                    const nx = Math.max(-1, Math.min(1, (e.clientX - cx) / 260));
                    const ny = Math.max(-1, Math.min(1, (e.clientY - cy) / 220));
                    applyGaze(nx, ny);
                };
                window.addEventListener('pointermove', pointerHandler, { passive: true });

                return () => {
                    if (blinkTimer !== null) window.clearTimeout(blinkTimer);
                    resetEyesOpen();
                    document.removeEventListener('visibilitychange', handleVisibility);
                    window.removeEventListener('pointermove', pointerHandler);
                };
            },
            root,
        );

        return () => {
            transitionTlRef.current?.kill();
            blinkTlRef.current?.kill();
            trackersRef.current = null;
            mm.revert();
        };
    }, []);

    // Choreographed, interruptible GSAP pose transitions (zero ghost double-hands!)
    useEffect(() => {
        const root = frameRef.current;
        if (!root) return;

        const nextPose = modeToPose(mode);
        const prevPose = prevPoseRef.current;
        prevPoseRef.current = nextPose;

        if (nextPose === prevPose) {
            if (mode === 'idle') applyGaze(0, 0);
            return;
        }

        const q = (sel: string) => root.querySelector(sel);
        const poseLedge = q('#pose-ledge');
        const poseCover = q('#pose-cover');
        const posePeek = q('#pose-peek');
        const coverMotion = q('#pose-cover-motion');
        const peekMotion = q('#pose-peek-motion');
        const ledgeBeret = q('#ledge-beret');
        const coverBeret = q('#cover-beret');
        const peekBeret = q('#peek-beret');

        if (!poseLedge || !poseCover || !posePeek || !coverMotion || !peekMotion) return;

        transitionTlRef.current?.kill();

        // Reduced motion: instant clean swap with zero parallax/bounce
        if (reducedMotionRef.current) {
            gsap.set(poseLedge, { autoAlpha: nextPose === 'ledge' ? 1 : 0, y: 0, scaleX: 1, scaleY: 1 });
            gsap.set(poseCover, { autoAlpha: nextPose === 'cover' ? 1 : 0 });
            gsap.set(posePeek, { autoAlpha: nextPose === 'peek' ? 1 : 0 });
            gsap.set([coverMotion, peekMotion], { y: 0, rotation: 0, scaleX: 1, scaleY: 1 });
            return;
        }

        const tl = gsap.timeline();
        transitionTlRef.current = tl;

        const getContainer = (p: PoseKey) => (p === 'ledge' ? poseLedge : p === 'cover' ? poseCover : posePeek);
        const getMotion = (p: PoseKey) => (p === 'cover' ? coverMotion : peekMotion);
        const getBeret = (p: PoseKey) => (p === 'ledge' ? ledgeBeret : p === 'cover' ? coverBeret : peekBeret);
        const resumeStaticBeretFloat = (el: Element | null) => {
            if (!el || el === ledgeBeret) return;
            gsap.to(el, {
                rotation: 1.8,
                duration: 2.4,
                ease: 'sine.inOut',
                repeat: -1,
                yoyo: true,
                overwrite: 'auto',
            });
        };

        // Hide the third unused pose cleanly before starting
        const unused = (['ledge', 'cover', 'peek'] as PoseKey[]).find((p) => p !== prevPose && p !== nextPose);
        if (unused) {
            gsap.set(getContainer(unused), { autoAlpha: 0 });
        }

        // Case 1: COVER <-> PEEK — identical silhouette, crisp finger-peek flick + cheeky tilt
        if ((prevPose === 'cover' && nextPose === 'peek') || (prevPose === 'peek' && nextPose === 'cover')) {
            const fromEl = getContainer(prevPose);
            const toEl = getContainer(nextPose);
            const fromM = getMotion(prevPose);
            const toM = getMotion(nextPose);
            const toBeret = getBeret(nextPose);
            const isPeeking = nextPose === 'peek';

            // Micro anticipation lean before the 35ms crisp finger snap
            tl.to(fromM, { rotation: isPeeking ? 1.8 : -1.2, y: isPeeking ? -2.5 : 2, duration: 0.055, ease: 'power2.in' }, 0);

            // Crisp 35ms handoff (never sits at 50/50 blurry ghost)
            tl.set(toM, {
                rotation: isPeeking ? 2.4 : -1.6,
                y: isPeeking ? -3 : 2,
                scaleX: isPeeking ? 1.01 : 0.995,
                scaleY: isPeeking ? 1.014 : 0.995,
            }, 0.05);
            tl.to(fromEl, { autoAlpha: 0, duration: 0.035, ease: 'none' }, 0.05);
            tl.to(toEl, { autoAlpha: 1, duration: 0.035, ease: 'none' }, 0.05);

            // Playful settle on the new pose
            tl.to(
                toM,
                {
                    rotation: isPeeking ? 1.1 : 0,
                    y: 0,
                    scaleX: 1,
                    scaleY: 1,
                    duration: 0.28,
                    ease: 'back.out(2)',
                },
                0.06,
            );

            if (toBeret) {
                tl.fromTo(
                    toBeret,
                    { rotation: isPeeking ? 5.5 : -4.5 },
                    {
                        rotation: 0,
                        duration: 0.38,
                        ease: 'elastic.out(1, 0.55)',
                        overwrite: 'auto',
                        onComplete: () => resumeStaticBeretFloat(toBeret),
                    },
                    0.06,
                );
            }
            return;
        }

        // Case 2: LEDGE -> COVER or PEEK — fingers push off ledge, hands rise smoothly behind card lip
        if (prevPose === 'ledge') {
            const toEl = getContainer(nextPose);
            const toM = getMotion(nextPose);
            const toBeret = getBeret(nextPose);
            const isPeeking = nextPose === 'peek';

            // 1) Crisp lift-off anticipation on ledge (fingers lift upward off card edge — never slide over form text!)
            tl.to(poseLedge, { y: -7, scaleY: 0.96, scaleX: 1.02, duration: 0.085, ease: 'power2.in' }, 0);

            // 2) Crisp 40ms swap into incoming clipped pose rising cleanly from behind the y=695 card edge
            tl.set(toM, { y: 20, scaleY: 0.94, scaleX: 1.02, rotation: isPeeking ? 2 : -1.2 }, 0.08);
            tl.to(poseLedge, { autoAlpha: 0, duration: 0.04, ease: 'none' }, 0.08);
            tl.to(toEl, { autoAlpha: 1, duration: 0.04, ease: 'none' }, 0.08);

            // 3) Smooth upward settle with subtle playful overshoot
            tl.to(
                toM,
                {
                    y: -3,
                    scaleY: 1.022,
                    scaleX: 0.988,
                    rotation: isPeeking ? 1.4 : 0.4,
                    duration: 0.16,
                    ease: 'power3.out',
                },
                0.09,
            );
            tl.to(
                toM,
                {
                    y: 0,
                    scaleY: 1,
                    scaleX: 1,
                    rotation: isPeeking ? 1.1 : 0,
                    duration: 0.18,
                    ease: 'power2.inOut',
                },
                0.25,
            );

            // Secondary elastic follow-through on pancake beret
            if (toBeret) {
                tl.fromTo(
                    toBeret,
                    { rotation: -5.5, y: -6 },
                    {
                        rotation: 0,
                        y: 0,
                        duration: 0.46,
                        ease: 'elastic.out(1, 0.52)',
                        overwrite: 'auto',
                        onComplete: () => resumeStaticBeretFloat(toBeret),
                    },
                    0.1,
                );
            }
            return;
        }

        // Case 3: COVER or PEEK -> LEDGE — lower behind card lip, fingers land back cleanly on ledge
        const fromEl = getContainer(prevPose);
        const fromM = getMotion(prevPose);
        const ledgeEyes = q('#ledge-eyes');
        const ledgeEyesClosed = q('#ledge-eyes-closed');
        const ledgeEyeL = q('#ledge-eye-left');
        const ledgeEyeR = q('#ledge-eye-right');

        // Guarantee eyes are wide open when landing back on the ledge
        blinkTlRef.current?.kill();
        if (ledgeEyes) gsap.set(ledgeEyes, { autoAlpha: 1 });
        if (ledgeEyesClosed) gsap.set(ledgeEyesClosed, { autoAlpha: 0 });
        if (ledgeEyeL && ledgeEyeR) {
            gsap.set([ledgeEyeL, ledgeEyeR], { scaleY: 1 });
        }

        // 1) Lower cleanly behind the y=695 clip mask
        tl.to(fromM, { y: 16, scaleY: 0.95, scaleX: 1.02, duration: 0.095, ease: 'power2.in' }, 0);

        // 2) Crisp 40ms swap as fingers drop onto the card edge from slightly above
        tl.set(poseLedge, { y: -11, scaleY: 1.025, scaleX: 0.985 }, 0.085);
        tl.to(fromEl, { autoAlpha: 0, duration: 0.04, ease: 'none' }, 0.085);
        tl.to(poseLedge, { autoAlpha: 1, duration: 0.04, ease: 'none' }, 0.085);

        // 3) Tactile soft-cushion landing onto the ledge (y=0)
        tl.to(poseLedge, { y: 2, scaleY: 0.982, scaleX: 1.012, duration: 0.12, ease: 'power2.out' }, 0.095);
        tl.to(poseLedge, { y: 0, scaleY: 1, scaleX: 1, duration: 0.16, ease: 'power2.out' }, 0.215);

        // Delayed beret cushion bounce
        if (ledgeBeret) {
            tl.fromTo(
                ledgeBeret,
                { y: -8, rotation: 5.5 },
                { y: 0, rotation: 0, duration: 0.44, ease: 'elastic.out(1, 0.55)', overwrite: 'auto' },
                0.11,
            );
        }

        if (mode === 'idle') {
            applyGaze(0, 0);
        }
    }, [mode]);

    // Track horizontal text caret smoothly while typing in name/email inputs
    useEffect(() => {
        if (mode !== 'email') return;
        const clamped = Math.max(0, Math.min(1, lookProgress));
        applyGaze(-0.85 + clamped * 1.7, 0.72);
    }, [mode, lookProgress]);

    // Tactile damped shake on validation error (keeps gripping hands anchored to the card edge)
    useEffect(() => {
        if (errorTick === lastErrorTickRef.current) return;
        lastErrorTickRef.current = errorTick;
        if (reducedMotionRef.current) return;

        const root = frameRef.current;
        if (!root) return;

        const activePose = modeToPose(modeRef.current);
        if (activePose === 'ledge') {
            const ledgeChar = root.querySelector('#ledge-character');
            const ledgeBeret = root.querySelector('#ledge-beret');
            if (ledgeChar) {
                gsap.to(ledgeChar, {
                    keyframes: [
                        { skewX: -4.2, duration: 0.065 },
                        { skewX: 4.2, duration: 0.085 },
                        { skewX: -2.6, duration: 0.075 },
                        { skewX: 1.4, duration: 0.07 },
                        { skewX: 0, duration: 0.08 },
                    ],
                    ease: 'power2.out',
                    overwrite: 'auto',
                });
            }
            if (ledgeBeret) {
                gsap.to(ledgeBeret, {
                    keyframes: [
                        { rotation: 7.5, duration: 0.07 },
                        { rotation: -6.5, duration: 0.09 },
                        { rotation: 3.5, duration: 0.08 },
                        { rotation: 0, duration: 0.1 },
                    ],
                    ease: 'power2.out',
                    overwrite: 'auto',
                });
            }
        } else {
            const motionEl = root.querySelector(activePose === 'cover' ? '#pose-cover-motion' : '#pose-peek-motion');
            const beretEl = root.querySelector(activePose === 'cover' ? '#cover-beret' : '#peek-beret');
            if (motionEl) {
                gsap.to(motionEl, {
                    keyframes: [
                        { rotation: -4.2, duration: 0.065 },
                        { rotation: 4.2, duration: 0.085 },
                        { rotation: -2.4, duration: 0.075 },
                        { rotation: 1.2, duration: 0.07 },
                        { rotation: activePose === 'peek' ? 1.1 : 0, duration: 0.08 },
                    ],
                    ease: 'power2.out',
                    overwrite: 'auto',
                });
            }
            if (beretEl) {
                gsap.to(beretEl, {
                    keyframes: [
                        { rotation: 7, duration: 0.07 },
                        { rotation: -6, duration: 0.09 },
                        { rotation: 3, duration: 0.08 },
                        { rotation: 0, duration: 0.1 },
                    ],
                    ease: 'power2.out',
                    overwrite: 'auto',
                });
            }
        }
    }, [errorTick]);

    return (
        <div
            ref={frameRef}
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[calc(100%-22px)] left-1/2 z-20 h-[215.5px] w-[196px] -translate-x-1/2 select-none [filter:drop-shadow(0_8px_14px_rgba(26,12,14,0.22))]"
        >
            <StaticMascotSvg />
        </div>
    );
}
