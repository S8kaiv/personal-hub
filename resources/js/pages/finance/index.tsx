import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SearchInput } from '@/components/ui/search-input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { cn } from '@/lib/utils';
import {
    type BreadcrumbItem,
    type FinanceAccount,
    type FinanceAccountKind,
    type FinanceCategory,
    type FinanceFilters,
    type FinanceSummary,
    type FinanceTransaction,
    type FinanceType,
    type SharedData,
} from '@/types';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    ArrowDownRight,
    ArrowLeftRight,
    ArrowUpRight,
    Banknote,
    ChevronLeft,
    ChevronRight,
    Landmark,
    Pencil,
    PiggyBank,
    Plus,
    RefreshCw,
    Settings2,
    Smartphone,
    Trash2,
    Wallet,
    X,
    Zap,
} from 'lucide-react';
import { type FormEventHandler, useEffect, useRef, useState } from 'react';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Today', href: '/dashboard' },
    { title: 'Money', href: '/finance' },
];

const TEXTAREA_CLASS =
    'border-input bg-background ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring flex min-h-[72px] w-full rounded-md border px-3 py-2 text-base focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50 md:text-sm';

const KIND_META: Record<FinanceAccountKind, { label: string; Icon: typeof Landmark }> = {
    bank: { label: 'Bank', Icon: Landmark },
    ewallet: { label: 'E-Wallet', Icon: Smartphone },
    cash: { label: 'Cash', Icon: Banknote },
};

const QUICK_EXAMPLES = ['Jollibee 185 gcash', 'Allowance 5k bpi', 'Transfer 1000 bpi to gcash'];

function todayLocalYmd(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function centsToInput(cents: number | null | undefined): string {
    if (cents === null || cents === undefined) {
        return '';
    }
    return (cents / 100).toFixed(2).replace(/\.00$/, '');
}

function formatDate(ymd: string): string {
    const date = new Date(`${ymd}T00:00:00`);
    return Number.isNaN(date.getTime()) ? ymd : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

function formatMonthLabel(ym: string): string {
    const date = new Date(`${ym}-01T00:00:00`);
    return Number.isNaN(date.getTime()) ? ym : new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(date);
}

function shiftMonth(ym: string, delta: number): string {
    const [yearStr, monthStr] = ym.split('-');
    const date = new Date(Number(yearStr), Number(monthStr) - 1 + delta, 1);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function formatSyncedAt(iso: string | null): string {
    if (!iso) return 'Not matched yet';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return 'Matched';
    const diffMins = Math.floor((Date.now() - date.getTime()) / 60000);
    if (diffMins < 1) return 'Matched just now';
    if (diffMins < 60) return `Matched ${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `Matched ${diffHours}h ago`;
    return `Matched ${new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(date)}`;
}

interface FinanceIndexProps {
    accounts: FinanceAccount[];
    categories: FinanceCategory[];
    transactions: FinanceTransaction[];
    summary: FinanceSummary;
    filters: FinanceFilters;
}

export default function FinanceIndex({ accounts, categories, transactions, summary, filters }: FinanceIndexProps) {
    const { auth, hub } = usePage<SharedData>().props;
    const currencyCode = auth.user.currency_code ?? hub.finance.default_currency;
    const colorPresets = hub.colors;
    const warningPct = hub.finance.budget_warning_pct;
    const accountTemplates = hub.finance.account_templates;

    const [searchInput, setSearchInput] = useState(filters.search ?? '');
    const [logModalOpen, setLogModalOpen] = useState(false);
    const [accountModalOpen, setAccountModalOpen] = useState(false);
    const [categoryModalOpen, setCategoryModalOpen] = useState(false);

    const [syncingAccount, setSyncingAccount] = useState<FinanceAccount | null>(null);
    const [editingAccount, setEditingAccount] = useState<FinanceAccount | null>(null);
    const [editingCategory, setEditingCategory] = useState<FinanceCategory | null>(null);
    const [editingTransaction, setEditingTransaction] = useState<FinanceTransaction | null>(null);
    const searchTimeoutRef = useRef<number | null>(null);

    useEffect(() => {
        return () => {
            if (searchTimeoutRef.current !== null) {
                window.clearTimeout(searchTimeoutRef.current);
            }
        };
    }, []);

    const formatMoney = (cents: number): string => {
        return new Intl.NumberFormat(undefined, {
            style: 'currency',
            currency: currencyCode,
        }).format(cents / 100);
    };

    const quickForm = useForm({
        entry: '',
        finance_account_id: '',
    });

    const txForm = useForm({
        type: 'expense' as FinanceType,
        finance_account_id: accounts[0] ? String(accounts[0].id) : '',
        transfer_account_id: accounts[1] ? String(accounts[1].id) : '',
        finance_category_id: '',
        amount: '',
        description: '',
        occurred_on: todayLocalYmd(),
        notes: '',
    });

    const editTxForm = useForm({
        type: 'expense' as FinanceType,
        finance_account_id: '',
        transfer_account_id: '',
        finance_category_id: '',
        amount: '',
        description: '',
        occurred_on: todayLocalYmd(),
        notes: '',
    });

    const accountForm = useForm({
        name: '',
        kind: 'bank' as FinanceAccountKind,
        color: colorPresets[0],
        balance: '',
    });

    const editAccountForm = useForm({
        name: '',
        kind: 'bank' as FinanceAccountKind,
        color: colorPresets[0],
    });

    const syncBalanceForm = useForm({
        balance: '',
    });

    const categoryForm = useForm({
        name: '',
        type: 'expense' as 'income' | 'expense',
        color: colorPresets[0],
        monthly_budget: '',
    });

    const editCategoryForm = useForm({
        name: '',
        type: 'expense' as 'income' | 'expense',
        color: colorPresets[0],
        monthly_budget: '',
    });

    const applyFilters = (overrides: Partial<FinanceFilters>) => {
        const next: FinanceFilters = {
            month: filters.month,
            type: filters.type ?? '',
            category_id: filters.category_id ?? '',
            account_id: filters.account_id ?? '',
            search: searchInput.trim(),
            ...overrides,
        };
        const query = Object.fromEntries(Object.entries(next).filter(([, value]) => value !== ''));

        router.get(route('finance.index'), query, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const handleSearchChange = (value: string) => {
        setSearchInput(value);
        if (searchTimeoutRef.current !== null) {
            window.clearTimeout(searchTimeoutRef.current);
        }
        searchTimeoutRef.current = window.setTimeout(() => {
            applyFilters({ search: value.trim() });
        }, 300);
    };

    const clearListFilters = () => {
        if (searchTimeoutRef.current !== null) {
            window.clearTimeout(searchTimeoutRef.current);
        }
        setSearchInput('');
        applyFilters({ type: '', category_id: '', account_id: '', search: '' });
    };

    const hasListFilters = Boolean(filters.type || filters.category_id || filters.account_id || searchInput.trim());

    const runStarterSetup = () => {
        router.post(route('finance.starter-setup'), {}, { preserveScroll: true });
    };

    const handleQuickLog: FormEventHandler = (e) => {
        e.preventDefault();
        if (!quickForm.data.entry.trim()) return;
        quickForm.transform((data) => ({
            entry: data.entry.trim(),
            finance_account_id: data.finance_account_id === '' ? null : Number(data.finance_account_id),
        }));
        quickForm.post(route('finance.quick-log'), {
            preserveScroll: true,
            onSuccess: () => quickForm.reset('entry'),
        });
    };

    const openLogModal = (presetType: FinanceType = 'expense', fromAccountId?: number) => {
        const primaryId = fromAccountId ? String(fromAccountId) : filters.account_id || (accounts[0] ? String(accounts[0].id) : '');
        const otherAccount = accounts.find((a) => String(a.id) !== primaryId);
        txForm.setData({
            type: presetType,
            finance_account_id: primaryId,
            transfer_account_id: presetType === 'transfer' && otherAccount ? String(otherAccount.id) : '',
            finance_category_id: '',
            amount: '',
            description: presetType === 'transfer' ? 'Wallet transfer' : '',
            occurred_on: todayLocalYmd(),
            notes: '',
        });
        txForm.clearErrors();
        setLogModalOpen(true);
    };

    const handleCreateTransaction: FormEventHandler = (e) => {
        e.preventDefault();
        const isTransfer = txForm.data.type === 'transfer';
        txForm.transform((data) => ({
            type: data.type,
            finance_account_id: data.finance_account_id === '' ? null : Number(data.finance_account_id),
            transfer_account_id: isTransfer && data.transfer_account_id !== '' ? Number(data.transfer_account_id) : null,
            finance_category_id: isTransfer || data.finance_category_id === '' ? null : Number(data.finance_category_id),
            amount: data.amount,
            description: data.description.trim(),
            occurred_on: data.occurred_on,
            notes: data.notes.trim() === '' ? null : data.notes.trim(),
        }));
        txForm.post(route('finance.transactions.store'), {
            preserveScroll: true,
            onSuccess: () => {
                setLogModalOpen(false);
                txForm.reset('amount', 'description', 'notes');
            },
        });
    };

    const openEditTransaction = (tx: FinanceTransaction) => {
        setEditingTransaction(tx);
        editTxForm.setData({
            type: tx.type,
            finance_account_id: tx.finance_account_id ? String(tx.finance_account_id) : '',
            transfer_account_id: tx.transfer_account_id ? String(tx.transfer_account_id) : '',
            finance_category_id: tx.finance_category_id ? String(tx.finance_category_id) : '',
            amount: centsToInput(tx.amount_cents),
            description: tx.description,
            occurred_on: tx.occurred_on,
            notes: tx.notes ?? '',
        });
        editTxForm.clearErrors();
    };

    const handleUpdateTransaction: FormEventHandler = (e) => {
        e.preventDefault();
        if (!editingTransaction) return;
        const isTransfer = editTxForm.data.type === 'transfer';
        editTxForm.transform((data) => ({
            type: data.type,
            finance_account_id: data.finance_account_id === '' ? null : Number(data.finance_account_id),
            transfer_account_id: isTransfer && data.transfer_account_id !== '' ? Number(data.transfer_account_id) : null,
            finance_category_id: isTransfer || data.finance_category_id === '' ? null : Number(data.finance_category_id),
            amount: data.amount,
            description: data.description.trim(),
            occurred_on: data.occurred_on,
            notes: data.notes.trim() === '' ? null : data.notes.trim(),
        }));
        editTxForm.patch(route('finance.transactions.update', editingTransaction.id), {
            preserveScroll: true,
            onSuccess: () => setEditingTransaction(null),
        });
    };

    const handleDeleteTransaction = (tx: FinanceTransaction) => {
        if (!window.confirm(`Delete "${tx.description}"? Your wallet balance will adjust automatically.`)) return;
        router.delete(route('finance.transactions.destroy', tx.id), { preserveScroll: true });
    };

    const handleCreateAccount: FormEventHandler = (e) => {
        e.preventDefault();
        accountForm.transform((data) => ({
            name: data.name.trim(),
            kind: data.kind,
            color: data.color,
            balance: data.balance === '' ? 0 : data.balance,
        }));
        accountForm.post(route('finance.accounts.store'), {
            preserveScroll: true,
            onSuccess: () => {
                setAccountModalOpen(false);
                accountForm.reset('name', 'balance');
            },
        });
    };

    const openEditAccount = (account: FinanceAccount) => {
        setEditingAccount(account);
        editAccountForm.setData({
            name: account.name,
            kind: account.kind,
            color: account.color,
        });
        editAccountForm.clearErrors();
    };

    const handleUpdateAccount: FormEventHandler = (e) => {
        e.preventDefault();
        if (!editingAccount) return;
        editAccountForm.patch(route('finance.accounts.update', editingAccount.id), {
            preserveScroll: true,
            onSuccess: () => setEditingAccount(null),
        });
    };

    const openSyncBalance = (account: FinanceAccount) => {
        setSyncingAccount(account);
        syncBalanceForm.setData('balance', centsToInput(account.current_balance_cents));
        syncBalanceForm.clearErrors();
    };

    const handleSyncBalance: FormEventHandler = (e) => {
        e.preventDefault();
        if (!syncingAccount) return;
        syncBalanceForm.patch(route('finance.accounts.sync-balance', syncingAccount.id), {
            preserveScroll: true,
            onSuccess: () => setSyncingAccount(null),
        });
    };

    const handleDeleteAccount = (account: FinanceAccount) => {
        if (!window.confirm(`Remove "${account.name}"? Past transactions stay in your history.`)) return;
        router.delete(route('finance.accounts.destroy', account.id), { preserveScroll: true });
    };

    const handleCreateCategory: FormEventHandler = (e) => {
        e.preventDefault();
        categoryForm.transform((data) => ({
            name: data.name.trim(),
            type: data.type,
            color: data.color,
            monthly_budget: data.type === 'expense' && data.monthly_budget !== '' ? data.monthly_budget : null,
        }));
        categoryForm.post(route('finance.categories.store'), {
            preserveScroll: true,
            onSuccess: () => {
                setCategoryModalOpen(false);
                categoryForm.reset('name', 'monthly_budget');
            },
        });
    };

    const openEditCategory = (category: FinanceCategory) => {
        setEditingCategory(category);
        editCategoryForm.setData({
            name: category.name,
            type: category.type,
            color: category.color,
            monthly_budget: centsToInput(category.monthly_budget_cents),
        });
        editCategoryForm.clearErrors();
    };

    const handleUpdateCategory: FormEventHandler = (e) => {
        e.preventDefault();
        if (!editingCategory) return;
        editCategoryForm.transform((data) => ({
            name: data.name.trim(),
            type: data.type,
            color: data.color,
            monthly_budget: data.type === 'expense' && data.monthly_budget !== '' ? data.monthly_budget : null,
        }));
        editCategoryForm.patch(route('finance.categories.update', editingCategory.id), {
            preserveScroll: true,
            onSuccess: () => setEditingCategory(null),
        });
    };

    const handleDeleteCategory = (category: FinanceCategory) => {
        if (!window.confirm(`Delete category "${category.name}"? Linked transactions stay in your history.`)) return;
        router.delete(route('finance.categories.destroy', category.id), { preserveScroll: true });
    };

    const matchingCreateCategories = categories.filter((c) => c.type === txForm.data.type);
    const matchingEditCategories = categories.filter((c) => c.type === editTxForm.data.type);
    const overallBudgetPct = summary.budgeted_cents > 0 ? Math.min(100, Math.round((summary.budget_spent_cents / summary.budgeted_cents) * 100)) : 0;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Money" />
            <div className="flex flex-1 flex-col gap-6 px-4 pt-2 pb-10 md:px-0">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                    <div>
                        <p className="eyebrow-mono text-muted-foreground">Life</p>
                        <h1 className="mt-1 text-3xl font-bold tracking-[-0.035em] sm:text-4xl">Money</h1>
                        <p className="text-muted-foreground mt-1 text-sm">
                            Track bank accounts, e-wallets, and monthly spending in{' '}
                            <Link href={route('profile.edit')} className="inline-flex items-center gap-1 font-semibold underline">
                                {currencyCode}
                                <Settings2 className="size-3.5" />
                            </Link>
                            .
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="surface-tile flex items-center rounded-full border p-0.5">
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="size-8"
                                onClick={() => applyFilters({ month: shiftMonth(filters.month, -1) })}
                                aria-label="Previous month"
                            >
                                <ChevronLeft className="size-4" />
                            </Button>
                            <span className="min-w-28 px-2 text-center text-xs font-semibold">{formatMonthLabel(filters.month)}</span>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="size-8"
                                onClick={() => applyFilters({ month: shiftMonth(filters.month, 1) })}
                                aria-label="Next month"
                            >
                                <ChevronRight className="size-4" />
                            </Button>
                        </div>

                        <Button type="button" onClick={() => openLogModal('expense')}>
                            <Plus className="size-4" />
                            Log money
                        </Button>
                        <Button type="button" variant="secondary" onClick={() => setAccountModalOpen(true)}>
                            <Wallet className="size-4" />
                            Add wallet
                        </Button>
                    </div>
                </div>

                {accounts.length === 0 && categories.length === 0 && (
                    <Card className="border-primary/30 bg-primary/5">
                        <CardContent className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
                            <div className="space-y-0.5">
                                <p className="text-sm font-semibold">Start in one click</p>
                                <p className="text-muted-foreground text-xs">
                                    Adds starter wallets (Cash, GCash, BPI) and everyday categories (Food, Transport, Bills, School, Allowance).
                                </p>
                            </div>
                            <Button type="button" size="sm" onClick={runStarterSetup}>
                                <Zap className="mr-1.5 size-4" />
                                Quick Setup
                            </Button>
                        </CardContent>
                    </Card>
                )}

                <div className="grid gap-4 lg:grid-cols-12">
                    <div className="emph-card flex flex-col justify-between rounded-[26px] p-6 lg:col-span-7">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="eyebrow-mono opacity-65">Total balance</span>
                            <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                                <span
                                    className="tabular-num inline-flex items-center gap-1 rounded-full px-2.5 py-1"
                                    style={{ backgroundColor: 'color-mix(in srgb, var(--md-emph-on) 12%, transparent)', color: 'var(--md-acc)' }}
                                >
                                    <ArrowUpRight className="size-3.5" />
                                    {formatMoney(summary.income_cents)}
                                </span>
                                <span
                                    className="tabular-num inline-flex items-center gap-1 rounded-full px-2.5 py-1"
                                    style={{ backgroundColor: 'color-mix(in srgb, var(--md-emph-on) 12%, transparent)' }}
                                >
                                    <ArrowDownRight className="size-3.5" />
                                    {formatMoney(summary.expense_cents)}
                                </span>
                            </div>
                        </div>

                        <div className="my-5">
                            <div className="tabular-num text-4xl font-semibold tracking-[-0.04em] sm:text-5xl">
                                {formatMoney(summary.total_balance_cents)}
                            </div>
                            <p className="mt-1.5 text-xs opacity-65">
                                {accounts.length > 0
                                    ? `Across ${accounts.length} ${accounts.length === 1 ? 'wallet' : 'wallets'} · Net ${summary.net_cents >= 0 ? '+' : ''}${formatMoney(summary.net_cents)} in ${formatMonthLabel(filters.month)}`
                                    : 'Add a wallet to track live balance'}
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={() => openLogModal('expense')}
                                className="pressable inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
                                style={{ backgroundColor: 'var(--md-acc)', color: 'var(--md-on-acc)' }}
                            >
                                <Plus className="size-3.5" />
                                Log expense
                            </button>
                            <button
                                type="button"
                                onClick={() => openLogModal('income')}
                                className="pressable inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
                                style={{ backgroundColor: 'color-mix(in srgb, var(--md-emph-on) 12%, transparent)' }}
                            >
                                <ArrowUpRight className="size-3.5" />
                                Log income
                            </button>
                        </div>
                    </div>

                    <Card className="flex flex-col lg:col-span-5">
                        <CardHeader className="flex flex-row items-center justify-between pb-3">
                            <div>
                                <CardTitle className="text-base">Safe to spend</CardTitle>
                                <CardDescription>{formatMonthLabel(filters.month)} monthly budget</CardDescription>
                            </div>
                            <PiggyBank className="text-primary size-5" />
                        </CardHeader>
                        <CardContent className="flex flex-1 flex-col justify-center space-y-3">
                            {summary.budgeted_cents > 0 ? (
                                <>
                                    <div className="tabular-num text-3xl font-bold sm:text-4xl">
                                        {summary.budget_remaining_cents >= 0
                                            ? `${formatMoney(summary.budget_remaining_cents)} left`
                                            : `${formatMoney(Math.abs(summary.budget_remaining_cents))} over`}
                                    </div>
                                    <div className="surface-track h-2.5 w-full overflow-hidden rounded-full">
                                        <div
                                            className="h-full rounded-full transition-[width] duration-300 ease-[var(--ease-out)]"
                                            style={{
                                                width: `${overallBudgetPct}%`,
                                                backgroundColor:
                                                    summary.budget_remaining_cents < 0
                                                        ? 'var(--md-error)'
                                                        : overallBudgetPct >= warningPct
                                                          ? 'var(--c-warn)'
                                                          : 'var(--md-primary)',
                                            }}
                                        />
                                    </div>
                                    <p className="text-muted-foreground text-xs">
                                        {formatMoney(summary.budget_spent_cents)} of {formatMoney(summary.budgeted_cents)} budgeted ({overallBudgetPct}%)
                                    </p>
                                </>
                            ) : (
                                <>
                                    <div className="text-2xl font-bold">No caps set</div>
                                    <p className="text-muted-foreground text-sm">Add a monthly budget on any spending category below.</p>
                                </>
                            )}
                        </CardContent>
                    </Card>
                </div>

                {accounts.length > 0 && (
                    <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">Wallets & Bank Accounts</p>
                            {accounts.length >= 2 && (
                                <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => openLogModal('transfer')}>
                                    <ArrowLeftRight className="mr-1.5 size-3.5" />
                                    Transfer Between Wallets
                                </Button>
                            )}
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                            {accounts.map((account) => {
                                const meta = KIND_META[account.kind];
                                const Icon = meta.Icon;
                                const isSelected = filters.account_id === String(account.id);

                                return (
                                    <div
                                        key={account.id}
                                        className={cn(
                                            'hover-lift bg-card flex flex-col justify-between gap-3 rounded-[20px] border-2 p-4',
                                            isSelected ? 'border-primary' : 'border-transparent',
                                        )}
                                    >
                                        <div className="space-y-2">
                                            <div className="flex items-start justify-between gap-2">
                                                <button
                                                    type="button"
                                                    className="flex min-w-0 items-center gap-2 text-left"
                                                    onClick={() => applyFilters({ account_id: isSelected ? '' : String(account.id) })}
                                                >
                                                    <span
                                                        className="flex size-8 shrink-0 items-center justify-center rounded-md text-white"
                                                        style={{ backgroundColor: account.color }}
                                                    >
                                                        <Icon className="size-4" />
                                                    </span>
                                                    <div className="min-w-0">
                                                        <p className="truncate text-sm font-semibold">{account.name}</p>
                                                        <p className="text-muted-foreground text-[11px]">{meta.label}</p>
                                                    </div>
                                                </button>
                                                <div className="flex shrink-0 items-center gap-0.5">
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        className="size-7 p-0"
                                                        onClick={() => openEditAccount(account)}
                                                        aria-label={`Edit ${account.name}`}
                                                    >
                                                        <Pencil className="size-3.5" />
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        className="size-7 p-0"
                                                        onClick={() => handleDeleteAccount(account)}
                                                        aria-label={`Remove ${account.name}`}
                                                    >
                                                        <Trash2 className="text-muted-foreground hover:text-destructive size-3.5" />
                                                    </Button>
                                                </div>
                                            </div>

                                            <div>
                                                <p className="text-xl font-bold tracking-tight tabular-nums">
                                                    {formatMoney(account.current_balance_cents)}
                                                </p>
                                                <p className="text-muted-foreground text-[11px]">{formatSyncedAt(account.synced_at)}</p>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-1.5">
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="secondary"
                                                className="h-7 flex-1 text-xs"
                                                onClick={() => openSyncBalance(account)}
                                            >
                                                <RefreshCw className="mr-1.5 size-3" />
                                                Update Balance
                                            </Button>
                                            {accounts.length >= 2 && (
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    className="h-7 px-2 text-xs"
                                                    onClick={() => openLogModal('transfer', account.id)}
                                                    aria-label={`Transfer from ${account.name}`}
                                                >
                                                    <ArrowLeftRight className="size-3.5" />
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                <Card>
                    <CardContent className="space-y-3 p-4 sm:p-5">
                        <form onSubmit={handleQuickLog} className="flex flex-col gap-2 sm:flex-row sm:items-center">
                            <div className="surface-tile flex flex-1 items-center rounded-full border border-transparent px-3.5 transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25">
                                <Zap className="text-primary size-4 shrink-0" />
                                <Input
                                    value={quickForm.data.entry}
                                    onChange={(e) => quickForm.setData('entry', e.target.value)}
                                    placeholder='Quick log or paste a GCash/bank SMS — e.g. "Jollibee 185 gcash"'
                                    className="h-10 border-0 bg-transparent px-2.5 shadow-none focus-visible:border-0 focus-visible:ring-0 focus-visible:ring-offset-0"
                                    maxLength={500}
                                    aria-label="Quick log transaction or paste bank SMS"
                                />
                            </div>
                            {accounts.length > 0 && (
                                <Select
                                    value={quickForm.data.finance_account_id || 'auto'}
                                    onValueChange={(v) => quickForm.setData('finance_account_id', v === 'auto' ? '' : v)}
                                >
                                    <SelectTrigger className="w-full rounded-full sm:w-44" aria-label="Default wallet for quick log">
                                        <SelectValue placeholder="Auto-detect wallet" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="auto">Auto-detect wallet</SelectItem>
                                        {accounts.map((account) => (
                                            <SelectItem key={account.id} value={String(account.id)}>
                                                {account.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            )}
                            <Button type="submit" disabled={quickForm.processing || !quickForm.data.entry.trim()}>
                                Log
                            </Button>
                        </form>
                        <InputError message={quickForm.errors.entry} />
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                            <span className="text-muted-foreground">Try:</span>
                            {QUICK_EXAMPLES.map((example) => (
                                <button
                                    key={example}
                                    type="button"
                                    onClick={() => quickForm.setData('entry', example)}
                                    className="bg-muted hover:bg-muted/80 text-muted-foreground hover:text-foreground rounded-full px-2.5 py-0.5 text-[11px] transition-colors"
                                >
                                    {example}
                                </button>
                            ))}
                        </div>
                    </CardContent>
                </Card>

                <div className="grid items-start gap-5 lg:grid-cols-12">
                    <Card className="lg:col-span-4">
                        <CardHeader className="flex flex-row items-center justify-between gap-2">
                            <div>
                                <CardTitle className="text-base">Monthly Budgets</CardTitle>
                                <CardDescription>Categories and optional spending caps.</CardDescription>
                            </div>
                            <Button type="button" size="sm" variant="outline" onClick={() => setCategoryModalOpen(true)}>
                                <Plus className="mr-1 size-3.5" />
                                Category
                            </Button>
                        </CardHeader>
                        <CardContent>
                            {categories.length === 0 ? (
                                <p className="text-muted-foreground py-6 text-center text-xs">
                                    No categories yet. Click &ldquo;Category&rdquo; or use Quick Setup above.
                                </p>
                            ) : (
                                <ul className="space-y-3.5">
                                    {categories.map((cat) => {
                                        const spent = cat.month_total_cents ?? 0;
                                        const budget = cat.monthly_budget_cents;
                                        const pct = budget && budget > 0 ? Math.round((spent / budget) * 100) : null;
                                        const remaining = budget ? budget - spent : null;

                                        return (
                                            <li key={cat.id} className="space-y-1.5 text-sm">
                                                <div className="flex items-center justify-between gap-2">
                                                    <div className="flex min-w-0 items-center gap-2">
                                                        <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: cat.color }} />
                                                        <span className="truncate font-medium">{cat.name}</span>
                                                        {cat.type === 'income' && (
                                                            <Badge variant="outline" className="text-[10px] text-emerald-600 dark:text-emerald-400">
                                                                Money In
                                                            </Badge>
                                                        )}
                                                    </div>
                                                    <div className="flex shrink-0 items-center gap-0.5">
                                                        <span className="text-muted-foreground mr-1 text-xs font-medium">
                                                            {formatMoney(spent)}
                                                            {budget ? ` / ${formatMoney(budget)}` : ''}
                                                        </span>
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="ghost"
                                                            className="size-7 p-0"
                                                            onClick={() => openEditCategory(cat)}
                                                            aria-label={`Edit category ${cat.name}`}
                                                        >
                                                            <Pencil className="size-3.5" />
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="ghost"
                                                            className="size-7 p-0"
                                                            onClick={() => handleDeleteCategory(cat)}
                                                            aria-label={`Delete category ${cat.name}`}
                                                        >
                                                            <Trash2 className="text-muted-foreground hover:text-destructive size-3.5" />
                                                        </Button>
                                                    </div>
                                                </div>

                                                {pct !== null && remaining !== null && (
                                                    <div className="space-y-1">
                                                        <div className="surface-track h-1.5 w-full overflow-hidden rounded-full">
                                                            <div
                                                                className="h-full rounded-full transition-[width] duration-200 ease-[var(--ease-out)]"
                                                                style={{
                                                                    width: `${Math.min(100, pct)}%`,
                                                                    backgroundColor:
                                                                        pct > 100
                                                                            ? 'var(--md-error)'
                                                                            : pct >= warningPct
                                                                              ? 'var(--c-warn)'
                                                                              : 'var(--md-primary)',
                                                                }}
                                                            />
                                                        </div>
                                                        <p className="text-muted-foreground text-[11px]">
                                                            {remaining >= 0
                                                                ? `${formatMoney(remaining)} left this month`
                                                                : `${formatMoney(Math.abs(remaining))} over budget`}
                                                        </p>
                                                    </div>
                                                )}
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </CardContent>
                    </Card>

                    <Card className="lg:col-span-8">
                        <CardHeader className="space-y-4">
                            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                                <div>
                                    <CardTitle className="text-base">
                                        Recent Activity — {formatMonthLabel(filters.month)} ({transactions.length})
                                    </CardTitle>
                                    <CardDescription>Every purchase, income, and wallet transfer updates your balances live.</CardDescription>
                                </div>
                                {hasListFilters && (
                                    <Button type="button" variant="ghost" size="sm" onClick={clearListFilters}>
                                        <X className="mr-1.5 size-3.5" />
                                        Clear filters
                                    </Button>
                                )}
                            </div>

                            <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-[1.5fr_1fr_1fr_1fr]">
                                <SearchInput
                                    value={searchInput}
                                    onValueChange={handleSearchChange}
                                    placeholder="Search activity…"
                                    containerClassName="sm:col-span-2 xl:col-span-1"
                                    aria-label="Search activity"
                                />

                                <Select value={filters.type || 'all'} onValueChange={(v) => applyFilters({ type: v === 'all' ? '' : v })}>
                                    <SelectTrigger aria-label="Filter by type">
                                        <SelectValue placeholder="All Activity" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Activity</SelectItem>
                                        <SelectItem value="expense">Spending</SelectItem>
                                        <SelectItem value="income">Money In</SelectItem>
                                        <SelectItem value="transfer">Transfers</SelectItem>
                                    </SelectContent>
                                </Select>

                                <Select value={filters.account_id || 'all'} onValueChange={(v) => applyFilters({ account_id: v === 'all' ? '' : v })}>
                                    <SelectTrigger aria-label="Filter by wallet">
                                        <SelectValue placeholder="All Wallets" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Wallets</SelectItem>
                                        {accounts.map((account) => (
                                            <SelectItem key={account.id} value={String(account.id)}>
                                                {account.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>

                                <Select
                                    value={filters.category_id || 'all'}
                                    onValueChange={(v) => applyFilters({ category_id: v === 'all' ? '' : v })}
                                >
                                    <SelectTrigger aria-label="Filter by category">
                                        <SelectValue placeholder="All Categories" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Categories</SelectItem>
                                        {categories.map((cat) => (
                                            <SelectItem key={cat.id} value={String(cat.id)}>
                                                {cat.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </CardHeader>

                        <CardContent>
                            {transactions.length === 0 ? (
                                <p className="text-muted-foreground py-10 text-center text-sm">
                                    {hasListFilters
                                        ? 'No activity matches your filters.'
                                        : `Nothing logged for ${formatMonthLabel(filters.month)} yet — try the Quick Log bar above!`}
                                </p>
                            ) : (
                                <ul className="divide-y">
                                    {transactions.map((tx) => {
                                        const isIncome = tx.type === 'income';
                                        const isTransfer = tx.type === 'transfer';

                                        return (
                                            <li key={tx.id} className="flex items-start justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
                                                <div className="min-w-0 flex-1 space-y-1">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <span className="font-medium">{tx.description}</span>
                                                        {isTransfer ? (
                                                            <Badge
                                                                variant="outline"
                                                                className="border-sky-500/35 bg-sky-500/10 text-sky-700 dark:text-sky-300"
                                                            >
                                                                <ArrowLeftRight className="mr-1 size-3" />
                                                                {tx.account?.name ?? 'Wallet'} → {tx.transfer_account?.name ?? 'Wallet'}
                                                            </Badge>
                                                        ) : (
                                                            <>
                                                                {tx.account && (
                                                                    <Badge variant="outline" className="gap-1.5 font-normal">
                                                                        <span
                                                                            className="size-2 rounded-full"
                                                                            style={{ backgroundColor: tx.account.color }}
                                                                        />
                                                                        {tx.account.name}
                                                                    </Badge>
                                                                )}
                                                                {tx.category && (
                                                                    <span className="bg-muted/60 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium">
                                                                        <span
                                                                            className="size-2 rounded-full"
                                                                            style={{ backgroundColor: tx.category.color }}
                                                                        />
                                                                        {tx.category.name}
                                                                    </span>
                                                                )}
                                                            </>
                                                        )}
                                                    </div>
                                                    {tx.notes && <p className="text-muted-foreground line-clamp-2 text-xs">{tx.notes}</p>}
                                                    <p className="text-muted-foreground text-xs">{formatDate(tx.occurred_on)}</p>
                                                </div>

                                                <div className="flex shrink-0 items-center gap-1.5">
                                                    <span
                                                        className={cn(
                                                            'text-sm font-semibold tabular-nums',
                                                            isTransfer
                                                                ? 'text-sky-600 dark:text-sky-400'
                                                                : isIncome
                                                                  ? 'text-emerald-600 dark:text-emerald-400'
                                                                  : 'text-rose-600 dark:text-rose-400',
                                                        )}
                                                    >
                                                        {isTransfer ? '' : isIncome ? '+' : '-'}
                                                        {formatMoney(tx.amount_cents)}
                                                    </span>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="ghost"
                                                        onClick={() => openEditTransaction(tx)}
                                                        aria-label={`Edit ${tx.description}`}
                                                    >
                                                        <Pencil className="size-4" />
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="ghost"
                                                        onClick={() => handleDeleteTransaction(tx)}
                                                        aria-label={`Delete ${tx.description}`}
                                                    >
                                                        <Trash2 className="text-muted-foreground hover:text-destructive size-4" />
                                                    </Button>
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>

            <Dialog open={logModalOpen} onOpenChange={setLogModalOpen}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Log Money</DialogTitle>
                        <DialogDescription>Record spending, money received, or move money between your wallets.</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleCreateTransaction} className="space-y-4">
                        <div className="grid grid-cols-3 gap-2">
                            {(
                                [
                                    ['expense', 'Spending'],
                                    ['income', 'Money In'],
                                    ['transfer', 'Transfer'],
                                ] as const
                            ).map(([typeValue, label]) => (
                                <Button
                                    key={typeValue}
                                    type="button"
                                    size="sm"
                                    variant={txForm.data.type === typeValue ? 'default' : 'outline'}
                                    disabled={typeValue === 'transfer' && accounts.length < 2}
                                    onClick={() =>
                                        txForm.setData({
                                            ...txForm.data,
                                            type: typeValue,
                                            finance_category_id: '',
                                            transfer_account_id:
                                                typeValue === 'transfer'
                                                    ? String(accounts.find((a) => String(a.id) !== txForm.data.finance_account_id)?.id ?? '')
                                                    : '',
                                        })
                                    }
                                >
                                    {label}
                                </Button>
                            ))}
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="tx-amount">Amount ({currencyCode})</Label>
                                <Input
                                    id="tx-amount"
                                    type="number"
                                    step="0.01"
                                    min="0.01"
                                    max={hub.finance.max_amount}
                                    value={txForm.data.amount}
                                    onChange={(e) => txForm.setData('amount', e.target.value)}
                                    placeholder="0.00"
                                    required
                                />
                                <InputError message={txForm.errors.amount} />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="tx-date">Date</Label>
                                <Input
                                    id="tx-date"
                                    type="date"
                                    value={txForm.data.occurred_on}
                                    onChange={(e) => txForm.setData('occurred_on', e.target.value)}
                                    required
                                />
                                <InputError message={txForm.errors.occurred_on} />
                            </div>
                        </div>

                        {txForm.data.type === 'transfer' ? (
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label htmlFor="tx-from-account">From Wallet</Label>
                                    <Select value={txForm.data.finance_account_id} onValueChange={(v) => txForm.setData('finance_account_id', v)}>
                                        <SelectTrigger id="tx-from-account">
                                            <SelectValue placeholder="Choose wallet" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {accounts.map((account) => (
                                                <SelectItem key={account.id} value={String(account.id)}>
                                                    {account.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError message={txForm.errors.finance_account_id} />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="tx-to-account">To Wallet</Label>
                                    <Select value={txForm.data.transfer_account_id} onValueChange={(v) => txForm.setData('transfer_account_id', v)}>
                                        <SelectTrigger id="tx-to-account">
                                            <SelectValue placeholder="Choose wallet" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {accounts
                                                .filter((account) => String(account.id) !== txForm.data.finance_account_id)
                                                .map((account) => (
                                                    <SelectItem key={account.id} value={String(account.id)}>
                                                        {account.name}
                                                    </SelectItem>
                                                ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError message={txForm.errors.transfer_account_id} />
                                </div>
                            </div>
                        ) : (
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label htmlFor="tx-account">Wallet / Bank</Label>
                                    <Select
                                        value={txForm.data.finance_account_id || 'none'}
                                        onValueChange={(v) => txForm.setData('finance_account_id', v === 'none' ? '' : v)}
                                    >
                                        <SelectTrigger id="tx-account">
                                            <SelectValue placeholder="No wallet" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="none">No wallet</SelectItem>
                                            {accounts.map((account) => (
                                                <SelectItem key={account.id} value={String(account.id)}>
                                                    {account.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError message={txForm.errors.finance_account_id} />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="tx-category">Category</Label>
                                    <Select
                                        value={txForm.data.finance_category_id || 'none'}
                                        onValueChange={(v) => txForm.setData('finance_category_id', v === 'none' ? '' : v)}
                                    >
                                        <SelectTrigger id="tx-category">
                                            <SelectValue placeholder="Uncategorized" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="none">Uncategorized</SelectItem>
                                            {matchingCreateCategories.map((cat) => (
                                                <SelectItem key={cat.id} value={String(cat.id)}>
                                                    {cat.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError message={txForm.errors.finance_category_id} />
                                </div>
                            </div>
                        )}

                        <div className="space-y-1.5">
                            <Label htmlFor="tx-description">What was it for?</Label>
                            <Input
                                id="tx-description"
                                value={txForm.data.description}
                                onChange={(e) => txForm.setData('description', e.target.value)}
                                placeholder={txForm.data.type === 'transfer' ? 'e.g., Cash-in to GCash' : 'e.g., Lunch, Grab ride, Allowance'}
                                maxLength={160}
                                required
                            />
                            <InputError message={txForm.errors.description} />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="tx-notes">Notes (Optional)</Label>
                            <textarea
                                id="tx-notes"
                                rows={2}
                                maxLength={1000}
                                className={TEXTAREA_CLASS}
                                value={txForm.data.notes}
                                onChange={(e) => txForm.setData('notes', e.target.value)}
                                placeholder="Receipt reference or extra details..."
                            />
                            <InputError message={txForm.errors.notes} />
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="ghost" onClick={() => setLogModalOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={txForm.processing}>
                                Save
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={accountModalOpen} onOpenChange={setAccountModalOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Add Wallet or Bank Account</DialogTitle>
                        <DialogDescription>Pick a quick template or name your own, then enter your current balance.</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleCreateAccount} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label className="text-muted-foreground text-xs">Quick Templates</Label>
                            <div className="flex flex-wrap gap-1.5">
                                {accountTemplates.map((tpl) => (
                                    <Button
                                        key={tpl.name}
                                        type="button"
                                        size="sm"
                                        variant={accountForm.data.name === tpl.name ? 'default' : 'outline'}
                                        className="h-7 px-2.5 text-xs"
                                        onClick={() =>
                                            accountForm.setData({
                                                ...accountForm.data,
                                                name: tpl.name,
                                                kind: tpl.kind,
                                                color: tpl.color,
                                            })
                                        }
                                    >
                                        <span className="mr-1.5 size-2 rounded-full" style={{ backgroundColor: tpl.color }} />
                                        {tpl.name}
                                    </Button>
                                ))}
                            </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="acc-name">Wallet Name</Label>
                                <Input
                                    id="acc-name"
                                    value={accountForm.data.name}
                                    onChange={(e) => accountForm.setData('name', e.target.value)}
                                    placeholder="e.g., BPI Savings, GCash"
                                    maxLength={80}
                                    required
                                />
                                <InputError message={accountForm.errors.name} />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="acc-kind">Type</Label>
                                <Select value={accountForm.data.kind} onValueChange={(v) => accountForm.setData('kind', v as FinanceAccountKind)}>
                                    <SelectTrigger id="acc-kind">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="bank">Bank Account</SelectItem>
                                        <SelectItem value="ewallet">E-Wallet</SelectItem>
                                        <SelectItem value="cash">Cash</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="acc-balance">Current Balance ({currencyCode})</Label>
                            <Input
                                id="acc-balance"
                                type="number"
                                step="0.01"
                                value={accountForm.data.balance}
                                onChange={(e) => accountForm.setData('balance', e.target.value)}
                                placeholder="0.00"
                            />
                            <InputError message={accountForm.errors.balance} />
                        </div>

                        <div className="flex flex-wrap gap-2">
                            {colorPresets.map((hex) => (
                                <button
                                    key={hex}
                                    type="button"
                                    onClick={() => accountForm.setData('color', hex)}
                                    className={cn(
                                        'size-6 rounded-full border-2 transition-transform',
                                        accountForm.data.color === hex
                                            ? 'border-foreground scale-110'
                                            : 'border-transparent opacity-80 hover:opacity-100',
                                    )}
                                    style={{ backgroundColor: hex }}
                                    aria-label={`Select wallet color ${hex}`}
                                />
                            ))}
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="ghost" onClick={() => setAccountModalOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={accountForm.processing}>
                                Add Wallet
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={syncingAccount !== null} onOpenChange={(open) => !open && setSyncingAccount(null)}>
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle>Update {syncingAccount?.name} Balance</DialogTitle>
                        <DialogDescription>
                            Enter the exact amount shown in your {syncingAccount?.name} app right now. Your monthly spending totals stay untouched.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleSyncBalance} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="sync-balance">Actual Balance ({currencyCode})</Label>
                            <Input
                                id="sync-balance"
                                type="number"
                                step="0.01"
                                value={syncBalanceForm.data.balance}
                                onChange={(e) => syncBalanceForm.setData('balance', e.target.value)}
                                required
                            />
                            <InputError message={syncBalanceForm.errors.balance} />
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="ghost" onClick={() => setSyncingAccount(null)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={syncBalanceForm.processing}>
                                Match Balance
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={editingAccount !== null} onOpenChange={(open) => !open && setEditingAccount(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Edit Wallet</DialogTitle>
                        <DialogDescription>Rename or change the type and color of this wallet.</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleUpdateAccount} className="space-y-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-acc-name">Wallet Name</Label>
                                <Input
                                    id="edit-acc-name"
                                    value={editAccountForm.data.name}
                                    onChange={(e) => editAccountForm.setData('name', e.target.value)}
                                    maxLength={80}
                                    required
                                />
                                <InputError message={editAccountForm.errors.name} />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-acc-kind">Type</Label>
                                <Select
                                    value={editAccountForm.data.kind}
                                    onValueChange={(v) => editAccountForm.setData('kind', v as FinanceAccountKind)}
                                >
                                    <SelectTrigger id="edit-acc-kind">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="bank">Bank Account</SelectItem>
                                        <SelectItem value="ewallet">E-Wallet</SelectItem>
                                        <SelectItem value="cash">Cash</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                            {colorPresets.map((hex) => (
                                <button
                                    key={hex}
                                    type="button"
                                    onClick={() => editAccountForm.setData('color', hex)}
                                    className={cn(
                                        'size-6 rounded-full border-2 transition-transform',
                                        editAccountForm.data.color === hex
                                            ? 'border-foreground scale-110'
                                            : 'border-transparent opacity-80 hover:opacity-100',
                                    )}
                                    style={{ backgroundColor: hex }}
                                    aria-label={`Select wallet color ${hex}`}
                                />
                            ))}
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="ghost" onClick={() => setEditingAccount(null)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={editAccountForm.processing}>
                                Save Changes
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={categoryModalOpen} onOpenChange={setCategoryModalOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>New Category</DialogTitle>
                        <DialogDescription>Group your spending or income and add an optional monthly cap.</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleCreateCategory} className="space-y-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="cat-name">Category Name</Label>
                                <Input
                                    id="cat-name"
                                    value={categoryForm.data.name}
                                    onChange={(e) => categoryForm.setData('name', e.target.value)}
                                    placeholder="e.g., Food, Allowance"
                                    maxLength={80}
                                    required
                                />
                                <InputError message={categoryForm.errors.name} />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="cat-type">Type</Label>
                                <Select value={categoryForm.data.type} onValueChange={(v) => categoryForm.setData('type', v as 'income' | 'expense')}>
                                    <SelectTrigger id="cat-type">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="expense">Spending</SelectItem>
                                        <SelectItem value="income">Money In</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        {categoryForm.data.type === 'expense' && (
                            <div className="space-y-1.5">
                                <Label htmlFor="cat-budget">Monthly Budget ({currencyCode}, Optional)</Label>
                                <Input
                                    id="cat-budget"
                                    type="number"
                                    step="0.01"
                                    min="0.01"
                                    max={hub.finance.max_amount}
                                    value={categoryForm.data.monthly_budget}
                                    onChange={(e) => categoryForm.setData('monthly_budget', e.target.value)}
                                    placeholder="Leave blank for no cap"
                                />
                                <InputError message={categoryForm.errors.monthly_budget} />
                            </div>
                        )}

                        <div className="flex flex-wrap gap-2">
                            {colorPresets.map((hex) => (
                                <button
                                    key={hex}
                                    type="button"
                                    onClick={() => categoryForm.setData('color', hex)}
                                    className={cn(
                                        'size-6 rounded-full border-2 transition-transform',
                                        categoryForm.data.color === hex
                                            ? 'border-foreground scale-110'
                                            : 'border-transparent opacity-80 hover:opacity-100',
                                    )}
                                    style={{ backgroundColor: hex }}
                                    aria-label={`Select category color ${hex}`}
                                />
                            ))}
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="ghost" onClick={() => setCategoryModalOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={categoryForm.processing}>
                                Save Category
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={editingCategory !== null} onOpenChange={(open) => !open && setEditingCategory(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Edit Category</DialogTitle>
                        <DialogDescription>Update name, type, color, or monthly budget cap.</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleUpdateCategory} className="space-y-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-cat-name">Name</Label>
                                <Input
                                    id="edit-cat-name"
                                    value={editCategoryForm.data.name}
                                    onChange={(e) => editCategoryForm.setData('name', e.target.value)}
                                    maxLength={80}
                                    required
                                />
                                <InputError message={editCategoryForm.errors.name} />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-cat-type">Type</Label>
                                <Select
                                    value={editCategoryForm.data.type}
                                    onValueChange={(v) => editCategoryForm.setData('type', v as 'income' | 'expense')}
                                >
                                    <SelectTrigger id="edit-cat-type">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="expense">Spending</SelectItem>
                                        <SelectItem value="income">Money In</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        {editCategoryForm.data.type === 'expense' && (
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-cat-budget">Monthly Budget ({currencyCode}, Optional)</Label>
                                <Input
                                    id="edit-cat-budget"
                                    type="number"
                                    step="0.01"
                                    min="0.01"
                                    max={hub.finance.max_amount}
                                    value={editCategoryForm.data.monthly_budget}
                                    onChange={(e) => editCategoryForm.setData('monthly_budget', e.target.value)}
                                />
                                <InputError message={editCategoryForm.errors.monthly_budget} />
                            </div>
                        )}

                        <div className="flex flex-wrap gap-2">
                            {colorPresets.map((hex) => (
                                <button
                                    key={hex}
                                    type="button"
                                    onClick={() => editCategoryForm.setData('color', hex)}
                                    className={cn(
                                        'size-6 rounded-full border-2 transition-transform',
                                        editCategoryForm.data.color === hex
                                            ? 'border-foreground scale-110'
                                            : 'border-transparent opacity-80 hover:opacity-100',
                                    )}
                                    style={{ backgroundColor: hex }}
                                    aria-label={`Select edit category color ${hex}`}
                                />
                            ))}
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="ghost" onClick={() => setEditingCategory(null)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={editCategoryForm.processing}>
                                Save Changes
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={editingTransaction !== null} onOpenChange={(open) => !open && setEditingTransaction(null)}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Edit Activity</DialogTitle>
                        <DialogDescription>Adjust the amount, wallet, category, date, or description.</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleUpdateTransaction} className="space-y-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-tx-type">Type</Label>
                                <Select
                                    value={editTxForm.data.type}
                                    onValueChange={(v) =>
                                        editTxForm.setData({
                                            ...editTxForm.data,
                                            type: v as FinanceType,
                                            finance_category_id: '',
                                            transfer_account_id:
                                                v === 'transfer'
                                                    ? String(accounts.find((a) => String(a.id) !== editTxForm.data.finance_account_id)?.id ?? '')
                                                    : '',
                                        })
                                    }
                                >
                                    <SelectTrigger id="edit-tx-type">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="expense">Spending</SelectItem>
                                        <SelectItem value="income">Money In</SelectItem>
                                        {accounts.length >= 2 && <SelectItem value="transfer">Transfer</SelectItem>}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-tx-amount">Amount ({currencyCode})</Label>
                                <Input
                                    id="edit-tx-amount"
                                    type="number"
                                    step="0.01"
                                    min="0.01"
                                    max={hub.finance.max_amount}
                                    value={editTxForm.data.amount}
                                    onChange={(e) => editTxForm.setData('amount', e.target.value)}
                                    required
                                />
                                <InputError message={editTxForm.errors.amount} />
                            </div>
                        </div>

                        {editTxForm.data.type === 'transfer' ? (
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label htmlFor="edit-tx-from">From Wallet</Label>
                                    <Select
                                        value={editTxForm.data.finance_account_id}
                                        onValueChange={(v) => editTxForm.setData('finance_account_id', v)}
                                    >
                                        <SelectTrigger id="edit-tx-from">
                                            <SelectValue placeholder="Choose wallet" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {accounts.map((account) => (
                                                <SelectItem key={account.id} value={String(account.id)}>
                                                    {account.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError message={editTxForm.errors.finance_account_id} />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="edit-tx-to">To Wallet</Label>
                                    <Select
                                        value={editTxForm.data.transfer_account_id}
                                        onValueChange={(v) => editTxForm.setData('transfer_account_id', v)}
                                    >
                                        <SelectTrigger id="edit-tx-to">
                                            <SelectValue placeholder="Choose wallet" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {accounts
                                                .filter((account) => String(account.id) !== editTxForm.data.finance_account_id)
                                                .map((account) => (
                                                    <SelectItem key={account.id} value={String(account.id)}>
                                                        {account.name}
                                                    </SelectItem>
                                                ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError message={editTxForm.errors.transfer_account_id} />
                                </div>
                            </div>
                        ) : (
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label htmlFor="edit-tx-account">Wallet / Bank</Label>
                                    <Select
                                        value={editTxForm.data.finance_account_id || 'none'}
                                        onValueChange={(v) => editTxForm.setData('finance_account_id', v === 'none' ? '' : v)}
                                    >
                                        <SelectTrigger id="edit-tx-account">
                                            <SelectValue placeholder="No wallet" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="none">No wallet</SelectItem>
                                            {accounts.map((account) => (
                                                <SelectItem key={account.id} value={String(account.id)}>
                                                    {account.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="edit-tx-category">Category</Label>
                                    <Select
                                        value={editTxForm.data.finance_category_id || 'none'}
                                        onValueChange={(v) => editTxForm.setData('finance_category_id', v === 'none' ? '' : v)}
                                    >
                                        <SelectTrigger id="edit-tx-category">
                                            <SelectValue placeholder="Uncategorized" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="none">Uncategorized</SelectItem>
                                            {matchingEditCategories.map((cat) => (
                                                <SelectItem key={cat.id} value={String(cat.id)}>
                                                    {cat.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError message={editTxForm.errors.finance_category_id} />
                                </div>
                            </div>
                        )}

                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-tx-description">Description</Label>
                                <Input
                                    id="edit-tx-description"
                                    value={editTxForm.data.description}
                                    onChange={(e) => editTxForm.setData('description', e.target.value)}
                                    maxLength={160}
                                    required
                                />
                                <InputError message={editTxForm.errors.description} />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-tx-date">Date</Label>
                                <Input
                                    id="edit-tx-date"
                                    type="date"
                                    value={editTxForm.data.occurred_on}
                                    onChange={(e) => editTxForm.setData('occurred_on', e.target.value)}
                                    required
                                />
                                <InputError message={editTxForm.errors.occurred_on} />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="edit-tx-notes">Notes</Label>
                            <textarea
                                id="edit-tx-notes"
                                rows={2}
                                maxLength={1000}
                                className={TEXTAREA_CLASS}
                                value={editTxForm.data.notes}
                                onChange={(e) => editTxForm.setData('notes', e.target.value)}
                            />
                            <InputError message={editTxForm.errors.notes} />
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="ghost" onClick={() => setEditingTransaction(null)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={editTxForm.processing}>
                                Save Changes
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
