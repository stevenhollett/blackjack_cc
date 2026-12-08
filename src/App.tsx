import { useEffect, useState } from 'react';
import {
  BookOpen,
  Brain,
  Keyboard,
  Layers,
  RotateCcw,
  Spade,
  Zap,
} from 'lucide-react';
import { AcademyView } from './components/AcademyView';
import { BlackjackTableView } from './components/BlackjackTableView';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { SpeedDrillView } from './components/SpeedDrillView';
import { StrategyDrillView } from './components/StrategyDrillView';
import { TrueCountDrillView } from './components/TrueCountDrillView';
import { useTrainerStats } from './state/useTrainerStats';

type NavTab = 'academy' | 'speed' | 'truecount' | 'strategy' | 'table';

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
  const [activeTab, setActiveTab] = useState<NavTab>('academy');
  const [shortcutsOpen, setShortcutsOpen] = useState<boolean>(false);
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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) return;

      if (e.key === 'Escape') {
        if (isEditableElement(e.target)) {
          (e.target as HTMLElement).blur();
          return;
        }
        if (shortcutsOpen) {
          e.preventDefault();
          setShortcutsOpen(false);
        }
        return;
      }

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
  }, [shortcutsOpen]);

  return (
    <div className="app-shell">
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

      <footer className="app-footer">
        <span>
          CountEdge • Hi-Lo Advantage Play Trainer
          <span className="shortcut-only"> • Press ? for Shortcuts</span>
        </span>
        <span className="version-badge mono">v0.4.1</span>
      </footer>
    </div>
  );
}

export default App;
