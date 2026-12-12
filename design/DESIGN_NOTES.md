# Atlas Student Edition — Design Notes

> Reference specification: [`docs/ATLAS_STUDENT_DESIGN_BRIEF.md`](../docs/ATLAS_STUDENT_DESIGN_BRIEF.md)
> Stylesheet: [`src/css/student.css`](../src/css/student.css)
> Icon sprite: [`design/icons.svg`](./icons.svg)

---

## 1. Scope & Scoping Hooks

- **Root scope:** All Student Edition rules are scoped under `:root[data-ui="student"]` so Classic mode is completely unaffected.
- **Theme mode:**
  - `:root[data-ui="student"][data-mode="light"]` forces Light mode.
  - `:root[data-ui="student"][data-mode="dark"]` forces Dark mode.
  - When `data-mode` is unset or `"system"`, `@media (prefers-color-scheme: dark)` activates Dark mode automatically.
- **Reduced motion:**
  - `@media (prefers-reduced-motion: reduce)` and `:root[data-ui="student"][data-motion="reduced"]` disable all non-essential transitions and animations (`animation: none !important; transition: none !important;`).
- **Viewport expectation:** The host `index.html` should include `viewport-fit=cover` in `<meta name="viewport">` so `env(safe-area-inset-top)` and `env(safe-area-inset-bottom)` work on notched iOS/Android devices.
- **Zero external requests:** System font stack only; inline SVG sprite; no CDNs or external assets.

---

## 2. Foundations

### 2.1 Typography
- `--st-font`: `-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`
- `--st-font-num`: `var(--st-font)` paired with `font-variant-numeric: tabular-nums` (`.st-num`) on all numbers.
- Type scale:
  - `--st-t-display`: `34px/40px` (mobile) → `40px/46px` (`>= 768px`), weight `700`, tracking `-0.01em`
  - `--st-t-title`: `24px/30px`, weight `700`, tracking `-0.01em`
  - `--st-t-headline`: `18px/24px`, weight `600`
  - `--st-t-body`: `16px/24px`, weight `400` (inputs are always `>= 16px` to prevent iOS auto-zoom)
  - `--st-t-callout`: `15px/22px`, weight `500`
  - `--st-t-caption`: `13px/18px`, weight `500`
  - `--st-t-micro`: `12px/16px`, weight `600`, uppercase, tracking `+0.04em` (eyebrows only)

### 2.2 Spacing, Radius & Elevation
- **4 px grid:** `--st-space-1` (`4px`) through `--st-space-8` (`48px`).
- **Gutters & Widths:** `--st-gutter` = `16px` (mobile), `24px` (`>= 768px`). `--st-max-w: 720px`, `--st-max-w-wide: 1120px`.
- **Radius:** cards `16px`, inner rows/inputs/buttons `12px`, chips/pills `9999px`, sheets `24px` (top corners on mobile, all corners on desktop modal).
- **Elevation:** Cards have **no box-shadow**, only `1px solid var(--st-border)`. Only overlays (`.st-sheet`, `.st-toast`) use `--st-shadow-overlay`. `backdrop-filter: blur(16px)` is used only on `.st-topbar`, `.st-bottomnav`, and `.st-sheet-backdrop`.

### 2.3 Motion
| Event | Duration | Easing | Properties |
|---|---|---|---|
| Button press | `80ms` | `--st-ease-out` | `transform: scale(0.98)`, `background-color` |
| Mark class / bar fill | `180ms` | `--st-ease-out` | `border-color`, `width` |
| Sheet open/close | `240ms` | `--st-ease-out` | `transform`, `opacity` |
| Toast | `200ms` | `--st-ease-out` | `transform`, `opacity` |
| View change | `120ms` | `--st-ease-out` | `opacity` |

---

## 3. Measured Contrast Table (WCAG 2.1 AA)

All pairs were measured against their rendered surface using WCAG relative luminance. Target: `>= 4.5:1` for text, `>= 3.0:1` for UI boundaries/icons.

### Light Mode
| Token Pair | Foreground | Background | Measured Ratio | Pass |
|---|---|---|---|---|
| `--st-text` on `--st-bg` | `#1D1D1F` | `#F5F5F7` | **15.46 : 1** | AA / AAA |
| `--st-text` on `--st-surface` | `#1D1D1F` | `#FFFFFF` | **16.83 : 1** | AA / AAA |
| `--st-text-dim` on `--st-surface` | `#5C5C63` | `#FFFFFF` | **6.63 : 1** | AA |
| `--st-text-dim` on `--st-bg` | `#5C5C63` | `#F5F5F7` | **6.09 : 1** | AA |
| `--st-on-accent` on `--st-accent` | `#FFFFFF` | `#0071E3` | **4.70 : 1** | AA |
| `--st-accent-text` on `--st-surface` | `#0062CC` | `#FFFFFF` | **5.80 : 1** | AA |
| `--st-safe` on `--st-surface` | `#1B7F37` | `#FFFFFF` | **5.08 : 1** | AA |
| `--st-safe` on `--st-safe-bg` (`rgba(..., 0.08)`) | `#1B7F37` | `#EDF5EF` | **4.54 : 1** | AA |
| `--st-edge` on `--st-surface` (`edge` / `late` outline) | `#9A5B00` | `#FFFFFF` | **5.43 : 1** | AA |
| `--st-edge` on `--st-bg` (`late` outline outer) | `#9A5B00` | `#F5F5F7` | **4.98 : 1** | AA |
| `--st-edge` on `--st-edge-bg` (`edge` / `late` badge) | `#9A5B00` | `#F3EBE0` | **4.59 : 1** | AA |
| `--st-below` on `--st-surface` | `#C4281C` | `#FFFFFF` | **5.73 : 1** | AA |
| `--st-below` on `--st-below-bg` (`rgba(..., 0.12)`) | `#C4281C` | `#F8E5E4` | **4.72 : 1** | AA |
| `--st-nodata` on `--st-surface` | `#6B6B73` | `#FFFFFF` | **5.28 : 1** | AA |
| `--st-nodata` on `--st-nodata-bg` (`rgba(..., 0.12)`) | `#6B6B73` | `#EDEDEE` | **4.51 : 1** | AA |
| `--st-excused` on `--st-surface` | `#3E5C76` | `#FFFFFF` | **7.01 : 1** | AA / AAA |
| `--st-excused` on `--st-excused-bg` (`rgba(..., 0.12)`) | `#3E5C76` | `#E8EBEF` | **5.86 : 1** | AA |

### Dark Mode
| Token Pair | Foreground | Background | Measured Ratio | Pass |
|---|---|---|---|---|
| `--st-text` on `--st-bg` | `#F5F5F7` | `#000000` | **19.29 : 1** | AA / AAA |
| `--st-text` on `--st-surface` | `#F5F5F7` | `#1C1C1E` | **15.63 : 1** | AA / AAA |
| `--st-text-dim` on `--st-surface` | `#A1A1A6` | `#1C1C1E` | **6.61 : 1** | AA |
| `--st-text-dim` on `--st-bg` | `#A1A1A6` | `#000000` | **8.16 : 1** | AA / AAA |
| `--st-on-accent` on `--st-accent` | `#FFFFFF` | `#0A6FE0` | **4.81 : 1** | AA |
| `--st-accent-text` on `--st-surface` | `#4DA3FF` | `#1C1C1E` | **6.48 : 1** | AA |
| `--st-safe` on `--st-surface` | `#34C759` | `#1C1C1E` | **7.66 : 1** | AA / AAA |
| `--st-safe` on `--st-safe-bg` (`rgba(..., 0.14)`) | `#34C759` | `#1F3426` | **6.00 : 1** | AA |
| `--st-edge` on `--st-surface` (`edge` / `late` outline) | `#FFB020` | `#1C1C1E` | **9.30 : 1** | AA / AAA |
| `--st-edge` on `--st-bg` (`late` outline outer) | `#FFB020` | `#000000` | **11.48 : 1** | AA / AAA |
| `--st-edge` on `--st-edge-bg` (`edge` / `late` badge) | `#FFB020` | `#3C311E` | **6.96 : 1** | AA |
| `--st-below` on `--st-surface` | `#FF6B61` | `#1C1C1E` | **6.10 : 1** | AA |
| `--st-below` on `--st-below-bg` (`rgba(..., 0.14)`) | `#FF6B61` | `#3C2727` | **4.98 : 1** | AA |
| `--st-nodata` on `--st-surface` | `#98989F` | `#1C1C1E` | **5.94 : 1** | AA |
| `--st-nodata` on `--st-nodata-bg` (`rgba(..., 0.14)`) | `#98989F` | `#2D2D30` | **4.79 : 1** | AA |
| `--st-excused` on `--st-surface` | `#8BAAD0` | `#1C1C1E` | **7.10 : 1** | AA / AAA |
| `--st-excused` on `--st-excused-bg` (`rgba(..., 0.14)`) | `#8BAAD0` | `#2C3037` | **5.53 : 1** | AA |

---

## 4. Subject 10-Colour Palette

Designed to be distinct from status colours (no pure red, green, or amber) and legible in both modes:
`--st-sub-blue`, `--st-sub-indigo`, `--st-sub-purple`, `--st-sub-pink`, `--st-sub-teal`, `--st-sub-cyan`, `--st-sub-brown`, `--st-sub-slate`, `--st-sub-olive`, `--st-sub-orange-brown`.

---

## 5. Component Inventory (`st-` prefix, BEM + data attributes)

1. `.st-badge` (`data-status="safe|edge|below|unreachable|nodata|excused"`, `.st-badge--sm`)
2. `.st-pct` (`.st-pct--display`, `.st-pct--headline`, `data-status="nodata"`)
3. `.st-margin` (`data-status`)
4. `.st-bar` (`.st-bar__fill` via `--st-fill`, `.st-bar__tick` via `--st-threshold`)
5. `.st-subject-chip` / `.st-subject-dot` (via `--st-subject`)
6. `.st-session` (`data-session="present|absent|late|cancelled|excused|unmarked|upcoming|ongoing"`, `data-class-type="lecture|lab|tutorial"`) + `.st-class-tag` (display-only pill for Lab/Tutorial slots)
7. `.st-punch` (`data-punch="before|open|closing|closed"`, `.st-punch--critical` for last 30 s)
8. `.st-subject-card` + `.st-whatif` (single combined percentage per subject across lectures and labs; no theory/lab split)
9. `.st-risk-item` (`data-status`)
10. `.st-deadline` (`data-urgency="normal|soon|overdue"`, `data-kind`, `.is-done`)
11. `.st-exam-strip` / `.st-exam-tile`
12. `.st-field`, `.st-input`, `.st-select`, `.st-field--error`, `.st-toggle`, `.st-swatches` / `.st-swatch`
13. `.st-sheet-backdrop` / `.st-sheet`
14. `.st-toast`
15. `.st-banner`
16. `.st-empty`
17. `.st-wizard`
18. `.st-share-card`
19. `.st-timeline` + `.st-timeline__now`
20. `.st-segmented` + `.st-day-tabs`
