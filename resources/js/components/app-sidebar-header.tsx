import { Breadcrumbs } from '@/components/breadcrumbs';
import { NotificationBell } from '@/components/notification-bell';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { type BreadcrumbItem as BreadcrumbItemType } from '@/types';

export function AppSidebarHeader({ breadcrumbs = [] }: { breadcrumbs?: BreadcrumbItemType[] }) {
    return (
        <header className="apple-material border-border/50 sticky top-0 z-30 flex min-h-14 shrink-0 items-center justify-between gap-2 border-b px-4 pt-[env(safe-area-inset-top,0px)] md:static md:min-h-14 md:border-b-0 md:bg-transparent md:px-0 md:pt-4 md:backdrop-blur-none">
            <div className="flex h-12 items-center gap-2">
                <SidebarTrigger className="-ml-1 md:hidden" />
                <Breadcrumbs breadcrumbs={breadcrumbs} />
            </div>
            <NotificationBell />
        </header>
    );
}
