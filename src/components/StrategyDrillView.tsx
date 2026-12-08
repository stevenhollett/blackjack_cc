import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Brain, History, RefreshCw } from 'lucide-react';
import { isEditableElement } from '../App';
import { formatCard, RANKS, SUITS } from '../engine/shoe';
import {
  ChartHighlightTarget,
  getChartHighlightTarget,
  getInsuranceAdvice,
  getOptimalDecision,
} from '../engine/strategy';
import { Card, DEFAULT_TABLE_RULES, PlayerAction, Rank, Suit } from '../engine/types';
import { AccuracyStat, formatAccuracy, MistakeRecord } from '../state/useTrainerStats';
import { MistakeHistoryPanel } from './MistakeHistoryPanel';
import { PlayingCard } from './PlayingCard';
import { StrategyChartPanel } from './StrategyChartPanel';

interface StrategyDrillViewProps {
  accuracy: AccuracyStat;
  deviationAccuracy: AccuracyStat;
  mistakeHistory: MistakeRecord[];
  onRecord: (isCorrect: boolean, isDeviation: boolean) => void;
  onAddMistake: (record: Omit<MistakeRecord, 'id' | 'timestamp'>) => void;
  onRemoveMistake: (id: string) => void;
  onClearMistakes: () => void;
}

type DrillCategory = 'all' | 'hard' | 'soft' | 'pairs' | 'deviations';

interface StrategyQuestion {
  kind: 'play' | 'insurance';
  playerCards: Card[];
  dealerUpcard: Card;
  trueCount: number;
  runningCount: number;
  canSurrender: boolean;
  isDeviationSpot: boolean;
}

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function makeCard(rank: Rank, idSuffix: string): Card {
  return {
    id: `strat-${rank}-${idSuffix}-${Math.random().toString(36).slice(2, 7)}`,
    rank,
    suit: pickRandom(SUITS) as Suit,
  };
}

function makeHardHand(total: number): Card[] {
  if (total === 20) return [makeCard('K', 'p1'), makeCard('Q', 'p2')];
  if (total === 19) return [makeCard('10', 'p1'), makeCard('9', 'p2')];
  if (total === 18) return [makeCard('10', 'p1'), makeCard('8', 'p2')];
  if (total === 17) return [makeCard('10', 'p1'), makeCard('7', 'p2')];
  if (total === 16) return [makeCard('10', 'p1'), makeCard('6', 'p2')];
  if (total === 15) return [makeCard('9', 'p1'), makeCard('6', 'p2')];
  if (total === 14) return [makeCard('9', 'p1'), makeCard('5', 'p2')];
  if (total === 13) return [makeCard('10', 'p1'), makeCard('3', 'p2')];
  if (total === 12) return [makeCard('10', 'p1'), makeCard('2', 'p2')];
  if (total === 11) return [makeCard('6', 'p1'), makeCard('5', 'p2')];
  if (total === 10) return [makeCard('6', 'p1'), makeCard('4', 'p2')];
  if (total === 9) return [makeCard('5', 'p1'), makeCard('4', 'p2')];
  return [makeCard('5', 'p1'), makeCard('3', 'p2')];
}

function buildDeviationSpot(): StrategyQuestion {
  const spots: Array<() => StrategyQuestion> = [
    () => {
      const tc = pickRandom([1, 2, 3, 4, 5]);
      return {
        kind: 'insurance',
        playerCards: makeHardHand(18),
        dealerUpcard: makeCard('A', 'd'),
        trueCount: tc,
        runningCount: tc * 3,
        canSurrender: true,
        isDeviationSpot: true,
      };
    },
    () => {
      const rc = pickRandom([-2, -1, 1, 2, 4]);
      return {
        kind: 'play',
        playerCards: makeHardHand(16),
        dealerUpcard: makeCard('10', 'd'),
        trueCount: rc >= 0 ? Math.max(0, Math.floor(rc / 2)) : Math.min(-1, rc),
        runningCount: rc,
        canSurrender: false,
        isDeviationSpot: true,
      };
    },
    () => {
      const tc = pickRandom([2, 3, 4, 5]);
      return {
        kind: 'play',
        playerCards: makeHardHand(15),
        dealerUpcard: makeCard('10', 'd'),
        trueCount: tc,
        runningCount: tc * 2,
        canSurrender: false,
        isDeviationSpot: true,
      };
    },
    () => {
      const tc = pickRandom([2, 3, 4, 5, 6]);
      return {
        kind: 'play',
        playerCards: [makeCard('K', 'p1'), makeCard('Q', 'p2')],
        dealerUpcard: makeCard(pickRandom(['5', '6']), 'd'),
        trueCount: tc,
        runningCount: tc * 2,
        canSurrender: true,
        isDeviationSpot: true,
      };
    },
    () => {
      const tc = pickRandom([0, 1, 2, 3, 4]);
      return {
        kind: 'play',
        playerCards: makeHardHand(12),
        dealerUpcard: makeCard(pickRandom(['2', '3']), 'd'),
        trueCount: tc,
        runningCount: tc * 2,
        canSurrender: true,
        isDeviationSpot: true,
      };
    },
    () => {
      const tc = pickRandom([-3, -2, -1, 0, 1]);
      return {
        kind: 'play',
        playerCards: makeHardHand(pickRandom([12, 13])),
        dealerUpcard: makeCard(pickRandom(['2', '4', '5', '6']), 'd'),
        trueCount: tc,
        runningCount: tc * 2 - (tc === 0 ? 0 : 0),
        canSurrender: true,
        isDeviationSpot: true,
      };
    },
    () => {
      const tc = pickRandom([0, 1, 3, 4, 5]);
      return {
        kind: 'play',
        playerCards: makeHardHand(pickRandom([9, 10, 11])),
        dealerUpcard: makeCard(pickRandom(['2', '7', '10', 'A']), 'd'),
        trueCount: tc,
        runningCount: tc * 2,
        canSurrender: true,
        isDeviationSpot: true,
      };
    },
    () => {
      const tc = pickRandom([1, 2, 3, 4]);
      return {
        kind: 'play',
        playerCards: makeHardHand(pickRandom([14, 15])),
        dealerUpcard: makeCard(pickRandom(['9', '10', 'A']), 'd'),
        trueCount: tc,
        runningCount: tc * 2,
        canSurrender: true,
        isDeviationSpot: true,
      };
    },
  ];
  return pickRandom(spots)();
}

function generateQuestion(category: DrillCategory): StrategyQuestion {
  const chosen: Exclude<DrillCategory, 'all'> =
    category === 'all'
      ? pickRandom(['hard', 'soft', 'pairs', 'deviations'])
      : category;

  if (chosen === 'deviations') {
    return buildDeviationSpot();
  }

  const dealerUpcard = makeCard(pickRandom(RANKS), 'd');

  if (chosen === 'pairs') {
    const pairRank = pickRandom(['2', '3', '4', '5', '6', '7', '8', '9', '10', 'A'] as Rank[]);
    return {
      kind: 'play',
      playerCards: [makeCard(pairRank, 'p1'), makeCard(pairRank, 'p2')],
      dealerUpcard,
      trueCount: 0,
      runningCount: 0,
      canSurrender: true,
      isDeviationSpot: false,
    };
  }

  if (chosen === 'soft') {
    const kicker = pickRandom(['2', '3', '4', '5', '6', '7', '8', '9'] as Rank[]);
    return {
      kind: 'play',
      playerCards: [makeCard('A', 'p1'), makeCard(kicker, 'p2')],
      dealerUpcard,
      trueCount: 0,
      runningCount: 0,
      canSurrender: true,
      isDeviationSpot: false,
    };
  }

  const hardTotal = pickRandom([8, 9, 10, 11, 12, 13, 14, 15, 16, 17]);
  return {
    kind: 'play',
    playerCards: makeHardHand(hardTotal),
    dealerUpcard,
    trueCount: 0,
    runningCount: 0,
    canSurrender: true,
    isDeviationSpot: false,
  };
}

export function StrategyDrillView({
  accuracy,
  deviationAccuracy,
  mistakeHistory,
  onRecord,
  onAddMistake,
  onRemoveMistake,
  onClearMistakes,
}: StrategyDrillViewProps) {
  const [category, setCategory] = useState<DrillCategory>('all');
  const [question, setQuestion] = useState<StrategyQuestion>(() => generateQuestion('all'));
  const [chartOpen, setChartOpen] = useState<boolean>(false);
  const [chartHighlightOverride, setChartHighlightOverride] =
    useState<ChartHighlightTarget | null>(null);
  const [historyOpen, setHistoryOpen] = useState<boolean>(false);
  const [answerFeedback, setAnswerFeedback] = useState<{
    correct: boolean;
    chosen: string;
    expected: string;
    reason: string;
    isDeviation: boolean;
  } | null>(null);

  const playMistakeCount = useMemo(
    () => mistakeHistory.filter((m) => m.kind === 'play').length,
    [mistakeHistory]
  );

  const nextQuestion = useCallback(
    (catOverride?: DrillCategory) => {
      const target = catOverride ?? category;
      setQuestion(generateQuestion(target));
      setAnswerFeedback(null);
    },
    [category]
  );

  const handlePlayAnswer = useCallback(
    (action: PlayerAction) => {
      if (answerFeedback) {
        nextQuestion();
        return;
      }
      const canSplit =
        question.playerCards.length === 2 &&
        question.playerCards[0].rank === question.playerCards[1].rank;

      const decision = getOptimalDecision({
        playerCards: question.playerCards,
        dealerUpcard: question.dealerUpcard,
        trueCount: question.trueCount,
        runningCount: question.runningCount,
        rules: DEFAULT_TABLE_RULES,
        canDouble: true,
        canSplit,
        canSurrender: question.canSurrender,
        useDeviations: true,
      });

      const correct = action === decision.action;
      onRecord(correct, decision.isDeviation || question.isDeviationSpot);
      if (!correct) {
        const highlight = getChartHighlightTarget(
          question.playerCards,
          question.dealerUpcard,
          canSplit
        );
        onAddMistake({
          kind: 'play',
          source: 'drill',
          handLabel: `${highlight?.handLabel ?? 'Hand'} vs ${question.dealerUpcard.rank}`,
          playerCards: [...question.playerCards],
          dealerUpcard: question.dealerUpcard,
          userAction: action.toUpperCase(),
          recommendedAction: decision.action.toUpperCase(),
          isDeviation: decision.isDeviation,
          runningCount: question.runningCount,
          trueCount: question.trueCount,
          decksRemaining: 3,
          reason: decision.reason,
        });
      }
      setAnswerFeedback({
        correct,
        chosen: action.toUpperCase(),
        expected: decision.action.toUpperCase(),
        reason: decision.reason,
        isDeviation: decision.isDeviation,
      });
    },
    [answerFeedback, nextQuestion, onAddMistake, onRecord, question]
  );

  const handleInsuranceAnswer = useCallback(
    (takeInsurance: boolean) => {
      if (answerFeedback) {
        nextQuestion();
        return;
      }
      const advice = getInsuranceAdvice(question.trueCount, true);
      const correct = takeInsurance === advice.takeInsurance;
      const chosen = takeInsurance ? 'TAKE INSURANCE' : 'DECLINE INSURANCE';
      const expected = advice.takeInsurance ? 'TAKE INSURANCE' : 'DECLINE INSURANCE';
      onRecord(correct, true);
      if (!correct) {
        onAddMistake({
          kind: 'play',
          source: 'drill',
          handLabel: `Insurance (${question.playerCards.map(formatCard).join(' ')}) vs A`,
          playerCards: [...question.playerCards],
          dealerUpcard: question.dealerUpcard,
          userAction: chosen,
          recommendedAction: expected,
          isDeviation: advice.isDeviation,
          runningCount: question.runningCount,
          trueCount: question.trueCount,
          decksRemaining: 3,
          reason: advice.reason,
        });
      }
      setAnswerFeedback({
        correct,
        chosen,
        expected,
        reason: advice.reason,
        isDeviation: advice.isDeviation,
      });
    },
    [answerFeedback, nextQuestion, onAddMistake, onRecord, question]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isEditableElement(e.target) || e.key === '?') return;
      if (e.key === '[' || e.key === ']') return;

      const key = e.key.toLowerCase();
      if (e.key === 'Escape') {
        if (chartOpen) {
          e.preventDefault();
          setChartOpen(false);
          setChartHighlightOverride(null);
        } else if (historyOpen) {
          e.preventDefault();
          setHistoryOpen(false);
        }
        return;
      }

      if (key === 'g') {
        e.preventDefault();
        setChartHighlightOverride(null);
        setChartOpen((v) => !v);
        setHistoryOpen(false);
        return;
      }

      if (key === 'm') {
        e.preventDefault();
        setHistoryOpen((v) => !v);
        setChartOpen(false);
        return;
      }

      if (/^[1-5]$/.test(e.key)) {
        const cats: DrillCategory[] = ['all', 'hard', 'soft', 'pairs', 'deviations'];
        const chosen = cats[Number(e.key) - 1];
        if (chosen) {
          e.preventDefault();
          setCategory(chosen);
          nextQuestion(chosen);
        }
        return;
      }

      if (answerFeedback) {
        if (e.code === 'Space' || key === 'enter') {
          e.preventDefault();
          nextQuestion();
        }
        return;
      }
      if (question.kind === 'insurance') {
        if (key === 'y') handleInsuranceAnswer(true);
        if (key === 'n') handleInsuranceAnswer(false);
        return;
      }
      if (key === 'h') handlePlayAnswer('hit');
      if (key === 's') handlePlayAnswer('stand');
      if (key === 'd') handlePlayAnswer('double');
      if (key === 'p' && question.playerCards[0].rank === question.playerCards[1].rank) {
        handlePlayAnswer('split');
      }
      if (key === 'r' && question.canSurrender) {
        handlePlayAnswer('surrender');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    answerFeedback,
    chartOpen,
    handleInsuranceAnswer,
    handlePlayAnswer,
    historyOpen,
    nextQuestion,
    question,
  ]);

  const canSplit =
    question.playerCards[0].rank === question.playerCards[1].rank;

  return (
    <div className="view-stack">
      <div className="panel mode-header-panel">
        <div>
          <h2 className="section-title">Basic Strategy &amp; Illustrious 18 Drill</h2>
          <p className="section-subtitle">
            Practice 6-deck S17 + DAS + Late Surrender decisions, including count-based index
            deviations.
          </p>
        </div>

        <div className="mini-kpi-row">
          <div className="mini-kpi">
            <span className="mini-kpi__label">Overall Accuracy</span>
            <span className="mini-kpi__val mono">{formatAccuracy(accuracy)}</span>
          </div>
          <div className="mini-kpi">
            <span className="mini-kpi__label">Deviations Accuracy</span>
            <span className="mini-kpi__val mono text-gold">{formatAccuracy(deviationAccuracy)}</span>
          </div>
        </div>
      </div>

      <div className="drill-toolbar wrap">
        <div className="subtab-bar">
          {(
            [
              ['all', 'All Spots'],
              ['hard', 'Hard Totals'],
              ['soft', 'Soft Totals'],
              ['pairs', 'Pairs'],
              ['deviations', 'Illustrious 18 & Fab 4'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`subtab-btn ${category === id ? 'is-active' : ''}`}
              onClick={() => {
                setCategory(id);
                nextQuestion(id);
              }}
            >
              {id === 'deviations' && <Brain size={15} />}
              {label}
            </button>
          ))}
        </div>

        <div className="learning-actions">
          <button
            type="button"
            className={`btn btn--sm ${chartOpen ? 'btn--primary' : 'btn--secondary'}`}
            onClick={() => {
              setChartHighlightOverride(null);
              setChartOpen((v) => !v);
              setHistoryOpen(false);
            }}
          >
            <BookOpen size={15} /> {chartOpen ? 'Hide Chart' : 'Strategy Chart'}
          </button>
          <button
            type="button"
            className={`btn btn--sm ${historyOpen ? 'btn--primary' : 'btn--secondary'}`}
            onClick={() => {
              setHistoryOpen((v) => !v);
              setChartOpen(false);
            }}
          >
            <History size={15} /> Misplayed Hands ({playMistakeCount})
          </button>
        </div>
      </div>

      {chartOpen && (
        <StrategyChartPanel
          rules={DEFAULT_TABLE_RULES}
          highlight={
            chartHighlightOverride ??
            (answerFeedback
              ? getChartHighlightTarget(question.playerCards, question.dealerUpcard, canSplit)
              : null)
          }
          onClose={() => {
            setChartOpen(false);
            setChartHighlightOverride(null);
          }}
        />
      )}

      {historyOpen && (
        <MistakeHistoryPanel
          mistakes={mistakeHistory}
          onClear={onClearMistakes}
          onRemove={onRemoveMistake}
          onInspectOnChart={(m) => {
            const hl =
              m.playerCards && m.dealerUpcard
                ? getChartHighlightTarget(m.playerCards, m.dealerUpcard, true)
                : null;
            setChartHighlightOverride(hl);
            setChartOpen(true);
            setHistoryOpen(false);
          }}
          onClose={() => setHistoryOpen(false)}
        />
      )}

      <div className="panel drill-stage">
        <div className="strategy-meta-bar">
          <span className="badge-outline mono">
            True Count:{' '}
            <strong
              className={
                question.trueCount >= 2
                  ? 'text-emerald'
                  : question.trueCount < 0
                  ? 'text-rose'
                  : ''
              }
            >
              {question.trueCount > 0 ? `+${question.trueCount}` : question.trueCount}
            </strong>
          </span>
          <span className="badge-outline mono">
            Running Count:{' '}
            {question.runningCount > 0 ? `+${question.runningCount}` : question.runningCount}
          </span>
          <span className="badge-outline">
            Surrender: {question.canSurrender ? 'Allowed (LS)' : 'Not Allowed'}
          </span>
        </div>

        <div className="strategy-table-preview">
          <div className="hand-box">
            <span className="hand-box__label">Dealer Upcard</span>
            <div className="card-row-compact">
              <PlayingCard card={question.dealerUpcard} size="lg" />
              <PlayingCard faceDown size="lg" />
            </div>
          </div>

          <div className="hand-box">
            <span className="hand-box__label">
              {question.kind === 'insurance' ? 'Insurance Decision (Your Hand)' : 'Your Hand'}
            </span>
            <div className="card-row-compact">
              {question.playerCards.map((c) => (
                <PlayingCard key={c.id} card={c} size="lg" />
              ))}
            </div>
          </div>
        </div>

        {question.kind === 'insurance' ? (
          <div className="action-bar">
            <button
              type="button"
              className="btn btn--primary"
              disabled={Boolean(answerFeedback)}
              onClick={() => handleInsuranceAnswer(true)}
            >
              Take Insurance<span className="shortcut-only"> (Y)</span>
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              disabled={Boolean(answerFeedback)}
              onClick={() => handleInsuranceAnswer(false)}
            >
              Decline Insurance<span className="shortcut-only"> (N)</span>
            </button>
          </div>
        ) : (
          <div className="action-bar">
            <button
              type="button"
              className="btn btn--hit"
              disabled={Boolean(answerFeedback)}
              onClick={() => handlePlayAnswer('hit')}
            >
              Hit<span className="shortcut-only"> (H)</span>
            </button>
            <button
              type="button"
              className="btn btn--stand"
              disabled={Boolean(answerFeedback)}
              onClick={() => handlePlayAnswer('stand')}
            >
              Stand<span className="shortcut-only"> (S)</span>
            </button>
            <button
              type="button"
              className="btn btn--double"
              disabled={Boolean(answerFeedback)}
              onClick={() => handlePlayAnswer('double')}
            >
              Double<span className="shortcut-only"> (D)</span>
            </button>
            {canSplit && (
              <button
                type="button"
                className="btn btn--split"
                disabled={Boolean(answerFeedback)}
                onClick={() => handlePlayAnswer('split')}
              >
                Split<span className="shortcut-only"> (P)</span>
              </button>
            )}
            {question.canSurrender && (
              <button
                type="button"
                className="btn btn--surrender"
                disabled={Boolean(answerFeedback)}
                onClick={() => handlePlayAnswer('surrender')}
              >
                Surrender<span className="shortcut-only"> (R)</span>
              </button>
            )}
          </div>
        )}

        {answerFeedback && (
          <div
            className={`feedback-banner ${
              answerFeedback.correct ? 'feedback-banner--ok' : 'feedback-banner--err'
            }`}
          >
            <div>
              <strong>
                {answerFeedback.correct
                  ? `Correct! (${answerFeedback.expected})`
                  : `Incorrect — Optimal play is ${answerFeedback.expected}`}
              </strong>
              {answerFeedback.isDeviation && <span className="badge-gold"> Index Deviation</span>}
              <p className="feedback-reason">{answerFeedback.reason}</p>
            </div>
            <button type="button" className="btn btn--primary" onClick={() => nextQuestion()}>
              <RefreshCw size={15} /> Next Hand<span className="shortcut-only"> (Space)</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
