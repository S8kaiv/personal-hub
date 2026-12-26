<?php

return [
    'support_email' => env('SUPPORT_EMAIL', env('MAIL_FROM_ADDRESS', 'hello@example.com')),

    'colors' => [
        '#6366f1',
        '#0ea5e9',
        '#10b981',
        '#f59e0b',
        '#ef4444',
        '#ec4899',
        '#8b5cf6',
        '#64748b',
    ],

    'xp' => [
        'level_base' => (int) env('HUB_XP_LEVEL_BASE', 50),
        'assignment' => (int) env('HUB_XP_ASSIGNMENT', 50),
        'task' => (int) env('HUB_XP_TASK', 20),
        'study_session' => (int) env('HUB_XP_STUDY_SESSION', 30),
        'exercise' => [
            'easy' => (int) env('HUB_XP_EXERCISE_EASY', 15),
            'medium' => (int) env('HUB_XP_EXERCISE_MEDIUM', 25),
            'hard' => (int) env('HUB_XP_EXERCISE_HARD', 40),
        ],
    ],

    'study_session' => [
        'min_minutes' => (int) env('HUB_STUDY_MIN_MINUTES', 15),
        'max_minutes' => (int) env('HUB_STUDY_MAX_MINUTES', 480),
        'default_minutes' => (int) env('HUB_STUDY_DEFAULT_MINUTES', 60),
        'break_minutes' => (int) env('HUB_STUDY_BREAK_MINUTES', 5),
        'suggestion_limit' => 3,
        'suggestion_duration_minutes' => 45,
        'duration_presets' => [25, 45, 60, 90, 120],
    ],

    'subjects' => [
        'min_weekly_target_minutes' => (int) env('HUB_SUBJECT_MIN_WEEKLY_MINUTES', 15),
        'max_weekly_target_minutes' => (int) env('HUB_SUBJECT_MAX_WEEKLY_MINUTES', 4200),
        'weekly_target_presets' => [60, 120, 180, 300, 480],
    ],

    'assignments' => [
        'min_estimated_minutes' => (int) env('HUB_ASSIGNMENT_MIN_EST_MINUTES', 15),
        'max_estimated_minutes' => (int) env('HUB_ASSIGNMENT_MAX_EST_MINUTES', 4800),
        'effort_presets' => [30, 60, 120, 180, 300],
        'due_soon_days' => (int) env('HUB_ASSIGNMENT_DUE_SOON_DAYS', 3),
    ],

    'habits' => [
        'consistency_days' => (int) env('HUB_HABIT_CONSISTENCY_DAYS', 30),
    ],

    'notes' => [
        'summary_max_length' => 300,
        'content_max_length' => 20000,
        'templates' => [
            [
                'id' => 'lecture',
                'label' => 'Class / Lecture',
                'content' => "# Main Topic\n- Key idea 1\n- Key idea 2\n\n# Important Terms\n- Key Term: Write the simple meaning here\n\n# Questions to Double-Check\n- What still feels unclear?",
            ],
            [
                'id' => 'definitions',
                'label' => 'Key Terms',
                'content' => "# Terms & Meanings\n- Term 1: Short explanation in your own words\n- Term 2: Short explanation in your own words\n- Term 3: Short explanation in your own words",
            ],
            [
                'id' => 'howto',
                'label' => 'Step-by-Step',
                'content' => "# Goal\nWhat am I trying to solve or remember?\n\n# Steps\n- Step 1: First action\n- Step 2: Next action\n\n# Watch Out For\n- Common mistake to avoid",
            ],
        ],
    ],

    'dashboard' => [
        'widget_limit' => (int) env('HUB_DASHBOARD_WIDGET_LIMIT', 5),
        'xp_feed_limit' => (int) env('HUB_DASHBOARD_XP_FEED_LIMIT', 8),
        'summary_days' => (int) env('HUB_DASHBOARD_SUMMARY_DAYS', 7),
    ],

    'finance' => [
        'default_currency' => env('HUB_DEFAULT_CURRENCY', 'PHP'),
        'budget_warning_pct' => (int) env('HUB_BUDGET_WARNING_PCT', 85),
        'max_amount' => 999_999_999.99,
        'live_exchange_rates' => (bool) env('HUB_LIVE_EXCHANGE_RATES', true),
        'exchange_rate_endpoint' => env('HUB_EXCHANGE_RATE_ENDPOINT', 'https://api.frankfurter.dev/v1/latest'),
        'exchange_rate_cache_minutes' => (int) env('HUB_EXCHANGE_RATE_CACHE_MINUTES', 360),
        'fallback_rates_usd' => [
            'USD' => 1.0,
            'PHP' => 58.0,
            'EUR' => 0.92,
            'GBP' => 0.79,
            'JPY' => 155.0,
            'SGD' => 1.35,
            'AUD' => 1.56,
            'CAD' => 1.42,
        ],
        'currencies' => [
            'PHP' => 'Philippine Peso (PHP)',
            'USD' => 'US Dollar (USD)',
            'EUR' => 'Euro (EUR)',
            'GBP' => 'British Pound (GBP)',
            'JPY' => 'Japanese Yen (JPY)',
            'SGD' => 'Singapore Dollar (SGD)',
            'AUD' => 'Australian Dollar (AUD)',
            'CAD' => 'Canadian Dollar (CAD)',
        ],
        'account_templates' => [
            ['name' => 'Cash', 'kind' => 'cash', 'color' => '#10b981'],
            ['name' => 'GCash', 'kind' => 'ewallet', 'color' => '#0ea5e9'],
            ['name' => 'Maya', 'kind' => 'ewallet', 'color' => '#8b5cf6'],
            ['name' => 'BPI', 'kind' => 'bank', 'color' => '#ef4444'],
            ['name' => 'BDO', 'kind' => 'bank', 'color' => '#6366f1'],
            ['name' => 'UnionBank', 'kind' => 'bank', 'color' => '#f59e0b'],
        ],
        'starter_accounts' => [
            ['name' => 'Cash', 'kind' => 'cash', 'color' => '#10b981'],
            ['name' => 'GCash', 'kind' => 'ewallet', 'color' => '#0ea5e9'],
            ['name' => 'BPI', 'kind' => 'bank', 'color' => '#ef4444'],
        ],
        'starter_categories' => [
            ['name' => 'Food & Drinks', 'type' => 'expense', 'color' => '#f59e0b'],
            ['name' => 'Transport', 'type' => 'expense', 'color' => '#0ea5e9'],
            ['name' => 'Bills & Subscriptions', 'type' => 'expense', 'color' => '#ef4444'],
            ['name' => 'School & Supplies', 'type' => 'expense', 'color' => '#6366f1'],
            ['name' => 'Allowance / Salary', 'type' => 'income', 'color' => '#10b981'],
        ],
        'category_keywords' => [
            'food' => ['jollibee', 'mcdo', 'mcdonalds', 'starbucks', 'coffee', 'lunch', 'dinner', 'breakfast', 'merienda', 'milk tea', 'milktea', 'foodpanda', 'grocery', 'groceries', 'snack', 'restaurant', 'cafe', 'food', 'drinks', 'kfc', 'chowking', 'mang inasal'],
            'transport' => ['grab', 'angkas', 'moveit', 'joyride', 'jeep', 'bus', 'mrt', 'lrt', 'trike', 'tricycle', 'taxi', 'fare', 'gas', 'fuel', 'parking', 'toll', 'commute', 'transport'],
            'bills' => ['meralco', 'maynilad', 'manila water', 'pldt', 'globe', 'smart', 'converge', 'wifi', 'internet', 'spotify', 'netflix', 'youtube', 'icloud', 'rent', 'dorm', 'load', 'electricity', 'water', 'bill', 'subscription'],
            'school' => ['tuition', 'book', 'books', 'notebook', 'printing', 'print', 'photocopy', 'school', 'uniform', 'supplies', 'course'],
            'allowance' => ['allowance', 'baon', 'salary', 'sweldo', 'payday', 'payroll', 'freelance', 'client', 'bonus', 'stipend', 'scholarship', 'refund', 'cashback', 'received', 'credited'],
        ],
    ],

    'exercises' => [
        'default_batch_size' => 3,
        'max_batch_size' => 10,
        'weak_area_threshold_pct' => 70,
        'difficulty_thresholds' => [
            'medium' => 60,
            'hard' => 85,
        ],
        'self_ratings' => [
            'needs_review' => 40,
            'good' => 75,
            'mastered' => 100,
        ],
    ],
];
