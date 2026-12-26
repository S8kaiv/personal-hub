import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { type FinanceAccount, type FinanceCategory, type FinanceType } from '@/types';
import { useForm } from '@inertiajs/react';
import { ArrowDownRight, ArrowLeftRight, ArrowUp, ArrowUpRight, Zap } from 'lucide-react';
import { type FormEventHandler, useMemo } from 'react';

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

interface QuickLogCardProps {
    accounts: FinanceAccount[];
    categories: FinanceCategory[];
}

export function QuickLogCard({ accounts, categories }: QuickLogCardProps) {
    const quickForm = useForm({
        entry: '',
        finance_account_id: '',
    });

    const primaryWalletSlug = accounts[0]?.name.toLowerCase();
    const secondaryWalletSlug = accounts[1]?.name.toLowerCase();
    const quickExamples = useMemo(
        () =>
            primaryWalletSlug && secondaryWalletSlug
                ? [`Jollibee 185 ${primaryWalletSlug}`, `Allowance 5k ${secondaryWalletSlug}`, `Transfer 1000 ${primaryWalletSlug} to ${secondaryWalletSlug}`]
                : primaryWalletSlug
                  ? [`Jollibee 185 ${primaryWalletSlug}`, `Allowance 5k ${primaryWalletSlug}`]
                  : ['Jollibee 185', 'Allowance 5k'],
        [primaryWalletSlug, secondaryWalletSlug],
    );

    const incomeCatWords = useMemo(
        () =>
            categories
                .filter((c) => c.type === 'income')
                .flatMap((c) => c.name.toLowerCase().split(/[^a-z0-9]+/))
                .filter((w) => w.length >= 3),
        [categories],
    );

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

    const detectedType = previewQuickLogType(quickForm.data.entry, incomeCatWords);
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

                {detectedType && (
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
                )}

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
    );
}
