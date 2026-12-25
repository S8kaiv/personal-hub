import { AppContent } from '@/components/app-content';
import { AppShell } from '@/components/app-shell';
import { AppSidebar } from '@/components/app-sidebar';
import { MobileBottomNav } from '@/components/mobile-bottom-nav';
import { type BreadcrumbItem } from '@/types';

export default function AppSidebarLayout({ children }: { children: React.ReactNode; breadcrumbs?: BreadcrumbItem[] }) {
    return (
        <AppShell variant="sidebar">
            <AppSidebar />
            <AppContent
                variant="sidebar"
                className="min-h-dvh pt-[calc(env(safe-area-inset-top,0px)+1.25rem)] pr-[env(safe-area-inset-right,0px)] pb-[calc(env(safe-area-inset-bottom,0px)+6.5rem)] pl-[env(safe-area-inset-left,0px)] md:pt-11 md:pr-0 md:pb-8 md:pl-0"
            >
                {children}
            </AppContent>
            <MobileBottomNav />
        </AppShell>
    );
}
