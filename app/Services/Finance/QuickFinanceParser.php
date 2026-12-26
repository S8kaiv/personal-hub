<?php

namespace App\Services\Finance;

use App\Enums\FinanceType;
use App\Models\FinanceAccount;
use App\Models\FinanceCategory;
use App\Models\FinanceTransaction;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class QuickFinanceParser
{
    /** @var list<string> */
    private const INCOME_KEYWORDS = [
        'received', 'credited', 'deposit', 'deposited', 'salary', 'sweldo', 'allowance',
        'baon', 'payday', 'payroll', 'freelance', 'bonus', 'stipend', 'scholarship',
        'refund', 'cashback', 'income',
    ];

    /** @var list<string> */
    private const TRANSFER_FUZZY_VERBS = [
        'transfer', 'transferred', 'withdraw', 'withdrew',
    ];

    /** @var list<string> */
    private const PREFIX_STOP_WORDS = [
        'the', 'and', 'for', 'from', 'into', 'via', 'with', 'using', 'paid', 'payment',
        'sent', 'received', 'credited', 'deposit', 'deposited', 'transfer', 'transferred',
        'move', 'moved', 'withdraw', 'withdrew', 'cash', 'bank', 'wallet', 'account',
        'php', 'usd', 'eur', 'gbp', 'ref', 'reference', 'allowance', 'salary', 'sweldo',
        'food', 'lunch', 'dinner', 'breakfast', 'coffee', 'grab', 'bill', 'bills',
    ];

    /**
     * Parse one or multiple entries from a single Quick Log submission
     * (e.g. "transfer 400 gcash to maya and 300 gcash to mari", "jollibee 185 gcash, grab 120 cash").
     * Splits only when every piece contains an amount so phrases like "Food and drinks 185 gcash" stay intact.
     *
     * @return array{
     *     error?: string,
     *     items?: list<array{
     *         type: string,
     *         amount_cents: int,
     *         finance_account_id: int|null,
     *         transfer_account_id: int|null,
     *         finance_category_id: int|null,
     *         description: string,
     *         occurred_on: string,
     *         notes: string|null
     *     }>
     * }
     */
    public function parseMany(User $user, string $rawInput, ?int $defaultAccountId = null): array
    {
        $chunks = $this->splitChunks($rawInput);
        $items = [];
        $carryTransferVerb = false;
        $carryFromAccountId = $defaultAccountId;

        foreach ($chunks as $index => $chunk) {
            $candidate = $chunk;

            if ($index === 0 && $this->hasTransferVerb($chunk)) {
                $carryTransferVerb = true;
            } elseif ($carryTransferVerb && preg_match('/\b(?:to|into)\b|->|→/i', $chunk) === 1 && ! $this->hasTransferVerb($chunk)) {
                $candidate = "transfer {$chunk}";
            }

            $parsed = $this->parse($user, $candidate, $carryFromAccountId);

            if ($parsed === null) {
                return [
                    'error' => 'Include an amount — e.g. "Jollibee 185 gcash", "Allowance 5k bpi", or paste a bank/GCash SMS.',
                ];
            }

            if (isset($parsed['error'])) {
                return ['error' => $parsed['error']];
            }

            if ($parsed['type'] === FinanceType::Transfer->value && $parsed['finance_account_id'] !== null) {
                $carryFromAccountId = $parsed['finance_account_id'];
            }

            $items[] = $parsed;
        }

        return ['items' => $items];
    }

    /**
     * @return list<string>
     */
    private function splitChunks(string $rawInput): array
    {
        $normalized = trim(preg_replace('/[ \t]+/', ' ', $rawInput) ?? $rawInput);
        if ($normalized === '') {
            return [''];
        }

        // Split on newlines, semicolons, non-thousands commas, or "and" / "&" only if every segment contains an amount
        $parts = preg_split('/\R+|\s*;\s*|\s*,(?!\d{3}(?:\b|\.|,))\s*|\s+\band\b\s+|\s+&\s+/i', $normalized) ?: [$normalized];
        $parts = array_values(array_filter(array_map('trim', $parts), fn (string $part) => $part !== ''));

        if (count($parts) > 1) {
            $allHaveAmounts = true;
            foreach ($parts as $part) {
                if ($this->extractAmount($part) === null) {
                    $allHaveAmounts = false;
                    break;
                }
            }

            if ($allHaveAmounts) {
                return $parts;
            }
        }

        return [$normalized];
    }

    /**
     * Parse everyday shorthand (e.g. "Jollibee 185 gcash", "Transfer 300 gcash to mari")
     * or pasted Philippine/bank SMS alerts into structured transaction fields without external LLM calls.
     *
     * @return array{
     *     error?: string,
     *     type?: string,
     *     amount_cents?: int,
     *     finance_account_id?: int|null,
     *     transfer_account_id?: int|null,
     *     finance_category_id?: int|null,
     *     description?: string,
     *     occurred_on?: string,
     *     notes?: string|null
     * }|null
     */
    public function parse(User $user, string $rawInput, ?int $defaultAccountId = null): ?array
    {
        $text = trim(preg_replace('/\s+/', ' ', $rawInput) ?? $rawInput);
        if ($text === '') {
            return null;
        }

        $extractedAmount = $this->extractAmount($text);
        if ($extractedAmount === null) {
            return null;
        }

        [$amountCents, $matchedAmountToken] = $extractedAmount;

        $accounts = $user->financeAccounts()->get(['id', 'name']);
        $hits = $this->matchAccountHits($text, $accounts);
        $defaultAccount = $defaultAccountId !== null ? $accounts->firstWhere('id', $defaultAccountId) : null;

        $hasExplicitTransferVerb = $this->hasTransferVerb($text);
        $hasTransferCue = $hasExplicitTransferVerb
            || (count($hits) >= 2 && preg_match('/\b(?:to|into)\b|->|→/i', $text) === 1);

        $financeAccountId = null;
        $transferAccountId = null;
        $transferPair = null;

        if ($hasTransferCue) {
            $transferPair = $this->resolveTransferPair($text, $hits, $defaultAccount);

            if ($transferPair !== null) {
                $type = FinanceType::Transfer;
                [$fromAccount, $toAccount] = $transferPair;
                $financeAccountId = $fromAccount->id;
                $transferAccountId = $toAccount->id;
            } elseif ($hasExplicitTransferVerb) {
                $sample = $accounts->count() >= 2
                    ? "e.g. \"Transfer 300 {$accounts[0]->name} to {$accounts[1]->name}\""
                    : 'add at least 2 wallets first';

                return [
                    'error' => "Could not match both wallets for this transfer — include both wallet names ({$sample}) or use the Transfer button.",
                ];
            } else {
                $type = FinanceType::Expense;
                $financeAccountId = $hits[0]['account']->id ?? $defaultAccountId;
            }
        } else {
            $isIncome = preg_match('/^\s*\+/', $text) === 1
                || $this->matchesKeywordList($text, self::INCOME_KEYWORDS)
                || ($this->matchCategoryId($user, $text, FinanceType::Income) !== null
                    && $this->matchCategoryId($user, $text, FinanceType::Expense) === null);

            $type = $isIncome ? FinanceType::Income : FinanceType::Expense;
            $financeAccountId = $hits[0]['account']->id
                ?? $defaultAccountId
                ?? ($accounts->count() === 1 ? $accounts->first()->id : null);
        }

        $categoryId = $type === FinanceType::Transfer
            ? null
            : $this->matchCategoryId($user, $text, $type);

        $description = $this->buildDescription($text, $matchedAmountToken, $hits, $transferPair, $type);
        $notes = mb_strlen($text) > 65 ? Str::limit($text, 950) : null;

        return [
            'type' => $type->value,
            'amount_cents' => $amountCents,
            'finance_account_id' => $financeAccountId,
            'transfer_account_id' => $transferAccountId,
            'finance_category_id' => $categoryId,
            'description' => Str::limit($description, 160, ''),
            'occurred_on' => $user->localNow()->toDateString(),
            'notes' => $notes,
        ];
    }

    /**
     * @return array{0: int, 1: string}|null
     */
    private function extractAmount(string $text): ?array
    {
        $max = (float) config('hub.finance.max_amount');

        if (preg_match('/(?:PHP|Php|₱|USD|\$|EUR|€|\bP)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/iu', $text, $match) === 1) {
            $numeric = (float) str_replace(',', '', $match[1]);
            if ($numeric > 0 && $numeric <= $max) {
                return [FinanceTransaction::toCents($numeric), $match[0]];
            }
        }

        if (preg_match_all('/(?<![A-Za-z0-9.])([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*([kK])?(?![A-Za-z0-9.])/', $text, $matches, PREG_SET_ORDER) > 0) {
            foreach ($matches as $candidate) {
                $rawNum = str_replace(',', '', $candidate[1]);
                $hasK = isset($candidate[2]) && $candidate[2] !== '';
                $value = (float) $rawNum * ($hasK ? 1000 : 1);

                // Skip plain 4-digit years when another number is available
                if (! $hasK && count($matches) > 1 && ctype_digit($rawNum) && (int) $rawNum >= 2020 && (int) $rawNum <= 2035) {
                    continue;
                }

                if ($value > 0 && $value <= $max) {
                    return [FinanceTransaction::toCents($value), $candidate[0]];
                }
            }
        }

        return null;
    }

    /**
     * Match exact wallet names first, then unambiguous 3+ letter prefixes (e.g. "mari" -> "Maribank").
     *
     * @param  Collection<int, FinanceAccount>  $accounts
     * @return list<array{pos: int, end: int, token: string, account: FinanceAccount}>
     */
    private function matchAccountHits(string $text, Collection $accounts): array
    {
        $hits = [];
        $matchedIds = [];
        $claimedRanges = [];

        // Pass 1: exact wallet name match
        foreach ($accounts->sortByDesc(fn (FinanceAccount $a) => mb_strlen($a->name)) as $account) {
            $pattern = '/(?<![A-Za-z0-9])'.preg_quote($account->name, '/').'(?![A-Za-z0-9])/i';
            if (preg_match($pattern, $text, $match, PREG_OFFSET_CAPTURE) === 1) {
                $pos = (int) $match[0][1];
                $end = $pos + strlen($match[0][0]);
                $hits[] = ['pos' => $pos, 'end' => $end, 'token' => $match[0][0], 'account' => $account];
                $matchedIds[] = $account->id;
                $claimedRanges[] = [$pos, $end];
            }
        }

        // Pass 2: unambiguous 3+ char prefix match against remaining accounts
        $remainingAccounts = $accounts->reject(fn (FinanceAccount $a) => in_array($a->id, $matchedIds, true));
        if ($remainingAccounts->isNotEmpty() && preg_match_all('/\b([A-Za-z]{3,})\b/', $text, $wordMatches, PREG_OFFSET_CAPTURE) > 0) {
            foreach ($wordMatches[1] as [$word, $rawPos]) {
                $pos = (int) $rawPos;
                $end = $pos + strlen($word);
                $lowerWord = mb_strtolower($word);

                if (in_array($lowerWord, self::PREFIX_STOP_WORDS, true)) {
                    continue;
                }

                $overlaps = false;
                foreach ($claimedRanges as [$start, $stop]) {
                    if ($pos < $stop && $end > $start) {
                        $overlaps = true;
                        break;
                    }
                }
                if ($overlaps) {
                    continue;
                }

                $prefixMatches = $remainingAccounts->filter(function (FinanceAccount $account) use ($lowerWord): bool {
                    $nameLower = mb_strtolower($account->name);
                    if (str_starts_with($nameLower, $lowerWord)) {
                        return true;
                    }

                    foreach (preg_split('/\s+/', $nameLower) ?: [] as $part) {
                        if ($part !== '' && str_starts_with($part, $lowerWord)) {
                            return true;
                        }
                    }

                    return false;
                })->values();

                if ($prefixMatches->count() === 1) {
                    /** @var FinanceAccount $account */
                    $account = $prefixMatches->first();
                    $hits[] = ['pos' => $pos, 'end' => $end, 'token' => $word, 'account' => $account];
                    $matchedIds[] = $account->id;
                    $claimedRanges[] = [$pos, $end];
                    $remainingAccounts = $remainingAccounts->reject(fn (FinanceAccount $a) => $a->id === $account->id);
                }
            }
        }

        usort($hits, fn (array $a, array $b) => $a['pos'] <=> $b['pos']);

        return $hits;
    }

    /**
     * Resolve [fromAccount, toAccount] respecting explicit "to <dest>" / "from <src>" cues
     * so "Transfer to mari 300 gcash" and "Transfer 300 gcash to mari" both map GCash -> Maribank.
     *
     * @param  list<array{pos: int, end: int, token: string, account: FinanceAccount}>  $hits
     * @return array{0: FinanceAccount, 1: FinanceAccount}|null
     */
    private function resolveTransferPair(string $text, array $hits, ?FinanceAccount $defaultAccount): ?array
    {
        $roleOf = static function (array $hit) use ($text): ?string {
            $before = substr($text, max(0, $hit['pos'] - 16), min(16, $hit['pos']));
            if (preg_match('/(?:\b(?:to|into)\s+|->\s*|→\s*)$/i', $before) === 1) {
                return 'to';
            }
            if (preg_match('/\bfrom\s+$/i', $before) === 1) {
                return 'from';
            }

            return null;
        };

        if (count($hits) >= 2) {
            $fromAccount = null;
            $toAccount = null;

            foreach ($hits as $hit) {
                $role = $roleOf($hit);
                if ($role === 'to' && $toAccount === null) {
                    $toAccount = $hit['account'];
                } elseif ($role === 'from' && $fromAccount === null) {
                    $fromAccount = $hit['account'];
                }
            }

            foreach ($hits as $hit) {
                $account = $hit['account'];
                if ($fromAccount === null && ($toAccount === null || $account->id !== $toAccount->id)) {
                    $fromAccount = $account;
                } elseif ($toAccount === null && ($fromAccount === null || $account->id !== $fromAccount->id)) {
                    $toAccount = $account;
                }
            }

            if ($fromAccount !== null && $toAccount !== null && $fromAccount->id !== $toAccount->id) {
                return [$fromAccount, $toAccount];
            }
        }

        if (count($hits) === 1 && $defaultAccount !== null && $hits[0]['account']->id !== $defaultAccount->id) {
            return $roleOf($hits[0]) === 'to'
                ? [$defaultAccount, $hits[0]['account']]
                : [$hits[0]['account'], $defaultAccount];
        }

        return null;
    }

    private function matchCategoryId(User $user, string $text, FinanceType $type): ?int
    {
        $categories = $user->financeCategories()
            ->where('type', $type->value)
            ->get(['id', 'name']);

        if ($categories->isEmpty()) {
            return null;
        }

        $lowerText = mb_strtolower($text);

        // Pass 1: exact full category name match
        /** @var FinanceCategory $category */
        foreach ($categories as $category) {
            $catLower = mb_strtolower($category->name);
            if (str_contains($lowerText, $catLower)) {
                return $category->id;
            }
        }

        // Pass 2: meaningful word match from the user's own category names (e.g. "freelance 5k maya" -> "Freelance Web Dev")
        $wordStopList = ['and', 'the', 'for', 'with', 'from', 'money', 'other', 'misc', 'general', 'personal'];
        $bestMatchId = null;
        $bestMatchScore = 0;
        $isTie = false;

        foreach ($categories as $category) {
            $words = preg_split('/[^a-z0-9]+/i', mb_strtolower($category->name)) ?: [];
            $score = 0;

            foreach ($words as $word) {
                if (mb_strlen($word) < 3 || in_array($word, $wordStopList, true)) {
                    continue;
                }
                $pattern = '/(?<![A-Za-z0-9])'.preg_quote($word, '/').'(?![A-Za-z0-9])/i';
                if (preg_match($pattern, $lowerText) === 1) {
                    $score += mb_strlen($word);
                }
            }

            if ($score > $bestMatchScore) {
                $bestMatchScore = $score;
                $bestMatchId = $category->id;
                $isTie = false;
            } elseif ($score > 0 && $score === $bestMatchScore) {
                $isTie = true;
            }
        }

        if ($bestMatchId !== null && ! $isTie) {
            return $bestMatchId;
        }

        // Pass 3: built-in keyword groups (e.g. "jollibee" -> Food, "grab" -> Transport)
        $keywordGroups = config('hub.finance.category_keywords', []);
        foreach ($keywordGroups as $groupKey => $keywords) {
            foreach ($keywords as $keyword) {
                $pattern = '/(?<![A-Za-z0-9])'.preg_quote(mb_strtolower((string) $keyword), '/').'(?![A-Za-z0-9])/i';
                if (preg_match($pattern, $lowerText) === 1) {
                    $matchedCategory = $categories->first(
                        fn (FinanceCategory $c) => str_contains(mb_strtolower($c->name), mb_strtolower((string) $groupKey))
                    );

                    if ($matchedCategory !== null) {
                        return $matchedCategory->id;
                    }
                }
            }
        }

        // Pass 4: 1-edit typo fallback for 6+ char category words and built-in keywords (e.g. "allowane" -> Allowance)
        $inputWords = $this->extractWords($lowerText);
        foreach ($categories as $category) {
            $catWords = preg_split('/[^a-z0-9]+/i', mb_strtolower($category->name)) ?: [];
            foreach ($catWords as $catWord) {
                if (strlen($catWord) < 6 || in_array($catWord, $wordStopList, true)) {
                    continue;
                }
                foreach ($inputWords as $inputWord) {
                    if ($this->isCloseTypo($inputWord, $catWord)) {
                        return $category->id;
                    }
                }
            }
        }

        foreach ($keywordGroups as $groupKey => $keywords) {
            foreach ($keywords as $keyword) {
                $kw = mb_strtolower((string) $keyword);
                if (strlen($kw) < 6 || str_contains($kw, ' ')) {
                    continue;
                }
                foreach ($inputWords as $inputWord) {
                    if ($this->isCloseTypo($inputWord, $kw)) {
                        $matchedCategory = $categories->first(
                            fn (FinanceCategory $c) => str_contains(mb_strtolower($c->name), mb_strtolower((string) $groupKey))
                        );
                        if ($matchedCategory !== null) {
                            return $matchedCategory->id;
                        }
                    }
                }
            }
        }

        return null;
    }

    private function hasTransferVerb(string $text): bool
    {
        if (preg_match('/\b(transfer|transferred|cash\s*in|cash-in|move|moved|withdraw|withdrew|top\s*up|top-up)\b/i', $text) === 1) {
            return true;
        }

        return $this->matchesKeywordList($text, self::TRANSFER_FUZZY_VERBS);
    }

    /**
     * @param  list<string>  $keywords
     */
    private function matchesKeywordList(string $text, array $keywords): bool
    {
        $words = $this->extractWords(mb_strtolower($text));

        foreach ($words as $word) {
            foreach ($keywords as $keyword) {
                if ($word === $keyword || $this->isCloseTypo($word, $keyword)) {
                    return true;
                }
            }
        }

        return false;
    }

    /**
     * @return list<string>
     */
    private function extractWords(string $lowerText): array
    {
        if (preg_match_all('/\b([a-z]{3,})\b/', $lowerText, $matches) > 0) {
            return $matches[1];
        }

        return [];
    }

    /**
     * Conservative 1-edit Damerau-Levenshtein typo check (omission, insertion, substitution,
     * or single adjacent transposition) restricted to 6+ char targets sharing the first letter.
     */
    private function isCloseTypo(string $word, string $target): bool
    {
        $tLen = strlen($target);
        $wLen = strlen($word);

        if ($tLen < 6 || $wLen < 5 || abs($wLen - $tLen) > 1 || $word[0] !== $target[0]) {
            return false;
        }

        if (levenshtein($word, $target) <= 1) {
            return true;
        }

        // Single adjacent character transposition (e.g. "recieved" <-> "received", "trasnfer" <-> "transfer")
        if ($wLen === $tLen) {
            $diffs = [];
            for ($i = 0; $i < $wLen; $i++) {
                if ($word[$i] !== $target[$i]) {
                    $diffs[] = $i;
                    if (count($diffs) > 2) {
                        return false;
                    }
                }
            }

            if (count($diffs) === 2 && $diffs[1] === $diffs[0] + 1) {
                return $word[$diffs[0]] === $target[$diffs[1]] && $word[$diffs[1]] === $target[$diffs[0]];
            }
        }

        return false;
    }

    /**
     * @param  list<array{pos: int, end: int, token: string, account: FinanceAccount}>  $hits
     * @param  array{0: FinanceAccount, 1: FinanceAccount}|null  $transferPair
     */
    private function buildDescription(
        string $text,
        string $amountToken,
        array $hits,
        ?array $transferPair,
        FinanceType $type,
    ): string {
        if ($type === FinanceType::Transfer && $transferPair !== null) {
            return "Transfer: {$transferPair[0]->name} → {$transferPair[1]->name}";
        }

        // Extract clean merchant/sender from pasted bank or e-wallet SMS notifications
        if (preg_match('/\b(?:paid|payment|sent|purchase|spent)\b.+?\b(?:to|at)\s+([A-Za-z0-9 &\'.\-]{2,45}?)(?:\s+(?:via|using|on|with|ref|reference)\b|[.,;]|$)/i', $text, $merchant) === 1) {
            return Str::ucfirst(trim($merchant[1]));
        }

        if (preg_match('/\b(?:received|credited)\b.+?\bfrom\s+([A-Za-z0-9 &\'.\-]{2,45}?)(?:\s+(?:via|on|into|ref|reference)\b|[.,;]|$)/i', $text, $sender) === 1) {
            return Str::ucfirst(trim($sender[1]));
        }

        $cleaned = str_ireplace($amountToken, ' ', $text);
        foreach ($hits as $hit) {
            $cleaned = preg_replace('/(?<![A-Za-z0-9])'.preg_quote($hit['token'], '/').'(?![A-Za-z0-9])/i', ' ', $cleaned) ?? $cleaned;
        }

        $cleaned = preg_replace('/\b(?:via|using|from|into|on|in)\s*$/i', '', trim($cleaned)) ?? $cleaned;
        $cleaned = trim(preg_replace('/\s+/', ' ', $cleaned) ?? $cleaned, " \t\n\r\0\x0B.,:-+");

        if ($cleaned !== '') {
            return Str::ucfirst($cleaned);
        }

        return $type === FinanceType::Income ? 'Quick Income' : 'Quick Expense';
    }
}
