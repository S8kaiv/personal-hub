import { cn } from '@/lib/utils';
import { type NavItem } from '@/types';
import { Link } from '@inertiajs/react';

const sidebarNavItems: NavItem[] = [
    {
        title: 'Profile',
        url: '/settings/profile',
        icon: null,
    },
    {
        title: 'Password',
        url: '/settings/password',
        icon: null,
    },
    {
        title: 'Appearance',
        url: '/settings/appearance',
        icon: null,
    },
];

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
    const currentPath = typeof window !== 'undefined' ? window.location.pathname : '';

    return (
        <div className="flex flex-1 flex-col gap-5 px-4 pt-1 pb-10 md:px-0">
            <div>
                <p className="eyebrow-mono text-muted-foreground">Account</p>
                <h1 className="mt-1 text-2xl leading-[1.12] font-bold tracking-[-0.03em] sm:text-[32px]">Settings</h1>
            </div>

            {/* Mobile segmented pill switcher */}
            <nav className="surface-track grid grid-cols-3 gap-1 rounded-full p-1 lg:hidden" aria-label="Settings sections">
                {sidebarNavItems.map((item) => {
                    const active = currentPath === item.url;
                    return (
                        <Link
                            key={item.url}
                            href={item.url}
                            prefetch
                            className={cn(
                                'pressable rounded-full py-1.5 text-center text-xs font-semibold',
                                active
                                    ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                    : 'text-muted-foreground hover:text-foreground',
                            )}
                        >
                            {item.title}
                        </Link>
                    );
                })}
            </nav>

            <div className="grid items-start gap-5 lg:grid-cols-12">
                <aside className="hidden lg:col-span-3 lg:block">
                    <nav className="flex flex-col gap-1" aria-label="Settings sections">
                        {sidebarNavItems.map((item) => {
                            const active = currentPath === item.url;
                            return (
                                <Link
                                    key={item.url}
                                    href={item.url}
                                    prefetch
                                    className={cn(
                                        'pressable flex items-center rounded-full px-4 py-2 text-sm font-medium transition-colors',
                                        active
                                            ? 'bg-[var(--md-secondary-container)] font-semibold text-[var(--md-on-secondary-container)]'
                                            : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground',
                                    )}
                                >
                                    {item.title}
                                </Link>
                            );
                        })}
                    </nav>
                </aside>

                <div className="min-w-0 lg:col-span-9">
                    <section className="space-y-5">{children}</section>
                </div>
            </div>
        </div>
    );
}
