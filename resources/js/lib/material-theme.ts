import {
    argbFromHex,
    Blend,
    Hct,
    hexFromArgb,
    MaterialDynamicColors,
    QuantizerCelebi,
    SchemeContent,
    SchemeExpressive,
    SchemeFidelity,
    SchemeFruitSalad,
    SchemeMonochrome,
    SchemeNeutral,
    SchemeRainbow,
    SchemeTonalSpot,
    SchemeVibrant,
    Score,
    TonalPalette,
} from '@material/material-color-utilities';

export type SchemeVariant = 'tonal-spot' | 'vibrant' | 'expressive' | 'content' | 'fidelity' | 'fruit-salad' | 'rainbow' | 'neutral' | 'monochrome';

export type ThemeContrast = 0 | 0.5 | 1;

export interface MaterialThemeSettings {
    seed: string;
    variant: SchemeVariant;
    contrast: ThemeContrast;
    harmonize: boolean;
    presetId: string | null;
}

export interface WallpaperPreset {
    id: string;
    name: string;
    seed: string;
    gradient: string;
}

export const WALLPAPER_PRESETS: WallpaperPreset[] = [
    {
        id: 'strawberry-jam',
        name: 'Strawberry Jam',
        seed: '#D65A6A',
        gradient:
            'radial-gradient(circle at 25% 75%, #D65A6A, transparent 60%), radial-gradient(circle at 78% 20%, #FFDF8C, transparent 55%), linear-gradient(135deg, #FFF6E6, #F2A7B0)',
    },
    {
        id: 'meadow',
        name: 'Meadow',
        seed: '#8BC34A',
        gradient:
            'radial-gradient(circle at 25% 75%, #4E9F3D, transparent 60%), radial-gradient(circle at 75% 20%, #DDF08E, transparent 55%), linear-gradient(135deg, #EEF7CF, #8FC243)',
    },
    {
        id: 'dusk',
        name: 'Dusk',
        seed: '#DA7A6F',
        gradient:
            'radial-gradient(circle at 80% 80%, #FF9E6B, transparent 55%), radial-gradient(circle at 20% 30%, #7A3FA8, transparent 55%), linear-gradient(135deg, #2B1B4A, #E0607E)',
    },
    {
        id: 'ocean',
        name: 'Ocean',
        seed: '#1C8EC4',
        gradient:
            'radial-gradient(circle at 70% 70%, #3FC1E0, transparent 55%), radial-gradient(circle at 20% 20%, #0B3D66, transparent 55%), linear-gradient(135deg, #03203A, #1C6EA4)',
    },
    {
        id: 'ember',
        name: 'Ember',
        seed: '#E66324',
        gradient:
            'radial-gradient(circle at 70% 60%, #FF8A3D, transparent 55%), radial-gradient(circle at 20% 80%, #7A1F0A, transparent 55%), linear-gradient(135deg, #2A0E06, #C2410C)',
    },
    {
        id: 'sakura',
        name: 'Sakura',
        seed: '#E07A9B',
        gradient:
            'radial-gradient(circle at 30% 70%, #E06C8F, transparent 50%), radial-gradient(circle at 85% 85%, #C9A2D8, transparent 45%), linear-gradient(135deg, #FCE8EE, #F4A7BB)',
    },
    {
        id: 'slate',
        name: 'Slate',
        seed: '#6E7A8A',
        gradient:
            'radial-gradient(circle at 70% 30%, #BFC4CC, transparent 55%), radial-gradient(circle at 20% 80%, #4A4F58, transparent 55%), linear-gradient(135deg, #2A2D33, #8A8F99)',
    },
];

export const SCHEME_VARIANTS: { id: SchemeVariant; label: string }[] = [
    { id: 'tonal-spot', label: 'Tonal spot' },
    { id: 'vibrant', label: 'Vibrant' },
    { id: 'expressive', label: 'Expressive' },
    { id: 'content', label: 'Content' },
    { id: 'fidelity', label: 'Fidelity' },
    { id: 'fruit-salad', label: 'Fruit salad' },
    { id: 'rainbow', label: 'Rainbow' },
    { id: 'neutral', label: 'Neutral' },
    { id: 'monochrome', label: 'Monochrome' },
];

export const DEFAULT_THEME_SETTINGS: MaterialThemeSettings = {
    seed: '#D65A6A',
    variant: 'tonal-spot',
    contrast: 0,
    harmonize: true,
    presetId: 'strawberry-jam',
};

const VARIANT_MAP = {
    'tonal-spot': SchemeTonalSpot,
    vibrant: SchemeVibrant,
    expressive: SchemeExpressive,
    content: SchemeContent,
    fidelity: SchemeFidelity,
    'fruit-salad': SchemeFruitSalad,
    rainbow: SchemeRainbow,
    neutral: SchemeNeutral,
    monochrome: SchemeMonochrome,
} as const;

function sanitizeHex(hex: string, fallback = DEFAULT_THEME_SETTINGS.seed): string {
    const clean = hex.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(clean)) return clean;
    if (/^#[0-9a-fA-F]{3}$/.test(clean)) {
        return `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`;
    }
    return fallback;
}

function createScheme(seedHex: string, variant: SchemeVariant, isDark: boolean, contrast: ThemeContrast) {
    const SchemeClass = VARIANT_MAP[variant] ?? SchemeTonalSpot;
    return new SchemeClass(Hct.fromInt(argbFromHex(sanitizeHex(seedHex))), isDark, contrast);
}

export interface HarmonizedColorGroup {
    color: string;
    onColor: string;
    container: string;
    onContainer: string;
}

export function harmonizeSubjectColor(hex: string, seedHex: string, isDark: boolean, harmonize = true): HarmonizedColorGroup {
    const value = argbFromHex(sanitizeHex(hex, '#6366F1'));
    const seed = argbFromHex(sanitizeHex(seedHex));
    const blended = harmonize ? Blend.harmonize(value, seed) : value;
    const palette = TonalPalette.fromInt(blended);

    return isDark
        ? {
              color: hexFromArgb(palette.tone(80)),
              onColor: hexFromArgb(palette.tone(20)),
              container: hexFromArgb(palette.tone(30)),
              onContainer: hexFromArgb(palette.tone(90)),
          }
        : {
              color: hexFromArgb(palette.tone(40)),
              onColor: hexFromArgb(palette.tone(100)),
              container: hexFromArgb(palette.tone(90)),
              onContainer: hexFromArgb(palette.tone(10)),
          };
}

export function buildMaterialTokens(settings: MaterialThemeSettings, isDark: boolean): Record<string, string> {
    const seedHex = sanitizeHex(settings.seed);
    const s = createScheme(seedHex, settings.variant, isDark, settings.contrast);
    const get = (role: (typeof MaterialDynamicColors)[keyof typeof MaterialDynamicColors]) => {
        if (typeof role === 'object' && role !== null && 'getArgb' in role) {
            return hexFromArgb(role.getArgb(s));
        }
        return '#000000';
    };

    const primary = get(MaterialDynamicColors.primary);
    const onPrimary = get(MaterialDynamicColors.onPrimary);
    const primaryContainer = get(MaterialDynamicColors.primaryContainer);
    const onPrimaryContainer = get(MaterialDynamicColors.onPrimaryContainer);
    const secondary = get(MaterialDynamicColors.secondary);
    const onSecondary = get(MaterialDynamicColors.onSecondary);
    const secondaryContainer = get(MaterialDynamicColors.secondaryContainer);
    const onSecondaryContainer = get(MaterialDynamicColors.onSecondaryContainer);
    const tertiary = get(MaterialDynamicColors.tertiary);
    const onTertiary = get(MaterialDynamicColors.onTertiary);
    const tertiaryContainer = get(MaterialDynamicColors.tertiaryContainer);
    const onTertiaryContainer = get(MaterialDynamicColors.onTertiaryContainer);
    const error = get(MaterialDynamicColors.error);
    const onError = get(MaterialDynamicColors.onError);
    const errorContainer = get(MaterialDynamicColors.errorContainer);
    const onErrorContainer = get(MaterialDynamicColors.onErrorContainer);
    const surface = get(MaterialDynamicColors.surface);
    const surfaceLowest = get(MaterialDynamicColors.surfaceContainerLowest);
    const surfaceLow = get(MaterialDynamicColors.surfaceContainerLow);
    const surfaceContainer = get(MaterialDynamicColors.surfaceContainer);
    const surfaceHigh = get(MaterialDynamicColors.surfaceContainerHigh);
    const surfaceHighest = get(MaterialDynamicColors.surfaceContainerHighest);
    const onSurface = get(MaterialDynamicColors.onSurface);
    const onSurfaceVariant = get(MaterialDynamicColors.onSurfaceVariant);
    const outline = get(MaterialDynamicColors.outline);
    const outlineVariant = get(MaterialDynamicColors.outlineVariant);
    const inverseSurface = get(MaterialDynamicColors.inverseSurface);
    const inverseOnSurface = get(MaterialDynamicColors.inverseOnSurface);

    const primaryFixed = hexFromArgb(s.primaryPalette.tone(90));
    const primaryFixedDim = hexFromArgb(s.primaryPalette.tone(80));
    const onPrimaryFixed = hexFromArgb(s.primaryPalette.tone(10));
    const tertiaryFixedDim = hexFromArgb(s.tertiaryPalette.tone(80));

    const heroA = hexFromArgb(s.primaryPalette.tone(isDark ? 36 : 96));
    const heroB = hexFromArgb(s.primaryPalette.tone(isDark ? 30 : 90));
    const heroC = hexFromArgb(s.primaryPalette.tone(isDark ? 24 : 82));
    const heroD = hexFromArgb(s.tertiaryPalette.tone(isDark ? 24 : 78));

    const warn = harmonizeSubjectColor('#FF7A2F', seedHex, isDark, settings.harmonize);
    const warnDim = harmonizeSubjectColor('#FF7A2F', seedHex, true, settings.harmonize);
    const ok = harmonizeSubjectColor('#34C759', seedHex, isDark, settings.harmonize);

    // Layered surfaces (end-4 tonal elevation stack)
    const canvas = isDark ? surface : surfaceContainer;
    const side = surfaceLow;
    const card = isDark ? surfaceContainer : surfaceLowest;
    const tile = isDark ? surfaceHigh : surfaceLow;
    const track = isDark ? surfaceHighest : surfaceHigh;
    const emph = isDark ? surfaceHighest : inverseSurface;
    const emphOn = isDark ? onSurface : inverseOnSurface;
    const acc = isDark ? primary : primaryFixedDim;
    const onAcc = isDark ? onPrimary : onPrimaryFixed;

    return {
        // Material 3 roles
        '--md-primary': primary,
        '--md-on-primary': onPrimary,
        '--md-primary-container': primaryContainer,
        '--md-on-primary-container': onPrimaryContainer,
        '--md-secondary': secondary,
        '--md-on-secondary': onSecondary,
        '--md-secondary-container': secondaryContainer,
        '--md-on-secondary-container': onSecondaryContainer,
        '--md-tertiary': tertiary,
        '--md-on-tertiary': onTertiary,
        '--md-tertiary-container': tertiaryContainer,
        '--md-on-tertiary-container': onTertiaryContainer,
        '--md-error': error,
        '--md-on-error': onError,
        '--md-error-container': errorContainer,
        '--md-on-error-container': onErrorContainer,
        '--md-surface': surface,
        '--md-surface-container-lowest': surfaceLowest,
        '--md-surface-container-low': surfaceLow,
        '--md-surface-container': surfaceContainer,
        '--md-surface-container-high': surfaceHigh,
        '--md-surface-container-highest': surfaceHighest,
        '--md-on-surface': onSurface,
        '--md-on-surface-variant': onSurfaceVariant,
        '--md-outline': outline,
        '--md-outline-variant': outlineVariant,
        '--md-inverse-surface': inverseSurface,
        '--md-inverse-on-surface': inverseOnSurface,
        '--md-primary-fixed': primaryFixed,
        '--md-primary-fixed-dim': primaryFixedDim,
        '--md-on-primary-fixed': onPrimaryFixed,
        '--md-tertiary-fixed-dim': tertiaryFixedDim,

        // Layered Pancake roles
        '--md-canvas': canvas,
        '--md-side': side,
        '--md-card': card,
        '--md-tile': tile,
        '--md-track': track,
        '--md-emph': emph,
        '--md-emph-on': emphOn,
        '--md-acc': acc,
        '--md-on-acc': onAcc,

        // Hero material gradient stops
        '--hero-a': heroA,
        '--hero-b': heroB,
        '--hero-c': heroC,
        '--hero-d': heroD,

        // Harmonized status roles
        '--c-warn': warn.color,
        '--on-c-warn': warn.onColor,
        '--c-warn-ctr': warn.container,
        '--on-c-warn-ctr': warn.onContainer,
        '--c-warn-dim': warnDim.color,
        '--c-ok': ok.color,
        '--on-c-ok': ok.onColor,
        '--c-ok-ctr': ok.container,
        '--on-c-ok-ctr': ok.onContainer,

        // Tailwind / shadcn semantic bridge
        '--background': canvas,
        '--foreground': onSurface,
        '--card': card,
        '--card-foreground': onSurface,
        '--popover': isDark ? surfaceHigh : surfaceLowest,
        '--popover-foreground': onSurface,
        '--primary': primary,
        '--primary-foreground': onPrimary,
        '--secondary': secondaryContainer,
        '--secondary-foreground': onSecondaryContainer,
        '--muted': tile,
        '--muted-foreground': onSurfaceVariant,
        '--accent': secondaryContainer,
        '--accent-foreground': onSecondaryContainer,
        '--destructive': error,
        '--destructive-foreground': onError,
        '--border': outlineVariant,
        '--input': outlineVariant,
        '--ring': primary,

        // Charts
        '--chart-1': primary,
        '--chart-2': tertiary,
        '--chart-3': warn.color,
        '--chart-4': secondary,
        '--chart-5': ok.color,

        // Sidebar bridge
        '--sidebar-background': side,
        '--sidebar-foreground': onSurfaceVariant,
        '--sidebar-primary': primary,
        '--sidebar-primary-foreground': onPrimary,
        '--sidebar-accent': secondaryContainer,
        '--sidebar-accent-foreground': onSecondaryContainer,
        '--sidebar-border': outlineVariant,
        '--sidebar-ring': primary,
    };
}

export function applyMaterialThemeToDocument(settings: MaterialThemeSettings, isDark: boolean): void {
    if (typeof document === 'undefined') return;
    const tokens = buildMaterialTokens(settings, isDark);
    const root = document.documentElement;
    root.style.colorScheme = isDark ? 'dark' : 'light';
    for (const [key, value] of Object.entries(tokens)) {
        root.style.setProperty(key, value);
    }

    const brandScope = typeof document !== 'undefined' && Boolean(document.querySelector('.brand-scope'));
    const themeColor = brandScope ? (isDark ? '#1e120b' : '#fbf3e4') : tokens['--md-canvas'] || (isDark ? '#1e120b' : '#fbf3e4');
    document.querySelectorAll('meta[name="theme-color"]').forEach((tag) => {
        tag.setAttribute('content', themeColor);
    });
}

export interface PaletteRow {
    name: string;
    tones: { tone: number; hex: string }[];
}

const DISPLAY_TONES = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 99, 100];

export function getTonalPalettes(seedHex: string, variant: SchemeVariant, isDark: boolean): PaletteRow[] {
    const s = createScheme(seedHex, variant, isDark, 0);
    const groups: [string, TonalPalette][] = [
        ['Primary', s.primaryPalette],
        ['Secondary', s.secondaryPalette],
        ['Tertiary', s.tertiaryPalette],
        ['Neutral', s.neutralPalette],
        ['Neutral variant', s.neutralVariantPalette],
    ];

    return groups.map(([name, palette]) => ({
        name,
        tones: DISPLAY_TONES.map((tone) => ({
            tone,
            hex: hexFromArgb(palette.tone(tone)),
        })),
    }));
}

export function extractSeedsFromImageData(data: Uint8ClampedArray): string[] {
    const pixels: number[] = [];
    for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 255) continue;
        pixels.push((255 << 24) | (data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
    }
    const quantized = QuantizerCelebi.quantize(pixels, 128);
    const ranked = Score.score(quantized, {
        desired: 4,
        fallbackColorARGB: argbFromHex(DEFAULT_THEME_SETTINGS.seed),
        filter: true,
    });
    return ranked.map(hexFromArgb);
}

export function extractSeedsFromImageFile(file: File): Promise<{ seeds: string[]; previewUrl: string }> {
    return new Promise((resolve, reject) => {
        const previewUrl = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            try {
                const scale = 128 / Math.max(img.width, img.height, 1);
                const canvas = document.createElement('canvas');
                canvas.width = Math.max(1, Math.round(img.width * scale));
                canvas.height = Math.max(1, Math.round(img.height * scale));
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    resolve({ seeds: [DEFAULT_THEME_SETTINGS.seed], previewUrl });
                    return;
                }
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
                resolve({ seeds: extractSeedsFromImageData(imageData), previewUrl });
            } catch (err) {
                reject(err);
            }
        };
        img.onerror = (err) => reject(err);
        img.src = previewUrl;
    });
}
