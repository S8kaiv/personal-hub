import { useSidebar } from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';
import { Link, usePage } from '@inertiajs/react';
import { BrainCircuit, CheckSquare, Menu, SunMedium, Wallet } from 'lucide-react';

const MOBILE_TABS = [
    { title: 'Today', href: '/dashboard', icon: SunMedium },
    { title: 'Planner', href: '/tasks', icon: CheckSquare },
    { title: 'Learn', href: '/exercises', icon: BrainCircuit },
    { title: 'Money', href: '/finance', icon: Wallet },
] as const;

export function MobileBottomNav() {
    const page = usePage();
    const { setOpenMobile } = useSidebar();

    const currentPath = page.url.split('?')[0];
    const isPrimaryTab = MOBILE_TABS.some((tab) => currentPath === tab.href || currentPath.startsWith(`${tab.href}/`));

    return (
        <nav
            aria-label="Primary mobile navigation"
            className="pointer-events-none fixed right-[calc(env(safe-area-inset-right,0px)+0.75rem)] bottom-[calc(env(safe-area-inset-bottom,0px)+0.65rem)] left-[calc(env(safe-area-inset-left,0px)+0.75rem)] z-40 flex transform-gpu items-center gap-2 md:hidden"
        >
            <div className="apple-material pointer-events-auto grid flex-1 grid-cols-4 items-center rounded-full border border-border/70 p-1.5 shadow-lg">
                {MOBILE_TABS.map((tab) => {
                    const Icon = tab.icon;
                    const active = currentPath === tab.href || currentPath.startsWith(`${tab.href}/`);

                    return (
                        <Link
                            key={tab.href}
                            href={tab.href}
                            prefetch
                            className={cn(
                                'pressable flex h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[10.5px] font-semibold',
                                active ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]' : 'text-muted-foreground',
                            )}
                            aria-current={active ? 'page' : undefined}
                        >
                            <Icon className={cn('size-[19px] shrink-0', active && 'stroke-[2.25]')} />
                            <span className="max-w-full truncate">{tab.title}</span>
                        </Link>
                    );
                })}
            </div>

            <button
                type="button"
                onClick={() => setOpenMobile(true)}
                className="pressable pointer-events-auto flex size-14 shrink-0 items-center justify-center rounded-[20px] shadow-lg"
                style={{
                    backgroundColor: !isPrimaryTab ? 'var(--md-primary)' : 'var(--md-primary-container)',
                    color: !isPrimaryTab ? 'var(--md-on-primary)' : 'var(--md-on-primary-container)',
                }}
                aria-label="Open full navigation menu"
            >
                <Menu className="size-5 stroke-[2.25]" />
            </button>
        </nav>
    );
}
