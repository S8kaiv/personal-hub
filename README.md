# Pancake

**A warm personal hub for assignments, study sessions, notes, and everyday wins — built with Laravel, React, TypeScript, Inertia.js, Tailwind CSS, and PostgreSQL.**

Pancake combines academic and personal organization with lightweight gamification — awarding XP, levels, and daily streaks as you complete assignments, tasks, and study sessions.

> **Status:** Active development (MVP in progress). Core authentication, gamification engine, dashboard, subjects, and assignments/tasks backend are implemented; remaining MVP modules and UI screens are being shipped incrementally.

---

## Features

### Implemented
- **Authentication & Account Settings:** Registration, login, password reset, email verification, profile/password management, and light/dark appearance preferences.
- **Gamification Engine:** Progressive level curve (`50 * (L - 1) * L`), daily & longest streak tracking, and transactional, idempotent XP logging (`xp_logs` unique per user/source to prevent double-XP farming).
- **Dashboard:** Live level progress bar, streak tracker, subject overview, and recent XP activity feed.
- **Subjects:** Color-coded categories shared across modules with full React + Inertia CRUD, per-user unique validation, and policy-enforced ownership.
- **Assignments & Tasks (Backend Complete, UI In Progress):** Priority levels, status tracking, recurring task support, subject filtering, and automatic XP rewards on completion via `CompletionService`.

### Planned Roadmap
- **MVP Completion:** Assignments & Tasks React UI, Notes (Markdown + search + pinning), and Study Planner (scheduled study sessions).
- **Phase 2:** Finance Tracker (income, expenses, budgets) and Personalized Exercise Generator.
- **Future Security Milestone:** Password Vault (designed separately with dedicated threat modeling and client/server encryption architecture).

---

## Tech Stack

- **Backend:** PHP 8.5, Laravel 12, Eloquent ORM, PHP Backed Enums, Laravel Policies, Service layer
- **Frontend:** React 19, TypeScript, Inertia.js v2, Tailwind CSS v4, Radix UI / shadcn/ui, Lucide Icons, Vite
- **Database:** PostgreSQL
- **Testing & Quality:** PHPUnit / Pest, Laravel Pint, ESLint, Prettier

---

## Architecture Highlights

- **Strict Ownership & Defense in Depth:** Resource-level Laravel Policies (`SubjectPolicy`, `AssignmentPolicy`, `TaskPolicy`) enforce server-side ownership on every mutation, while sensitive gamification columns stay outside `User::$fillable`.
- **PostgreSQL-First Schema Design:** Uses `string` columns paired with PHP Backed Enums (`Priority`, `WorkStatus`, `TaskRecurrence`) instead of database-level `ENUM`s for clean, lock-free schema evolution.
- **N+1 Protection:** `Model::preventLazyLoading()` is enabled in all non-production environments to catch missing eager loads during development and tests.

---

## Local Setup

### Prerequisites
- PHP 8.4+ (with `pdo_pgsql`) & Composer
- Node.js 22+ & npm
- PostgreSQL 15+

### Installation
The repository and local database still use the legacy `personal-hub` / `personal_hub` names.

```bash
git clone https://github.com/S8kaiv/personal-hub.git
cd personal-hub

composer install
npm install
cp .env.example .env
php artisan key:generate
```

Create local PostgreSQL databases:
```bash
createdb personal_hub
createdb personal_hub_testing
```

Update `.env` with your PostgreSQL credentials:
```dotenv
DB_CONNECTION=pgsql
DB_HOST=127.0.0.1
DB_PORT=5432
DB_DATABASE=personal_hub
DB_USERNAME=postgres
DB_PASSWORD=postgres
```

Run migrations, build assets, and start the dev server:
```bash
php artisan migrate
npm run build
composer run dev
```

---

## Running Tests & Quality Checks

```bash
# Run automated tests against PostgreSQL (personal_hub_testing)
php artisan test

# Check PHP formatting
php vendor/bin/pint --test

# Type-check & build frontend assets
npm run build
```
