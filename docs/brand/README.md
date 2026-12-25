# Pancake brand kit

**Short Stack, refined.** Two cream pancakes and a butter-pat heart on a Jam squircle tile.
The gaps between the stack layers and heart are true knockouts (real shape, not background-coloured strokes), so the mark works in one ink on any ground.

Board: [`pcake-board.html`](./pcake-board.html) (single file) · preview [`png/pcake-board.png`](./png/pcake-board.png)

Master filenames keep the original `pcake-` prefix; the brand and all visible copy are **Pancake**.

## Which file to use

| Need | File |
|---|---|
| App icon / avatar / web icon | `pcake-icon.svg` |
| 16–24 px favicon or tiny UI mark | `pcake-icon-small.svg` (wider gaps, slightly enlarged stack, lifted heart, rounded shoulders) |
| Dark surface icon | `pcake-icon-dark.svg` (deep Night tile, night ink, Butter heart) |
| Square / store icon (no rounding) | `pcake-icon-square.svg` |
| Mark without tile (on Jam or known ground) | `pcake-symbol.svg`, `pcake-symbol-dark.svg` |
| One-ink print / fax | `pcake-symbol-black.svg`, `pcake-symbol-white.svg`, `pcake-symbol-mono-cocoa.svg`, `pcake-symbol-mono-jam.svg` |
| Wordmark | `pcake-wordmark.svg` (Cocoa), `pcake-wordmark-light.svg` (Cream) |
| Horizontal lockup | `pcake-lockup-horizontal.svg` (light), `pcake-lockup-horizontal-light.svg` (dark ground) |
| Stacked lockup | `pcake-lockup-stacked.svg`, `pcake-lockup-stacked-light.svg` |
| PNG exports (1024–1600 px) | `png/` |
| Web icons / manifest | `public/favicon.svg`, `favicon.ico`, `favicon-{16,32,48}.png`, `apple-touch-icon.png`, `icon-{192,512}.png`, `maskable-512.png`, `site.webmanifest`, `logo.svg` |

All masters are flat vector paths with no live text, gradients, filters or strokes.

## Mark rules

- **Tile:** Jam `#D65A6A`, corner radius 58/256 (22.5%). Stack Cream `#FFF6E6`, heart Butter `#FFDF8C`.
- **Stack geometry:** bottom ellipse `cx128 cy165 rx84 ry32`, top ellipse `cx128 cy126 rx75 ry30`, knockout gaps 5 units (11 on the small cut). The four cut shoulders where a gap leaves a pancake are rounded (r 3.5) so the cream edges stay soft.
- **Heart:** top 51, 74 × 64.6, cleft depth 0.22, fuller lower body, tip softened (r 1.3). It sits 1.5 units higher than the first pass to give the top pancake a little more air beneath it. Small cut: top 48, 76 × 64.6, same softness, stack scaled 1.10.
- **Dark tile:** Night tile `#3B151D`, stack `#FFEBD2`, heart Butter `#FFDF8C`.
- **One ink:** one colour, 100% opacity. Never fake knockouts with a tile-coloured stroke or shape on top of another; use the supplied paths.
- **Clear space:** at least half the heart's width around the tile (or the width of one cream pancake tip on the symbol).
- **Minimum sizes:** `pcake-icon.svg` down to 24 px; `pcake-icon-small.svg` at 16–24 px (used for the favicon). Horizontal lockup at 140 px wide or more.
- **Don'ts:** don't rotate, squash, add shadows/gradients/outlines, recolour the tile outside the dark/one-ink variants, move the heart off-centre, or use the mark as an in-app UI glyph.
- **In product:** the mark appears only at brand moments (sidebar/header logo, auth, welcome, favicons, manifest, install/email headers). Body UI uses Lucide icons.

## Colour

| Role | Light | Dark | Notes |
|---|---|---|---|
| Owned brand colour | Jam `#D65A6A` | Night tile `#3B151D` | icon tile, brand surfaces; Cream on Jam is 3.54:1 — graphics and large text only |
| Action | Jam Deep `#B33F53` | Jam Deep `#B33F53` | primary buttons; white text 5.6:1 |
| Ink | Cocoa `#3A2316` | `#FFEBD2` | 13.7:1 / 15.8:1 on ground |
| Ground | Oat `#FBF3E4` | Night `#1E120B` | page background |
| Surface | Cream `#FFF6E6` | `#2A1A14` | cards, sheets |
| Accent text (dark) | — | `#E58B96` | eyebrow/links on Night, 7.4:1 |
| Mark accent only | Butter `#FFDF8C` | Butter `#FFDF8C` | heart pat only, not a UI accent |

Semantic colours stay semantic (green = success/XP, amber = warning, red = destructive). Never use Jam for destructive actions or error text. In the signed-in app, Material You generates the rest of the palette from the user's seed; **Strawberry Jam** (`#D65A6A`) is the new default preset, and **brand-owned surfaces** (welcome, auth, icon, favicon, manifest, theme-color) stay on the fixed Jam palette via `.brand-scope`. `app.css` fallback tokens are generated from the Jam seed.

## Typography

- **Wordmark:** Plus Jakarta Sans **ExtraBold 800**, tracking ≈ `-0.045em` with optical pair spacing (`P–a` opened, `c–a`/`a–k`/`k–e` balanced), converted to outlines. Use the supplied SVGs rather than retyping.
- **UI:** Plus Jakarta Sans 400/500/600/700/800 (added 800 to the Bunny fonts request). In-app HTML wordmark: `font-extrabold tracking-[-0.045em]`.
- **Eyebrows / labels:** SF Mono stack via `.eyebrow-mono`.
- Wordmark font licence: Plus Jakarta Sans is SIL Open Font License; outlines were generated from the ExtraBold master. Recipes and layout steps are not copyrighted, but trademark/lookalike clearance has not been performed.

## In the app

- `resources/js/components/app-logo-icon.tsx` — inline Jam tile mark (same paths as `pcake-icon.svg`).
- `resources/js/components/app-logo.tsx` — mark + "Pancake" wordmark.
- `resources/js/components/brand-scope.tsx` + `.brand-scope` in `resources/css/app.css` — fixed Jam/Oat/Night tokens and theme-color for welcome/auth.
- `resources/js/lib/material-theme.ts` — `strawberry-jam` preset (first, default) while keeping the other presets.
- Storage keys are now `pancake_material_theme_v1` and `pancake_focus_timer_v1` (event `pancake:theme-changed`); the old `pcake_*` and `personal_hub_*` keys are read once and migrated.
- Deferred on purpose: GitHub repo/remote rename, local folder rename, `DB_DATABASE`/CI test database names, composer package metadata.

## Checks run

- `logo-design/scripts/svg_audit.py`: icon, small cut, dark, symbol, one-ink, stacked and wordmark masters have no live text, no fake knockouts, no gradients/filters; flat-colour counts as expected. The outlined wordmark triggers only the expected `near-miss-angle` note on the `k` diagonals (type at a non-90° angle), not a defect.
- One-ink check: tiny previews render cleanly on light, dark and pure black/white grounds because the gaps are true knockouts.
- Contrast: Cocoa/Cream 13.7:1, white on Jam Deep 5.6:1, Cream on Jam 3.54:1 (graphics/large only), dark accent `#E58B96` on Night 7.4:1.
