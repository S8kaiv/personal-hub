import { CollapsibleReveal, ensureGsapEases, GSAP_EASE, prefersReducedMotion } from '@/components/gsap-motion';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import gsap from 'gsap';
import {
    ArrowDownRight,
    ArrowLeftRight,
    ArrowUp,
    ArrowUpRight,
    Banknote,
    ChevronLeft,
    ChevronRight,
    Landmark,
    Pencil,
    Plus,
    RefreshCw,
    Settings2,
    SlidersHorizontal,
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

const QUICK_INCOME_KEYWORDS = [
    'received',
    'credited',
    'deposit',
    'deposited',
    'salary',
    'sweldo',
    'allowance',
    'baon',
    'payday',
    'payroll',
    'freelance',
    'bonus',
    'stipend',
    'scholarship',
    'refund',
    'cashback',
    'income',
];

const QUICK_TRANSFER_KEYWORDS = ['transfer', 'transferred', 'withdraw', 'withdrew'];

function isCloseTypo(word: string, target: string): boolean {
    if (target.length < 6 || word.length < 5 || Math.abs(word.length - target.length) > 1 || word[0] !== target[0]) {
        return false;
    }

    if (word.length === target.length) {
        const diffs: number[] = [];
        for (let i = 0; i < word.length; i++) {
            if (word[i] !== target[i]) {
                diffs.push(i);
                if (diffs.length > 2) return false;
            }
        }
        if (diffs.length <= 1) return true;
        return diffs[1] === diffs[0] + 1 && word[diffs[0]] === target[diffs[1]] && word[diffs[1]] === target[diffs[0]];
    }

    const [shorter, longer] = word.length < target.length ? [word, target] : [target, word];
    let i = 0;
    let j = 0;
    let skipped = false;
    while (i < shorter.length && j < longer.length) {
        if (shorter[i] === longer[j]) {
            i++;
            j++;
        } else if (skipped) {
            return false;
        } else {
            skipped = true;
            j++;
        }
    }
    return true;
}

function previewQuickLogType(entry: string, incomeCategoryWords: string[]): FinanceType | null {
    const trimmed = entry.trim();
    if (trimmed === '' || !/\d/.test(trimmed)) return null;

    const lower = trimmed.toLowerCase();
    const words = lower.match(/\b[a-z]{3,}\b/g) ?? [];

    if (
        /\b(transfer|transferred|cash\s*in|cash-in|move|moved|withdraw|withdrew|top\s*up|top-up)\b/i.test(trimmed) ||
        words.some((w) => QUICK_TRANSFER_KEYWORDS.some((kw) => w === kw || isCloseTypo(w, kw)))
    ) {
        return 'transfer';
    }

    if (
        trimmed.startsWith('+') ||
        words.some((w) => QUICK_INCOME_KEYWORDS.some((kw) => w === kw || isCloseTypo(w, kw))) ||
        words.some((w) => incomeCategoryWords.some((cw) => w === cw || isCloseTypo(w, cw)))
    ) {
        return 'income';
    }

    return 'expense';
}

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

function formatDateGroupLabel(ymd: string): string {
    const today = todayLocalYmd();
    if (ymd === today) return 'Today';
    const yesterdayDate = new Date();
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const yesterday = `${yesterdayDate.getFullYear()}-${String(yesterdayDate.getMonth() + 1).padStart(2, '0')}-${String(yesterdayDate.getDate()).padStart(2, '0')}`;
    if (ymd === yesterday) return 'Yesterday';
    const date = new Date(`${ymd}T00:00:00`);
    return Number.isNaN(date.getTime())
        ? ymd
        : new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', weekday: 'short' }).format(date);
}

function formatMonthLabel(ym: string): string {
    const date = new Date(`${ym}-01T00:00:00`);
    return Number.isNaN(date.getTime()) ? ym : new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(date);
}

function formatMonthShort(ym: string): string {
    const date = new Date(`${ym}-01T00:00:00`);
    return Number.isNaN(date.getTime()) ? ym : new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric' }).format(date);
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
    const [filtersOpen, setFiltersOpen] = useState(Boolean(filters.account_id || filters.category_id));
    const [activeWalletSlide, setActiveWalletSlide] = useState(0);
    const walletCarouselRef = useRef<HTMLDivElement | null>(null);
    const walletSlideIndexRef = useRef(0);
    const walletScrollRafRef = useRef<number | null>(null);
    const walletScrollTweenRef = useRef<gsap.core.Tween | null>(null);
    const walletScrollTargetRef = useRef<number | null>(null);
    const [logModalOpen, setLogModalOpen] = useState(false);
    const [accountModalOpen, setAccountModalOpen] = useState(false);
    const [categoryModalOpen, setCategoryModalOpen] = useState(false);
    const [breakdownTab, setBreakdownTab] = useState<'expense' | 'income'>('expense');
    const [allCategoriesOpen, setAllCategoriesOpen] = useState(false);
    const [categorySearch, setCategorySearch] = useState('');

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
    const extraFilterCount = (filters.account_id ? 1 : 0) + (filters.category_id ? 1 : 0);

    const groupedTransactions = transactions.reduce<Array<{ date: string; items: FinanceTransaction[] }>>((groups, tx) => {
        const last = groups[groups.length - 1];
        if (last && last.date === tx.occurred_on) {
            last.items.push(tx);
        } else {
            groups.push({ date: tx.occurred_on, items: [tx] });
        }
        return groups;
    }, []);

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
    const availableCashCents = Math.max(0, summary.total_balance_cents);
    const hasWallets = accounts.length > 0;
    const isOverBudget = summary.budget_remaining_cents < 0;
    const cappedByBalance = hasWallets && !isOverBudget && availableCashCents < summary.budget_remaining_cents;
    const safeToSpendCents = hasWallets ? Math.min(summary.budget_remaining_cents, availableCashCents) : summary.budget_remaining_cents;
    useEffect(() => {
        return () => {
            walletScrollTweenRef.current?.kill();
            if (walletScrollRafRef.current !== null) {
                window.cancelAnimationFrame(walletScrollRafRef.current);
            }
        };
    }, []);

    const cancelWalletScrollTween = () => {
        if (!walletScrollTweenRef.current) return;
        walletScrollTweenRef.current.kill();
        walletScrollTweenRef.current = null;
        walletScrollTargetRef.current = null;
        if (walletCarouselRef.current) {
            walletCarouselRef.current.style.scrollSnapType = '';
        }
    };

    const animateWalletCarouselTo = (targetLeft: number) => {
        const el = walletCarouselRef.current;
        if (!el) return;

        const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
        const clamped = Math.max(0, Math.min(maxScroll, targetLeft));

        if (prefersReducedMotion()) {
            cancelWalletScrollTween();
            el.scrollLeft = clamped;
            return;
        }

        ensureGsapEases();
        walletScrollTweenRef.current?.kill();
        walletScrollTargetRef.current = clamped;
        el.style.scrollSnapType = 'none';

        walletScrollTweenRef.current = gsap.to(el, {
            scrollLeft: clamped,
            duration: 0.42,
            ease: GSAP_EASE.out,
            overwrite: 'auto',
            onComplete: () => {
                walletScrollTweenRef.current = null;
                walletScrollTargetRef.current = null;
                el.style.scrollSnapType = '';
            },
        });
    };

    const handleWalletCarouselScroll = () => {
        // Mobile slide counter & pagination dots are sm:hidden — skip layout reads & state updates on desktop.
        if (typeof window === 'undefined' || window.innerWidth >= 640) return;
        if (walletScrollRafRef.current !== null) return;

        walletScrollRafRef.current = window.requestAnimationFrame(() => {
            walletScrollRafRef.current = null;
            const el = walletCarouselRef.current;
            if (!el) return;

            const slides = Array.from(el.children) as HTMLElement[];
            if (slides.length === 0) return;

            const containerCenter = el.scrollLeft + el.clientWidth / 2;
            let closestIndex = 0;
            let closestDist = Infinity;

            for (let index = 0; index < slides.length; index++) {
                const slide = slides[index];
                const slideCenter = slide.offsetLeft + slide.offsetWidth / 2;
                const dist = Math.abs(containerCenter - slideCenter);
                if (dist < closestDist) {
                    closestDist = dist;
                    closestIndex = index;
                }
            }

            if (closestIndex !== walletSlideIndexRef.current) {
                walletSlideIndexRef.current = closestIndex;
                setActiveWalletSlide(closestIndex);
            }
        });
    };

    const scrollWalletCarouselTo = (index: number) => {
        const el = walletCarouselRef.current;
        if (!el) return;
        const target = el.children[index] as HTMLElement | undefined;
        if (!target) return;

        const left = target.offsetLeft - (el.clientWidth - target.offsetWidth) / 2;
        walletSlideIndexRef.current = index;
        setActiveWalletSlide(index);
        animateWalletCarouselTo(left);
    };

    const stepWalletCarousel = (delta: -1 | 1) => {
        const el = walletCarouselRef.current;
        if (!el) return;
        const firstCard = el.children[0] as HTMLElement | undefined;
        const stepPx = (firstCard?.offsetWidth ?? 304) + 12;
        const baseLeft = walletScrollTargetRef.current ?? el.scrollLeft;
        animateWalletCarouselTo(baseLeft + delta * stepPx);
    };

    const safeBarPct = isOverBudget
        ? 100
        : summary.budgeted_cents > 0
          ? Math.max(0, Math.min(100, Math.round((safeToSpendCents / summary.budgeted_cents) * 100)))
          : 0;
    const selectedAccount = filters.account_id ? (accounts.find((a) => String(a.id) === filters.account_id) ?? null) : null;
    const displayBalanceCents = selectedAccount ? selectedAccount.current_balance_cents : summary.total_balance_cents;
    const unlinkedMonthCount =
        hasWallets && !selectedAccount
            ? transactions.filter((tx) => (tx.type === 'transfer' ? !tx.account || !tx.transfer_account : !tx.account)).length
            : 0;

    const primaryWalletSlug = accounts[0]?.name.toLowerCase();
    const secondaryWalletSlug = accounts[1]?.name.toLowerCase();
    const quickExamples =
        primaryWalletSlug && secondaryWalletSlug
            ? [`Jollibee 185 ${primaryWalletSlug}`, `Allowance 5k ${secondaryWalletSlug}`, `Transfer 1000 ${primaryWalletSlug} to ${secondaryWalletSlug}`]
            : primaryWalletSlug
              ? [`Jollibee 185 ${primaryWalletSlug}`, `Allowance 5k ${primaryWalletSlug}`]
              : ['Jollibee 185', 'Allowance 5k'];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Money" />
            <div className="flex flex-1 flex-col gap-5 px-4 pt-1 pb-10 md:px-0">
                {/* 1. Clean single-row header: Title on left, compact Month switcher on right */}
                <header className="flex items-end justify-between gap-3">
                    <div className="min-w-0">
                        <div className="eyebrow-mono text-muted-foreground flex items-center gap-1.5">
                            <span>Life</span>
                            <span aria-hidden="true">·</span>
                            <Link
                                href={route('profile.edit')}
                                className="hover:text-foreground inline-flex items-center gap-1 transition-colors duration-150"
                                title="Change currency"
                            >
                                <span>{currencyCode}</span>
                                <Settings2 className="size-3" />
                            </Link>
                        </div>
                        <h1 className="mt-0.5 text-2xl leading-[1.12] font-bold tracking-[-0.03em] sm:text-[32px]">Money</h1>
                    </div>

                    <div className="surface-tile flex shrink-0 items-center rounded-full border border-border/60 p-0.5">
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8 rounded-full"
                            onClick={() => applyFilters({ month: shiftMonth(filters.month, -1) })}
                            aria-label="Previous month"
                        >
                            <ChevronLeft className="size-4" />
                        </Button>
                        <span className="tabular-num min-w-[78px] px-1.5 text-center text-xs font-semibold sm:min-w-[110px]">
                            <span className="sm:hidden">{formatMonthShort(filters.month)}</span>
                            <span className="hidden sm:inline">{formatMonthLabel(filters.month)}</span>
                        </span>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8 rounded-full"
                            onClick={() => applyFilters({ month: shiftMonth(filters.month, 1) })}
                            aria-label="Next month"
                        >
                            <ChevronRight className="size-4" />
                        </Button>
                    </div>
                </header>

                {accounts.length === 0 && categories.length === 0 && (
                    <Card className="border-primary/25 bg-[var(--md-primary-container)]/30">
                        <CardContent className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center sm:p-5">
                            <div className="space-y-0.5">
                                <p className="text-sm font-semibold">Start in one click</p>
                                <p className="text-muted-foreground text-xs">
                                    Adds starter wallets (Cash, GCash, BPI) and everyday categories (Food, Transport, Bills, School, Allowance).
                                </p>
                            </div>
                            <Button type="button" size="sm" onClick={runStarterSetup} className="shrink-0">
                                <Zap className="mr-1.5 size-4" />
                                Quick Setup
                            </Button>
                        </CardContent>
                    </Card>
                )}

                {/* 2. Unified Money Hero Band (shares Dashboard Progress Band's .hero-material + hairline footer grammar) */}
                <section aria-label="Balance and monthly budget" className="hero-material overflow-hidden rounded-[24px]">
                    <div className="p-5 sm:px-6 sm:py-5">
                        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
                            <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                    <p className="eyebrow-mono opacity-75">
                                        {selectedAccount
                                            ? `${selectedAccount.name} · ${KIND_META[selectedAccount.kind].label}`
                                            : accounts.length > 0
                                              ? `Total balance · ${accounts.length} ${accounts.length === 1 ? 'wallet' : 'wallets'}`
                                              : 'Total balance'}
                                    </p>
                                    {selectedAccount && (
                                        <button
                                            type="button"
                                            onClick={() => applyFilters({ account_id: '' })}
                                            className="pressable rounded-full px-2 py-0.5 text-[11px] font-semibold"
                                            style={{
                                                backgroundColor: 'color-mix(in srgb, var(--md-on-primary-container) 14%, transparent)',
                                            }}
                                        >
                                            All wallets ×
                                        </button>
                                    )}
                                </div>

                                <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1.5">
                                    <span className="tabular-num break-words text-[34px] leading-none font-bold tracking-[-0.04em] sm:text-[42px]">
                                        {formatMoney(displayBalanceCents)}
                                    </span>
                                    <span
                                        className="tabular-num inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold"
                                        style={{
                                            backgroundColor: 'color-mix(in srgb, var(--md-on-primary-container) 12%, transparent)',
                                        }}
                                    >
                                        Net {summary.net_cents >= 0 ? '+' : ''}
                                        {formatMoney(summary.net_cents)}
                                    </span>
                                </div>

                                {unlinkedMonthCount > 0 && (
                                    <p className="mt-1.5 text-[11px] opacity-70">
                                        {unlinkedMonthCount} {unlinkedMonthCount === 1 ? 'entry' : 'entries'} this month not linked to an active wallet
                                    </p>
                                )}
                            </div>

                            <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0 sm:items-center">
                                <button
                                    type="button"
                                    onClick={() => openLogModal('expense')}
                                    className="pressable inline-flex h-10 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-semibold sm:h-9"
                                    style={{
                                        backgroundColor: 'var(--md-on-primary-container)',
                                        color: 'var(--md-primary-container)',
                                    }}
                                >
                                    <ArrowDownRight className="size-3.5" />
                                    Log expense
                                </button>
                                <button
                                    type="button"
                                    onClick={() => openLogModal('income')}
                                    className="pressable inline-flex h-10 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-semibold sm:h-9"
                                    style={{
                                        backgroundColor: 'color-mix(in srgb, var(--md-on-primary-container) 13%, transparent)',
                                    }}
                                >
                                    <ArrowUpRight className="size-3.5" />
                                    Log income
                                </button>
                                {accounts.length === 0 && (
                                    <button
                                        type="button"
                                        onClick={() => setAccountModalOpen(true)}
                                        className="pressable col-span-2 inline-flex h-10 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-semibold sm:col-span-1 sm:h-9"
                                        style={{
                                            backgroundColor: 'color-mix(in srgb, var(--md-on-primary-container) 13%, transparent)',
                                        }}
                                    >
                                        <Wallet className="size-3.5" />
                                        Add wallet
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Hairline-separated Flow & Safe-to-Spend Footer */}
                    <div
                        className="grid grid-cols-2 border-t lg:grid-cols-12"
                        style={{
                            borderColor: 'color-mix(in srgb, var(--md-on-primary-container) 14%, transparent)',
                            backgroundColor: 'color-mix(in srgb, var(--md-on-primary-container) 5%, transparent)',
                        }}
                    >
                        <div className="min-w-0 px-5 py-3.5 sm:px-6 lg:col-span-3">
                            <span className="eyebrow-mono flex items-center gap-1 opacity-70">
                                <ArrowUpRight className="size-3" />
                                Money in
                            </span>
                            <span className="tabular-num mt-0.5 block truncate text-base font-bold sm:text-lg">
                                {formatMoney(summary.income_cents)}
                            </span>
                        </div>

                        <div
                            className="min-w-0 border-l px-5 py-3.5 sm:px-6 lg:col-span-3"
                            style={{ borderColor: 'color-mix(in srgb, var(--md-on-primary-container) 12%, transparent)' }}
                        >
                            <span className="eyebrow-mono flex items-center gap-1 opacity-70">
                                <ArrowDownRight className="size-3" />
                                Money out
                            </span>
                            <span className="tabular-num mt-0.5 block truncate text-base font-bold sm:text-lg">
                                {formatMoney(summary.expense_cents)}
                            </span>
                        </div>

                        <div
                            className="col-span-2 min-w-0 border-t px-5 py-3.5 sm:px-6 lg:col-span-6 lg:border-t-0 lg:border-l"
                            style={{ borderColor: 'color-mix(in srgb, var(--md-on-primary-container) 12%, transparent)' }}
                        >
                            {summary.budgeted_cents > 0 ? (
                                <div className="space-y-1.5">
                                    <div className="flex items-baseline justify-between gap-2">
                                        <span className="eyebrow-mono opacity-70">Safe to spend</span>
                                        <span className="tabular-num text-sm font-bold sm:text-base">
                                            {isOverBudget
                                                ? `${formatMoney(Math.abs(summary.budget_remaining_cents))} over`
                                                : safeToSpendCents === 0
                                                  ? formatMoney(0)
                                                  : `${formatMoney(safeToSpendCents)} left`}
                                        </span>
                                    </div>
                                    <div
                                        className="h-1.5 w-full overflow-hidden rounded-full"
                                        style={{
                                            backgroundColor: 'color-mix(in srgb, var(--md-on-primary-container) 18%, transparent)',
                                        }}
                                    >
                                        <div
                                            className="h-full rounded-full transition-[width] duration-300 ease-[var(--ease-out)]"
                                            style={{
                                                width: `${safeBarPct}%`,
                                                backgroundColor: isOverBudget
                                                    ? 'var(--md-error)'
                                                    : cappedByBalance || overallBudgetPct >= warningPct
                                                      ? 'var(--c-warn)'
                                                      : 'var(--md-on-primary-container)',
                                            }}
                                        />
                                    </div>
                                    <p className="text-[11px] opacity-75">
                                        {cappedByBalance
                                            ? availableCashCents === 0
                                                ? `No wallet balance · ${formatMoney(summary.budget_remaining_cents)} cap left (${overallBudgetPct}% spent)`
                                                : `Capped by balance · ${formatMoney(summary.budget_remaining_cents)} cap left (${overallBudgetPct}% spent)`
                                            : `${formatMoney(summary.budget_spent_cents)} of ${formatMoney(summary.budgeted_cents)} cap spent (${overallBudgetPct}%)`}
                                    </p>
                                </div>
                            ) : (
                                <div className="flex items-center justify-between gap-3">
                                    <div>
                                        <span className="eyebrow-mono block opacity-70">Safe to spend</span>
                                        <span className="mt-0.5 block text-xs opacity-80">No monthly spending caps set</span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setCategoryModalOpen(true)}
                                        className="pressable shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold"
                                        style={{
                                            backgroundColor: 'color-mix(in srgb, var(--md-on-primary-container) 13%, transparent)',
                                        }}
                                    >
                                        + Set cap
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </section>

                {accounts.length > 0 && (
                    <section aria-label="Wallets and bank accounts" className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-baseline gap-2">
                                <h2 className="eyebrow-mono text-muted-foreground">Wallets &amp; Bank Accounts</h2>
                                <span className="text-muted-foreground/75 tabular-num text-xs sm:hidden">
                                    {Math.min(activeWalletSlide + 1, accounts.length + 1)}/{accounts.length + 1}
                                </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                {accounts.length >= 2 && (
                                    <Button type="button" variant="ghost" size="sm" className="h-8 px-2.5 text-xs" onClick={() => openLogModal('transfer')}>
                                        <ArrowLeftRight className="mr-1.5 size-3.5" />
                                        Transfer
                                    </Button>
                                )}
                                <Button type="button" variant="secondary" size="sm" className="h-8 px-2.5 text-xs" onClick={() => setAccountModalOpen(true)}>
                                    <Plus className="mr-1 size-3.5" />
                                    Add
                                </Button>
                                <div className="hidden items-center gap-1 sm:inline-flex">
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        size="icon"
                                        className="size-7 rounded-full"
                                        onClick={() => stepWalletCarousel(-1)}
                                        aria-label="Scroll wallets left"
                                    >
                                        <ChevronLeft className="size-4" />
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        size="icon"
                                        className="size-7 rounded-full"
                                        onClick={() => stepWalletCarousel(1)}
                                        aria-label="Scroll wallets right"
                                    >
                                        <ChevronRight className="size-4" />
                                    </Button>
                                </div>
                            </div>
                        </div>

                        {/* Horizontal snap carousel: 1 physical card at a time on mobile, free smooth card deck on desktop */}
                        <div
                            ref={walletCarouselRef}
                            onScroll={handleWalletCarouselScroll}
                            onWheel={cancelWalletScrollTween}
                            onTouchStart={cancelWalletScrollTween}
                            className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-4 pb-1 sm:mx-0 sm:snap-none sm:px-0"
                        >
                            {accounts.map((account) => {
                                const meta = KIND_META[account.kind];
                                const Icon = meta.Icon;
                                const isSelected = filters.account_id === String(account.id);

                                return (
                                    <div
                                        key={account.id}
                                        className={cn(
                                            'relative flex min-h-[188px] w-[calc(100%-1.5rem)] shrink-0 snap-center snap-always flex-col justify-between overflow-hidden rounded-[24px] border p-5 transition-[transform,border-color] duration-200 ease-[var(--ease-out)] sm:w-[304px] sm:snap-align-none',
                                            isSelected && 'border-primary ring-2 ring-primary/25',
                                        )}
                                        style={{
                                            contain: 'layout paint',
                                            backgroundImage: `radial-gradient(circle at 92% 10%, color-mix(in srgb, ${account.color} 30%, transparent) 0%, transparent 56%), linear-gradient(150deg, color-mix(in srgb, ${account.color} 15%, var(--md-card)) 0%, var(--md-card) 72%)`,
                                            borderColor: isSelected ? undefined : `color-mix(in srgb, ${account.color} 26%, var(--border))`,
                                        }}
                                    >
                                        {/* Top row: Brand chip + quick edit/remove */}
                                        <div className="relative z-10 flex items-start justify-between gap-2">
                                            <div className="flex min-w-0 items-center gap-3">
                                                <span
                                                    className="flex size-10 shrink-0 items-center justify-center rounded-2xl text-white shadow-xs"
                                                    style={{ backgroundColor: account.color }}
                                                >
                                                    <Icon className="size-5" />
                                                </span>
                                                <div className="min-w-0">
                                                    <p className="truncate text-[15px] leading-tight font-bold tracking-[-0.015em]">{account.name}</p>
                                                    <p className="eyebrow-mono text-muted-foreground mt-0.5">{meta.label}</p>
                                                </div>
                                            </div>
                                            <div className="flex shrink-0 items-center gap-0.5">
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    className="size-8 rounded-full p-0"
                                                    onClick={() => openEditAccount(account)}
                                                    aria-label={`Edit ${account.name}`}
                                                >
                                                    <Pencil className="size-3.5" />
                                                </Button>
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    className="size-8 rounded-full p-0"
                                                    onClick={() => handleDeleteAccount(account)}
                                                    aria-label={`Remove ${account.name}`}
                                                >
                                                    <Trash2 className="text-muted-foreground hover:text-destructive size-3.5" />
                                                </Button>
                                            </div>
                                        </div>

                                        {/* Center: Tappable hero balance (filters activity to this wallet) */}
                                        <button
                                            type="button"
                                            onClick={() => applyFilters({ account_id: isSelected ? '' : String(account.id) })}
                                            className="pressable relative z-10 my-4 rounded-xl text-left focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary/30"
                                            aria-pressed={isSelected}
                                        >
                                            <p className="tabular-num truncate text-[28px] leading-none font-bold tracking-[-0.035em]">
                                                {formatMoney(account.current_balance_cents)}
                                            </p>
                                            <div className="mt-1.5 flex items-center gap-2 text-[11px]">
                                                <span className="text-muted-foreground">{formatSyncedAt(account.synced_at)}</span>
                                                <span
                                                    className={cn(
                                                        'rounded-full px-2 py-0.5 font-semibold',
                                                        isSelected
                                                            ? 'bg-primary text-primary-foreground'
                                                            : 'text-muted-foreground/75',
                                                    )}
                                                >
                                                    {isSelected ? 'Filtered' : '· Tap to filter'}
                                                </span>
                                            </div>
                                        </button>

                                        {/* Bottom action bar */}
                                        <div className="relative z-10 flex items-center gap-2">
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="secondary"
                                                className="h-9 flex-1 text-xs"
                                                onClick={() => openSyncBalance(account)}
                                            >
                                                <RefreshCw className="mr-1.5 size-3.5" />
                                                Update Balance
                                            </Button>
                                            {accounts.length >= 2 && (
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    className="h-9 px-3.5 text-xs"
                                                    onClick={() => openLogModal('transfer', account.id)}
                                                    aria-label={`Transfer from ${account.name}`}
                                                >
                                                    <ArrowLeftRight className="mr-1 size-3.5" />
                                                    Move
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}

                            {/* Final slide: Add another wallet card */}
                            <button
                                type="button"
                                onClick={() => setAccountModalOpen(true)}
                                className="pressable hover:border-primary/50 hover:bg-muted/30 flex min-h-[188px] w-[calc(100%-1.5rem)] shrink-0 snap-center snap-always flex-col items-center justify-center gap-2.5 rounded-[24px] border border-dashed border-border/80 bg-card/40 p-5 text-center transition-[border-color,background-color,transform] duration-150 ease-[var(--ease-out)] sm:w-[220px] sm:snap-align-none"
                            >
                                <span className="surface-tile flex size-11 items-center justify-center rounded-full">
                                    <Plus className="text-primary size-5" />
                                </span>
                                <div className="space-y-0.5">
                                    <p className="text-sm font-semibold">Add wallet</p>
                                    <p className="text-muted-foreground text-xs">Bank, e-wallet, or cash</p>
                                </div>
                            </button>
                        </div>

                        {/* Mobile morphing pagination dots */}
                        <div className="flex items-center justify-center gap-1.5 sm:hidden" role="tablist" aria-label="Wallet slides">
                            {[...accounts.map((a) => ({ key: String(a.id), label: a.name })), { key: 'add', label: 'Add wallet' }].map(
                                (dot, idx) => {
                                    const active = activeWalletSlide === idx;
                                    return (
                                        <button
                                            key={dot.key}
                                            type="button"
                                            role="tab"
                                            aria-selected={active}
                                            aria-label={`Show ${dot.label}`}
                                            onClick={() => scrollWalletCarouselTo(idx)}
                                            className={cn(
                                                'h-1.5 rounded-full transition-[width,background-color] duration-200 ease-[var(--ease-out)]',
                                                active ? 'bg-primary w-5' : 'bg-muted-foreground/30 w-1.5',
                                            )}
                                        />
                                    );
                                },
                            )}
                        </div>
                    </section>
                )}

                {/* Quick Log — unified Spotlight/Raycast-style composer */}
                <Card>
                    <CardContent className="space-y-3 p-5 sm:p-5">
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <p className="eyebrow-mono text-muted-foreground">Quick log</p>
                                <p className="mt-0.5 text-[15px] font-semibold tracking-[-0.015em]">Type naturally or paste an SMS</p>
                            </div>
                            {accounts.length > 0 && (
                                <Select
                                    value={quickForm.data.finance_account_id || 'auto'}
                                    onValueChange={(v) => quickForm.setData('finance_account_id', v === 'auto' ? '' : v)}
                                >
                                    <SelectTrigger
                                        className="surface-tile h-8 w-auto shrink-0 gap-1.5 rounded-full border-0 px-3 text-xs font-medium"
                                        aria-label="Default wallet for quick log"
                                    >
                                        <SelectValue placeholder="Auto wallet" />
                                    </SelectTrigger>
                                    <SelectContent align="end">
                                        <SelectItem value="auto">Auto wallet</SelectItem>
                                        {accounts.map((account) => (
                                            <SelectItem key={account.id} value={String(account.id)}>
                                                {account.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            )}
                        </div>

                        <form
                            onSubmit={handleQuickLog}
                            className="surface-tile flex items-center gap-2 rounded-full border border-transparent py-1.5 pr-1.5 pl-4 transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25"
                        >
                            <Zap className="text-primary size-4 shrink-0" />
                            <Input
                                value={quickForm.data.entry}
                                onChange={(e) => quickForm.setData('entry', e.target.value)}
                                placeholder={primaryWalletSlug ? `e.g. Jollibee 185 ${primaryWalletSlug}` : 'e.g. Jollibee 185'}
                                enterKeyHint="send"
                                className="h-9 flex-1 border-0 bg-transparent px-0 shadow-none focus-visible:border-0 focus-visible:ring-0 focus-visible:ring-offset-0"
                                maxLength={500}
                                aria-label="Quick log transaction or paste bank SMS"
                            />
                            <Button
                                type="submit"
                                size="icon"
                                disabled={quickForm.processing || !quickForm.data.entry.trim()}
                                className="size-9 shrink-0 rounded-full"
                                aria-label="Log entry"
                            >
                                <ArrowUp className="size-4 stroke-[2.25]" />
                            </Button>
                        </form>
                        {(() => {
                            const incomeCatWords = categories
                                .filter((c) => c.type === 'income')
                                .flatMap((c) => c.name.toLowerCase().split(/[^a-z0-9]+/))
                                .filter((w) => w.length >= 3);
                            const detectedType = previewQuickLogType(quickForm.data.entry, incomeCatWords);
                            if (!detectedType) return null;

                            const hasPlusPrefix = quickForm.data.entry.trimStart().startsWith('+');
                            const canToggleIncome = detectedType === 'expense' || (detectedType === 'income' && hasPlusPrefix);

                            const toggleQuickIncome = () => {
                                const trimmed = quickForm.data.entry.trimStart();
                                if (trimmed.startsWith('+')) {
                                    quickForm.setData('entry', trimmed.replace(/^\+\s*/, ''));
                                } else {
                                    quickForm.setData('entry', `+${trimmed}`);
                                }
                            };

                            return (
                                <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
                                    <span className="text-muted-foreground">Will log as</span>
                                    {canToggleIncome ? (
                                        <button
                                            type="button"
                                            onClick={toggleQuickIncome}
                                            className="pressable inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold"
                                            style={
                                                detectedType === 'income'
                                                    ? { backgroundColor: 'var(--c-ok-ctr)', color: 'var(--on-c-ok-ctr)' }
                                                    : {
                                                          backgroundColor: 'var(--md-error-container)',
                                                          color: 'var(--md-on-error-container)',
                                                      }
                                            }
                                        >
                                            {detectedType === 'income' ? (
                                                <>
                                                    <ArrowUpRight className="size-3" />
                                                    Money in (+) · tap to switch
                                                </>
                                            ) : (
                                                <>
                                                    <ArrowDownRight className="size-3" />
                                                    Spending (–) · tap for +Money in
                                                </>
                                            )}
                                        </button>
                                    ) : (
                                        <span
                                            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold"
                                            style={
                                                detectedType === 'income'
                                                    ? { backgroundColor: 'var(--c-ok-ctr)', color: 'var(--on-c-ok-ctr)' }
                                                    : {
                                                          backgroundColor: 'var(--md-primary-container)',
                                                          color: 'var(--md-on-primary-container)',
                                                      }
                                            }
                                        >
                                            {detectedType === 'income' ? (
                                                <>
                                                    <ArrowUpRight className="size-3" />
                                                    Money in (+)
                                                </>
                                            ) : (
                                                <>
                                                    <ArrowLeftRight className="size-3" />
                                                    Transfer (⇄)
                                                </>
                                            )}
                                        </span>
                                    )}
                                </div>
                            );
                        })()}
                        <InputError message={quickForm.errors.entry} />

                        <div className="no-scrollbar -mx-5 flex items-center gap-1.5 overflow-x-auto px-5 pb-0.5 sm:mx-0 sm:px-0">
                            <span className="eyebrow-mono text-muted-foreground/75 shrink-0 pr-0.5">Try</span>
                            {quickExamples.map((example) => (
                                <button
                                    key={example}
                                    type="button"
                                    onClick={() => quickForm.setData('entry', example)}
                                    className="pressable surface-tile text-muted-foreground hover:text-foreground shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors duration-150"
                                >
                                    {example}
                                </button>
                            ))}
                        </div>
                    </CardContent>
                </Card>

                <div className="grid items-start gap-5 lg:grid-cols-12">
                    {(() => {
                        const PREVIEW_LIMIT = 4;
                        const expenseCategories = [...categories.filter((c) => c.type === 'expense')].sort((a, b) => {
                            const aHasBudget = a.monthly_budget_cents !== null ? 1 : 0;
                            const bHasBudget = b.monthly_budget_cents !== null ? 1 : 0;
                            if (aHasBudget !== bHasBudget) return bHasBudget - aHasBudget;
                            const diff = (b.month_total_cents ?? 0) - (a.month_total_cents ?? 0);
                            return diff !== 0 ? diff : a.name.localeCompare(b.name);
                        });
                        const incomeCategories = [...categories.filter((c) => c.type === 'income')].sort((a, b) => {
                            const diff = (b.month_total_cents ?? 0) - (a.month_total_cents ?? 0);
                            return diff !== 0 ? diff : a.name.localeCompare(b.name);
                        });

                        const walletUpdateOut = summary.wallet_update_expense_cents ?? 0;
                        const walletUpdateIn = summary.wallet_update_income_cents ?? 0;
                        const uncategorizedOut = summary.uncategorized_expense_cents ?? 0;
                        const uncategorizedIn = summary.uncategorized_income_cents ?? 0;
                        const transferOut = summary.transfer_out_cents ?? 0;
                        const transferIn = summary.transfer_in_cents ?? 0;

                        const visibleExpense = expenseCategories.slice(0, PREVIEW_LIMIT);
                        const budgetedExpense = visibleExpense.filter((c) => c.monthly_budget_cents !== null);
                        const unbudgetedExpense = visibleExpense.filter((c) => c.monthly_budget_cents === null);
                        const visibleIncome = incomeCategories.slice(0, PREVIEW_LIMIT);

                        const hasSpendingExtras = uncategorizedOut > 0 || transferOut > 0 || walletUpdateOut > 0;
                        const hasSpending = expenseCategories.length > 0 || hasSpendingExtras;
                        const hasIncomeExtras = uncategorizedIn > 0 || transferIn > 0 || walletUpdateIn > 0;
                        const hasIncome = incomeCategories.length > 0 || hasIncomeExtras;

                        return (
                            <Card className="min-w-0 lg:col-span-4">
                                <CardHeader className="space-y-3 pb-4">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <p className="eyebrow-mono text-muted-foreground">Budgets &amp; Categories</p>
                                            <CardTitle className="mt-0.5 text-[15px] font-semibold tracking-[-0.015em]">
                                                {selectedAccount ? `${selectedAccount.name} breakdown` : 'Monthly breakdown'}
                                            </CardTitle>
                                        </div>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="secondary"
                                            className="h-8 shrink-0 px-3 text-xs"
                                            onClick={() => setCategoryModalOpen(true)}
                                        >
                                            <Plus className="mr-1 size-3.5" />
                                            Add
                                        </Button>
                                    </div>

                                    <div
                                        className="surface-track grid grid-cols-2 gap-0.5 rounded-full p-0.5"
                                        role="tablist"
                                        aria-label="Breakdown type"
                                    >
                                        <button
                                            type="button"
                                            role="tab"
                                            aria-selected={breakdownTab === 'expense'}
                                            onClick={() => setBreakdownTab('expense')}
                                            className={cn(
                                                'pressable inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold',
                                                breakdownTab === 'expense'
                                                    ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                                    : 'text-muted-foreground hover:text-foreground',
                                            )}
                                        >
                                            <span>Spending</span>
                                            {expenseCategories.length > 0 && (
                                                <span className="tabular-num opacity-70">{expenseCategories.length}</span>
                                            )}
                                        </button>
                                        <button
                                            type="button"
                                            role="tab"
                                            aria-selected={breakdownTab === 'income'}
                                            onClick={() => setBreakdownTab('income')}
                                            className={cn(
                                                'pressable inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold',
                                                breakdownTab === 'income'
                                                    ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                                    : 'text-muted-foreground hover:text-foreground',
                                            )}
                                        >
                                            <span>Money in</span>
                                            {incomeCategories.length > 0 && (
                                                <span className="tabular-num opacity-70">{incomeCategories.length}</span>
                                            )}
                                        </button>
                                    </div>
                                </CardHeader>

                                <CardContent>
                                    {breakdownTab === 'expense' ? (
                                        !hasSpending ? (
                                            <p className="text-muted-foreground py-6 text-center text-xs">
                                                No spending categories yet. Tap &ldquo;Add&rdquo; to track a budget.
                                            </p>
                                        ) : (
                                            <div className="space-y-3">
                                                {budgetedExpense.length > 0 && (
                                                    <ul className="space-y-2.5">
                                                        {budgetedExpense.map((cat) => {
                                                            const spent = cat.month_total_cents ?? 0;
                                                            const budget = cat.monthly_budget_cents ?? 0;
                                                            const pct = budget > 0 ? Math.round((spent / budget) * 100) : 0;
                                                            const remaining = budget - spent;
                                                            const barColor =
                                                                pct > 100
                                                                    ? 'var(--md-error)'
                                                                    : pct >= warningPct
                                                                      ? 'var(--c-warn)'
                                                                      : 'var(--md-primary)';

                                                            return (
                                                                <li
                                                                    key={cat.id}
                                                                    className="surface-tile group relative rounded-2xl p-3.5 transition-[background-color,transform] duration-150 ease-[var(--ease-out)]"
                                                                >
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => openEditCategory(cat)}
                                                                        className="block w-full text-left active:scale-[0.99] focus-visible:outline-hidden"
                                                                        aria-label={`Edit ${cat.name}`}
                                                                    >
                                                                        <div className="flex items-center justify-between gap-2">
                                                                            <div className="flex min-w-0 items-center gap-2">
                                                                                <span
                                                                                    className="size-2.5 shrink-0 rounded-full"
                                                                                    style={{ backgroundColor: cat.color }}
                                                                                />
                                                                                <span className="truncate text-[14px] font-semibold tracking-[-0.01em]">
                                                                                    {cat.name}
                                                                                </span>
                                                                            </div>
                                                                            <span
                                                                                className="tabular-num shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold sm:group-hover:hidden"
                                                                                style={{
                                                                                    backgroundColor: `color-mix(in srgb, ${barColor} 16%, transparent)`,
                                                                                    color: barColor,
                                                                                }}
                                                                            >
                                                                                {pct}%
                                                                            </span>
                                                                        </div>

                                                                        <div className="mt-2 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                                                                            <span className="tabular-num text-[20px] leading-none font-bold tracking-[-0.03em]">
                                                                                {formatMoney(spent)}
                                                                            </span>
                                                                            <span className="text-muted-foreground tabular-num text-xs font-medium">
                                                                                / {formatMoney(budget)}
                                                                            </span>
                                                                        </div>

                                                                        <div className="mt-2.5 space-y-1.5">
                                                                            <div className="surface-track h-1.5 w-full overflow-hidden rounded-full">
                                                                                <div
                                                                                    className="h-full rounded-full transition-[width] duration-200 ease-[var(--ease-out)]"
                                                                                    style={{
                                                                                        width: `${Math.min(100, pct)}%`,
                                                                                        backgroundColor: barColor,
                                                                                    }}
                                                                                />
                                                                            </div>
                                                                            <p
                                                                                className={cn(
                                                                                    'tabular-num text-[11px] font-medium',
                                                                                    remaining < 0
                                                                                        ? 'text-destructive'
                                                                                        : 'text-muted-foreground',
                                                                                )}
                                                                            >
                                                                                {remaining >= 0
                                                                                    ? `${formatMoney(remaining)} of cap left`
                                                                                    : `${formatMoney(Math.abs(remaining))} over cap`}
                                                                            </p>
                                                                        </div>
                                                                    </button>

                                                                    <div className="absolute top-2.5 right-2.5 hidden items-center gap-0.5 sm:group-hover:flex">
                                                                        <Button
                                                                            type="button"
                                                                            size="sm"
                                                                            variant="ghost"
                                                                            className="size-7 rounded-full p-0"
                                                                            onClick={() => openEditCategory(cat)}
                                                                            aria-label={`Edit category ${cat.name}`}
                                                                        >
                                                                            <Pencil className="size-3.5" />
                                                                        </Button>
                                                                        <Button
                                                                            type="button"
                                                                            size="sm"
                                                                            variant="ghost"
                                                                            className="size-7 rounded-full p-0"
                                                                            onClick={() => handleDeleteCategory(cat)}
                                                                            aria-label={`Delete category ${cat.name}`}
                                                                        >
                                                                            <Trash2 className="text-muted-foreground hover:text-destructive size-3.5" />
                                                                        </Button>
                                                                    </div>
                                                                </li>
                                                            );
                                                        })}
                                                    </ul>
                                                )}

                                                {(unbudgetedExpense.length > 0 || hasSpendingExtras) && (
                                                    <ul className="surface-tile divide-y divide-border/45 rounded-2xl px-3.5">
                                                        {unbudgetedExpense.map((cat) => {
                                                            const spent = cat.month_total_cents ?? 0;

                                                            return (
                                                                <li key={cat.id} className="group flex items-center gap-1 py-1">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => openEditCategory(cat)}
                                                                        className="flex min-w-0 flex-1 items-center justify-between gap-3 py-2 text-left transition-transform duration-150 ease-[var(--ease-out)] active:scale-[0.99]"
                                                                        aria-label={`Edit ${cat.name}`}
                                                                    >
                                                                        <div className="flex min-w-0 items-center gap-2.5">
                                                                            <span
                                                                                className="size-2.5 shrink-0 rounded-full"
                                                                                style={{ backgroundColor: cat.color }}
                                                                            />
                                                                            <span className="truncate text-[14px] font-medium">{cat.name}</span>
                                                                        </div>
                                                                        <span className="tabular-num shrink-0 text-[15px] font-bold">
                                                                            −{formatMoney(spent)}
                                                                        </span>
                                                                    </button>

                                                                    <div className="hidden shrink-0 items-center gap-0.5 sm:group-hover:flex">
                                                                        <Button
                                                                            type="button"
                                                                            size="sm"
                                                                            variant="ghost"
                                                                            className="size-7 rounded-full p-0"
                                                                            onClick={() => openEditCategory(cat)}
                                                                            aria-label={`Edit category ${cat.name}`}
                                                                        >
                                                                            <Pencil className="size-3.5" />
                                                                        </Button>
                                                                        <Button
                                                                            type="button"
                                                                            size="sm"
                                                                            variant="ghost"
                                                                            className="size-7 rounded-full p-0"
                                                                            onClick={() => handleDeleteCategory(cat)}
                                                                            aria-label={`Delete category ${cat.name}`}
                                                                        >
                                                                            <Trash2 className="text-muted-foreground hover:text-destructive size-3.5" />
                                                                        </Button>
                                                                    </div>
                                                                </li>
                                                            );
                                                        })}

                                                        {uncategorizedOut > 0 && (
                                                            <li className="py-1">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => applyFilters({ type: 'expense', category_id: '' })}
                                                                    className="flex w-full items-center justify-between gap-3 py-2 text-left transition-transform duration-150 ease-[var(--ease-out)] active:scale-[0.99]"
                                                                >
                                                                    <div className="flex min-w-0 items-center gap-2.5">
                                                                        <span className="bg-muted-foreground/45 size-2.5 shrink-0 rounded-full" />
                                                                        <div className="min-w-0">
                                                                            <p className="truncate text-[14px] font-medium leading-tight">
                                                                                Uncategorized
                                                                            </p>
                                                                            <p className="text-muted-foreground text-[11px]">Other spending</p>
                                                                        </div>
                                                                    </div>
                                                                    <span className="tabular-num shrink-0 text-[15px] font-bold">
                                                                        −{formatMoney(uncategorizedOut)}
                                                                    </span>
                                                                </button>
                                                            </li>
                                                        )}

                                                        {transferOut > 0 && (
                                                            <li className="py-1">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => applyFilters({ type: 'transfer', category_id: '' })}
                                                                    className="flex w-full items-center justify-between gap-3 py-2 text-left transition-transform duration-150 ease-[var(--ease-out)] active:scale-[0.99]"
                                                                >
                                                                    <div className="flex min-w-0 items-center gap-2.5">
                                                                        <ArrowLeftRight className="text-muted-foreground size-3.5 shrink-0" />
                                                                        <div className="min-w-0">
                                                                            <p className="truncate text-[14px] font-medium leading-tight">
                                                                                Transfers out
                                                                            </p>
                                                                            <p className="text-muted-foreground text-[11px]">Moved to other wallets</p>
                                                                        </div>
                                                                    </div>
                                                                    <span className="tabular-num shrink-0 text-[15px] font-bold">
                                                                        −{formatMoney(transferOut)}
                                                                    </span>
                                                                </button>
                                                            </li>
                                                        )}

                                                        {walletUpdateOut > 0 && (
                                                            <li className="py-1">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => applyFilters({ type: 'expense', category_id: '' })}
                                                                    className="flex w-full items-center justify-between gap-3 py-2 text-left transition-transform duration-150 ease-[var(--ease-out)] active:scale-[0.99]"
                                                                >
                                                                    <div className="flex min-w-0 items-center gap-2.5">
                                                                        <RefreshCw className="text-muted-foreground size-3.5 shrink-0" />
                                                                        <div className="min-w-0">
                                                                            <p className="truncate text-[14px] font-medium leading-tight">
                                                                                Balance adjustments
                                                                            </p>
                                                                            <p className="text-muted-foreground text-[11px]">Balance reductions</p>
                                                                        </div>
                                                                    </div>
                                                                    <span className="tabular-num shrink-0 text-[15px] font-bold">
                                                                        −{formatMoney(walletUpdateOut)}
                                                                    </span>
                                                                </button>
                                                            </li>
                                                        )}
                                                    </ul>
                                                )}

                                                {expenseCategories.length > PREVIEW_LIMIT && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setCategorySearch('');
                                                            setAllCategoriesOpen(true);
                                                        }}
                                                        className="pressable surface-tile text-muted-foreground hover:text-foreground flex w-full items-center justify-between rounded-full px-4 py-2 text-xs font-semibold transition-colors duration-150"
                                                    >
                                                        <span>View all {expenseCategories.length} spending categories</span>
                                                        <ChevronRight className="size-3.5" />
                                                    </button>
                                                )}
                                            </div>
                                        )
                                    ) : !hasIncome ? (
                                        <p className="text-muted-foreground py-6 text-center text-xs">
                                            No money-in categories yet. Tap &ldquo;Add&rdquo; to track sources like Allowance or Salary.
                                        </p>
                                    ) : (
                                        <div className="space-y-3">
                                            <ul className="surface-tile divide-y divide-border/45 rounded-2xl px-3.5">
                                                {visibleIncome.map((cat) => {
                                                    const received = cat.month_total_cents ?? 0;

                                                    return (
                                                        <li key={cat.id} className="group flex items-center gap-1 py-1">
                                                            <button
                                                                type="button"
                                                                onClick={() => openEditCategory(cat)}
                                                                className="flex min-w-0 flex-1 items-center justify-between gap-3 py-2 text-left transition-transform duration-150 ease-[var(--ease-out)] active:scale-[0.99]"
                                                                aria-label={`Edit ${cat.name}`}
                                                            >
                                                                <div className="flex min-w-0 items-center gap-2.5">
                                                                    <span
                                                                        className="size-2.5 shrink-0 rounded-full"
                                                                        style={{ backgroundColor: cat.color }}
                                                                    />
                                                                    <span className="truncate text-[14px] font-medium">{cat.name}</span>
                                                                </div>
                                                                <span className="tabular-num shrink-0 text-[15px] font-bold text-emerald-600 dark:text-emerald-400">
                                                                    +{formatMoney(received)}
                                                                </span>
                                                            </button>

                                                            <div className="hidden shrink-0 items-center gap-0.5 sm:group-hover:flex">
                                                                <Button
                                                                    type="button"
                                                                    size="sm"
                                                                    variant="ghost"
                                                                    className="size-7 rounded-full p-0"
                                                                    onClick={() => openEditCategory(cat)}
                                                                    aria-label={`Edit category ${cat.name}`}
                                                                >
                                                                    <Pencil className="size-3.5" />
                                                                </Button>
                                                                <Button
                                                                    type="button"
                                                                    size="sm"
                                                                    variant="ghost"
                                                                    className="size-7 rounded-full p-0"
                                                                    onClick={() => handleDeleteCategory(cat)}
                                                                    aria-label={`Delete category ${cat.name}`}
                                                                >
                                                                    <Trash2 className="text-muted-foreground hover:text-destructive size-3.5" />
                                                                </Button>
                                                            </div>
                                                        </li>
                                                    );
                                                })}

                                                {uncategorizedIn > 0 && (
                                                    <li className="py-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => applyFilters({ type: 'income', category_id: '' })}
                                                            className="flex w-full items-center justify-between gap-3 py-2 text-left transition-transform duration-150 ease-[var(--ease-out)] active:scale-[0.99]"
                                                        >
                                                            <div className="flex min-w-0 items-center gap-2.5">
                                                                <span className="bg-muted-foreground/45 size-2.5 shrink-0 rounded-full" />
                                                                <div className="min-w-0">
                                                                    <p className="truncate text-[14px] font-medium leading-tight">Uncategorized</p>
                                                                    <p className="text-muted-foreground text-[11px]">Other money in</p>
                                                                </div>
                                                            </div>
                                                            <span className="tabular-num shrink-0 text-[15px] font-bold text-emerald-600 dark:text-emerald-400">
                                                                +{formatMoney(uncategorizedIn)}
                                                            </span>
                                                        </button>
                                                    </li>
                                                )}

                                                {transferIn > 0 && (
                                                    <li className="py-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => applyFilters({ type: 'transfer', category_id: '' })}
                                                            className="flex w-full items-center justify-between gap-3 py-2 text-left transition-transform duration-150 ease-[var(--ease-out)] active:scale-[0.99]"
                                                        >
                                                            <div className="flex min-w-0 items-center gap-2.5">
                                                                <ArrowLeftRight className="text-muted-foreground size-3.5 shrink-0" />
                                                                <div className="min-w-0">
                                                                    <p className="truncate text-[14px] font-medium leading-tight">Transfers in</p>
                                                                    <p className="text-muted-foreground text-[11px]">From other wallets</p>
                                                                </div>
                                                            </div>
                                                            <span className="tabular-num shrink-0 text-[15px] font-bold text-emerald-600 dark:text-emerald-400">
                                                                +{formatMoney(transferIn)}
                                                            </span>
                                                        </button>
                                                    </li>
                                                )}

                                                {walletUpdateIn > 0 && (
                                                    <li className="py-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => applyFilters({ type: 'income', category_id: '' })}
                                                            className="flex w-full items-center justify-between gap-3 py-2 text-left transition-transform duration-150 ease-[var(--ease-out)] active:scale-[0.99]"
                                                        >
                                                            <div className="flex min-w-0 items-center gap-2.5">
                                                                <RefreshCw className="text-muted-foreground size-3.5 shrink-0" />
                                                                <div className="min-w-0">
                                                                    <p className="truncate text-[14px] font-medium leading-tight">
                                                                        Balance adjustments
                                                                    </p>
                                                                    <p className="text-muted-foreground text-[11px]">Balance additions</p>
                                                                </div>
                                                            </div>
                                                            <span className="tabular-num shrink-0 text-[15px] font-bold text-emerald-600 dark:text-emerald-400">
                                                                +{formatMoney(walletUpdateIn)}
                                                            </span>
                                                        </button>
                                                    </li>
                                                )}
                                            </ul>

                                            {incomeCategories.length > PREVIEW_LIMIT && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setCategorySearch('');
                                                        setAllCategoriesOpen(true);
                                                    }}
                                                    className="pressable surface-tile text-muted-foreground hover:text-foreground flex w-full items-center justify-between rounded-full px-4 py-2 text-xs font-semibold transition-colors duration-150"
                                                >
                                                    <span>View all {incomeCategories.length} money-in categories</span>
                                                    <ChevronRight className="size-3.5" />
                                                </button>
                                            )}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        );
                    })()}

                    <Card className="min-w-0 lg:col-span-8">
                        <CardHeader className="space-y-3 pb-4">
                            <div className="flex items-baseline justify-between gap-2">
                                <div className="flex items-baseline gap-2">
                                    <CardTitle className="text-base">Recent Activity</CardTitle>
                                    <span className="text-muted-foreground tabular-num text-xs">{transactions.length}</span>
                                </div>
                                {hasListFilters && (
                                    <Button type="button" variant="ghost" size="sm" className="h-7 px-2.5 text-xs" onClick={clearListFilters}>
                                        <X className="mr-1 size-3.5" />
                                        Clear
                                    </Button>
                                )}
                            </div>

                            {/* Search + mobile filter toggle (replaces stacked 3-dropdown wall on phone) */}
                            <div className="flex items-center gap-2">
                                <SearchInput
                                    value={searchInput}
                                    onValueChange={handleSearchChange}
                                    placeholder="Search activity…"
                                    containerClassName="h-9 flex-1"
                                    aria-label="Search activity"
                                />

                                <button
                                    type="button"
                                    onClick={() => setFiltersOpen((prev) => !prev)}
                                    aria-expanded={filtersOpen}
                                    aria-label="Toggle wallet and category filters"
                                    className={cn(
                                        'pressable inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold sm:hidden',
                                        filtersOpen || extraFilterCount > 0
                                            ? 'border-primary/40 bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                            : 'surface-tile text-muted-foreground border-transparent',
                                    )}
                                >
                                    <SlidersHorizontal className="size-3.5" />
                                    <span>Filter</span>
                                    {extraFilterCount > 0 && (
                                        <span className="bg-primary text-primary-foreground tabular-num flex size-4 items-center justify-center rounded-full text-[10px]">
                                            {extraFilterCount}
                                        </span>
                                    )}
                                </button>
                            </div>

                            {/* 1-tap Activity Type pill strip (native mobile banking pattern) */}
                            <div className="flex flex-wrap items-center gap-2">
                                <div className="surface-track inline-flex flex-wrap items-center gap-0.5 rounded-full p-0.5" role="tablist" aria-label="Filter by activity type">
                                    {(
                                        [
                                            ['', 'All'],
                                            ['expense', 'Spending'],
                                            ['income', 'In'],
                                            ['transfer', 'Transfers'],
                                        ] as const
                                    ).map(([val, label]) => {
                                        const active = (filters.type || '') === val;
                                        return (
                                            <button
                                                key={val || 'all'}
                                                type="button"
                                                role="tab"
                                                aria-selected={active}
                                                onClick={() => applyFilters({ type: val })}
                                                className={cn(
                                                    'pressable rounded-full px-3 py-1.5 text-xs font-semibold',
                                                    active
                                                        ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                                        : 'text-muted-foreground hover:text-foreground',
                                                )}
                                            >
                                                {label}
                                            </button>
                                        );
                                    })}
                                </div>

                                {/* Desktop inline wallet & category filters */}
                                <div className="hidden flex-1 items-center justify-end gap-2 sm:flex">
                                    <Select value={filters.account_id || 'all'} onValueChange={(v) => applyFilters({ account_id: v === 'all' ? '' : v })}>
                                        <SelectTrigger className="h-8 w-36 rounded-full text-xs" aria-label="Filter by wallet">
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
                                        <SelectTrigger className="h-8 w-40 rounded-full text-xs" aria-label="Filter by category">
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
                            </div>

                            {/* Collapsible mobile Wallet & Category drawer */}
                            <CollapsibleReveal open={filtersOpen} className="sm:hidden">
                                <div className="grid grid-cols-2 gap-2 pt-0.5">
                                    <Select value={filters.account_id || 'all'} onValueChange={(v) => applyFilters({ account_id: v === 'all' ? '' : v })}>
                                        <SelectTrigger className="h-9 rounded-xl text-xs" aria-label="Filter by wallet">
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
                                        <SelectTrigger className="h-9 rounded-xl text-xs" aria-label="Filter by category">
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
                            </CollapsibleReveal>
                        </CardHeader>

                        <CardContent>
                            {transactions.length === 0 ? (
                                <p className="text-muted-foreground py-10 text-center text-sm">
                                    {hasListFilters
                                        ? 'No activity matches your filters.'
                                        : `Nothing logged for ${formatMonthLabel(filters.month)} yet — try the Quick Log bar above!`}
                                </p>
                            ) : (
                                <div className="space-y-5">
                                    {groupedTransactions.map((group) => (
                                        <div key={group.date} className="space-y-1.5">
                                            <p className="eyebrow-mono text-muted-foreground/80 px-1">{formatDateGroupLabel(group.date)}</p>
                                            <ul className="divide-y divide-border/45">
                                                {group.items.map((tx) => {
                                                    const isIncome = tx.type === 'income';
                                                    const isTransfer = tx.type === 'transfer';
                                                    const metaDotColor = !isTransfer ? (tx.category?.color ?? tx.account?.color ?? null) : null;
                                                    const metaLabel = isTransfer
                                                        ? tx.account && tx.transfer_account
                                                            ? `${tx.account.name} → ${tx.transfer_account.name}`
                                                            : tx.account
                                                              ? `${tx.account.name} → Removed wallet`
                                                              : tx.transfer_account
                                                                ? `Removed wallet → ${tx.transfer_account.name}`
                                                                : 'Removed wallet'
                                                        : [
                                                              tx.account?.name ?? (hasWallets ? 'No wallet' : null),
                                                              tx.category?.name ?? null,
                                                          ]
                                                              .filter(Boolean)
                                                              .join(' · ');

                                                    return (
                                                        <li key={tx.id} className="group flex items-center gap-1 py-1 first:pt-0 last:pb-0">
                                                            {/* Tap row on mobile to open native Edit/Delete bottom sheet */}
                                                            <button
                                                                type="button"
                                                                onClick={() => openEditTransaction(tx)}
                                                                className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-1.5 py-2.5 text-left transition-[background-color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.99] active:bg-muted/60 sm:px-2 sm:hover:bg-muted/40"
                                                            >
                                                                <span
                                                                    className={cn(
                                                                        'flex size-9 shrink-0 items-center justify-center rounded-full',
                                                                        isTransfer
                                                                            ? 'bg-sky-500/12 text-sky-600 dark:text-sky-400'
                                                                            : isIncome
                                                                              ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                                                                              : 'bg-rose-500/12 text-rose-600 dark:text-rose-400',
                                                                    )}
                                                                    aria-hidden="true"
                                                                >
                                                                    {isTransfer ? (
                                                                        <ArrowLeftRight className="size-4" />
                                                                    ) : isIncome ? (
                                                                        <ArrowUpRight className="size-4" />
                                                                    ) : (
                                                                        <ArrowDownRight className="size-4" />
                                                                    )}
                                                                </span>

                                                                <div className="min-w-0 flex-1">
                                                                    <p className="truncate text-[14px] font-medium leading-snug">{tx.description}</p>
                                                                    {metaLabel && (
                                                                        <p className="text-muted-foreground mt-0.5 flex items-center gap-1.5 truncate text-xs">
                                                                            {metaDotColor && (
                                                                                <span
                                                                                    className="size-1.5 shrink-0 rounded-full"
                                                                                    style={{ backgroundColor: metaDotColor }}
                                                                                />
                                                                            )}
                                                                            <span className="truncate">{metaLabel}</span>
                                                                        </p>
                                                                    )}
                                                                    {tx.notes && (
                                                                        <p className="text-muted-foreground/80 mt-0.5 truncate text-[11px]">
                                                                            {tx.notes}
                                                                        </p>
                                                                    )}
                                                                </div>

                                                                <span
                                                                    className={cn(
                                                                        'tabular-num shrink-0 text-[14px] font-semibold',
                                                                        isTransfer
                                                                            ? 'text-sky-600 dark:text-sky-400'
                                                                            : isIncome
                                                                              ? 'text-emerald-600 dark:text-emerald-400'
                                                                              : 'text-foreground',
                                                                    )}
                                                                >
                                                                    {isTransfer ? '' : isIncome ? '+' : '−'}
                                                                    {formatMoney(tx.amount_cents)}
                                                                </span>
                                                            </button>

                                                            {/* Quick desktop-only actions; mobile uses tap-to-edit bottom sheet */}
                                                            <div className="hidden shrink-0 items-center gap-0.5 sm:flex">
                                                                <Button
                                                                    type="button"
                                                                    size="sm"
                                                                    variant="ghost"
                                                                    className="size-8 p-0"
                                                                    onClick={() => openEditTransaction(tx)}
                                                                    aria-label={`Edit ${tx.description}`}
                                                                >
                                                                    <Pencil className="size-3.5" />
                                                                </Button>
                                                                <Button
                                                                    type="button"
                                                                    size="sm"
                                                                    variant="ghost"
                                                                    className="size-8 p-0"
                                                                    onClick={() => handleDeleteTransaction(tx)}
                                                                    aria-label={`Delete ${tx.description}`}
                                                                >
                                                                    <Trash2 className="text-muted-foreground hover:text-destructive size-3.5" />
                                                                </Button>
                                                            </div>
                                                        </li>
                                                    );
                                                })}
                                            </ul>
                                        </div>
                                    ))}
                                </div>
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
                                    inputMode="decimal"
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

                        <DialogFooter className="sm:justify-between">
                            {editingCategory && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    className="text-destructive hover:bg-destructive/10 hover:text-destructive sm:mr-auto"
                                    onClick={() => {
                                        const target = editingCategory;
                                        setEditingCategory(null);
                                        handleDeleteCategory(target);
                                    }}
                                >
                                    <Trash2 className="mr-1.5 size-4" />
                                    Delete
                                </Button>
                            )}
                            <div className="flex flex-col-reverse gap-2 sm:flex-row">
                                <Button type="button" variant="ghost" onClick={() => setEditingCategory(null)}>
                                    Cancel
                                </Button>
                                <Button type="submit" disabled={editCategoryForm.processing}>
                                    Save Changes
                                </Button>
                            </div>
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
                                        {(accounts.length >= 2 || editingTransaction?.type === 'transfer') && (
                                            <SelectItem value="transfer">Transfer</SelectItem>
                                        )}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-tx-amount">Amount ({currencyCode})</Label>
                                <Input
                                    id="edit-tx-amount"
                                    type="number"
                                    inputMode="decimal"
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
                            accounts.length < 2 ? (
                                <p className="bg-muted/50 text-muted-foreground rounded-xl border px-3 py-2.5 text-xs">
                                    This transfer&apos;s original wallets were removed. Add a second wallet or change Type above to Spending / Money In to
                                    save edits.
                                </p>
                            ) : (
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
                            )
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

                        <DialogFooter className="sm:justify-between">
                            {editingTransaction && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    className="text-destructive hover:bg-destructive/10 hover:text-destructive sm:mr-auto"
                                    onClick={() => {
                                        const target = editingTransaction;
                                        setEditingTransaction(null);
                                        handleDeleteTransaction(target);
                                    }}
                                >
                                    <Trash2 className="mr-1.5 size-4" />
                                    Delete
                                </Button>
                            )}
                            <div className="flex flex-col-reverse gap-2 sm:flex-row">
                                <Button type="button" variant="ghost" onClick={() => setEditingTransaction(null)}>
                                    Cancel
                                </Button>
                                <Button type="submit" disabled={editTxForm.processing}>
                                    Save Changes
                                </Button>
                            </div>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Searchable All Categories Sheet / Dialog */}
            <Dialog
                open={allCategoriesOpen}
                onOpenChange={(open) => {
                    setAllCategoriesOpen(open);
                    if (!open) setCategorySearch('');
                }}
            >
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>All categories</DialogTitle>
                        <DialogDescription>
                            {selectedAccount
                                ? `Showing totals for ${selectedAccount.name} in ${formatMonthShort(filters.month)}.`
                                : `Showing active wallet totals for ${formatMonthShort(filters.month)}.`}
                        </DialogDescription>
                    </DialogHeader>

                    {(() => {
                        const allForTab = [...categories.filter((c) => c.type === breakdownTab)].sort((a, b) => {
                            if (breakdownTab === 'expense') {
                                const aHasBudget = a.monthly_budget_cents !== null ? 1 : 0;
                                const bHasBudget = b.monthly_budget_cents !== null ? 1 : 0;
                                if (aHasBudget !== bHasBudget) return bHasBudget - aHasBudget;
                            }
                            const diff = (b.month_total_cents ?? 0) - (a.month_total_cents ?? 0);
                            return diff !== 0 ? diff : a.name.localeCompare(b.name);
                        });
                        const query = categorySearch.trim().toLowerCase();
                        const filtered = query ? allForTab.filter((c) => c.name.toLowerCase().includes(query)) : allForTab;
                        const expenseCount = categories.filter((c) => c.type === 'expense').length;
                        const incomeCount = categories.filter((c) => c.type === 'income').length;

                        return (
                            <div className="space-y-3">
                                <div className="flex items-center gap-2">
                                    <div className="surface-track grid flex-1 grid-cols-2 gap-0.5 rounded-full p-0.5" role="tablist">
                                        <button
                                            type="button"
                                            role="tab"
                                            aria-selected={breakdownTab === 'expense'}
                                            onClick={() => {
                                                setBreakdownTab('expense');
                                                setCategorySearch('');
                                            }}
                                            className={cn(
                                                'pressable inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold',
                                                breakdownTab === 'expense'
                                                    ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                                    : 'text-muted-foreground hover:text-foreground',
                                            )}
                                        >
                                            <span>Spending</span>
                                            <span className="tabular-num opacity-70">{expenseCount}</span>
                                        </button>
                                        <button
                                            type="button"
                                            role="tab"
                                            aria-selected={breakdownTab === 'income'}
                                            onClick={() => {
                                                setBreakdownTab('income');
                                                setCategorySearch('');
                                            }}
                                            className={cn(
                                                'pressable inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold',
                                                breakdownTab === 'income'
                                                    ? 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                                                    : 'text-muted-foreground hover:text-foreground',
                                            )}
                                        >
                                            <span>Money in</span>
                                            <span className="tabular-num opacity-70">{incomeCount}</span>
                                        </button>
                                    </div>

                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="secondary"
                                        className="h-9 shrink-0 rounded-full px-3 text-xs"
                                        onClick={() => {
                                            setAllCategoriesOpen(false);
                                            setCategoryModalOpen(true);
                                        }}
                                    >
                                        <Plus className="mr-1 size-3.5" />
                                        Add
                                    </Button>
                                </div>

                                {allForTab.length > 8 && (
                                    <SearchInput
                                        value={categorySearch}
                                        onValueChange={setCategorySearch}
                                        placeholder={`Search ${breakdownTab === 'expense' ? 'spending' : 'money-in'} categories…`}
                                        containerClassName="h-9"
                                        aria-label="Search categories"
                                    />
                                )}

                                <div className="max-h-[54dvh] overflow-y-auto overscroll-contain pr-0.5">
                                    {filtered.length === 0 ? (
                                        <p className="text-muted-foreground py-8 text-center text-xs">No matching categories.</p>
                                    ) : (
                                        <ul className="surface-tile divide-y divide-border/45 rounded-2xl px-3.5">
                                            {filtered.map((cat) => {
                                                const amount = cat.month_total_cents ?? 0;
                                                const budget = cat.monthly_budget_cents;
                                                const pct = budget && budget > 0 ? Math.round((amount / budget) * 100) : null;
                                                const barColor =
                                                    pct !== null && pct > 100
                                                        ? 'var(--md-error)'
                                                        : pct !== null && pct >= warningPct
                                                          ? 'var(--c-warn)'
                                                          : 'var(--md-primary)';

                                                return (
                                                    <li key={cat.id} className="py-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setAllCategoriesOpen(false);
                                                                openEditCategory(cat);
                                                            }}
                                                            className="flex w-full flex-col gap-1.5 py-2 text-left transition-transform duration-150 ease-[var(--ease-out)] active:scale-[0.99]"
                                                        >
                                                            <div className="flex items-center justify-between gap-3">
                                                                <div className="flex min-w-0 items-center gap-2.5">
                                                                    <span
                                                                        className="size-2.5 shrink-0 rounded-full"
                                                                        style={{ backgroundColor: cat.color }}
                                                                    />
                                                                    <span className="truncate text-[14px] font-medium">{cat.name}</span>
                                                                    {pct !== null && (
                                                                        <span
                                                                            className="tabular-num shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold"
                                                                            style={{
                                                                                backgroundColor: `color-mix(in srgb, ${barColor} 16%, transparent)`,
                                                                                color: barColor,
                                                                            }}
                                                                        >
                                                                            {pct}%
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <span
                                                                    className={cn(
                                                                        'tabular-num shrink-0 text-[14px] font-bold',
                                                                        breakdownTab === 'income' && 'text-emerald-600 dark:text-emerald-400',
                                                                    )}
                                                                >
                                                                    {breakdownTab === 'income' ? '+' : '−'}
                                                                    {formatMoney(amount)}
                                                                    {budget ? (
                                                                        <span className="text-muted-foreground font-normal text-xs">
                                                                            {' '}
                                                                            / {formatMoney(budget)}
                                                                        </span>
                                                                    ) : null}
                                                                </span>
                                                            </div>

                                                            {pct !== null && (
                                                                <div className="surface-track h-1 w-full overflow-hidden rounded-full">
                                                                    <div
                                                                        className="h-full rounded-full"
                                                                        style={{
                                                                            width: `${Math.min(100, pct)}%`,
                                                                            backgroundColor: barColor,
                                                                        }}
                                                                    />
                                                                </div>
                                                            )}
                                                        </button>
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    )}
                                </div>
                            </div>
                        );
                    })()}
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
