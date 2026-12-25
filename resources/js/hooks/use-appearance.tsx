import {
    applyMaterialThemeToDocument,
    DEFAULT_THEME_SETTINGS,
    type MaterialThemeSettings,
    type SchemeVariant,
    type ThemeContrast,
} from '@/lib/material-theme';
import { useCallback, useEffect, useState } from 'react';

export type Appearance = 'light' | 'dark' | 'system';

const APPEARANCE_KEY = 'appearance';
const MATERIAL_THEME_KEY = 'pcake_material_theme_v1';
const LEGACY_MATERIAL_THEME_KEY = 'personal_hub_material_theme_v1';
const THEME_SYNC_EVENT = 'pcake:theme-changed';
const LEGACY_THEME_SYNC_EVENT = 'personal-hub:theme-changed';

const prefersDark = () => typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;

const VALID_VARIANTS: SchemeVariant[] = [
    'tonal-spot',
    'vibrant',
    'expressive',
    'content',
    'fidelity',
    'fruit-salad',
    'rainbow',
    'neutral',
    'monochrome',
];

export function loadMaterialTheme(): MaterialThemeSettings {
    if (typeof window === 'undefined') return DEFAULT_THEME_SETTINGS;
    try {
        let raw = localStorage.getItem(MATERIAL_THEME_KEY);
        if (!raw) {
            const legacy = localStorage.getItem(LEGACY_MATERIAL_THEME_KEY);
            if (!legacy) return DEFAULT_THEME_SETTINGS;
            raw = legacy;
            localStorage.setItem(MATERIAL_THEME_KEY, legacy);
            localStorage.removeItem(LEGACY_MATERIAL_THEME_KEY);
        }
        const parsed = JSON.parse(raw) as Partial<MaterialThemeSettings>;
        const variant = VALID_VARIANTS.includes(parsed.variant as SchemeVariant) ? (parsed.variant as SchemeVariant) : DEFAULT_THEME_SETTINGS.variant;
        const contrast: ThemeContrast = parsed.contrast === 0.5 || parsed.contrast === 1 ? parsed.contrast : 0;

        return {
            seed: typeof parsed.seed === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.seed) ? parsed.seed : DEFAULT_THEME_SETTINGS.seed,
            variant,
            contrast,
            harmonize: typeof parsed.harmonize === 'boolean' ? parsed.harmonize : DEFAULT_THEME_SETTINGS.harmonize,
            presetId: typeof parsed.presetId === 'string' || parsed.presetId === null ? parsed.presetId : DEFAULT_THEME_SETTINGS.presetId,
        };
    } catch {
        return DEFAULT_THEME_SETTINGS;
    }
}

export function loadAppearance(): Appearance {
    if (typeof window === 'undefined') return 'system';
    const raw = localStorage.getItem(APPEARANCE_KEY);
    return raw === 'light' || raw === 'dark' || raw === 'system' ? raw : 'system';
}

export function resolveIsDark(appearance: Appearance): boolean {
    return appearance === 'dark' || (appearance === 'system' && prefersDark());
}

const applyAll = (appearance: Appearance, theme: MaterialThemeSettings) => {
    if (typeof document === 'undefined') return;
    const isDark = resolveIsDark(appearance);
    document.documentElement.classList.toggle('dark', isDark);
    applyMaterialThemeToDocument(theme, isDark);
};

let initialized = false;

export function initializeTheme() {
    if (typeof window === 'undefined') return;

    const savedAppearance = loadAppearance();
    const savedTheme = loadMaterialTheme();
    applyAll(savedAppearance, savedTheme);

    if (!initialized) {
        initialized = true;
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
            const currentAppearance = loadAppearance();
            const currentTheme = loadMaterialTheme();
            applyAll(currentAppearance, currentTheme);
            window.dispatchEvent(new CustomEvent(THEME_SYNC_EVENT));
        });
    }
}

export function useAppearance() {
    const [appearance, setAppearance] = useState<Appearance>(() => loadAppearance());
    const [theme, setTheme] = useState<MaterialThemeSettings>(() => loadMaterialTheme());
    const [isDark, setIsDark] = useState<boolean>(() => resolveIsDark(loadAppearance()));

    const updateAppearance = useCallback((mode: Appearance) => {
        setAppearance(mode);
        localStorage.setItem(APPEARANCE_KEY, mode);
        const currentTheme = loadMaterialTheme();
        applyAll(mode, currentTheme);
        setIsDark(resolveIsDark(mode));
        window.dispatchEvent(new CustomEvent(THEME_SYNC_EVENT));
    }, []);

    const updateTheme = useCallback((patch: Partial<MaterialThemeSettings>) => {
        const next: MaterialThemeSettings = { ...loadMaterialTheme(), ...patch };
        setTheme(next);
        localStorage.setItem(MATERIAL_THEME_KEY, JSON.stringify(next));
        const currentAppearance = loadAppearance();
        applyAll(currentAppearance, next);
        setIsDark(resolveIsDark(currentAppearance));
        window.dispatchEvent(new CustomEvent(THEME_SYNC_EVENT));
    }, []);

    const resetTheme = useCallback(() => {
        updateTheme(DEFAULT_THEME_SETTINGS);
    }, [updateTheme]);

    useEffect(() => {
        const sync = () => {
            const nextAppearance = loadAppearance();
            const nextTheme = loadMaterialTheme();
            setAppearance(nextAppearance);
            setTheme(nextTheme);
            setIsDark(resolveIsDark(nextAppearance));
        };

        sync();
        window.addEventListener(THEME_SYNC_EVENT, sync);
        window.addEventListener(LEGACY_THEME_SYNC_EVENT, sync);
        return () => {
            window.removeEventListener(THEME_SYNC_EVENT, sync);
            window.removeEventListener(LEGACY_THEME_SYNC_EVENT, sync);
        };
    }, []);

    return { appearance, isDark, theme, updateAppearance, updateTheme, resetTheme };
}
