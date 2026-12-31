# CoinInsights Design System

## Direction: Editorial Financial Ledger
Numbers are the primary content. CoinInsights borrows the discipline of a financial broadsheet and Swiss typographic ledger: hairline rules, high-contrast ink on calm paper/carbon surfaces, strict column alignment, and zero decorative chrome. No gradients, no glass cards, no neon glow, no emoji, and no grids of identical stat boxes.

## Typography (Self-Hosted, SIL OFL 1.1)
- **Display / Wordmark / Coin Names**: `Instrument Serif` (400) — editorial authority for masthead and headings.
- **UI & Labels**: `IBM Plex Sans` (400, 500, 600) — legible, compact sans for navigation, controls, and copy.
- **Numbers & Tickers**: `IBM Plex Mono` (400, 500, 600) with `font-variant-numeric: tabular-nums` on every price, rank, percentage, volume, supply, and axis label so columns align cleanly without jitter.

## Color & Theme Tokens
Defined via CSS custom properties in `src/styles/tokens.css`, honoring `prefers-color-scheme` with an explicit user toggle persisted in `localStorage`. All text pairings target >= 4.5:1 contrast.

| Token | Light ("Newsprint") | Dark ("After-Hours") | Role |
| --- | --- | --- | --- |
| `--bg` | `#f6f4ef` | `#111210` | Page canvas |
| `--surface` | `#fbfaf6` | `#181a17` | Ledger sheets, chart, popovers |
| `--surface-alt` | `#efeae0` | `#20231f` | Row hover, subtle recessed strips |
| `--ink` | `#181816` | `#edeae2` | Primary text and prices |
| `--muted` | `#59564e` | `#a4a096` | Secondary metadata, labels, axes |
| `--line` | `#dad5c9` | `#2e312b` | Hairline rules and dividers |
| `--line-strong` | `#181816` | `#c8c3b8` | Double-rule masthead and section anchors |
| `--accent` | `#0f5c52` | `#54c4ad` | Chart stroke, active tabs, focus rings |
| `--up` | `#0b6b3a` | `#52d18a` | Positive change (always paired with `▲` and `+`) |
| `--down` | `#b42318` | `#f2746b` | Negative change (always paired with `▼` and `−`) |

## Layout & Breakpoints
- Centered editorial container (`max-width: 1200px`), generous horizontal breathing room (`16px` mobile, `24px` tablet, `32px` desktop).
- **Masthead**: Single cohesive header bar anchored by a double hairline rule (`2px` + `1px`), containing wordmark, `Market` / `Watchlist` links, live search combobox (`/` shortcut), and theme switch.
- **375px (Phone)**: The market and watchlist tables transform into compact two-line ledger rows (never horizontal scroll). Top bar wraps cleanly with full-width search below the masthead row.
- **768px (Tablet)**: Full ruled table with compact padding; movers sit side by side.
- **1440px (Desktop)**: Full 7-column ledger table with generous whitespace; coin screen pairs the chart with a clean ruled metrics definition list.

## Component Rules
- **Directional Encoding**: Gains and losses NEVER rely on color alone. Every change displays an explicit arrow (`▲` / `▼`), explicit sign (`+` / `−`), and accessible text (`up X%` / `down X%`).
- **Missing Data**: Never fabricate numbers or show `$0.00` for tiny prices. Missing fields render an em dash (`—`) with an accessible label (`Not available`).
- **Coin Badges**: Deterministic typographic monogram badges (ticker initials on muted, high-contrast neutral/earth tints) — zero external logo hotlinks.
- **Touch & Keyboard**: All interactive controls meet >= 44×44px target size, display high-contrast `:focus-visible` outlines, support full keyboard navigation (search combobox, sortable columns, SVG chart slider), and respect `prefers-reduced-motion: reduce`.
- **Resilience**: Failed requests display cached data with an honest `as of <time>` banner and Retry button, or a clear error state with Retry. Never a blank screen.
