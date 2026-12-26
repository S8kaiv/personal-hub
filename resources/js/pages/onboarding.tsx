import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAppearance } from '@/hooks/use-appearance';
import AuthLayout from '@/layouts/auth-layout';
import { WALLPAPER_PRESETS } from '@/lib/material-theme';
import { cn } from '@/lib/utils';
import { type FinanceAccountKind, type SharedData } from '@/types';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { ArrowLeft, ArrowRight, Check, Landmark, LoaderCircle, Plus, Smartphone, Wallet, X } from 'lucide-react';
import { type FormEventHandler, useState } from 'react';

type SelectedWallet = {
    name: string;
    kind: FinanceAccountKind;
    color: string;
};

const CURRENCY_SYMBOLS: Record<string, string> = {
    PHP: '₱',
    USD: '$',
    EUR: '€',
    GBP: '£',
    JPY: '¥',
    SGD: 'S$',
    AUD: 'A$',
    CAD: 'C$',
};

const UNIVERSAL_SUBJECT_IDEAS = ['Math', 'Science', 'English', 'History', 'Personal', 'Work', 'Reading', 'Fitness'];

const FIRST_WIN_IDEAS = ['Plan my week', 'Log my wallet balances', 'Do a 25m focus session'];

const WALLET_KIND_OPTIONS: { value: FinanceAccountKind; label: string }[] = [
    { value: 'cash', label: 'Cash' },
    { value: 'ewallet', label: 'E-wallet' },
    { value: 'bank', label: 'Bank' },
];

const STEP_META = {
    1: {
        eyebrow: 'Step 1 of 3 · Personalize',
        title: 'Make Pancake yours',
        description: 'Pick your currency and color vibe — you can change them anytime.',
    },
    2: {
        eyebrow: 'Step 2 of 3 · Your workspace',
        title: 'Pick your subjects & wallets',
        description: 'Choose what you actually track, or type your own.',
    },
    3: {
        eyebrow: 'Step 3 of 3 · First win',
        title: 'Start with one small win',
        description: 'Add one thing for Today so your hub opens with momentum.',
    },
} as const;

export default function Onboarding() {
    const { auth, hub } = usePage<SharedData>().props;
    const { theme, updateTheme } = useAppearance();

    const [step, setStep] = useState<1 | 2 | 3>(1);
    const [customSubject, setCustomSubject] = useState('');
    const [customWalletName, setCustomWalletName] = useState('');
    const [customWalletKind, setCustomWalletKind] = useState<FinanceAccountKind>('ewallet');
    const [skipping, setSkipping] = useState(false);

    const { data, setData, post, processing, errors } = useForm<{
        currency_code: string;
        subjects: string[];
        wallets: SelectedWallet[];
        add_starter_categories: boolean;
        first_task: string;
    }>({
        currency_code: auth.user.currency_code ?? hub.finance.default_currency,
        subjects: [],
        wallets: [],
        add_starter_categories: true,
        first_task: '',
    });

    const walletPresets: SelectedWallet[] = [
        ...hub.finance.account_templates.map((tpl) => ({
            name: tpl.name,
            kind: tpl.kind as FinanceAccountKind,
            color: tpl.color,
        })),
        { name: 'Bank Account', kind: 'bank', color: '#0ea5e9' },
    ];

    const toggleSubject = (name: string) => {
        const exists = data.subjects.some((s) => s.toLowerCase() === name.toLowerCase());
        if (exists) {
            setData(
                'subjects',
                data.subjects.filter((s) => s.toLowerCase() !== name.toLowerCase()),
            );
            return;
        }
        if (data.subjects.length >= 8) return;
        setData('subjects', [...data.subjects, name]);
    };

    const addCustomSubject = () => {
        const trimmed = customSubject.trim();
        if (!trimmed || data.subjects.length >= 8) return;
        if (!data.subjects.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
            setData('subjects', [...data.subjects, trimmed]);
        }
        setCustomSubject('');
    };

    const toggleWallet = (preset: SelectedWallet) => {
        const exists = data.wallets.some((w) => w.name.toLowerCase() === preset.name.toLowerCase());
        if (exists) {
            setData(
                'wallets',
                data.wallets.filter((w) => w.name.toLowerCase() !== preset.name.toLowerCase()),
            );
            return;
        }
        if (data.wallets.length >= 8) return;
        setData('wallets', [...data.wallets, preset]);
    };

    const addCustomWallet = () => {
        const trimmed = customWalletName.trim();
        if (!trimmed || data.wallets.length >= 8) return;
        if (!data.wallets.some((w) => w.name.toLowerCase() === trimmed.toLowerCase())) {
            const color = hub.colors[data.wallets.length % hub.colors.length] ?? '#6366f1';
            setData('wallets', [...data.wallets, { name: trimmed, kind: customWalletKind, color }]);
        }
        setCustomWalletName('');
    };

    const handleSkip = () => {
        setSkipping(true);
        router.post(
            route('onboarding.skip'),
            {},
            {
                onFinish: () => setSkipping(false),
            },
        );
    };

    const handleSubmit: FormEventHandler = (e) => {
        e.preventDefault();
        if (step < 3) {
            setStep((prev) => (prev + 1) as 1 | 2 | 3);
            return;
        }
        post(route('onboarding.store'));
    };

    const customSubjects = data.subjects.filter((s) => !UNIVERSAL_SUBJECT_IDEAS.some((idea) => idea.toLowerCase() === s.toLowerCase()));
    const customWallets = data.wallets.filter((w) => !walletPresets.some((p) => p.name.toLowerCase() === w.name.toLowerCase()));

    const meta = STEP_META[step];
    const firstName = auth.user.name.split(' ')[0] || 'friend';

    const showcase = (
        <>
            <div className="space-y-2.5">
                <p className="eyebrow-mono text-[#FFDF8C]">Live hub preview</p>
                <h2 className="text-2xl leading-[1.15] font-extrabold tracking-[-0.035em] text-[#FFEBD2]">
                    Welcome, {firstName}.
                </h2>
                <p className="text-[13px] leading-relaxed text-[#FFEBD2]/70">
                    Your choices shape Today, Subjects, and Money right away — and everything stays editable in Settings.
                </p>
            </div>

            <div className="space-y-2.5">
                <div className="flex items-center gap-3 rounded-2xl border border-[#FFEBD2]/10 bg-white/[0.06] px-3.5 py-3">
                    <span className="size-5 shrink-0 rounded-full border border-white/20" style={{ backgroundColor: theme.seed }} />
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-[#FFEBD2]">
                            {data.subjects.length > 0 ? data.subjects.slice(0, 3).join(' · ') : 'No subjects selected yet'}
                        </p>
                        <p className="text-[11px] text-[#FFEBD2]/60">
                            {CURRENCY_SYMBOLS[data.currency_code] ?? ''} {data.currency_code} ·{' '}
                            {data.wallets.length > 0
                                ? `${data.wallets.length} ${data.wallets.length === 1 ? 'wallet' : 'wallets'}`
                                : 'Add wallets anytime'}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-3 rounded-2xl border border-[#FFEBD2]/8 bg-white/[0.045] px-3.5 py-3">
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full border border-[#FFEBD2]/35" />
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-[#FFEBD2]">
                            {data.first_task.trim() || 'Your first Today task'}
                        </p>
                        <p className="text-[11px] text-[#FFEBD2]/55">Today · +20 XP when done</p>
                    </div>
                </div>
            </div>
        </>
    );

    const topSlot = (
        <div className="flex items-center justify-between gap-3">
            <div className="flex flex-1 gap-1.5" aria-label={`Step ${step} of 3`}>
                {([1, 2, 3] as const).map((n) => (
                    <span
                        key={n}
                        className={cn(
                            'h-1 flex-1 rounded-full transition-colors duration-200',
                            n <= step ? 'bg-primary' : 'bg-foreground/12',
                        )}
                    />
                ))}
            </div>
            <button
                type="button"
                onClick={handleSkip}
                disabled={skipping || processing}
                className="text-muted-foreground hover:text-foreground text-xs font-semibold transition-colors disabled:opacity-50"
            >
                Skip
            </button>
        </div>
    );

    return (
        <AuthLayout
            eyebrow={meta.eyebrow}
            title={meta.title}
            description={meta.description}
            topSlot={topSlot}
            showcase={showcase}
            accentColor={theme.seed}
        >
            <Head title="Welcome to Pancake" />

            <form onSubmit={handleSubmit} className="flex flex-col gap-5">
                {/* STEP 1: PERSONALIZE */}
                {step === 1 && (
                    <div className="space-y-5">
                        <div className="space-y-2">
                            <Label className="text-xs font-semibold">Preferred currency</Label>
                            <div className="flex flex-wrap gap-1.5">
                                {Object.keys(hub.finance.currencies).map((code) => {
                                    const active = data.currency_code === code;
                                    return (
                                        <button
                                            key={code}
                                            type="button"
                                            onClick={() => setData('currency_code', code)}
                                            className={cn(
                                                'pressable inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors duration-150',
                                                active
                                                    ? 'border-primary/50 bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                                    : 'border-border/70 bg-muted/60 text-muted-foreground hover:text-foreground',
                                            )}
                                        >
                                            <span>{CURRENCY_SYMBOLS[code] ?? ''}</span>
                                            <span>{code}</span>
                                        </button>
                                    );
                                })}
                            </div>
                            <InputError message={errors.currency_code} />
                        </div>

                        <div className="space-y-2">
                            <Label className="text-xs font-semibold">App color seed</Label>
                            <div className="flex flex-wrap items-center gap-2.5">
                                {WALLPAPER_PRESETS.slice(0, 6).map((preset) => {
                                    const active = theme.presetId === preset.id || theme.seed.toLowerCase() === preset.seed.toLowerCase();
                                    return (
                                        <button
                                            key={preset.id}
                                            type="button"
                                            onClick={() => updateTheme({ seed: preset.seed, presetId: preset.id })}
                                            title={preset.name}
                                            aria-label={`Use ${preset.name} color seed`}
                                            className={cn(
                                                'pressable flex size-9 items-center justify-center rounded-full border-2 transition-transform duration-150',
                                                active ? 'border-foreground scale-110' : 'border-transparent opacity-85 hover:opacity-100',
                                            )}
                                            style={{ background: preset.gradient }}
                                        >
                                            {active && <Check className="size-4 stroke-[2.75] text-white drop-shadow-xs" />}
                                        </button>
                                    );
                                })}
                            </div>
                            <p className="text-muted-foreground text-[11px]">Generates your Material You surfaces inside the app.</p>
                        </div>
                    </div>
                )}

                {/* STEP 2: SUBJECTS (UNIVERSAL + CUSTOM) & USER-PICKED WALLETS */}
                {step === 2 && (
                    <div className="space-y-5">
                        {/* Subjects / Areas */}
                        <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                                <Label className="text-xs font-semibold">Subjects or focus areas</Label>
                                <span className="text-muted-foreground tabular-num text-[11px]">{data.subjects.length}/8</span>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                                {UNIVERSAL_SUBJECT_IDEAS.map((name) => {
                                    const selected = data.subjects.some((s) => s.toLowerCase() === name.toLowerCase());
                                    return (
                                        <button
                                            key={name}
                                            type="button"
                                            onClick={() => toggleSubject(name)}
                                            className={cn(
                                                'pressable rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors duration-150',
                                                selected
                                                    ? 'border-primary/50 bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                                    : 'border-border/70 bg-muted/60 text-muted-foreground hover:text-foreground',
                                            )}
                                        >
                                            {name}
                                        </button>
                                    );
                                })}
                                {customSubjects.map((name) => (
                                    <button
                                        key={name}
                                        type="button"
                                        onClick={() => toggleSubject(name)}
                                        className="pressable border-primary/50 bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold"
                                    >
                                        <span>{name}</span>
                                        <X className="size-3" />
                                    </button>
                                ))}
                            </div>

                            {/* Custom subject quick-add */}
                            <div className="flex items-center gap-2 pt-0.5">
                                <Input
                                    value={customSubject}
                                    onChange={(e) => setCustomSubject(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            addCustomSubject();
                                        }
                                    }}
                                    placeholder="Add your own (e.g., Anatomy, Accounting, Spanish)…"
                                    maxLength={80}
                                    className="h-9 flex-1 rounded-full px-3.5 text-xs"
                                />
                                <Button
                                    type="button"
                                    size="icon"
                                    variant="secondary"
                                    className="size-9 shrink-0 rounded-full"
                                    onClick={addCustomSubject}
                                    disabled={!customSubject.trim() || data.subjects.length >= 8}
                                    aria-label="Add subject"
                                >
                                    <Plus className="size-4" />
                                </Button>
                            </div>
                            <InputError message={errors.subjects} />
                        </div>

                        {/* User-picked starting wallets */}
                        <div className="space-y-2 border-t border-border/60 pt-4">
                            <div className="flex items-center justify-between gap-2">
                                <Label className="text-xs font-semibold">Starting wallets</Label>
                                <span className="text-muted-foreground text-[11px]">Pick what you use</span>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                                {walletPresets.map((preset) => {
                                    const selected = data.wallets.some((w) => w.name.toLowerCase() === preset.name.toLowerCase());
                                    const Icon = preset.kind === 'cash' ? Wallet : preset.kind === 'ewallet' ? Smartphone : Landmark;
                                    return (
                                        <button
                                            key={preset.name}
                                            type="button"
                                            onClick={() => toggleWallet(preset)}
                                            className={cn(
                                                'pressable inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors duration-150',
                                                selected
                                                    ? 'border-primary/50 bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                                    : 'border-border/70 bg-muted/60 text-muted-foreground hover:text-foreground',
                                            )}
                                        >
                                            <Icon className="size-3.5 opacity-80" />
                                            <span>{preset.name}</span>
                                        </button>
                                    );
                                })}
                                {customWallets.map((wallet) => (
                                    <button
                                        key={wallet.name}
                                        type="button"
                                        onClick={() => toggleWallet(wallet)}
                                        className="pressable border-primary/50 bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold"
                                    >
                                        <span>{wallet.name}</span>
                                        <X className="size-3" />
                                    </button>
                                ))}
                            </div>

                            {/* Custom wallet quick-add */}
                            <div className="space-y-1.5 pt-0.5">
                                <div className="flex items-center gap-2">
                                    <Input
                                        value={customWalletName}
                                        onChange={(e) => setCustomWalletName(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault();
                                                addCustomWallet();
                                            }
                                        }}
                                        placeholder="Add another wallet or bank (e.g., GoTyme, Chase)…"
                                        maxLength={80}
                                        className="h-9 flex-1 rounded-full px-3.5 text-xs"
                                    />
                                    <Button
                                        type="button"
                                        size="icon"
                                        variant="secondary"
                                        className="size-9 shrink-0 rounded-full"
                                        onClick={addCustomWallet}
                                        disabled={!customWalletName.trim() || data.wallets.length >= 8}
                                        aria-label="Add custom wallet"
                                    >
                                        <Plus className="size-4" />
                                    </Button>
                                </div>
                                {customWalletName.trim() !== '' && (
                                    <div className="flex items-center gap-1.5">
                                        <span className="text-muted-foreground text-[11px]">Type:</span>
                                        {WALLET_KIND_OPTIONS.map((opt) => (
                                            <button
                                                key={opt.value}
                                                type="button"
                                                onClick={() => setCustomWalletKind(opt.value)}
                                                className={cn(
                                                    'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                                                    customWalletKind === opt.value
                                                        ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                                        : 'bg-muted/70 text-muted-foreground',
                                                )}
                                            >
                                                {opt.label}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Everyday categories opt-in */}
                            <button
                                type="button"
                                onClick={() => setData('add_starter_categories', !data.add_starter_categories)}
                                className="border-border/70 bg-muted/50 mt-2 flex w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left"
                            >
                                <div className="min-w-0">
                                    <p className="text-xs font-semibold">Include everyday spending categories</p>
                                    <p className="text-muted-foreground truncate text-[11px]">Food, Transport, Bills, School &amp; Allowance</p>
                                </div>
                                <span
                                    className={cn(
                                        'flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors duration-150',
                                        data.add_starter_categories ? 'bg-primary justify-end' : 'bg-foreground/20 justify-start',
                                    )}
                                >
                                    <span className="size-4 rounded-full bg-white shadow-xs" />
                                </span>
                            </button>
                            <InputError message={errors.wallets} />
                        </div>
                    </div>
                )}

                {/* STEP 3: FIRST WIN */}
                {step === 3 && (
                    <div className="space-y-4">
                        <div className="grid gap-1.5">
                            <Label htmlFor="first-task" className="text-xs font-semibold">
                                One small thing for Today (optional)
                            </Label>
                            <Input
                                id="first-task"
                                type="text"
                                autoFocus
                                value={data.first_task}
                                onChange={(e) => setData('first_task', e.target.value)}
                                placeholder="e.g., Organize my week"
                                maxLength={160}
                                className="h-11 rounded-2xl"
                            />
                            <InputError message={errors.first_task} />
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                            {FIRST_WIN_IDEAS.map((idea) => (
                                <button
                                    key={idea}
                                    type="button"
                                    onClick={() => setData('first_task', idea)}
                                    className={cn(
                                        'pressable rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors duration-150',
                                        data.first_task === idea
                                            ? 'border-primary/50 bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                            : 'border-border/70 bg-muted/60 text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    {idea}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {/* Footer Navigation */}
                <div className="flex items-center gap-2 pt-1">
                    {step > 1 && (
                        <Button
                            type="button"
                            variant="outline"
                            className="h-11 rounded-full px-4 text-xs font-semibold"
                            onClick={() => setStep((prev) => (prev - 1) as 1 | 2 | 3)}
                        >
                            <ArrowLeft className="size-3.5" />
                            Back
                        </Button>
                    )}

                    <Button type="submit" disabled={processing} className="h-11 flex-1 rounded-full font-bold">
                        {processing && <LoaderCircle className="size-4 animate-spin" />}
                        {step < 3 ? 'Next' : 'Open my hub'}
                        {!processing && <ArrowRight className="size-4" />}
                    </Button>
                </div>
            </form>
        </AuthLayout>
    );
}
