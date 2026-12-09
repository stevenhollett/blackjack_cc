# CountEdge — Blackjack Card Counting Trainer

Interactive web application built to teach, drill, and master Hi-Lo Blackjack card counting, True Count deck estimation, Basic Strategy, and Illustrious 18 + Fab 4 index deviations.

**Version**: `0.8.0`

## Live Demo / GitHub Pages

The app is deployed via GitHub Pages at:

- **URL**: `https://stevenhollett.github.io/blackjack_cc/`
- **Bug Reports**: `https://github.com/stevenhollett/blackjack_cc/issues` (in-app **Report Bug** modal offers auto-captured or uploaded screenshot attachment)
- **Latest Release Metadata**: `https://stevenhollett.github.io/blackjack_cc/version.json`
- **Deployment Flow**: Pushes to `main` trigger [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml), which runs `npm ci`, `npm run test`, `npm run build`, and publishes `./dist` (with `.nojekyll`) to the `gh-pages` branch served by GitHub Pages.

## Features

1. **Academy & Reference**
   - 5-module guided curriculum covering card removal effects, Hi-Lo card values (`+1 / 0 / -1`), interactive Pair Cancellation demo, interactive Running-to-True Count calculator with 1–12 unit bet spread table, and color-coded Basic Strategy + Illustrious 18 & Fab 4 charts.
2. **Speed Counting & Deck Countdown**
   - **Tag Reflex Drill**: Flash single cards or 2-card pairs with keyboard shortcuts (`ArrowLeft`, `ArrowDown`, `ArrowRight`, `Space`) and reaction-time tracking.
   - **Full-Deck Countdown**: Auto-paced (`0.4s`–`2.2s`) or manual (`Space`) 1-deck / 2-deck countdown holding back 2 mystery cards face-down, then revealing them to prove the balanced deck sum (`0`) and tracking your best 1-deck time (pro goal: `<= 30s`).
3. **True Count & Discard Tray Estimation**
   - Visual acrylic discard tray in 6-deck and 8-deck shoes where you estimate remaining decks by sight, convert Running Count to True Count, and pick the optimal 1–12 unit wager.
4. **Basic Strategy & Illustrious 18 Drill**
   - Filterable flashcards (`All`, `Hard Totals`, `Soft Totals`, `Pairs`, `Illustrious 18 & Fab 4 Deviations`) with instant coaching explanations and keyboard shortcuts (`H`, `S`, `D`, `P`, `R`, `Y`, `N`).
5. **Live Playable Blackjack Table Trainer**
   - Configurable 1/2/6/8-deck shoe, S17/H17, Late Surrender, unit size (`$10` / `$25`), `1–12` or `1–6` bet spread profiles, and toggleable Illustrious 18 deviations.
   - **Basic Strategy Mode & Strategy Chart**: Toggleable misplay coaching banner showing the recommended play on mistakes, plus a rule-matched Basic Strategy & Bet Sizing Strategy chart drawer that highlights the active spot.
   - **Hide Count & Self-Test**: Mask the Live Count HUD and discard-tray numbers to keep count mentally and submit Running/True Count checks anytime (`Check Count` or `Peek (C)`).
   - **Bet Sizing Mode**: Advises on favourable vs. unfavourable counts and alerts when you under-bet positive shoes or over-bet neutral/negative counts.
   - **Misplayed Hands & Bet History**: Persistent log of misplayed hands and mis-bets with card visuals, count context, recurring-leak summary, and one-click chart inspection.
   - Full multi-hand split support (up to 4 hands, split Aces), 3:2 natural Blackjack, Insurance, and persistent `localStorage` stats tracking accuracy, streaks, best 1-deck speed, and bankroll.

## Keyboard Shortcuts (Mouse-Free Play)

Press `?` anywhere in the app to open the interactive Keyboard Shortcuts modal (`Esc` closes open drawers/modals or blurs any focused input).

- **Global Navigation**: `Alt+1`–`Alt+5` jump directly to tabs; `[` / `]` cycle previous/next tab.
- **Blackjack Table**: `1`–`5` bet tier • `-`/`+` or `←`/`→` ±1u • `Space`/`Enter` Deal & Next Hand • `H`/`S`/`D`/`P`/`R` Hit/Stand/Double/Split/Surrender • `Y`/`N` Insurance • `B` Basic Strategy Mode • `V` Bet Sizing Mode • `K` Hide/Show Count • `C` Peek • `T` Test Your Count • `G` Strategy Chart • `M` Misplayed Hands • `O` Rules • `Shift+R` Reshuffle.
- **Drills & Academy**:
  - *Speed Drill*: `1`–`5` (pair net) or `1`–`3` / `← ↓ →` (single) • `Space` start/deal/next • `B` batch size • `M` mode • `A` auto-deal.
  - *True Count Drill*: `←`/`→` Decks ±0.5 • `T` focus True Count • `1`–`5` bet tier • `Enter`/`Space` submit & next.
  - *Strategy Drill*: `1`–`5` category • `H`/`S`/`D`/`P`/`R` play • `Y`/`N` insurance • `G` chart • `M` history • `Space` next.
  - *Academy*: `1`–`5` module • `M` mark complete • `Space` next pair (Module 3).

## Development & Verification

```powershell
# Install dependencies
npm install

# Run development server
npm run dev

# Run engine unit tests
npm run test

# Type-check and build production bundle
npm run build
```

## Project Structure

```text
blackjack_cc/
├── public/
│   └── version.json     # Deployed release version manifest (0.8.0)
├── src/
│   ├── engine/          # Pure TypeScript shoe, Hi-Lo counting, blackjack, and strategy engine
│   │   └── __tests__/   # Vitest unit tests (18 tests across 4 suites)
│   ├── components/      # React UI views, bug report modal, version history modal, and card/discard components
│   ├── state/           # localStorage-backed trainer stats hook
│   ├── App.tsx          # App shell, navigation, update banner, bug link, and version footer
│   ├── bugReport.ts     # Screen capture, clipboard/download fallback, and GitHub issue URL builder
│   ├── version.ts       # Version manifest fetch, semver comparison, and bug tracker URL
│   ├── versionHistory.ts # Structured release changelog entries displayed in Version History modal
│   └── styles.css       # Casino-slate & emerald dark theme
├── AGENTS.md            # Repository rules & guidelines
├── PROMPT_LOG.md        # Session & prompt history ($LOG_SESSION)
├── VERSION              # Semantic version (0.8.0)
└── package.json
```
