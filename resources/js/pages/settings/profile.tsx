import DeleteUser from '@/components/delete-user';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { ArrowRightLeft, Download, LifeBuoy } from 'lucide-react';
import { type FormEventHandler } from 'react';

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Profile settings',
        href: '/settings/profile',
    },
];

interface CurrencyRateBundle {
    base: string;
    rates: Record<string, number>;
    source: 'live' | 'fallback';
    as_of: string | null;
}

interface ProfileProps {
    mustVerifyEmail: boolean;
    status?: string;
    currencyRates?: CurrencyRateBundle;
    hasFinanceRecords?: boolean;
}

function formatRate(rate: number): string {
    if (rate >= 10) return rate.toFixed(2);
    if (rate >= 1) return rate.toFixed(3);
    return rate.toFixed(4);
}

export default function Profile({ mustVerifyEmail, status, currencyRates, hasFinanceRecords = false }: ProfileProps) {
    const { auth, hub } = usePage<SharedData>().props;
    const currentCurrency = auth.user.currency_code ?? hub.finance.default_currency;

    const { data, setData, patch, errors, processing, recentlySuccessful } = useForm({
        name: auth.user.name,
        email: auth.user.email,
        currency_code: currentCurrency,
        convert_existing_amounts: true as boolean,
        daily_digest_enabled: auth.user.daily_digest_enabled ?? true,
    });

    const currencyChanged = data.currency_code !== currentCurrency;
    const previewRate = currencyChanged ? (currencyRates?.rates?.[data.currency_code] ?? null) : null;

    const submit: FormEventHandler = (e) => {
        e.preventDefault();

        patch(route('profile.update'), {
            preserveScroll: true,
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Profile settings" />

            <SettingsLayout>
                <Card>
                    <CardHeader className="pb-3">
                        <p className="eyebrow-mono text-muted-foreground">Profile</p>
                        <CardTitle className="mt-0.5 text-[15px] font-semibold tracking-[-0.015em]">Personal information</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={submit} className="max-w-xl space-y-5">
                            <div className="grid gap-2">
                                <Label htmlFor="name">Name</Label>

                                <Input
                                    id="name"
                                    className="block w-full"
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
                                    required
                                    autoComplete="name"
                                    placeholder="Full name"
                                />

                                <InputError message={errors.name} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="email">Email address</Label>

                                <Input
                                    id="email"
                                    type="email"
                                    className="block w-full"
                                    value={data.email}
                                    onChange={(e) => setData('email', e.target.value)}
                                    required
                                    autoComplete="username"
                                    placeholder="Email address"
                                />

                                <InputError message={errors.email} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="currency-code">Preferred currency</Label>
                                <Select value={data.currency_code} onValueChange={(value) => setData('currency_code', value)}>
                                    <SelectTrigger id="currency-code" className="w-full">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {Object.entries(hub.finance.currencies).map(([code, label]) => (
                                            <SelectItem key={code} value={code}>
                                                {label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={errors.currency_code} />

                                {currencyChanged && (
                                    <div className="surface-tile mt-1 space-y-2.5 rounded-2xl p-3.5 text-xs">
                                        {previewRate !== null && (
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <span className="inline-flex items-center gap-1.5 font-semibold tabular-num">
                                                    <ArrowRightLeft className="text-primary size-3.5" />1 {currentCurrency} ≈{' '}
                                                    {formatRate(previewRate)} {data.currency_code}
                                                </span>
                                                <span className="text-muted-foreground text-[11px]">
                                                    {currencyRates?.source === 'live'
                                                        ? `Live rate${currencyRates.as_of ? ` · ${currencyRates.as_of}` : ''}`
                                                        : 'Estimated rate'}
                                                </span>
                                            </div>
                                        )}

                                        {hasFinanceRecords ? (
                                            <div className="flex items-start gap-2.5">
                                                <Checkbox
                                                    id="convert-existing-amounts"
                                                    checked={data.convert_existing_amounts}
                                                    onCheckedChange={(checked) => setData('convert_existing_amounts', checked === true)}
                                                    className="mt-0.5"
                                                />
                                                <div className="space-y-0.5">
                                                    <Label htmlFor="convert-existing-amounts" className="cursor-pointer text-xs font-semibold">
                                                        Convert existing wallets, transactions &amp; budgets
                                                    </Label>
                                                    <p className="text-muted-foreground text-[11px] leading-relaxed">
                                                        Uncheck to keep the same numbers and only switch the currency symbol.
                                                    </p>
                                                </div>
                                            </div>
                                        ) : (
                                            <p className="text-muted-foreground text-[11px]">
                                                Your Money page will display balances and budgets in {data.currency_code}.
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>

                            <div className="surface-tile flex items-start gap-2.5 rounded-2xl p-3.5">
                                <Checkbox
                                    id="daily-digest-enabled"
                                    checked={data.daily_digest_enabled}
                                    onCheckedChange={(checked) => setData('daily_digest_enabled', checked === true)}
                                    className="mt-0.5"
                                />
                                <div className="space-y-0.5">
                                    <Label htmlFor="daily-digest-enabled" className="cursor-pointer text-xs font-semibold">
                                        Daily reminder email
                                    </Label>
                                    <p className="text-muted-foreground text-[11px] leading-relaxed">
                                        One calm morning summary when you have due assignments, tasks, or study sessions
                                        {auth.user.timezone ? ` (${auth.user.timezone})` : ''}.
                                    </p>
                                </div>
                            </div>

                            {mustVerifyEmail && auth.user.email_verified_at === null && (
                                <div className="surface-tile space-y-1.5 rounded-2xl p-3.5 text-xs">
                                    <p className="text-muted-foreground">
                                        Your email address is unverified.{' '}
                                        <Link
                                            href={route('verification.send')}
                                            method="post"
                                            as="button"
                                            className="text-foreground font-semibold underline underline-offset-4"
                                        >
                                            Re-send verification email
                                        </Link>
                                    </p>

                                    {status === 'verification-link-sent' && (
                                        <p className="font-medium" style={{ color: 'var(--c-ok)' }}>
                                            A new verification link has been sent to your email address.
                                        </p>
                                    )}
                                </div>
                            )}

                            <div className="flex items-center gap-3 pt-1">
                                <Button disabled={processing} className="rounded-full px-5">
                                    Save changes
                                </Button>

                                <p
                                    aria-live="polite"
                                    className={`text-muted-foreground text-xs font-medium transition-opacity duration-200 ${
                                        recentlySuccessful ? 'opacity-100' : 'pointer-events-none opacity-0'
                                    }`}
                                >
                                    Saved
                                </p>
                            </div>
                        </form>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-3">
                        <p className="eyebrow-mono text-muted-foreground">Data &amp; Help</p>
                        <CardTitle className="mt-0.5 text-[15px] font-semibold tracking-[-0.015em]">Export &amp; support</CardTitle>
                    </CardHeader>
                    <CardContent className="grid gap-3 sm:grid-cols-2">
                        <div className="surface-tile flex flex-col justify-between gap-3 rounded-2xl p-4">
                            <div className="space-y-1">
                                <p className="text-xs font-semibold">Export my data</p>
                                <p className="text-muted-foreground text-[11px] leading-relaxed">
                                    Download a JSON copy of your subjects, tasks, notes, study sessions, and finance logs anytime.
                                </p>
                            </div>
                            <div>
                                <Button asChild variant="secondary" size="sm" className="pressable rounded-full">
                                    <a href={route('profile.export')} download>
                                        <Download className="size-3.5" />
                                        Download JSON
                                    </a>
                                </Button>
                            </div>
                        </div>

                        <div className="surface-tile flex flex-col justify-between gap-3 rounded-2xl p-4">
                            <div className="space-y-1">
                                <p className="text-xs font-semibold">Support &amp; feedback</p>
                                <p className="text-muted-foreground text-[11px] leading-relaxed">
                                    Spotted a bug or have an idea? Reach us directly without ticket portals.
                                </p>
                            </div>
                            <div>
                                <Button asChild variant="outline" size="sm" className="pressable rounded-full">
                                    <Link href={route('legal.support')}>
                                        <LifeBuoy className="size-3.5" />
                                        Report a bug / Support
                                    </Link>
                                </Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <DeleteUser />
            </SettingsLayout>
        </AppLayout>
    );
}
