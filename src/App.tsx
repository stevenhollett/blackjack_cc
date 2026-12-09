import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Brain,
  Bug,
  Keyboard,
  Layers,
  RefreshCw,
  RotateCcw,
  Spade,
  X,
  Zap,
} from 'lucide-react';
import { AcademyView } from './components/AcademyView';
import { BlackjackTableView } from './components/BlackjackTableView';
import { BugReportModal } from './components/BugReportModal';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { SpeedDrillView } from './components/SpeedDrillView';
import { StrategyDrillView } from './components/StrategyDrillView';
import { TrueCountDrillView } from './components/TrueCountDrillView';
import { VersionHistoryModal } from './components/VersionHistoryModal';
import {
  BugScreenshotAttachment,
  captureElementScreenshot,
  revokeScreenshotAttachment,
} from './bugReport';
import { useTrainerStats } from './state/useTrainerStats';
import {
  ACTIVE_TAB_STORAGE_KEY,
  APP_VERSION,
  BUG_REPORT_URL,
  fetchLatestVersion,
  isNewerVersion,
  reloadApp,
  UpdateCheckStatus,
} from './version';

export { ACTIVE_TAB_STORAGE_KEY };

const VERSION_CHECK_THROTTLE_MS = 30_000;
const ACTIVE_PLAY_CHECK_INTERVAL_MS = 60_000;

type NavTab = 'academy' | 'speed' | 'truecount' | 'strategy' | 'table';

function isValidNavTab(value: unknown): value is NavTab {
  return (
    value === 'academy' ||
    value === 'speed' ||
    value === 'truecount' ||
    value === 'strategy' ||
    value === 'table'
  );
}

function loadInitialNavTab(): NavTab {
  if (typeof window === 'undefined') return 'academy';
  try {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get('_tab');
    if (isValidNavTab(fromQuery)) {
      return fromQuery;
    }
  } catch {
    // Ignore URL parse errors
  }
  try {
    const saved = window.localStorage.getItem(ACTIVE_TAB_STORAGE_KEY);
    return isValidNavTab(saved) ? saved : 'academy';
  } catch {
    return 'academy';
  }
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof BookOpen }> = [
  { id: 'academy', label: 'Academy', icon: BookOpen },
  { id: 'speed', label: 'Speed Drill', icon: Zap },
  { id: 'truecount', label: 'True Count', icon: Layers },
  { id: 'strategy', label: 'Strategy & I18', icon: Brain },
  { id: 'table', label: 'Blackjack Table', icon: Spade },
];

export function isEditableElement(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>(loadInitialNavTab);
  const [shortcutsOpen, setShortcutsOpen] = useState<boolean>(false);
  const [bugModalOpen, setBugModalOpen] = useState<boolean>(false);
  const [bugCapturing, setBugCapturing] = useState<boolean>(false);
  const [bugScreenshot, setBugScreenshot] = useState<BugScreenshotAttachment | null>(null);
  const [versionHistoryOpen, setVersionHistoryOpen] = useState<boolean>(false);
  const [availableVersion, setAvailableVersion] = useState<string | null>(null);
  const [dismissedVersion, setDismissedVersion] = useState<string | null>(null);
  const appShellRef = useRef<HTMLDivElement>(null);
  const lastVersionCheckRef = useRef<number>(0);
  const didMountTabRef = useRef<boolean>(false);
  const didMountHandsRef = useRef<boolean>(false);
  const {
    stats,
    toggleLessonComplete,
    recordSpeedTag,
    recordDeckCountdown,
    recordTrueCountDrill,
    recordStrategyDrill,
    recordTableBet,
    recordTablePlay,
    recordTableSpotCheck,
    recordTableSettlement,
    addMistakeRecord,
    removeMistakeRecord,
    clearMistakeHistory,
    updatePreferences,
    resetBankroll,
    resetStats,
  } = useTrainerStats();

  const closeBugModal = useCallback(() => {
    setBugModalOpen(false);
    setBugScreenshot((prev) => {
      revokeScreenshotAttachment(prev);
      return null;
    });
  }, []);

  const handleOpenBugModal = useCallback(async (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
      return;
    }
    e.preventDefault();
    setBugCapturing(true);
    const snap = await captureElementScreenshot(appShellRef.current);
    setBugScreenshot((prev) => {
      revokeScreenshotAttachment(prev);
      return snap;
    });
    setBugCapturing(false);
    setBugModalOpen(true);
  }, []);

  const handleRetakeBugScreenshot = useCallback(async () => {
    setBugScreenshot((prev) => {
      revokeScreenshotAttachment(prev);
      return null;
    });
    setBugModalOpen(false);
    setBugCapturing(true);
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });
    const snap = await captureElementScreenshot(appShellRef.current);
    setBugScreenshot(snap);
    setBugCapturing(false);
    setBugModalOpen(true);
  }, []);

  const handleReplaceBugScreenshot = useCallback((next: BugScreenshotAttachment | null) => {
    setBugScreenshot((prev) => {
      revokeScreenshotAttachment(prev);
      return next;
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) return;

      if (e.key === 'Escape') {
        if (isEditableElement(e.target)) {
          (e.target as HTMLElement).blur();
          return;
        }
        if (bugModalOpen) {
          e.preventDefault();
          closeBugModal();
          return;
        }
        if (versionHistoryOpen) {
          e.preventDefault();
          setVersionHistoryOpen(false);
          return;
        }
        if (shortcutsOpen) {
          e.preventDefault();
          setShortcutsOpen(false);
        }
        return;
      }

      if (bugModalOpen || versionHistoryOpen) return;
      if (isEditableElement(e.target)) return;

      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
        return;
      }

      if (e.altKey) {
        const digitMatch = /^Digit([1-5])$/.exec(e.code) ?? /^([1-5])$/.exec(e.key);
        if (digitMatch) {
          const idx = Number(digitMatch[1]) - 1;
          if (NAV_ITEMS[idx]) {
            e.preventDefault();
            setActiveTab(NAV_ITEMS[idx].id);
          }
        }
        return;
      }

      if (e.key === '[') {
        e.preventDefault();
        setActiveTab((prev) => {
          const idx = NAV_ITEMS.findIndex((item) => item.id === prev);
          const nextIdx = (idx - 1 + NAV_ITEMS.length) % NAV_ITEMS.length;
          return NAV_ITEMS[nextIdx].id;
        });
      } else if (e.key === ']') {
        e.preventDefault();
        setActiveTab((prev) => {
          const idx = NAV_ITEMS.findIndex((item) => item.id === prev);
          const nextIdx = (idx + 1) % NAV_ITEMS.length;
          return NAV_ITEMS[nextIdx].id;
        });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bugModalOpen, closeBugModal, shortcutsOpen, versionHistoryOpen]);

  const checkForUpdate = useCallback(
    async (options?: {
      signal?: AbortSignal;
      force?: boolean;
      minIntervalMs?: number;
    }): Promise<UpdateCheckStatus> => {
      const force = options?.force ?? false;
      const minInterval = options?.minIntervalMs ?? VERSION_CHECK_THROTTLE_MS;
      const now = Date.now();
      if (!force && now - lastVersionCheckRef.current < minInterval) {
        return { state: 'throttled' };
      }
      lastVersionCheckRef.current = now;

      const latest = await fetchLatestVersion(options?.signal);
      if (options?.signal?.aborted) {
        return { state: 'throttled' };
      }
      if (!latest) {
        return { state: 'error' };
      }
      if (isNewerVersion(latest, APP_VERSION)) {
        setAvailableVersion(latest);
        if (force) {
          setDismissedVersion(null);
        }
        return { state: 'update-available', version: latest };
      }
      return { state: 'up-to-date', version: latest };
    },
    []
  );

  useEffect(() => {
    const controller = new AbortController();
    void checkForUpdate({ signal: controller.signal, force: true });

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void checkForUpdate({ signal: controller.signal, force: true });
      }
    };
    const onFocus = () => {
      void checkForUpdate({ signal: controller.signal });
    };
    const onOnline = () => {
      void checkForUpdate({ signal: controller.signal, force: true });
    };
    const onActiveInteraction = () => {
      void checkForUpdate({
        signal: controller.signal,
        minIntervalMs: ACTIVE_PLAY_CHECK_INTERVAL_MS,
      });
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', onFocus);
    window.addEventListener('online', onOnline);
    window.addEventListener('pointerdown', onActiveInteraction, { passive: true });
    window.addEventListener('keydown', onActiveInteraction, { passive: true });

    return () => {
      controller.abort();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('pointerdown', onActiveInteraction);
      window.removeEventListener('keydown', onActiveInteraction);
    };
  }, [checkForUpdate]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('_v') || url.searchParams.has('_tab')) {
        url.searchParams.delete('_v');
        url.searchParams.delete('_tab');
        const cleanUrl = `${url.pathname}${url.search}${url.hash}`;
        window.history.replaceState(null, '', cleanUrl);
      }
    } catch {
      // Ignore history errors
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(ACTIVE_TAB_STORAGE_KEY, activeTab);
    } catch {
      // Ignore storage quota / private mode errors
    }
  }, [activeTab]);

  useEffect(() => {
    if (!didMountTabRef.current) {
      didMountTabRef.current = true;
      return;
    }
    void checkForUpdate();
  }, [activeTab, checkForUpdate]);

  useEffect(() => {
    if (!didMountHandsRef.current) {
      didMountHandsRef.current = true;
      return;
    }
    void checkForUpdate({ minIntervalMs: ACTIVE_PLAY_CHECK_INTERVAL_MS });
  }, [stats.tableHandsPlayed, checkForUpdate]);

  const activeTabLabel = NAV_ITEMS.find((item) => item.id === activeTab)?.label ?? 'CountEdge';

  return (
    <div className="app-shell" ref={appShellRef}>
      <header className="app-header">
        <div className="brand">
          <div className="brand__badge">
            <Spade size={20} />
          </div>
          <div>
            <h1 className="brand__title">CountEdge</h1>
            <p className="brand__subtitle">Hi-Lo Blackjack Card Counting Trainer</p>
          </div>
        </div>

        <nav className="main-nav" aria-label="Training Modes">
          {NAV_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-btn ${active ? 'is-active' : ''}`}
                title={`Shortcut: Alt+${idx + 1} (or [ / ])`}
                onClick={() => setActiveTab(item.id)}
              >
                <Icon size={16} />
                <span>{item.label}</span>
                <kbd className="kbd-hint mono" aria-hidden="true">
                  {idx + 1}
                </kbd>
              </button>
            );
          })}
        </nav>

        <div className="header-right-actions">
          <button
            type="button"
            className="btn btn--ghost btn--sm shortcut-only"
            onClick={() => setShortcutsOpen((prev) => !prev)}
            title="Show keyboard shortcuts (?)"
          >
            <Keyboard size={14} /> Shortcuts (?)
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--sm reset-all-btn"
            onClick={resetStats}
            title="Reset all saved training statistics"
          >
            <RotateCcw size={14} /> Reset Stats
          </button>
        </div>
      </header>

      {availableVersion && availableVersion !== dismissedVersion && (
        <div className="update-banner" role="status" aria-live="polite">
          <div className="update-banner__content">
            <RefreshCw size={16} className="update-banner__icon" />
            <span>
              New version <strong className="mono">v{availableVersion}</strong> is available.{' '}
              <a
                href="#refresh-to-update"
                className="update-banner__link"
                onClick={(e) => {
                  e.preventDefault();
                  reloadApp(availableVersion, activeTab);
                }}
              >
                Refresh to update
              </a>
            </span>
          </div>
          <button
            type="button"
            className="btn btn--ghost btn--sm update-banner__dismiss"
            aria-label="Dismiss update notification"
            onClick={() => setDismissedVersion(availableVersion)}
          >
            <X size={15} />
          </button>
        </div>
      )}

      <main className="app-main">
        {activeTab === 'academy' && (
          <AcademyView
            completedLessons={stats.completedLessons}
            onToggleLesson={toggleLessonComplete}
          />
        )}

        {activeTab === 'speed' && (
          <SpeedDrillView
            bestDeckSec={stats.speedBestDeckSec}
            tagAccuracy={stats.speedTagAccuracy}
            deckAccuracy={stats.speedDeckAccuracy}
            onRecordTag={recordSpeedTag}
            onRecordDeck={recordDeckCountdown}
          />
        )}

        {activeTab === 'truecount' && (
          <TrueCountDrillView
            accuracy={stats.trueCountAccuracy}
            streak={stats.trueCountStreak}
            bestStreak={stats.trueCountBestStreak}
            onRecord={recordTrueCountDrill}
          />
        )}

        {activeTab === 'strategy' && (
          <StrategyDrillView
            accuracy={stats.strategyAccuracy}
            deviationAccuracy={stats.deviationAccuracy}
            mistakeHistory={stats.mistakeHistory}
            onRecord={recordStrategyDrill}
            onAddMistake={addMistakeRecord}
            onRemoveMistake={removeMistakeRecord}
            onClearMistakes={clearMistakeHistory}
          />
        )}

        {activeTab === 'table' && (
          <BlackjackTableView
            bankroll={stats.bankroll}
            handsPlayed={stats.tableHandsPlayed}
            playAccuracy={stats.tablePlayAccuracy}
            betAccuracy={stats.tableBetAccuracy}
            spotCheckAccuracy={stats.tableSpotCheckAccuracy}
            mistakeHistory={stats.mistakeHistory}
            basicStrategyCoachEnabled={stats.basicStrategyCoachEnabled}
            betSizingCoachEnabled={stats.betSizingCoachEnabled}
            countHidden={stats.countHidden}
            betSpreadProfile={stats.betSpreadProfile}
            onUpdatePreferences={updatePreferences}
            onAddMistake={addMistakeRecord}
            onRemoveMistake={removeMistakeRecord}
            onClearMistakes={clearMistakeHistory}
            onRecordBet={recordTableBet}
            onRecordPlay={recordTablePlay}
            onRecordSpotCheck={recordTableSpotCheck}
            onRecordSettlement={recordTableSettlement}
            onResetBankroll={resetBankroll}
          />
        )}
      </main>

      {shortcutsOpen && <KeyboardShortcutsModal onClose={() => setShortcutsOpen(false)} />}

      {bugModalOpen && (
        <BugReportModal
          activeTabLabel={activeTabLabel}
          screenshot={bugScreenshot}
          isCapturing={bugCapturing}
          onRetakeScreenshot={() => {
            void handleRetakeBugScreenshot();
          }}
          onReplaceScreenshot={handleReplaceBugScreenshot}
          onClose={closeBugModal}
        />
      )}

      {versionHistoryOpen && (
        <VersionHistoryModal
          onCheckForUpdates={() => checkForUpdate({ force: true })}
          onClose={() => setVersionHistoryOpen(false)}
        />
      )}

      <footer className="app-footer">
        <span>
          CountEdge • Hi-Lo Advantage Play Trainer
          <span className="shortcut-only"> • Press ? for Shortcuts</span>
        </span>
        <div className="footer-meta">
          <a
            href={BUG_REPORT_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="footer-bug-link"
            onClick={(e) => {
              void handleOpenBugModal(e);
            }}
          >
            <Bug size={14} />
            <span>{bugCapturing && !bugModalOpen ? 'Capturing...' : 'Report Bug'}</span>
          </a>
          <button
            type="button"
            className="version-badge version-badge--btn mono"
            title="View version history"
            aria-label={`Version v${APP_VERSION} — View version history`}
            onClick={() => setVersionHistoryOpen(true)}
          >
            v{APP_VERSION}
          </button>
        </div>
      </footer>
    </div>
  );
}

export default App;
