# Pancake — Brand Plan

> Renamed from the earlier working name “Pcake”; master filenames keep the legacy `pcake-` prefix.

> Status: **chosen & shipped** — **Short Stack**, refined (chubby butter-pat heart, true knockouts, dedicated small-size cut). Kit and guidelines: [`docs/brand/README.md`](./brand/README.md), board: [`docs/brand/pcake-board.html`](./brand/pcake-board.html).
> Rendered sheets: `/tmp/opencode/pcake-design/round3/round3.png` (tests) and `/tmp/opencode/pcake-design/board/pcake-board.png` (earlier pre-refinement lockup / palette / type).

## 1. The short version

- **Name:** Pancake — the pet name, kept as a proper noun. Wordmark: `Pancake` (capital P, lowercase rest).
- **One association:** *a warm little treat made with love.* Pancake is the thing that makes a heavy day feel lighter; the app is the same — a personal hub that feels cared for, not corporate.
- **Mark:** **Short Stack** (heart-butter on two pancakes, Jam tile), with **Pancake P** and **Done Cake** as alternate directions.
- **Owned colour:** **Jam `#D65A6A`**, with **Jam Deep `#B33F53`** as the accessible UI action colour.
- **Type:** keep **Plus Jakarta Sans** (add ExtraBold 800 for the wordmark and page titles); keep SF Mono for eyebrow labels.
- **What we tell users plainly:** a logo does not make people think "productivity app" by itself; repeated use does. The mark's job is to be *Pancake*, be findable on a home screen, and be hard to confuse with anything else. Cheerful round shapes nudge "caring"; the product's own behaviour cues (XP, streaks, gentle copy) do the rest.

## 2. Why Pancake

"Personal Hub" says nothing and looks like every other Laravel starter. Pancake is specific, warm, memorable, and already has a story. Naming the app after the person you love calling by that name turns the daily grind into something personal. The food cue is acceptable because the name itself carries it; the check-and-stack variants keep a thread to the product's work.

If the name is ever not wanted, the next neutral fallback is **Shortstack** — same mark, no nickname.

## 3. Logo directions (round 3 sheet)

| Candidate | Small | Squint | One ink | Dark | Mono | Neighbour | Misread risk | Lookalikes | Truthful | Portable |
|---|---|---|---|---|---|---|---|---|---|---|
| 0 Personal Hub incumbent | pass | fail — two dots say nothing | pass | pass | pass | weak — generic green tile | high — reads placeholder | high | weak — says nothing about Pancake | pass |
| 1 Short Stack v2 (recommended) | pass — 29 pt & 16 px hold | pass — stack + heart | pass | pass | pass | pass — Jam tile clear of blue / red / green / purple / yellow / black | weak — could read "food / cake" | weak — pancake stack exists as emoji/pictogram; heart pat + Jam tile is ours | pass | pass |
| 2 Pancake P | pass — strongest at 16 px | pass — P reads | pass — heart counter is a true knock-out | pass | pass | pass | pass — letterform promises no category | weak — "P + heart" is a common construction | pass | pass (Latin `P`) |
| 3 Done Cake | pass | pass — check reads, cake less so | pass — check + butter pat survive | pass | pass | pass | weak — reads task app first, pancake second | weak — close to generic check-in-circle task icons in mono | pass — depicts getting things done | pass |

Rules that are out: none of the three new marks fails small size, one ink or truthfulness. Everything else is a trade-off of emphasis: **Short Stack** emphasises story and distinctiveness; **Pancake P** emphasises crispness and name recall; **Done Cake** emphasises task completion.

**Final refinement (shipped).** Short Stack v5 "chubby": bottom pancake `cx128 cy165 rx84 ry32`, top `cx128 cy126 rx75 ry30`, heart top 53 / 74 × 64, true knockout gaps ~5 units at full size; small-size cut widens the gaps to ~11 and scales the stack 1.10 for 16–24 px. The round-3 highlight dot and background-coloured stroke gaps are gone. Wordmark `Pancake` is outlined Plus Jakarta Sans ExtraBold 800 at `-0.045em` with optical pair spacing. Master files and rules live in `docs/brand/`.

**Follow-up "Air" pass (shipped).** Same silhouette and palette, craft polish only: the four sharp cut shoulders where a knockout gap leaves a pancake are rounded (r 3.5 on the 256 grid); the heart gets a slightly deeper cleft (0.22), fuller lower body and softened tip (r 1.3), and is lifted 1.5 units (heart top 51, height 64.6) so the top pancake shows a little more beneath it. Bounds stay `x 44–212`, `y 51–197` (center 128, 124). The small-size cut follows with heart top 48, height 64.6, gap 11 and scale 1.10 (bounds `31.2–224.8`, `40.35–204.25`). Masters, PNGs, web icons, the inline app mark and the board were regenerated.

Palette note from the neighbour test: the first amber attempt (`#F2B33D`) sat right next to Google Keep's yellow and faded; Jam is the kept colour.

## 4. Design language rules

**Thesis.** Pancake feels like a warm kitchen in the morning: soft, bright, unhurried, quietly cheering for you. Reference products: *Things 3* (calm typographic hierarchy), *Finch* (gentle gamification without shame), *Linear* (crisp spacing and motion discipline).

**Colour**

| Role | Light | Dark | Notes |
|---|---|---|---|
| Owned brand colour | Jam `#D65A6A` | Jam tile `#3B151D` | icon tile, brand surfaces, auth/welcome/email. Cream on Jam is 3.5:1 — icons/large graphics only, never body text |
| Action colour | Jam Deep `#B33F53` | `#B33F53` | primary buttons, links, focus; white text is 5.6:1 |
| Ink | Cocoa `#3A2316` | `#FFEBD2` | 13.7:1 on Cream |
| Ground | Oat `#FBF3E4` | Night `#1E120B` | page backgrounds |
| Surfaces | Cream `#FFF6E6` | `#2A1A14` | cards, sheets |
| Mark accent only | Butter `#FFDF8C` | `#FFDF8C` | heart / butter pat inside the mark; not a UI accent |

- One owned hue (Jam). Semantic colours stay semantic: green = success/XP, amber = warning, red = errors/destructive. Never use Jam for destructive actions or error text.
- Do not carry information by hue alone; controls keep icons/labels.
- **Material You:** keep the personalisation feature (it is a selling point of the app), but retire **Meadow green as the default**. Add a **Strawberry Jam** preset (seed `#D65A6A`) and make it the default; brand-owned surfaces (app icon, favicon, auth/split layouts, welcome, emails, install prompt) always use the fixed Jam palette, regardless of the user's seed. Other presets remain as user choices. Replace the hard-coded green fallback in `app.css` with the new default's Material-derived roles.
- Never pure black/white in branded surfaces; one-ink mark is Cocoa on white for print/faxes only.

**Typography.** One family, three jobs: Plus Jakarta Sans **ExtraBold (800)** for the wordmark and page titles (tracking -0.03 to -0.05em); **400/500/600** for interface; **SF Mono / monospace** for eyebrow labels only (already in CSS). Remove the stray Instrument Sans load on the welcome page. Wordmark: `Pancake`, tracking ≈ -0.05em, optical size tight; use the supplied outlined SVGs, do not letterspace or add a tagline inside the lockup.

**Shape, space, elevation.** "Griddle" geometry: app icon squircle 22.5%, cards 24–26 px, controls full pills, base radius 0.75rem. Three elevation levels max (ground → card → floating glass mobile bar). One button on a screen gets Jam Deep fill.

**Motion & haptics.** Keep the existing `--ease-out` and press scale. Branded motion is a short "heart-pat settle" (1.12 → 1.0, 220 ms) when XP/level/streak lands — not confetti everywhere and not on keyboard-driven actions. Honour `prefers-reduced-motion` and `prefers-reduced-transparency` (already wired); keep haptics for native shells only.

**Iconography.** Lucide, 1.75–2 px stroke, 18–19 px in navigation (already used). Do not use the stack/heart mark as a UI glyph; it appears only at brand moments.

**Imagery.** No stock photography. Warm gradient hero built from the active seed (Jam → peach → cream by default). Any illustration is flat filled shapes, same palette, 2–4 shapes max.

**Voice.** Warm, plain, quietly encouraging; speaks as "we/you" or simply states what to do. Examples that fit: "Good morning, Kaito." / "One thing at a time." / "Nothing due today. Enjoy it." Banned: guilt and shame ("You failed", "Streak broken", "You missed a day"), hype ("Crush your goals!"), fake urgency. Facts, not advice.

**Affordance & accessibility floor.** Contrast ≥ 4.5:1 for body text, ≥ 3:1 for large text and meaningful graphics; visible focus ring on every interactive element; 44 px hit targets (mobile nav already 44–56 px); reduced motion/transparency respected; theme changes announce nothing extra to screen readers.

## 5. Rename scope (after direction is picked)

Brand strings / logo:
- `resources/js/components/app-logo.tsx` — new mark + wordmark `Pancake`.
- `resources/js/components/app-logo-icon.tsx` — replace the Laravel mark with the Pancake mark; auth layouts use it.
- `public/logo.svg`, `public/favicon.ico` — both are stock Laravel/empty today; replace with Pancake favicon set (SVG + 16/32/48 ICO), `apple-touch-icon` 180, PWA `icon-192`, `icon-512`, maskable 512, `site.webmanifest`, and `theme-color` meta (Oat light / Night dark). Auth pages stop loading the Laravel logo.
- `resources/views/app.blade.php` — title, favicon/manifest links, theme-color; bunny fonts URL add weight 800.
- `.env` `APP_NAME=Pancake` (currently `Laravel` — page titles today read "Dashboard - Laravel"), `.env.example` `APP_NAME="Pancake"`, `resources/js/app.tsx` fallback app name `'Pancake'`; `config/app.php` fallback can become `Pancake`.
- `README.md` title/prose, `composer.json` name `pcake/pcake` optional, `database/seeders/DatabaseSeeder.php` demo email `demo@pcake.test`.
- Theme/storage keys: `personal_hub_material_theme_v1` → `pcake_material_theme_v1`, `personal_hub_focus_timer_v1` → `pcake_focus_timer_v1`, event `personal-hub:theme-changed` → `pcake:theme-changed`. Read the old keys once and migrate so existing saved prefs/timer survive.
- Optional, later: GitHub repo/remote + local folder rename; `DB_DATABASE`/CI names. Defer DB/CI renames — they touch running data and tests, and give no user-visible brand value right now.
- Material You default: `WALLPAPER_PRESETS` add Strawberry Jam; `DEFAULT_THEME_SETTINGS` seed/variant/presetId change to Jam; replace `:root` meadow fallback hexes in `app.css` with Jam-derived values; update `Theme` default in `use-appearance.tsx` if it stores meadow.

## 6. Ship list once the mark is picked

1. Icon master SVG (flat layers: tile, stack, heart) + default/dark/one-ink exports; favicons + manifest icons.
2. Wordmark SVG (text outlined) and horizontal lockup; `AppLogo` / `AppLogoIcon` updated.
3. Colour tokens: brand constants for fixed surfaces, Jam theme preset default, dark equivalents; contrast eyeballed and computed.
4. Copy changes for the name; voice pass on the harshest empty/error/streak strings.
5. Rebuild assets, run lint/type checks/build, and view the app (light/dark, collapsed sidebar, mobile, auth) before calling it done.

## 7. Original open question (answered: Short Stack)

Which mark direction should I build on: **Short Stack** (recommended), **Pancake P**, or **Done Cake**? All three assume the name **Pancake**; say if you want the name different.

## 8. Shipped

- Brand kit masters in `docs/brand/`, PNG exports in `docs/brand/png/`, final board `docs/brand/pcake-board.html`, usage rules in `docs/brand/README.md`.
- Web icons in `public/`: favicon SVG/ICO/PNGs, Apple touch icon, 192/512 PWA icons, maskable icon, `site.webmanifest`, `logo.svg`; `app.blade.php` links them and loads Plus Jakarta Sans 800.
- `AppLogo` / `AppLogoIcon` use the refined mark + Pancake wordmark; stock welcome page replaced with the Pancake welcome page (fixed Jam palette).
- Auth layouts use a shared `BrandScope` (fixed Jam/Oat/Night tokens, including theme-color) and the Pancake lockup.
- Material You: `strawberry-jam` preset added first and made default; `app.css` fallback tokens regenerated from Jam; other presets kept.
- Rename applied: `.env`/`.env.example`, `config/app.php`, `app.tsx` fallback, README, demo seeder email `demo@pancake.test`; outlined wordmark and lockups updated to `Pancake`.
- Storage migration: `pancake_material_theme_v1`, `pancake_focus_timer_v1`, event `pancake:theme-changed`; legacy `pcake_*` and `personal_hub_*` keys/events are read and migrated.
- Deferred: repository/folder/remote rename, DB/CI database names, composer metadata, and a deeper voice pass on remaining app copy.
- Follow-up "Air" mark pass: rounded cut shoulders (r 3.5), heart cleft 0.22 / fuller lower body / tip r 1.3, heart lifted to top 51 (small cut 48); regenerated all 16 masters, PNG exports, favicons/PWA icons, `public/logo.svg`, inline `AppLogoIcon`, and the board. The working-tree "Pancake" naming in `public/favicon.svg`, `public/logo.svg`, `public/site.webmanifest` and `app-logo.tsx` was preserved, and the outlined wordmark/lockups now read `Pancake`.
- Checks: all 57 PHP tests pass; `tsc --noEmit` shows only pre-existing Inertia `useForm` generic errors in three untouched auth pages; ESLint/Prettier pass on the touched TSX; `npm run build` succeeds; Pint reports pre-existing formatting in the untouched `database/seeders/DatabaseSeeder.php`; welcome/login checked in light (new mark renders in header and auth card); dark tokens unchanged.
