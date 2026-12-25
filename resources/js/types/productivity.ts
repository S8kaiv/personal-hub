export type Priority = 'low' | 'medium' | 'high' | 'urgent';

export type WorkStatus = 'todo' | 'in_progress' | 'completed';

export type TaskRecurrence = 'none' | 'daily' | 'weekly' | 'monthly';

export type StudySessionStatus = 'planned' | 'completed' | 'skipped';

export type FinanceType = 'income' | 'expense' | 'transfer';

export type FinanceAccountKind = 'bank' | 'ewallet' | 'cash';

export type ExerciseDifficulty = 'easy' | 'medium' | 'hard';

export type ExerciseStatus = 'pending' | 'attempted';

export type ExerciseSelfRating = 'needs_review' | 'good' | 'mastered';

export type TaskViewTab = 'today' | 'habits' | 'inbox' | 'completed';

export interface SubjectSummary {
    id: number;
    name: string;
    color: string;
}

export interface AssignmentSubtask {
    id: number;
    assignment_id: number | null;
    subject_id: number | null;
    title: string;
    status: WorkStatus;
    priority: Priority;
    due_date: string | null;
    recurrence: TaskRecurrence;
}

export interface Assignment {
    id: number;
    user_id: number;
    subject_id: number | null;
    title: string;
    description: string | null;
    due_at: string | null;
    estimated_minutes: number | null;
    priority: Priority;
    status: WorkStatus;
    completed_at: string | null;
    created_at?: string;
    updated_at?: string;
    subject?: SubjectSummary | null;
    tasks?: AssignmentSubtask[];
    tasks_total_count?: number;
    tasks_completed_count?: number;
    planned_study_minutes?: number;
    completed_study_minutes?: number;
}

export interface Task {
    id: number;
    user_id: number;
    subject_id: number | null;
    assignment_id?: number | null;
    title: string;
    description: string | null;
    due_date: string | null;
    priority: Priority;
    status: WorkStatus;
    recurrence: TaskRecurrence;
    recurrence_spawned: boolean;
    completed_at: string | null;
    created_at?: string;
    updated_at?: string;
    subject?: SubjectSummary | null;
    assignment?: { id: number; title: string } | null;
    habit_consistency?: {
        completions: number;
        expected: number;
        pct: number;
    } | null;
}

export interface TaskViewFilters {
    view: TaskViewTab;
    subject_id: string;
    search: string;
}

export interface TaskViewCounts {
    today: number;
    habits: number;
    inbox: number;
    completed: number;
}

export interface WorkFilters {
    status: string;
    priority: string;
    subject_id: string;
    search: string;
}

export interface Note {
    id: number;
    user_id: number;
    subject_id: number | null;
    title: string;
    summary: string | null;
    content: string;
    is_pinned: boolean;
    created_at?: string;
    updated_at?: string;
    subject?: SubjectSummary | null;
}

export interface NoteFilters {
    subject_id: string;
    pinned: string;
    search: string;
}

export interface StudySession {
    id: number;
    user_id: number;
    subject_id: number | null;
    assignment_id?: number | null;
    title: string;
    scheduled_at: string;
    duration_minutes: number;
    actual_minutes?: number | null;
    status: StudySessionStatus;
    notes: string | null;
    completed_at: string | null;
    created_at?: string;
    updated_at?: string;
    subject?: SubjectSummary | null;
    assignment?: { id: number; title: string } | null;
}

export interface StudySuggestion {
    key: string;
    kind: 'assignment' | 'weak_area' | 'weekly_goal';
    title: string;
    reason: string;
    duration_minutes: number;
    subject_id: number | null;
    subject_name: string | null;
    subject_color: string | null;
    assignment_id: number | null;
}

export interface StudySessionFilters {
    status: string;
    subject_id: string;
    search: string;
}

export interface FinanceAccount {
    id: number;
    user_id: number;
    name: string;
    kind: FinanceAccountKind;
    color: string;
    initial_balance_cents: number;
    current_balance_cents: number;
    synced_at: string | null;
}

export interface FinanceCategory {
    id: number;
    user_id: number;
    name: string;
    type: 'income' | 'expense';
    color: string;
    monthly_budget_cents: number | null;
    month_total_cents?: number | null;
}

export interface FinanceTransaction {
    id: number;
    user_id: number;
    finance_category_id: number | null;
    finance_account_id: number | null;
    transfer_account_id: number | null;
    type: FinanceType;
    amount_cents: number;
    description: string;
    occurred_on: string;
    notes: string | null;
    category?: Pick<FinanceCategory, 'id' | 'name' | 'type' | 'color'> | null;
    account?: Pick<FinanceAccount, 'id' | 'name' | 'kind' | 'color'> | null;
    transfer_account?: Pick<FinanceAccount, 'id' | 'name' | 'kind' | 'color'> | null;
}

export interface FinanceSummary {
    total_balance_cents: number;
    income_cents: number;
    expense_cents: number;
    net_cents: number;
    budgeted_cents: number;
    budget_spent_cents: number;
    budget_remaining_cents: number;
    wallet_update_income_cents?: number;
    wallet_update_expense_cents?: number;
    uncategorized_income_cents?: number;
    uncategorized_expense_cents?: number;
    transfer_in_cents?: number;
    transfer_out_cents?: number;
}

export interface FinanceFilters {
    month: string;
    type: string;
    category_id: string;
    account_id: string;
    search: string;
}

export interface Exercise {
    id: number;
    user_id: number;
    subject_id: number | null;
    source_note_id: number | null;
    difficulty: ExerciseDifficulty;
    status: ExerciseStatus;
    prompt: string;
    hint: string | null;
    reference_answer: string;
    user_answer: string | null;
    score: number | null;
    attempted_at: string | null;
    subject?: SubjectSummary | null;
    source_note?: { id: number; title: string } | null;
}

export interface SubjectExerciseInsight {
    subject_id: number;
    subject_name: string;
    subject_color: string;
    attempted_count: number;
    pending_count: number;
    average_score: number | null;
    is_weak_area: boolean;
    recommended_difficulty: ExerciseDifficulty;
}

export interface ExerciseFilters {
    status: string;
    difficulty: string;
    subject_id: string;
}
