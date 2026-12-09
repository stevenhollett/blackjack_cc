export interface VersionReleaseEntry {
  version: string;
  date: string;
  title: string;
  highlights: readonly string[];
}

export const GITHUB_COMMITS_URL = 'https://github.com/stevenhollett/blackjack_cc/commits/main';

export const VERSION_HISTORY: readonly VersionReleaseEntry[] = [
  {
    version: '0.9.1',
    date: '2026-12-09',
    title: 'Cross-Version Update Reload & Section Handoff',
    highlights: [
      'Hardened "Refresh to update" to bust cached HTML and pass the active section across version upgrades before cleaning the URL.',
    ],
  },
  {
    version: '0.9.0',
    date: '2026-12-09',
    title: 'Remember Active Section Across Refreshes',
    highlights: [
      'Saved the active training section (Academy, Speed Drill, True Count, Strategy & I18, or Blackjack Table) so refreshing returns directly to where you left off.',
    ],
  },
  {
    version: '0.8.0',
    date: '2026-12-09',
    title: 'Active-Play Update Checks & Manual Update Check',
    highlights: [
      'Added automatic 60-second throttled update checks while actively playing hands or drills on a single tab.',
      'Added a manual "Check for Updates" button inside the Version History modal with instant status feedback.',
    ],
  },
  {
    version: '0.7.0',
    date: '2026-12-09',
    title: 'Interactive Version History',
    highlights: [
      'Clicking the footer version badge opens a Version History changelog modal covering every release.',
      'Links directly to the repository commit log on GitHub.',
    ],
  },
  {
    version: '0.6.0',
    date: '2026-12-09',
    title: 'Screenshot-Assisted Bug Reporting',
    highlights: [
      'Added an interactive Report a Bug modal that automatically captures a PNG snapshot of the current screen.',
      'Supports toggling screenshot attachment, retaking, uploading an existing image, copying to clipboard, or downloading PNG with pre-filled GitHub issues.',
    ],
  },
  {
    version: '0.5.0',
    date: '2026-12-09',
    title: 'Live Update Banner & Bug Reporting Link',
    highlights: [
      'Published ./version.json release metadata and added a dismissible "Refresh to update" notification when a newer version is deployed.',
      'Added an accessible Report Bug link in the footer pointing to GitHub Issues.',
    ],
  },
  {
    version: '0.4.5',
    date: '2026-12-09',
    title: '3+ Card Soft Double Fallback Coaching & Legend Clarity',
    highlights: [
      'Expanded Basic Strategy tips to explain D (Double, else Hit) and Ds (Double, else Stand) fallbacks on 3+ card soft hands.',
      'Updated the View on Chart banner and chart legends to distinguish D from Ds.',
    ],
  },
  {
    version: '0.4.4',
    date: '2026-12-08',
    title: 'Two-Decimal Currency Formatting',
    highlights: [
      'Formatted fractional dollar values (such as 3:2 Blackjack and Late Surrender payouts) to two decimal places across Bankroll and table controls.',
    ],
  },
  {
    version: '0.4.3',
    date: '2026-12-08',
    title: 'Node.js 24 GitHub Actions Runtime',
    highlights: [
      'Upgraded GitHub Actions checkout and setup-node steps to native Node.js 24 (@v7).',
    ],
  },
  {
    version: '0.4.2',
    date: '2026-12-08',
    title: 'GitHub Pages Branch Deployment Fix',
    highlights: [
      'Updated CI deployment workflow to publish ./dist directly to the gh-pages branch to satisfy Pages environment protection rules.',
    ],
  },
  {
    version: '0.4.1',
    date: '2026-12-08',
    title: 'Cleaner Mobile Touch UI',
    highlights: [
      'Hid desktop keyboard shortcut keycap hints on mobile and coarse-pointer touch viewports.',
    ],
  },
  {
    version: '0.4.0',
    date: '2026-12-08',
    title: 'Full Mouse-Free Keyboard Shortcuts',
    highlights: [
      'Added zero-mouse keyboard shortcuts across every view (betting, actions, drills, and global tab switching).',
      'Added the ? Keyboard Shortcuts reference modal.',
    ],
  },
  {
    version: '0.3.0',
    date: '2026-12-08',
    title: 'Learning Modes, Strategy Chart, Hide Count & Misplay History',
    highlights: [
      'Added toggleable Basic Strategy Mode and Bet Sizing Mode alerts on the Blackjack Table.',
      'Added rule-matched Strategy & Bet Sizing Chart drawer, Hide Count + Count Self-Test, and persistent Misplayed Hands history.',
    ],
  },
  {
    version: '0.2.0',
    date: '2026-12-08',
    title: 'GitHub Pages Deployment',
    highlights: [
      'Configured relative Vite base paths and automated GitHub Pages deployment.',
    ],
  },
  {
    version: '0.1.0',
    date: '2026-12-08',
    title: 'Initial CountEdge Release',
    highlights: [
      'Launched 5-mode Hi-Lo Card Counting Trainer: Academy, Speed Drill, True Count Drill, Strategy & Illustrious 18 Drill, and multi-hand Blackjack Table.',
    ],
  },
];
