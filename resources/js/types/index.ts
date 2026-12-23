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
    xp: { awarded: boolean; xp: number; leveled_up: boolean; level:number } | null;
}

export interface SharedData {
    name: string;
    quote: { message: string; author: string };
    auth: Auth;
    flash: FlashData;
    [key: string]: unknown;
}

export interface User {
    id: number;
    name: string;
    email: string;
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
    created_at: string;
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
