import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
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
    const currentPath = window.location.pathname;

    return (
        <div className="flex flex-1 flex-col gap-6 px-4 pt-2 pb-10 md:px-0">
            <Heading title="Settings" description="Manage your profile and account settings" />

            <div className="grid gap-6 lg:grid-cols-12">
                <aside className="lg:col-span-3">
                    <nav className="flex flex-row gap-1.5 overflow-x-auto lg:flex-col lg:gap-1">
                        {sidebarNavItems.map((item) => {
                            const active = currentPath === item.url;
                            return (
                                <Button
                                    key={item.url}
                                    size="sm"
                                    variant="ghost"
                                    asChild
                                    className={cn(
                                        'justify-start lg:w-full',
                                        active &&
                                            'bg-[var(--md-secondary-container)] font-semibold text-[var(--md-on-secondary-container)] hover:bg-[var(--md-secondary-container)]',
                                    )}
                                >
                                    <Link href={item.url} prefetch>
                                        {item.title}
                                    </Link>
                                </Button>
                            );
                        })}
                    </nav>
                </aside>

                <Separator className="lg:hidden" />

                <div className="min-w-0 lg:col-span-9">
                    <section className="space-y-8">{children}</section>
                </div>
            </div>
        </div>
    );
}
