import { AppContent } from '@/components/app-content';
import { AppShell } from '@/components/app-shell';
import { AppSidebar } from '@/components/app-sidebar';
import { MobileBottomNav } from '@/components/mobile-bottom-nav';
import { type BreadcrumbItem } from '@/types';

export default function AppSidebarLayout({ children }: { children: React.ReactNode; breadcrumbs?: BreadcrumbItem[] }) {
    return (
        <AppShell variant="sidebar">
            <AppSidebar />
            <AppContent variant="sidebar" className="min-h-[100dvh] pt-[calc(env(safe-area-inset-top,0px)+1rem)] pb-24 md:pt-6 md:pb-0">
                {children}
            </AppContent>
            <MobileBottomNav />
        </AppShell>
    );
}
