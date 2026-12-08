import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Layers, RefreshCw } from 'lucide-react';
import { isEditableElement } from '../App';
import {
  getExactTrueCount,
  getRecommendedBetUnits,
  getTrueCount,
  isTrueCountAnswerAcceptable,
} from '../engine/counting';
import { AccuracyStat, formatAccuracy } from '../state/useTrainerStats';
import { DiscardTray } from './DiscardTray';

interface TrueCountDrillViewProps {
  accuracy: AccuracyStat;
  streak: number;
  bestStreak: number;
  onRecord: (isCorrect: boolean) => void;
}

interface TrueCountScenario {
  totalDecks: 6 | 8;
  seenCardsCount: number;
  runningCount: number;
}

function generateScenario(preferredDecks?: 6 | 8): TrueCountScenario {
  const totalDecks: 6 | 8 = preferredDecks ?? (Math.random() < 0.7 ? 6 : 8);
  const minSeen = Math.round(totalDecks * 52 * 0.14);
  const maxSeen = Math.round(totalDecks * 52 * 0.78);
  const seenCardsCount = minSeen + Math.floor(Math.random() * (maxSeen - minSeen));
  // Realistic running count range [-16, +22]
  const runningCount = Math.floor(Math.random() * 39) - 16;
  return { totalDecks, seenCardsCount, runningCount };
}

export function TrueCountDrillView({
  accuracy,
  streak,
  bestStreak,
  onRecord,
}: TrueCountDrillViewProps) {
  const [deckFilter, setDeckFilter] = useState<'mix' | 6 | 8>('mix');
  const [scenario, setScenario] = useState<TrueCountScenario>(() => generateScenario());

  const [estDecksLeft, setEstDecksLeft] = useState<number>(3);
  const [userTc, setUserTc] = useState<string>('0');
  const [userBetUnits, setUserBetUnits] = useState<number>(1);
  const tcInputRef = useRef<HTMLInputElement>(null);
  const [submitted, setSubmitted] = useState<{
    isDecksOk: boolean;
    isTcOk: boolean;
    isBetOk: boolean;
    actualDecksLeft: number;
    exactTc: number;
    standardTc: number;
    recommendedUnits: number;
  } | null>(null);

  const nextScenario = useCallback(
    (filterOverride?: 'mix' | 6 | 8) => {
      const activeFilter = filterOverride ?? deckFilter;
      const next = generateScenario(activeFilter === 'mix' ? undefined : activeFilter);
      setScenario(next);
      setEstDecksLeft(Math.round((next.totalDecks / 2) * 2) / 2);
      setUserTc('');
      setUserBetUnits(1);
      setSubmitted(null);
    },
    [deckFilter]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitted) {
      nextScenario();
      return;
    }
    const parsedTc = Number(userTc);
    if (userTc.trim() === '' || Number.isNaN(parsedTc)) return;

    const actualDecksLeft = Math.max(0.25, (scenario.totalDecks * 52 - scenario.seenCardsCount) / 52);
    const exactTc = getExactTrueCount(scenario.runningCount, actualDecksLeft);
    const standardTc = getTrueCount(scenario.runningCount, actualDecksLeft);
    const recommendedUnits = getRecommendedBetUnits(standardTc).units;

    const isDecksOk = Math.abs(estDecksLeft - actualDecksLeft) <= 0.65;
    const isTcOk = isTrueCountAnswerAcceptable(
      parsedTc,
      scenario.runningCount,
      actualDecksLeft
    );
    const isBetOk = userBetUnits === recommendedUnits;

    onRecord(isTcOk && isBetOk);

    setSubmitted({
      isDecksOk,
      isTcOk,
      isBetOk,
      actualDecksLeft,
      exactTc,
      standardTc,
      recommendedUnits,
    });
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isEditableElement(e.target) || e.key === '?') return;
      if (e.key === '[' || e.key === ']') return;

      const key = e.key.toLowerCase();
      if (submitted) {
        if (e.code === 'Space' || key === 'enter') {
          e.preventDefault();
          nextScenario();
        }
        return;
      }

      if (e.key === 'ArrowLeft' || e.key === '-') {
        e.preventDefault();
        setEstDecksLeft((d) => Math.max(0.5, Math.round((d - 0.5) * 2) / 2));
        return;
      }
      if (e.key === 'ArrowRight' || e.key === '=' || e.key === '+') {
        e.preventDefault();
        setEstDecksLeft((d) =>
          Math.min(scenario.totalDecks - 0.5, Math.round((d + 0.5) * 2) / 2)
        );
        return;
      }
      if (/^[1-5]$/.test(e.key)) {
        const tiers = [1, 2, 4, 8, 12];
        const chosen = tiers[Number(e.key) - 1];
        if (chosen !== undefined) {
          e.preventDefault();
          setUserBetUnits(chosen);
        }
        return;
      }
      if (key === 't') {
        e.preventDefault();
        tcInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [nextScenario, scenario.totalDecks, submitted]);

  return (
    <div className="view-stack">
      <div className="panel mode-header-panel">
        <div>
          <h2 className="section-title">True Count &amp; Discard Tray Estimation</h2>
          <p className="section-subtitle">
            Read the discard tray by sight, convert Running Count to True Count, and pick the
            optimal 1–12 unit wager.
          </p>
        </div>

        <div className="mini-kpi-row">
          <div className="mini-kpi">
            <span className="mini-kpi__label">Accuracy</span>
            <span className="mini-kpi__val mono">{formatAccuracy(accuracy)}</span>
          </div>
          <div className="mini-kpi">
            <span className="mini-kpi__label">Streak</span>
            <span className="mini-kpi__val mono text-emerald">{streak}</span>
          </div>
          <div className="mini-kpi">
            <span className="mini-kpi__label">Best Streak</span>
            <span className="mini-kpi__val mono text-gold">{bestStreak}</span>
          </div>
        </div>
      </div>

      <div className="panel drill-stage">
        <div className="drill-toolbar">
          <div className="segmented">
            <button
              type="button"
              className={deckFilter === 'mix' ? 'is-active' : ''}
              onClick={() => {
                setDeckFilter('mix');
                nextScenario('mix');
              }}
            >
              6D &amp; 8D Mix
            </button>
            <button
              type="button"
              className={deckFilter === 6 ? 'is-active' : ''}
              onClick={() => {
                setDeckFilter(6);
                nextScenario(6);
              }}
            >
              6-Deck Shoe
            </button>
            <button
              type="button"
              className={deckFilter === 8 ? 'is-active' : ''}
              onClick={() => {
                setDeckFilter(8);
                nextScenario(8);
              }}
            >
              8-Deck Shoe
            </button>
          </div>

          <span className="badge-outline">
            <Layers size={14} /> {scenario.totalDecks}-Deck Shoe
          </span>
        </div>

        <div className="tc-drill-grid">
          <div className="tc-tray-column">
            <DiscardTray
              totalDecks={scenario.totalDecks}
              seenCardsCount={scenario.seenCardsCount}
              hideNumeric={!submitted}
              label="Table Discard Tray"
            />
          </div>

          <form className="tc-form-column" onSubmit={handleSubmit}>
            <div className="rc-hero-card">
              <span className="rc-hero-card__label">Current Running Count</span>
              <span
                className={`rc-hero-card__val mono ${
                  scenario.runningCount > 0
                    ? 'text-emerald'
                    : scenario.runningCount < 0
                    ? 'text-rose'
                    : ''
                }`}
              >
                {scenario.runningCount > 0 ? `+${scenario.runningCount}` : scenario.runningCount}
              </span>
            </div>

            <div className="form-block">
              <label className="form-label">
                1. Estimated Decks Remaining:{' '}
                <strong className="mono text-gold">{estDecksLeft.toFixed(1)} decks</strong>
              </label>
              <div className="step-selector">
                {[0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7].map(
                  (d) =>
                    d <= scenario.totalDecks - 0.5 && (
                      <button
                        key={d}
                        type="button"
                        disabled={Boolean(submitted)}
                        className={`chip-btn mono ${estDecksLeft === d ? 'is-active' : ''}`}
                        onClick={() => setEstDecksLeft(d)}
                      >
                        {d}
                      </button>
                    )
                )}
              </div>
            </div>

            <div className="form-block">
              <label className="form-label" htmlFor="tc-answer-input">
                2. True Count (RC ÷ Decks Left, truncated toward 0):
              </label>
              <input
                ref={tcInputRef}
                id="tc-answer-input"
                type="number"
                className="number-input mono"
                disabled={Boolean(submitted)}
                value={userTc}
                onChange={(e) => setUserTc(e.target.value)}
                placeholder="e.g. 2 or -1"
                required
              />
            </div>

            <div className="form-block">
              <label className="form-label">3. Recommended Bet (1–12 Unit Spread):</label>
              <div className="bet-unit-row">
                {[1, 2, 4, 8, 12].map((u) => (
                  <button
                    key={u}
                    type="button"
                    disabled={Boolean(submitted)}
                    className={`btn btn--chip mono ${userBetUnits === u ? 'is-selected' : ''}`}
                    onClick={() => setUserBetUnits(u)}
                  >
                    {u}u
                  </button>
                ))}
              </div>
            </div>

            {!submitted ? (
              <>
                <button type="submit" className="btn btn--primary">
                  <Check size={16} /> Check Estimation
                </button>
                <p className="muted tiny shortcut-only">
                  Shortcuts: ←/→ Decks ±0.5 • T Focus True Count • 1–5 Bet Units • Enter Submit
                </p>
              </>
            ) : (
              <div className="tc-result-panel">
                <div
                  className={`feedback-banner ${
                    submitted.isTcOk && submitted.isBetOk
                      ? 'feedback-banner--ok'
                      : 'feedback-banner--err'
                  }`}
                >
                  <div>
                    <strong>
                      {submitted.isTcOk && submitted.isBetOk
                        ? 'Clean Conversion & Bet!'
                        : 'Review Your Math'}
                    </strong>
                    <ul className="result-breakdown">
                      <li>
                        Decks Left:{' '}
                        <span className="mono">{submitted.actualDecksLeft.toFixed(2)}</span>{' '}
                        (You guessed <span className="mono">{estDecksLeft.toFixed(1)}</span>{' '}
                        {submitted.isDecksOk ? '✓ within 0.5d' : '✗ off by >0.5d'})
                      </li>
                      <li>
                        True Count:{' '}
                        <span className="mono">
                          {scenario.runningCount} ÷ {submitted.actualDecksLeft.toFixed(2)} ={' '}
                          {submitted.exactTc.toFixed(2)}
                        </span>{' '}
                        → Standard TC{' '}
                        <strong className="mono">
                          {submitted.standardTc > 0
                            ? `+${submitted.standardTc}`
                            : submitted.standardTc}
                        </strong>{' '}
                        ({submitted.isTcOk ? '✓' : '✗'})
                      </li>
                      <li>
                        Optimal Bet:{' '}
                        <strong className="mono">{submitted.recommendedUnits} units</strong> (
                        {submitted.isBetOk ? '✓' : `you chose ${userBetUnits}u`})
                      </li>
                    </ul>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => nextScenario()}
                >
                  <RefreshCw size={16} /> Next Scenario
                  <span className="shortcut-only"> (Space)</span>
                </button>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
