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
