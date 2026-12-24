import { NavFooter } from '@/components/nav-footer';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { type NavItem } from '@/types';
import { Link } from '@inertiajs/react';
import { BookMarked, BrainCircuit, CheckSquare, ClipboardList, FileText, LayoutGrid, Timer, Wallet } from 'lucide-react';
import AppLogo from './app-logo';

const mainNavItems: NavItem[] = [
    {
        title: 'Dashboard',
        url: '/dashboard',
        icon: LayoutGrid,
    },
    {
        title: 'Subjects',
        url: '/subjects',
        icon: BookMarked,
    },
    {
        title: 'Assignments',
        url: '/assignments',
        icon: ClipboardList,
    },
    {
        title: 'Today & Habits',
        url: '/tasks',
        icon: CheckSquare,
    },
    {
        title: 'Notes',
        url: '/notes',
        icon: FileText,
    },
    {
        title: 'Study Planner',
        url: '/study-sessions',
        icon: Timer,
    },
    {
        title: 'Practice',
        url: '/exercises',
        icon: BrainCircuit,
    },
    {
        title: 'Finance',
        url: '/finance',
        icon: Wallet,
    },
];

const footerNavItems: NavItem[] = [];

export function AppSidebar() {
    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href="/dashboard" prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                <NavMain items={mainNavItems} />
            </SidebarContent>

            <SidebarFooter>
                <NavFooter items={footerNavItems} className="mt-auto" />
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
