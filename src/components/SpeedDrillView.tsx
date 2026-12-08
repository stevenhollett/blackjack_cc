import { useCallback, useEffect, useMemo, useState } from 'react';
import { Gauge, Play, RotateCcw, Timer, Zap } from 'lucide-react';
import { isEditableElement } from '../App';
import { sumHiLoCount } from '../engine/counting';
import { createDeck, createShoe, shuffleCards } from '../engine/shoe';
import { Card } from '../engine/types';
import { AccuracyStat, formatAccuracy } from '../state/useTrainerStats';
import { PlayingCard } from './PlayingCard';

interface SpeedDrillViewProps {
  bestDeckSec: number | null;
  tagAccuracy: AccuracyStat;
  deckAccuracy: AccuracyStat;
  onRecordTag: (isCorrect: boolean) => void;
  onRecordDeck: (isCorrect: boolean, elapsedSec: number) => void;
}

type SpeedMode = 'reflex' | 'countdown';

function drawRandomBatch(batchSize: 1 | 2): Card[] {
  const deck = shuffleCards(createDeck(0));
  return deck.slice(0, batchSize);
}

export function SpeedDrillView({
  bestDeckSec,
  tagAccuracy,
  deckAccuracy,
  onRecordTag,
  onRecordDeck,
}: SpeedDrillViewProps) {
  const [mode, setMode] = useState<SpeedMode>('reflex');

  // --- Sub-mode A: Tag Reflex ---
  const [batchSize, setBatchSize] = useState<1 | 2>(2);
  const [reflexCards, setReflexCards] = useState<Card[]>(() => drawRandomBatch(2));
  const [reflexStartedAt, setReflexStartedAt] = useState<number>(() => performance.now());
  const [reflexFeedback, setReflexFeedback] = useState<{
    correct: boolean;
    expected: number;
    reactionMs: number;
  } | null>(null);
  const [reflexStreak, setReflexStreak] = useState<number>(0);

  const nextReflexBatch = useCallback((size: 1 | 2) => {
    setReflexCards(drawRandomBatch(size));
    setReflexStartedAt(performance.now());
    setReflexFeedback(null);
  }, []);

  const handleBatchSizeChange = (size: 1 | 2) => {
    setBatchSize(size);
    nextReflexBatch(size);
  };

  const submitReflexAnswer = useCallback(
    (guess: number) => {
      if (reflexFeedback) {
        nextReflexBatch(batchSize);
        return;
      }
      const expected = sumHiLoCount(reflexCards);
      const correct = guess === expected;
      const reactionMs = Math.round(performance.now() - reflexStartedAt);
      onRecordTag(correct);
      setReflexStreak((prev) => (correct ? prev + 1 : 0));
      setReflexFeedback({ correct, expected, reactionMs });
    },
    [batchSize, nextReflexBatch, onRecordTag, reflexCards, reflexFeedback, reflexStartedAt]
  );

  // --- Sub-mode B: Full-Deck Countdown ---
  const [deckCountSetting, setDeckCountSetting] = useState<1 | 2>(1);
  const [cardsPerStep, setCardsPerStep] = useState<1 | 2>(2);
  const [autoPlay, setAutoPlay] = useState<boolean>(false);
  const [intervalMs, setIntervalMs] = useState<number>(950);

  const [shoeCards, setShoeCards] = useState<Card[]>([]);
  const [mysteryCards, setMysteryCards] = useState<Card[]>([]);
  const [cursor, setCursor] = useState<number>(0);
  const [phase, setPhase] = useState<'idle' | 'running' | 'quiz' | 'result'>('idle');
  const [startTimeMs, setStartTimeMs] = useState<number>(0);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [userRcInput, setUserRcInput] = useState<string>('0');
  const [quizResult, setQuizResult] = useState<{
    correct: boolean;
    actualRc: number;
    mysterySum: number;
    elapsed: number;
  } | null>(null);

  const startCountdown = useCallback(() => {
    const fullShoe = createShoe(deckCountSetting);
    const heldBack = fullShoe.slice(-2);
    const playable = fullShoe.slice(0, fullShoe.length - 2);
    setShoeCards(playable);
    setMysteryCards(heldBack);
    setCursor(cardsPerStep);
    setPhase('running');
    setStartTimeMs(performance.now());
    setElapsedSec(0);
    setUserRcInput('');
    setQuizResult(null);
  }, [cardsPerStep, deckCountSetting]);

  const advanceCountdown = useCallback(() => {
    if (phase !== 'running') return;
    if (cursor >= shoeCards.length) {
      const sec = Math.round(((performance.now() - startTimeMs) / 1000) * 10) / 10;
      setElapsedSec(sec);
      setPhase('quiz');
      return;
    }
    setCursor((prev) => Math.min(shoeCards.length, prev + cardsPerStep));
  }, [cardsPerStep, cursor, phase, shoeCards.length, startTimeMs]);

  useEffect(() => {
    if (mode !== 'countdown' || phase !== 'running' || !autoPlay) return;
    const timer = window.setTimeout(() => {
      advanceCountdown();
    }, intervalMs);
    return () => window.clearTimeout(timer);
  }, [advanceCountdown, autoPlay, intervalMs, mode, phase]);

  // Live timer readout while running
  useEffect(() => {
    if (phase !== 'running') return;
    const id = window.setInterval(() => {
      setElapsedSec(Math.round(((performance.now() - startTimeMs) / 1000) * 10) / 10);
    }, 100);
    return () => window.clearInterval(id);
  }, [phase, startTimeMs]);

  const submitDeckQuiz = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(userRcInput);
    if (Number.isNaN(parsed)) return;
    const actualRc = sumHiLoCount(shoeCards);
    const mysterySum = sumHiLoCount(mysteryCards);
    const correct = parsed === actualRc;
    if (deckCountSetting === 1) {
      onRecordDeck(correct, elapsedSec);
    } else {
      onRecordTag(correct);
    }
    setQuizResult({
      correct,
      actualRc,
      mysterySum,
      elapsed: elapsedSec,
    });
    setPhase('result');
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  // Keyboard shortcuts for Reflex & Countdown
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isEditableElement(e.target) || e.key === '?') return;
      if (e.key === '[' || e.key === ']') return;

      const key = e.key.toLowerCase();
      if (key === 'm') {
        e.preventDefault();
        setMode((prev) => (prev === 'reflex' ? 'countdown' : 'reflex'));
        return;
      }

      if (mode === 'reflex') {
        if (key === 'b') {
          e.preventDefault();
          const nextSize: 1 | 2 = batchSize === 1 ? 2 : 1;
          setBatchSize(nextSize);
          nextReflexBatch(nextSize);
          return;
        }
        if (reflexFeedback) {
          if (e.code === 'Space' || key === 'enter') {
            e.preventDefault();
            nextReflexBatch(batchSize);
          }
          return;
        }
        if (batchSize === 1) {
          if (e.key === '1' || e.key === 'ArrowLeft' || e.key === '-') submitReflexAnswer(-1);
          if (e.key === '2' || e.key === 'ArrowDown' || e.key === '0') submitReflexAnswer(0);
          if (e.key === '3' || e.key === 'ArrowRight' || e.key === '=' || e.key === '+') {
            submitReflexAnswer(1);
          }
        } else {
          if (e.key === '1') submitReflexAnswer(-2);
          if (e.key === '2' || e.key === 'ArrowLeft') submitReflexAnswer(-1);
          if (e.key === '3' || e.key === 'ArrowDown') submitReflexAnswer(0);
          if (e.key === '4' || e.key === 'ArrowRight') submitReflexAnswer(1);
          if (e.key === '5') submitReflexAnswer(2);
        }
        return;
      }

      // Countdown mode
      if (key === 'a') {
        e.preventDefault();
        setAutoPlay((prev) => !prev);
        return;
      }
      if (phase === 'idle' || phase === 'result') {
        if (e.code === 'Space' || key === 'enter') {
          e.preventDefault();
          startCountdown();
        }
        return;
      }
      if (phase === 'running' && !autoPlay && e.code === 'Space') {
        e.preventDefault();
        advanceCountdown();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    advanceCountdown,
    autoPlay,
    batchSize,
    mode,
    nextReflexBatch,
    phase,
    reflexFeedback,
    startCountdown,
    submitReflexAnswer,
  ]);

  const visibleStepCards = useMemo(() => {
    if (cursor === 0) return [];
    const start = Math.max(0, cursor - cardsPerStep);
    return shoeCards.slice(start, cursor);
  }, [cardsPerStep, cursor, shoeCards]);

  const reflexChoices = batchSize === 1 ? [-1, 0, 1] : [-2, -1, 0, 1, 2];

  return (
    <div className="view-stack">
      <div className="panel mode-header-panel">
        <div>
          <h2 className="section-title">Speed Counting &amp; Deck Countdown</h2>
          <p className="section-subtitle">
            Build instant pair cancellation reflexes and beat the pro benchmark of a 1-deck countdown
            under 30 seconds.
          </p>
        </div>

        <div className="mini-kpi-row">
          <div className="mini-kpi">
            <span className="mini-kpi__label">Reflex Accuracy</span>
            <span className="mini-kpi__val mono">{formatAccuracy(tagAccuracy)}</span>
          </div>
          <div className="mini-kpi">
            <span className="mini-kpi__label">1D Accuracy</span>
            <span className="mini-kpi__val mono">{formatAccuracy(deckAccuracy)}</span>
          </div>
          <div className="mini-kpi">
            <span className="mini-kpi__label">Best 1D Time</span>
            <span className="mini-kpi__val mono text-gold">
              {bestDeckSec !== null ? `${bestDeckSec.toFixed(1)}s` : '—'}
            </span>
          </div>
        </div>
      </div>

      <div className="subtab-bar">
        <button
          type="button"
          className={`subtab-btn ${mode === 'reflex' ? 'is-active' : ''}`}
          onClick={() => setMode('reflex')}
        >
          <Zap size={16} /> Tag Reflex Drill
        </button>
        <button
          type="button"
          className={`subtab-btn ${mode === 'countdown' ? 'is-active' : ''}`}
          onClick={() => setMode('countdown')}
        >
          <Timer size={16} /> Full-Deck Countdown
        </button>
      </div>

      {mode === 'reflex' && (
        <div className="panel drill-stage">
          <div className="drill-toolbar">
            <div className="segmented">
              <button
                type="button"
                className={batchSize === 1 ? 'is-active' : ''}
                onClick={() => handleBatchSizeChange(1)}
              >
                Single Card
              </button>
              <button
                type="button"
                className={batchSize === 2 ? 'is-active' : ''}
                onClick={() => handleBatchSizeChange(2)}
              >
                2-Card Pair Cancellation
              </button>
            </div>
            <div className="streak-pill mono">Streak: {reflexStreak}</div>
          </div>

          <div className="flash-card-stage">
            {reflexCards.map((card) => (
              <PlayingCard
                key={card.id}
                card={card}
                size="lg"
                showTag={Boolean(reflexFeedback)}
              />
            ))}
          </div>

          <div className="reflex-buttons">
            {reflexChoices.map((choice) => (
              <button
                key={choice}
                type="button"
                className={`btn btn--choice mono ${
                  choice > 0 ? 'choice-pos' : choice < 0 ? 'choice-neg' : 'choice-zero'
                }`}
                onClick={() => submitReflexAnswer(choice)}
              >
                {choice > 0 ? `+${choice}` : choice}
              </button>
            ))}
          </div>

          {reflexFeedback ? (
            <div
              className={`feedback-banner ${
                reflexFeedback.correct ? 'feedback-banner--ok' : 'feedback-banner--err'
              }`}
            >
              <div>
                <strong>{reflexFeedback.correct ? 'Spot on!' : 'Missed!'}</strong> Net Hi-Lo value
                is{' '}
                <span className="mono">
                  {reflexFeedback.expected > 0
                    ? `+${reflexFeedback.expected}`
                    : reflexFeedback.expected}
                </span>{' '}
                ({reflexFeedback.reactionMs} ms).
              </div>
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={() => nextReflexBatch(batchSize)}
              >
                Next<span className="shortcut-only"> (Space)</span>
              </button>
            </div>
          ) : (
            <p className="muted center-note shortcut-only">
              {batchSize === 1
                ? 'Shortcuts: 1 (-1), 2 (0), 3 (+1) or ← / ↓ / → • B Batch • M Mode'
                : 'Shortcuts: 1 (-2), 2 (-1), 3 (0), 4 (+1), 5 (+2) • B Batch • M Mode'}
            </p>
          )}
        </div>
      )}

      {mode === 'countdown' && (
        <div className="panel drill-stage">
          <div className="drill-toolbar wrap">
            <div className="control-group">
              <label>
                Decks:
                <select
                  value={deckCountSetting}
                  disabled={phase === 'running'}
                  onChange={(e) => setDeckCountSetting(Number(e.target.value) as 1 | 2)}
                >
                  <option value={1}>1 Deck (50 shown + 2 mystery)</option>
                  <option value={2}>2 Decks (102 shown + 2 mystery)</option>
                </select>
              </label>
              <label>
                Deal Batch:
                <select
                  value={cardsPerStep}
                  disabled={phase === 'running'}
                  onChange={(e) => setCardsPerStep(Number(e.target.value) as 1 | 2)}
                >
                  <option value={1}>1 Card</option>
                  <option value={2}>2 Cards (Pairs)</option>
                </select>
              </label>
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={autoPlay}
                  onChange={(e) => setAutoPlay(e.target.checked)}
                />
                Auto-Deal
              </label>
              {autoPlay && (
                <label className="speed-inline">
                  <Gauge size={15} />
                  <input
                    type="range"
                    min={400}
                    max={2200}
                    step={100}
                    value={intervalMs}
                    onChange={(e) => setIntervalMs(Number(e.target.value))}
                  />
                  <span className="mono">{(intervalMs / 1000).toFixed(1)}s</span>
                </label>
              )}
            </div>

            <div className="timer-readout mono">
              <Timer size={16} />
              <span>{elapsedSec.toFixed(1)}s</span>
            </div>
          </div>

          {phase === 'idle' && (
            <div className="countdown-idle">
              <p>
                We hold back <strong>2 mystery cards</strong> face-down so the final Running Count
                isn&apos;t always zero. Count through the stack, submit your Running Count, then watch
                the 2 mystery cards reveal to prove the deck balances to 0.
              </p>
              <button type="button" className="btn btn--primary" onClick={startCountdown}>
                <Play size={16} /> Start Deck Countdown
                <span className="shortcut-only"> (Space)</span>
              </button>
            </div>
          )}

          {phase === 'running' && (
            <div className="countdown-running">
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${(cursor / shoeCards.length) * 100}%` }}
                />
              </div>
              <div className="muted mono">
                Card {cursor} of {shoeCards.length} dealt (2 held back)
              </div>

              <div className="flash-card-stage">
                {visibleStepCards.map((card) => (
                  <PlayingCard key={card.id} card={card} size="lg" />
                ))}
                <div className="mystery-stack">
                  <PlayingCard faceDown size="sm" />
                  <PlayingCard faceDown size="sm" />
                  <span className="muted tiny">2 Held Back</span>
                </div>
              </div>

              {!autoPlay && (
                <button type="button" className="btn btn--primary" onClick={advanceCountdown}>
                  {cursor >= shoeCards.length ? 'Finish & Enter Count' : 'Deal Next'}
                  <span className="shortcut-only"> (Space)</span>
                </button>
              )}
            </div>
          )}

          {phase === 'quiz' && (
            <form className="quiz-form" onSubmit={submitDeckQuiz}>
              <h3>Deck Complete in {elapsedSec.toFixed(1)}s!</h3>
              <p>What is your final Running Count for the {shoeCards.length} cards dealt?</p>
              <div className="quiz-input-row">
                <input
                  type="number"
                  value={userRcInput}
                  onChange={(e) => setUserRcInput(e.target.value)}
                  autoFocus
                  placeholder="e.g. -2 or 1"
                  className="number-input mono"
                />
                <button type="submit" className="btn btn--primary">
                  Verify Count
                </button>
              </div>
            </form>
          )}

          {phase === 'result' && quizResult && (
            <div className="countdown-result">
              <div
                className={`feedback-banner ${
                  quizResult.correct ? 'feedback-banner--ok' : 'feedback-banner--err'
                }`}
              >
                <div>
                  <strong>
                    {quizResult.correct
                      ? `Perfect Countdown in ${quizResult.elapsed.toFixed(1)}s!`
                      : 'Count Mismatch'}
                  </strong>{' '}
                  You entered <span className="mono">{userRcInput}</span>; actual Running Count was{' '}
                  <span className="mono">
                    {quizResult.actualRc > 0 ? `+${quizResult.actualRc}` : quizResult.actualRc}
                  </span>
                  .
                  {deckCountSetting === 1 && quizResult.correct && quizResult.elapsed <= 30 && (
                    <span className="badge-gold"> Pro Speed (&le; 30s)!</span>
                  )}
                </div>
              </div>

              <div className="mystery-reveal-box">
                <span className="muted">The 2 held-back mystery cards were:</span>
                <div className="card-row-compact">
                  {mysteryCards.map((card) => (
                    <PlayingCard key={card.id} card={card} size="md" showTag />
                  ))}
                </div>
                <p className="mono">
                  Seen RC ({quizResult.actualRc > 0 ? `+${quizResult.actualRc}` : quizResult.actualRc}) +
                  Mystery ({quizResult.mysterySum > 0 ? `+${quizResult.mysterySum}` : quizResult.mysterySum})
                  = 0 (Balanced!)
                </p>
              </div>

              <button type="button" className="btn btn--primary" onClick={startCountdown}>
                <RotateCcw size={16} /> Run Another Countdown
                <span className="shortcut-only"> (Space)</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
