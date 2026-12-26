import { LucideIcon } from 'lucide-react';

export interface Auth {
    user: User;
}

export interface BreadcrumbItem {
    title: string;
    href: string;
}

export interface NavGroup {
    title: string;
    items: NavItem[];
}

export interface NavItem {
    title: string;
    url: string;
    icon?: LucideIcon | null;
    isActive?: boolean;
}

export interface FlashData {
    success: string | null;
    error: string | null;
    xp: { awarded: boolean; xp: number; leveled_up: boolean; level: number } | null;
}

export interface HubConfig {
    colors: string[];
    xp: {
        level_base: number;
        assignment: number;
        task: number;
        study_session: number;
        exercise: Record<'easy' | 'medium' | 'hard', number>;
    };
    study_session: {
        min_minutes: number;
        max_minutes: number;
        default_minutes: number;
        break_minutes: number;
        suggestion_limit: number;
        suggestion_duration_minutes: number;
        duration_presets: number[];
    };
    subjects: {
        min_weekly_target_minutes: number;
        max_weekly_target_minutes: number;
        weekly_target_presets: number[];
    };
    assignments: {
        min_estimated_minutes: number;
        max_estimated_minutes: number;
        effort_presets: number[];
        due_soon_days: number;
    };
    habits: {
        consistency_days: number;
    };
    notes: {
        summary_max_length: number;
        content_max_length: number;
        templates: { id: string; label: string; content: string }[];
    };
    dashboard: {
        widget_limit: number;
        xp_feed_limit: number;
        summary_days: number;
    };
    finance: {
        default_currency: string;
        budget_warning_pct: number;
        max_amount: number;
        currencies: Record<string, string>;
        account_templates: { name: string; kind: 'bank' | 'ewallet' | 'cash'; color: string }[];
    };
    exercises: {
        default_batch_size: number;
        max_batch_size: number;
        weak_area_threshold_pct: number;
        difficulty_thresholds: {
            medium: number;
            hard: number;
        };
        self_ratings: Record<'needs_review' | 'good' | 'mastered', number>;
    };
}

export interface NotificationItem {
    id: string;
    kind: string;
    title: string;
    body: string;
    url: string;
    read_at: string | null;
    created_at: string | null;
}

export interface NotificationsPayload {
    unread_count: number;
    items: NotificationItem[];
}

export interface SharedData {
    name: string;
    quote: { message: string; author: string };
    auth: Auth;
    hub: HubConfig;
    flash: FlashData;
    notifications?: NotificationsPayload | null;
    [key: string]: unknown;
}

export interface User {
    id: number;
    name: string;
    email: string;
    currency_code?: string;
    timezone?: string | null;
    daily_digest_enabled?: boolean;
    avatar?: string;
    email_verified_at: string | null;
    created_at?: string;
    updated_at?: string;
    total_xp?: number;
    current_level?: number;
    current_streak?: number;
    longest_streak?: number;
    [key: string]: unknown; // This allows for additional properties...
}

export interface Subject {
    id: number;
    name: string;
    color: string;
    weekly_target_minutes: number | null;
    is_archived: boolean;
    created_at: string;
    open_assignments_count: number;
    overdue_assignments_count: number;
    open_tasks_count: number;
    overdue_tasks_count: number;
    notes_count: number;
    planned_sessions_count: number;
    weekly_study_minutes: number;
    exercise_avg_score: number | null;
    attempted_exercises_count: number;
    needs_attention: boolean;
}

export interface XpLogItem {
    id: number;
    source_type: string;
    xp_amount: number;
    description: string;
    created_at: string;
}

export interface GamificationProgress {
    total_xp: number;
    level: number;
    current_level_xp: number;
    next_level_xp: number;
    xp_into_level: number;
    xp_needed_for_next: number;
    progress_pct: number;
    current_streak: number;
    longest_streak: number;
}

export * from './productivity';
