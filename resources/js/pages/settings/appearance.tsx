import AppearanceTabs from '@/components/appearance-tabs';
import HeadingSmall from '@/components/heading-small';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAppearance } from '@/hooks/use-appearance';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import {
    extractSeedsFromImageFile,
    getTonalPalettes,
    SCHEME_VARIANTS,
    type ThemeContrast,
    WALLPAPER_PRESETS,
} from '@/lib/material-theme';
import { cn } from '@/lib/utils';
import { type BreadcrumbItem } from '@/types';
import { Head } from '@inertiajs/react';
import { ImagePlus, RotateCcw } from 'lucide-react';
import { type ChangeEvent, useMemo, useState } from 'react';

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Appearance',
        href: '/settings/appearance',
    },
];

const CONTRAST_OPTIONS: { value: ThemeContrast; label: string }[] = [
    { value: 0, label: 'Standard' },
    { value: 0.5, label: 'Medium' },
    { value: 1, label: 'High' },
];

export default function Appearance() {
    const { isDark, theme, updateTheme, resetTheme } = useAppearance();
    const [uploadedSeeds, setUploadedSeeds] = useState<string[]>([]);
    const [uploadedPreview, setUploadedPreview] = useState<string | null>(null);

    const palettes = useMemo(
        () => getTonalPalettes(theme.seed, theme.variant, isDark),
        [theme.seed, theme.variant, isDark],
    );

    const handleWallpaperUpload = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;
        try {
            const { seeds, previewUrl } = await extractSeedsFromImageFile(file);
            setUploadedPreview(previewUrl);
            setUploadedSeeds(seeds);
            if (seeds[0]) {
                updateTheme({ seed: seeds[0], presetId: null });
            }
        } catch {
            // Keep current theme if file fails to decode
        }
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Appearance" />

            <SettingsLayout>
                <div className="space-y-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <HeadingSmall
                            title="Appearance & Material You"
                            description="One seed color generates every surface, text, and accent role with guaranteed contrast."
                        />
                        <Button type="button" variant="outline" size="sm" onClick={resetTheme}>
                            <RotateCcw className="size-3.5" />
                            Reset
                        </Button>
                    </div>

                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base">Mode</CardTitle>
                            <CardDescription>Choose Light, Dark, or follow your device.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <AppearanceTabs />
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <CardTitle className="text-base">Wallpaper or seed color</CardTitle>
                                    <CardDescription>Pick a preset, upload a wallpaper, or pick any hex color.</CardDescription>
                                </div>
                                <span
                                    className="eyebrow-mono rounded-full px-3 py-1 font-semibold"
                                    style={{
                                        backgroundColor: 'var(--md-primary-container)',
                                        color: 'var(--md-on-primary-container)',
                                    }}
                                >
                                    {theme.seed.toUpperCase()} · {theme.variant}
                                </span>
                            </div>
                        </CardHeader>
                        <CardContent className="space-y-5">
                            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
                                {WALLPAPER_PRESETS.map((preset) => {
                                    const active = theme.presetId === preset.id;
                                    return (
                                        <button
                                            key={preset.id}
                                            type="button"
                                            onClick={() => updateTheme({ seed: preset.seed, presetId: preset.id })}
                                            className={cn(
                                                'pressable relative h-16 overflow-hidden rounded-2xl border-2 text-left',
                                                active ? 'border-primary ring-2 ring-primary/30' : 'border-transparent',
                                            )}
                                            style={{ background: preset.gradient }}
                                        >
                                            <span className="absolute bottom-2 left-2.5 text-xs font-semibold text-white drop-shadow-xs">
                                                {preset.name}
                                            </span>
                                        </button>
                                    );
                                })}

                                <label
                                    className={cn(
                                        'pressable relative flex h-16 cursor-pointer flex-col items-center justify-center gap-1 overflow-hidden rounded-2xl border-2 border-dashed text-xs font-medium',
                                        uploadedPreview && theme.presetId === null ? 'border-primary' : 'border-border text-muted-foreground',
                                    )}
                                >
                                    {uploadedPreview ? (
                                        <>
                                            <img src={uploadedPreview} alt="Uploaded wallpaper" className="absolute inset-0 size-full object-cover" />
                                            <span className="relative z-10 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-semibold text-white">
                                                Uploaded
                                            </span>
                                        </>
                                    ) : (
                                        <>
                                            <ImagePlus className="size-4" />
                                            <span>Upload image</span>
                                        </>
                                    )}
                                    <input type="file" accept="image/*" onChange={handleWallpaperUpload} className="sr-only" />
                                </label>
                            </div>

                            <div className="flex flex-wrap items-center gap-3">
                                <label className="surface-tile pressable inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold">
                                    <span className="size-4 rounded-full border border-black/15" style={{ backgroundColor: theme.seed }} />
                                    <span>Custom seed</span>
                                    <input
                                        type="color"
                                        value={theme.seed}
                                        onChange={(e) => updateTheme({ seed: e.target.value, presetId: null })}
                                        className="sr-only"
                                    />
                                </label>

                                {uploadedSeeds.length > 0 && (
                                    <div className="flex items-center gap-1.5">
                                        <span className="text-muted-foreground text-xs">Extracted:</span>
                                        {uploadedSeeds.map((seed) => (
                                            <button
                                                key={seed}
                                                type="button"
                                                onClick={() => updateTheme({ seed, presetId: null })}
                                                aria-label={`Use extracted seed ${seed}`}
                                                className={cn(
                                                    'pressable size-7 rounded-full border-2',
                                                    theme.seed.toLowerCase() === seed.toLowerCase()
                                                        ? 'border-foreground scale-105'
                                                        : 'border-transparent',
                                                )}
                                                style={{ backgroundColor: seed }}
                                            />
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="space-y-2">
                                <p className="eyebrow-mono text-muted-foreground">Scheme variant</p>
                                <div className="flex flex-wrap gap-1.5">
                                    {SCHEME_VARIANTS.map((variant) => {
                                        const active = theme.variant === variant.id;
                                        return (
                                            <button
                                                key={variant.id}
                                                type="button"
                                                onClick={() => updateTheme({ variant: variant.id })}
                                                className={cn(
                                                    'pressable rounded-full px-3.5 py-1.5 text-xs font-semibold',
                                                    active
                                                        ? 'bg-primary text-primary-foreground'
                                                        : 'surface-tile text-muted-foreground hover:text-foreground',
                                                )}
                                            >
                                                {variant.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-6">
                                <div className="space-y-2">
                                    <p className="eyebrow-mono text-muted-foreground">Contrast</p>
                                    <div className="surface-track inline-flex gap-1 rounded-full p-1">
                                        {CONTRAST_OPTIONS.map((option) => (
                                            <button
                                                key={option.value}
                                                type="button"
                                                onClick={() => updateTheme({ contrast: option.value })}
                                                className={cn(
                                                    'pressable rounded-full px-3 py-1 text-xs font-semibold',
                                                    theme.contrast === option.value
                                                        ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                                        : 'text-muted-foreground',
                                                )}
                                            >
                                                {option.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <p className="eyebrow-mono text-muted-foreground">Harmonize subjects</p>
                                    <div className="surface-track inline-flex gap-1 rounded-full p-1">
                                        {[
                                            { label: 'On', value: true },
                                            { label: 'Off', value: false },
                                        ].map((opt) => (
                                            <button
                                                key={opt.label}
                                                type="button"
                                                onClick={() => updateTheme({ harmonize: opt.value })}
                                                className={cn(
                                                    'pressable rounded-full px-3.5 py-1 text-xs font-semibold',
                                                    theme.harmonize === opt.value
                                                        ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                                        : 'text-muted-foreground',
                                                )}
                                            >
                                                {opt.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base">Generated tonal palettes</CardTitle>
                            <CardDescription>Live HCT tones from 0 to 100 computed from your seed.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3 sm:space-y-2">
                            {palettes.map((row) => (
                                <div key={row.name} className="flex flex-col gap-1 sm:grid sm:grid-cols-[100px_1fr] sm:items-center sm:gap-2">
                                    <span className="truncate text-xs font-semibold">{row.name}</span>
                                    <div className="grid grid-cols-13 gap-0.5 sm:gap-1">
                                        {row.tones.map(({ tone, hex }) => (
                                            <span
                                                key={tone}
                                                title={`${row.name} ${tone}: ${hex}`}
                                                className="flex h-6 items-center justify-center rounded-[6px] font-mono text-[8px] sm:text-[9px]"
                                                style={{
                                                    backgroundColor: hex,
                                                    color: tone < 50 ? '#ffffff' : '#000000',
                                                    boxShadow: 'inset 0 0 0 1px color-mix(in srgb, var(--border) 45%, transparent)',
                                                }}
                                            >
                                                {tone}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                </div>
            </SettingsLayout>
        </AppLayout>
    );
}
