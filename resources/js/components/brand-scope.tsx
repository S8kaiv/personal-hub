import { loadMaterialTheme, useAppearance } from '@/hooks/use-appearance';
import { applyMaterialThemeToDocument } from '@/lib/material-theme';
import { ReactNode, useEffect } from 'react';

/** Fixed brand palette (Jam/Oat/Night) that ignores the user's Material You seed. */
export default function BrandScope({ children, className }: { children: ReactNode; className?: string }) {
    const { isDark } = useAppearance();

    useEffect(() => {
        applyMaterialThemeToDocument(loadMaterialTheme(), isDark);
        return () => {
            // Restore the user's theme chrome once the brand page unmounts.
            queueMicrotask(() => applyMaterialThemeToDocument(loadMaterialTheme(), isDark));
        };
    }, [isDark]);

    return <div className={className ? `brand-scope ${className}` : 'brand-scope'}>{children}</div>;
}
