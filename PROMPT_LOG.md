# Session & Prompt Provenance Log

This log tracks prompts, key decisions, tool actions, and turn summaries per the `$LOG_SESSION` rule.

---

## Session 2026-12-08

### Turn 1: Initialize `blackjack_cc` Repository & Build CountEdge Trainer (`v0.1.0`)
- **Prompt**:
  > Build a webapp to help learn blackjack card counting.
  > (Clarifications: standalone repository at `d:\blackjack_cc` with remote `git@github.com:stevenhollett/blackjack_cc.git`; `/goal create the app, do what you need to do. I'll check back at finish`.)
- **Actions Taken**:
  1. Initialized `d:\blackjack_cc` on branch `main` with empty `.gitignore` (`"Initial commit"`), added `.agents-rules` submodule (`git@github.com:stevenhollett/agents.git`), copied `AGENTS.md`, and set `origin` to `git@github.com:stevenhollett/blackjack_cc.git`.
  2. Scaffolded React + TypeScript + Vite + Vitest project (`package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `index.html`, `VERSION` at `0.1.0`).
  3. Implemented pure domain engine in `src/engine/` (`types.ts`, `shoe.ts`, `counting.ts`, `blackjack.ts`, `strategy.ts`) covering Hi-Lo tagging, half-deck True Count conversion, 1–12 unit bet spread, multi-hand blackjack rules with unrevealed hole-card counting invariant, multi-deck Basic Strategy, and Illustrious 18 + Fab 4 deviations.
  4. Added 18 Vitest unit tests across 4 test suites in `src/engine/__tests__/` and verified all pass (`npm run test`).
  5. Built responsive casino-slate UI with 5 interactive views (`AcademyView`, `SpeedDrillView`, `TrueCountDrillView`, `StrategyDrillView`, `BlackjackTableView`), `PlayingCard`, `DiscardTray`, and `localStorage` stats (`useTrainerStats`).
  6. Ran automated verification (`npm run test`: 4 suites / 18 tests passed; `npm run build`: clean TypeScript + Vite production bundle). Attempted Chrome DevTools live browser check, which could not connect (`DevToolsActivePort` not active).

### Turn 2: Configure GitHub Pages Deployment (`v0.2.0`)
- **Prompt**:
  > I can't test local. Push to github
  > 1 *(Confirmed Option 1 to configure GitHub Pages deployment with relative Vite base path, workflow, and `gh-pages` branch.)*
- **Actions Taken**:
  1. Configured `base: './'` in `vite.config.ts` so built assets resolve cleanly on GitHub Pages.
  2. Added `.github/workflows/deploy.yml` to run `npm ci`, `npm run test`, `npm run build`, and deploy `./dist` to GitHub Pages.
  3. Bumped semantic version to `0.2.0` across `VERSION`, `package.json`, `package-lock.json`, `README.md`, and `src/App.tsx`.
  4. Verified `npm run test` and `npm run build` (`dist/index.html` relative `./assets/` paths) and published both `main` and `gh-pages` branches to `git@github.com:stevenhollett/blackjack_cc.git`.

### Turn 3: Add Basic Strategy & Bet Sizing Modes, Strategy Chart, Count Self-Test & Misplay History (`v0.3.0`)
- **Prompt**:
  > New features to add:
  > - add a basic strategy learning mode that can be turned on that tells the user the recommended play when they misplay
  > - add a basic strategy chart that can be shown
  > - allow the user to hide the count so they can test themselves to see if they've kept it correctly
  > - add some strategy when it comes to bet size on favourable (and unfavourable) counts. like basic strategy, have an option to inform the user when they have mis-bet given the count
  > - keep a history of misplayed hands so the user can review
- **Actions Taken**:
  1. Extended `src/engine/counting.ts` with `BetSpreadProfile` (`1–12` standard and `1–6` conservative), unfavourable/neutral/favourable regime guidance, `evaluateBetDecision`, and `BET_STRATEGY_GUIDE_ROWS`.
  2. Updated `src/engine/strategy.ts` to distinguish S17 vs H17 soft charts accurately and added `getEffectiveCharts`, `getChartHighlightTarget`, and tactical coaching explanations.
  3. Added persistent `mistakeHistory` and learning mode preferences to `src/state/useTrainerStats.ts`.
  4. Built `StrategyChartPanel.tsx` (rule-matched Basic Strategy matrices with active spot highlight, Bet Sizing Strategy guide, and Illustrious 18 reference) and `MistakeHistoryPanel.tsx` (Misplayed Hands, Mis-Bets, top recurring leaks, and Chart inspection).
  5. Upgraded `BlackjackTableView.tsx` and `StrategyDrillView.tsx` with toggleable Basic Strategy Mode & Bet Sizing Mode alerts, `Hide Count` + inline `Test Your Count` self-check, Strategy Chart drawer, and Misplayed Hands review.
  6. Added unit and React Testing Library UI integration tests (`TableLearningFeatures.test.tsx`), verified `npm run test` and `npm run build`, bumped version to `0.3.0`, and pushed `main` and `gh-pages` to GitHub.

### Turn 4: Add Complete Mouse-Free Keyboard Shortcuts (`v0.4.0`)
- **Prompt**:
  > Add keyboard shortcuts so I don't need to use the mouse
- **Actions Taken**:
  1. Created `src/components/KeyboardShortcutsModal.tsx` (`?` cheat-sheet dialog) and added global tab shortcuts (`Alt+1`–`Alt+5`, `[` / `]`, `?`, `Esc` blur/close) in `src/App.tsx`.
  2. Expanded `BlackjackTableView.tsx` keyboard controls to cover bet tier selection (`1`–`5`), `±1u` adjustment (`-`/`+`/`←`/`→`), Insurance (`Y`/`N`/`Space`), play actions (`H`/`S`/`D`/`P`/`R`), learning toggles (`B`, `V`, `K`, `C`, `T` focusing self-test input), drawers (`G`, `M`, `O`), and `Shift+R` reshuffle.
  3. Added zero-mouse keyboard shortcuts across `SpeedDrillView.tsx`, `TrueCountDrillView.tsx`, `StrategyDrillView.tsx`, and `AcademyView.tsx`.
  4. Added `src/__tests__/KeyboardShortcuts.test.tsx`, bumped version to `0.4.0`, verified `npm run test` and `npm run build`, and pushed `main` and `gh-pages` to GitHub.

### Turn 5: Hide Keyboard Shortcut Labels on Mobile (`v0.4.1`)
- **Prompt**:
  > Hide the keyboard shortcut labels on mobile since they aren't useful there
- **Actions Taken**:
  1. Added `@media (max-width: 768px), (hover: none) and (pointer: coarse)` rule in `src/styles.css` hiding `.shortcut-only` and `.kbd-hint`.
  2. Wrapped visible shortcut labels across `App.tsx`, `BlackjackTableView.tsx`, `SpeedDrillView.tsx`, `TrueCountDrillView.tsx`, and `StrategyDrillView.tsx` in `.shortcut-only`.
  3. Added mobile shortcut-label test coverage in `src/__tests__/KeyboardShortcuts.test.tsx`.
  4. Bumped version to `0.4.1`, verified `npm run test` and `npm run build`, and pushed `main` and `gh-pages` to GitHub.

### Turn 6: Fix GitHub Pages Workflow Environment Protection Failure (`v0.4.2`)
- **Prompt**:
  > I'm getting this email: Deploy CountEdge to GitHub Pages: Some jobs were not successful (deploy / Failed in 1 second)
- **Actions Taken**:
  1. Inspected GitHub Actions job annotations via GitHub API and identified root cause: the repository's Pages `github-pages` environment protection rule permits only `gh-pages`, rejecting `actions/deploy-pages@v4` triggered from `main`.
  2. Updated `.github/workflows/deploy.yml` to test, build, and force-push `./dist` (with `.nojekyll`) directly to the `gh-pages` branch on pushes to `main`.
  3. Bumped semantic version to `0.4.2` across `VERSION`, `package.json`, `package-lock.json`, `README.md`, and `src/App.tsx`.
  4. Verified `npm run test` and `npm run build`, pushed `main`, and verified the live GitHub Actions workflow run succeeded.

### Turn 7: Upgrade GitHub Actions Workflow to Node.js 24 (`v0.4.3`)
- **Prompt**:
  > Annotations
  > 1 warning
  > build-and-deploy
  > Node.js 20 is deprecated. The following actions target Node.js 20 but are being forced to run on Node.js 24: actions/checkout@v4, actions/setup-node@v4. For more information see: https://github.blog/changelog/2025-09-19-deprecation-of-node-20-on-github-actions-runners/
- **Actions Taken**:
  1. Upgraded `actions/checkout` and `actions/setup-node` from `@v4` to `@v7` (`node24` runtime) and updated `node-version` to `'24'` in `.github/workflows/deploy.yml`.
  2. Bumped semantic version to `0.4.3` across `VERSION`, `package.json`, `package-lock.json`, `README.md`, and `src/App.tsx`.
  3. Verified `npm run test` and `npm run build` locally, pushed `main`, and verified the GitHub Actions `build-and-deploy` job completed with 0 warnings.

### Turn 8: Format Fractional Money Values to Two Decimal Places (`v0.4.4`)
- **Prompt**:
  > show money values to two decimal places wherever it may only be showing to one.
- **Actions Taken**:
  1. Added `formatMoney` helper in `src/state/useTrainerStats.ts` so fractional dollar amounts always display two decimal places while keeping whole dollars clean.
  2. Applied `formatMoney` across all dynamic dollar displays in `src/components/BlackjackTableView.tsx` (Bankroll, Round Net, hand wager pill, Deal Hand button, and HUD Recommended Bet).
  3. Added unit and UI test coverage in `src/__tests__/TableLearningFeatures.test.tsx` verifying two-decimal rendering for Surrender (`-$12.50` / `$987.50`) and 3:2 Blackjack (`+$37.50` / `$1,037.50`).
  4. Bumped semantic version to `0.4.4` across `VERSION`, `package.json`, `package-lock.json`, `README.md`, and `src/App.tsx`, and verified `npm run test` and `npm run build`.

---

## Session 2026-12-09

### Turn 9: Clarify 3+ Card Soft Double Fallbacks & Chart Legend (`v0.4.5`)
- **Prompt**:
  > Is this a bug? *(Screenshot showing 3-card Soft 17 `3♦, A♦, 3♠` vs Dealer `4♠` with Basic Strategy Tip recommending `HIT` after user played `STAND`)*
  > 1 *(Confirmed Option 1 to clarify the coach tip and chart legend for 3+ card `D` / `Ds` soft hands.)*
- **Actions Taken**:
  1. Explained that `HIT` on 3-card Soft 17 vs `4` is standard multi-deck Basic Strategy (2-card `D` falls back to `HIT` when doubling is unavailable on 3+ cards, and Soft 17 is never stood on).
  2. Updated `src/engine/strategy.ts` so `getBasicStrategyReason` explains `D` (`Double, else Hit`), `Ds` (`Double, else Stand`), and standard soft hits, and added optional `canDouble` metadata to `ChartHighlightTarget` / `getChartHighlightTarget`.
  3. Updated `src/components/BlackjackTableView.tsx` to pass `canDouble` when building active-hand chart highlight targets.
  4. Updated `src/components/StrategyChartPanel.tsx` and `src/components/AcademyView.tsx` to display `D = Double (else Hit)` and `Ds = Double (else Stand)` in chart legends and clarify `Chart Play: D (Double, else Hit → HIT)` / `Ds (Double, else Stand → STAND)` in the highlight banner when doubling is unavailable.
  5. Added unit tests in `src/engine/__tests__/strategy.test.ts` and UI integration test in `src/__tests__/TableLearningFeatures.test.tsx`.
  6. Bumped semantic version to `0.4.5` across `VERSION`, `package.json`, `package-lock.json`, `README.md`, and `src/App.tsx`, verified `npm run test` and `npm run build`, and pushed to `origin`.

### Turn 10: Add Bug Reporting & Release Version Rules, Report Bug Link & Update Notification Banner (`v0.5.0`)
- **Prompt**:
  > Add to repo init rules for all agents to have an appropriate place to report bugs (in this case https://github.com/stevenhollett/blackjack_cc/issues) and generally to include bur reporting links within apps.
  > Also add a rule for a generic place to look for the latest release/build number.
  > Add a bug reporting link in this app.
  > Add a dismissable notification on the UI if a new version of the project is available. Offer to "Refresh to update" with a link that refreshes the page.
- **Actions Taken**:
  1. Rebased `.agents-rules` onto upstream `v1.10.0` (`083ba1b`), added Step 5 (Bug Reporting Destination) to `$INIT_REPO`, added `$BUG_REPORTING` and `$RELEASE_VERSION` rules to `AGENTS.md` and `README.md`, bumped the `agents` rules template to `v1.11.0`, tagged `v1.11.0`, pushed to `stevenhollett/agents`, and synced root `AGENTS.md`.
  2. Added `public/version.json` (`{ "version": "0.5.0" }`) and `src/version.ts` (`APP_VERSION`, `BUG_REPORT_URL`, `isNewerVersion`, `fetchLatestVersion`, `reloadApp`).
  3. Updated `src/App.tsx` and `src/styles.css` to add an accessible **Report Bug** link in the footer (`https://github.com/stevenhollett/blackjack_cc/issues`) and a cache-busted `./version.json` check showing a dismissible **"Refresh to update"** notification banner when a newer release is deployed.
  4. Added unit and UI integration tests in `src/__tests__/VersionAndBugReport.test.tsx`.
  5. Bumped semantic version to `0.5.0` across `VERSION`, `public/version.json`, `package.json`, `package-lock.json`, and `README.md`, verified `npm run test` and `npm run build`, and pushed to `origin`.

### Turn 11: Add Screenshot Attachment Option to Bug Reporting (`v0.6.0`)
- **Prompt**:
  > Make the bug report offer to attach a screen shot, if possible.
- **Actions Taken**:
  1. Created `src/bugReport.ts` with zero-dependency DOM-to-PNG capture (`captureElementScreenshot` via same-origin CSS + SVG `foreignObject` → `<canvas>`), file upload wrapping (`fileToScreenshotAttachment`), clipboard image copy (`copyScreenshotToClipboard`), PNG download fallback (`downloadScreenshot`), and pre-filled GitHub issue URL generation (`buildGitHubBugIssueUrl`).
  2. Created `src/components/BugReportModal.tsx` and added modal/preview styling in `src/styles.css` offering screenshot preview, **Attach a screenshot** toggle, **Retake Screen**, **Choose Image...**, **Copy Image**, **Download PNG**, and one-click **Copy Screenshot & Open GitHub Issue** (with automatic PNG download fallback if clipboard image write is unsupported).
  3. Wired pre-modal screen capture and `BugReportModal` into `src/App.tsx` (preserving standard `href` + `target="_blank"` semantics on the footer **Report Bug** link and adding `Escape` close + blob URL cleanup).
  4. Expanded `src/__tests__/VersionAndBugReport.test.tsx` to cover auto-captured screenshot preview, clipboard + GitHub issue URL submission, PNG download fallback, file upload attachment, and unchecking screenshot attachment.
  5. Bumped semantic version to `0.6.0` across `VERSION`, `public/version.json`, `package.json`, `package-lock.json`, and `README.md`, verified `npm run test` and `npm run build`, and pushed to `origin`.

### Turn 12: Add Clickable Version History Modal (`v0.7.0`)
- **Prompt**:
  > Clicking on the version should bring up the version history
- **Actions Taken**:
  1. Created `src/versionHistory.ts` containing structured release entries (`v0.1.0` through `v0.7.0`) and `GITHUB_COMMITS_URL`.
  2. Created `src/components/VersionHistoryModal.tsx` and added styles in `src/styles.css` for the clickable `.version-badge--btn` footer pill and the release history dialog (highlighting the current version and linking to the GitHub commit log).
  3. Updated `src/App.tsx` to make the footer version badge a clickable button opening `VersionHistoryModal` and closing on `Escape`.
  4. Updated `src/__tests__/VersionAndBugReport.test.tsx` to assert `VERSION_HISTORY[0].version === APP_VERSION` and test opening/closing the Version History modal from the footer badge.
  5. Bumped semantic version to `0.7.0` across `VERSION`, `public/version.json`, `package.json`, `package-lock.json`, and `README.md`, verified `npm run test` and `npm run build`, and pushed to `origin`.

### Turn 13: Add 60s Active-Play Update Checks & Manual Check for Updates Button (`v0.8.0`)
- **Prompt**:
  > 1, then tell me about the ways I could measure usage
- **Actions Taken**:
  1. Added `UpdateCheckStatus` in `src/version.ts` and prepended the `v0.8.0` release entry in `src/versionHistory.ts`.
  2. Updated `src/components/VersionHistoryModal.tsx` and `src/styles.css` with a **Check for Updates** button and inline status banner (`up-to-date`, `update-available` with **Refresh to update**, or `error`).
  3. Updated `src/App.tsx` to trigger 60-second throttled update checks during active single-tab play (`pointerdown`, `keydown`, and `stats.tableHandsPlayed`) without polling timers, and wired `onCheckForUpdates` (`force: true`) to `VersionHistoryModal`.
  4. Updated and expanded `src/__tests__/VersionAndBugReport.test.tsx` to cover manual update checks and 60-second active-play checks.
  5. Bumped semantic version to `0.8.0` across `VERSION`, `public/version.json`, `package.json`, `package-lock.json`, and `README.md`, verified `npm run test` and `npm run build`, and pushed to `origin`.

### Turn 14: Persist Active Training Section Across Page Refreshes (`v0.9.0`)
- **Prompt**:
  > When refreshing, return to the same section (i.e. Academy, Speed Drill, etc.)
- **Actions Taken**:
  1. Persisted `activeTab` in `localStorage` (`blackjack_cc_active_tab_v1`) and restored/validated it on startup in `src/App.tsx`.
  2. Prepended the `v0.9.0` release entry to `src/versionHistory.ts`.
  3. Added unit/UI tests in `src/__tests__/VersionAndBugReport.test.tsx` verifying section persistence across remounts (`Speed Drill`, `Blackjack Table` via `Alt+5`) and safe fallback to `Academy`.
  4. Bumped semantic version to `0.9.0` across `VERSION`, `public/version.json`, `package.json`, `package-lock.json`, and `README.md`, verified `npm run test` and `npm run build`, and pushed to `origin`.

### Turn 15: Preserve Active Section & Bust HTML Cache Across Version Updates (`v0.9.1`)
- **Prompt**:
  > It didn't work when I clicked Refresh to update. Can it work across versions?
- **Actions Taken**:
  1. Updated `reloadApp` and added `buildUpdateReloadUrl` in `src/version.ts` to navigate with `?_v=<targetVersion>&_tab=<section>` (busting GitHub Pages HTML cache and passing the active section explicitly across versions).
  2. Updated `src/App.tsx` and `src/components/VersionHistoryModal.tsx` to pass the version/section to `reloadApp`, restore `_tab` on startup before `localStorage` fallback, and strip `_v`/`_tab` from the address bar via `window.history.replaceState`.
  3. Prepended the `v0.9.1` release entry to `src/versionHistory.ts` and expanded `src/__tests__/VersionAndBugReport.test.tsx`.
  4. Bumped semantic version to `0.9.1` across `VERSION`, `public/version.json`, `package.json`, `package-lock.json`, and `README.md`, verified `npm run test` and `npm run build`, and pushed to `origin`.
