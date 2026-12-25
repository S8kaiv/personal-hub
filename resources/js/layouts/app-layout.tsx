import { XpToastBanner } from '@/components/gamification/xp-toast-banner';
import { PageStage } from '@/components/gsap-motion';
import AppLayoutTemplate from '@/layouts/app/app-sidebar-layout';
import { type BreadcrumbItem } from '@/types';
import { usePage } from '@inertiajs/react';
import * as React from 'react';

const PersistentAppLayoutContext = React.createContext(false);

interface AppLayoutProps {
    children: React.ReactNode;
    breadcrumbs?: BreadcrumbItem[];
}

export function PersistentAppLayout({ children }: { children: React.ReactNode }) {
    const { url } = usePage();
    const pathname = url.split('?')[0];

    return (
        <PersistentAppLayoutContext.Provider value={true}>
            <AppLayoutTemplate>
                <XpToastBanner />
                <PageStage pathname={pathname}>{children}</PageStage>
            </AppLayoutTemplate>
        </PersistentAppLayoutContext.Provider>
    );
}

export default function AppLayout({ children, breadcrumbs, ...props }: AppLayoutProps) {
    const insidePersistent = React.useContext(PersistentAppLayoutContext);

    if (insidePersistent) {
        return <>{children}</>;
    }

    return (
        <AppLayoutTemplate breadcrumbs={breadcrumbs} {...props}>
            <XpToastBanner />
            {children}
        </AppLayoutTemplate>
    );
}
