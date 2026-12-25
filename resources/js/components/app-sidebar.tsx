import { NavUser } from '@/components/nav-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarTrigger,
    useSidebar,
} from '@/components/ui/sidebar';
import { useAppearance } from '@/hooks/use-appearance';
import { cn } from '@/lib/utils';
import { type NavItem } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { BookMarked, BrainCircuit, CheckSquare, ClipboardList, FileText, Moon, Palette, Sun, SunMedium, Timer, Wallet } from 'lucide-react';
import AppLogo from './app-logo';

const coreNavItems: NavItem[] = [
    { title: 'Today', url: '/dashboard', icon: SunMedium },
    { title: 'Tasks', url: '/tasks', icon: CheckSquare },
    { title: 'Assignments', url: '/assignments', icon: ClipboardList },
    { title: 'Study sessions', url: '/study-sessions', icon: Timer },
];

const learnNavItems: NavItem[] = [
    { title: 'Subjects', url: '/subjects', icon: BookMarked },
    { title: 'Notes', url: '/notes', icon: FileText },
    { title: 'Practice', url: '/exercises', icon: BrainCircuit },
];

const lifeNavItems: NavItem[] = [
    { title: 'Money', url: '/finance', icon: Wallet },
    { title: 'Appearance', url: '/settings/appearance', icon: Palette },
];

function NavSection({ label, items, bordered = false }: { label?: string; items: NavItem[]; bordered?: boolean }) {
    const page = usePage();
    const { setOpenMobile } = useSidebar();
    const currentPath = page.url.split('?')[0];

    return (
        <SidebarGroup
            className={cn(
                'px-0 py-1.5 group-data-[collapsible=icon]:items-center',
                bordered && 'border-t border-border/45 pt-2.5',
            )}
        >
            {label && (
                <SidebarGroupLabel className="eyebrow-mono text-muted-foreground/75 px-3 group-data-[collapsible=icon]:hidden">
                    {label}
                </SidebarGroupLabel>
            )}
            <SidebarMenu className="gap-1 group-data-[collapsible=icon]:items-center">
                {items.map((item) => {
                    const active = currentPath === item.url || currentPath.startsWith(`${item.url}/`);

                    return (
                        <SidebarMenuItem key={item.url} className="group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center">
                            <SidebarMenuButton
                                asChild
                                isActive={active}
                                tooltip={item.title}
                                className={cn(
                                    'h-10 rounded-full px-3.5 text-[14px] font-medium active:scale-[0.98]',
                                    'group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0!',
                                    active &&
                                        'bg-[var(--md-secondary-container)] font-semibold text-[var(--md-on-secondary-container)] hover:bg-[var(--md-secondary-container)]',
                                )}
                            >
                                <Link href={item.url} prefetch onClick={() => setOpenMobile(false)}>
                                    {item.icon && <item.icon className="size-[18px] shrink-0" />}
                                    <span className="group-data-[collapsible=icon]:hidden">{item.title}</span>
                                </Link>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    );
                })}
            </SidebarMenu>
        </SidebarGroup>
    );
}

export function AppSidebar() {
    const { isDark, updateAppearance } = useAppearance();
    const { setOpenMobile } = useSidebar();

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader className="px-0 pb-3">
                <div className="flex items-center justify-between gap-1 px-1 group-data-[collapsible=icon]:flex-col group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-2 group-data-[collapsible=icon]:px-0">
                    <Link
                        href="/dashboard"
                        prefetch
                        onClick={() => setOpenMobile(false)}
                        className="flex min-w-0 items-center gap-2 rounded-xl py-1 pr-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:pr-0"
                    >
                        <AppLogo />
                    </Link>
                    <SidebarTrigger className="text-muted-foreground hover:text-foreground hidden size-8 shrink-0 rounded-full md:inline-flex" />
                </div>
            </SidebarHeader>

            <SidebarContent className="gap-1 overflow-x-hidden">
                <NavSection items={coreNavItems} />
                <NavSection label="Learn" items={learnNavItems} bordered />
                <NavSection label="Life" items={lifeNavItems} bordered />
            </SidebarContent>

            <SidebarFooter className="gap-2 px-0 pt-3 group-data-[collapsible=icon]:items-center">
                {/* Expanded Theme toggle */}
                <div className="flex items-center justify-between border-t border-border/45 px-3 pt-3 pb-1 text-xs group-data-[collapsible=icon]:hidden">
                    <span className="text-muted-foreground font-medium">Theme</span>
                    <div className="surface-track inline-flex rounded-full p-0.5">
                        <button
                            type="button"
                            onClick={() => updateAppearance('light')}
                            aria-label="Light mode"
                            className={cn(
                                'pressable flex h-8 w-9 items-center justify-center rounded-full md:h-6 md:w-7',
                                !isDark && 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]',
                            )}
                        >
                            <Sun className="size-3.5" />
                        </button>
                        <button
                            type="button"
                            onClick={() => updateAppearance('dark')}
                            aria-label="Dark mode"
                            className={cn(
                                'pressable flex h-8 w-9 items-center justify-center rounded-full md:h-6 md:w-7',
                                isDark && 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]',
                            )}
                        >
                            <Moon className="size-3.5" />
                        </button>
                    </div>
                </div>

                {/* Collapsed single Theme toggle icon */}
                <button
                    type="button"
                    onClick={() => updateAppearance(isDark ? 'light' : 'dark')}
                    aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                    title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                    className="pressable text-muted-foreground hover:bg-muted hover:text-foreground hidden size-10 items-center justify-center rounded-full group-data-[collapsible=icon]:flex"
                >
                    {isDark ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
                </button>

                <div className="surface-tile rounded-2xl p-1 group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-0">
                    <NavUser />
                </div>
            </SidebarFooter>
        </Sidebar>
    );
}
