import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle }
from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem, type GamificationProgress, type
    SharedData, type XpLogItem } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import { BookMarked, Flame, Sparkles, Trophy } from 'lucide-react';

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Dashboard', href:'/dashboard' }];

interface DashboardProps {
    gamification: GamificationProgress;
    subjectsCount: number;
    recentXpLogs: XpLogItem[];
}

export default function Dashboard({ gamification, subjectsCount, recentXpLogs }: DashboardProps)
{
    const { auth } = usePage<SharedData>().props;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Dashboard" />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Welcome back, {auth.user.name}</h1>
                        <p className="text-muted-foreground text-sm">Track your progress, streaks, and daily focus.</p>
                    </div>
                    <Button asChild>
                        <Link href={route('subjects.index')}>Manage Subjects</Link>
                    </Button>
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Level & XP</CardTitle>
                            <Trophy className="text-muted-foreground size-4" />
                        </CardHeader>
                        <CardContent className="space-y-2">
                            <div className="flex items-baseline justify-between">
                                <span className="text-2xl font-bold">Level {gamification.level}</span>
                                <span className="text-muted-foreground text-xs">{gamification.total_xp} XP Total</span>
                            </div>
                            <div className="bg-secondary h-2 w-full overflow-hidden rounded-full">
                                <div className="bg-primary h-full transition-all duration-300" style={{ width: `${gamification.progress_pct}%` }} />
                            </div>
                            <p className="text-muted-foreground text-xs">
                                {gamification.xp_needed_for_next} XP to Level {gamification.level + 1}
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Daily Streak</CardTitle>
                            <Flame className="text-muted-foreground size-4" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{gamification.current_streak} days</div>
                            <p className="text-muted-foreground text-xs">Longest streak: {gamification.longest_streak} days</p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Subjects</CardTitle>
                            <BookMarked className="text-muted-foreground size-4" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{subjectsCount}</div>
                            <p className="text-muted-foreground text-xs">Active categories in your hub</p>
                        </CardContent>
                    </Card>
                </div>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between">
                        <div>
                            <CardTitle>Recent XP Activity</CardTitle>
                            <CardDescription>Earned from completing assignments, tasks, and study sessions.</CardDescription>
                        </div>
                        <Sparkles className="text-muted-foreground size-4" />
                    </CardHeader>
                    <CardContent>
                        {recentXpLogs.length === 0 ? (
                            <p className="text-muted-foreground py-6 text-center text-sm">
                                No XP earned yet. Complete your first task or study session to start your streak!
                            </p>
                        ) : (
                            <ul className="divide-y">
                                {recentXpLogs.map((log) => (
                                    <li key={log.id} className="flex items-center justify-between py-2.5 text-sm">
                                        <span>{log.description}</span>
                                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">+{log.xp_amount} XP</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    )
}
