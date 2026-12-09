import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  History,
  Minus,
  Plus,
  RotateCcw,
  Settings2,
  ShieldCheck,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import {
  evaluateHand,
  getVisibleCards,
  getVisibleRunningCount,
  HandSettlement,
  PlayerHandState,
  settlePlayerHand,
  shouldDealerHit,
} from '../engine/blackjack';
import {
  BET_SPREAD_TIERS,
  BetDecisionEvaluation,
  BetSpreadProfile,
  evaluateBetDecision,
  getDecksRemaining,
  getRecommendedBetUnits,
  getTrueCount,
  isTrueCountAnswerAcceptable,
} from '../engine/counting';
import { cardNumericValue, createShoe, formatCard } from '../engine/shoe';
import {
  ChartHighlightTarget,
  getChartHighlightTarget,
  getInsuranceAdvice,
  getOptimalDecision,
} from '../engine/strategy';
import { Card, DEFAULT_TABLE_RULES, PlayerAction, TableRules } from '../engine/types';
import {
  AccuracyStat,
  formatAccuracy,
  formatMoney,
  MistakeRecord,
  TrainerPreferences,
} from '../state/useTrainerStats';
import { isEditableElement } from '../App';
import { DiscardTray } from './DiscardTray';
import { MistakeHistoryPanel } from './MistakeHistoryPanel';
import { PlayingCard } from './PlayingCard';
import { StrategyChartPanel } from './StrategyChartPanel';

interface BlackjackTableViewProps {
  bankroll: number;
  handsPlayed: number;
  playAccuracy: AccuracyStat;
  betAccuracy: AccuracyStat;
  spotCheckAccuracy: AccuracyStat;
  mistakeHistory: MistakeRecord[];
  basicStrategyCoachEnabled: boolean;
  betSizingCoachEnabled: boolean;
  countHidden: boolean;
  betSpreadProfile: BetSpreadProfile;
  onUpdatePreferences: (patch: Partial<TrainerPreferences>) => void;
  onAddMistake: (record: Omit<MistakeRecord, 'id' | 'timestamp'>) => void;
  onRemoveMistake: (id: string) => void;
  onClearMistakes: () => void;
  onRecordBet: (isOptimal: boolean) => void;
  onRecordPlay: (isOptimal: boolean) => void;
  onRecordSpotCheck: (isCorrect: boolean) => void;
  onRecordSettlement: (handsResolved: number, netDollarChange: number) => void;
  onResetBankroll: () => void;
}

type TablePhase = 'betting' | 'insurance' | 'playing' | 'settled';

interface CoachMessage {
  ok: boolean;
  title: string;
  detail: string;
}

interface PlayMisplayAlert {
  handLabel: string;
  userAction: string;
  recommendedAction: string;
  reason: string;
  highlight: ChartHighlightTarget | null;
}

interface BetMisplayAlert {
  evaluation: BetDecisionEvaluation;
  revealCount: boolean;
}

export function BlackjackTableView({
  bankroll,
  handsPlayed,
  playAccuracy,
  betAccuracy,
  spotCheckAccuracy,
  mistakeHistory,
  basicStrategyCoachEnabled,
  betSizingCoachEnabled,
  countHidden,
  betSpreadProfile,
  onUpdatePreferences,
  onAddMistake,
  onRemoveMistake,
  onClearMistakes,
  onRecordBet,
  onRecordPlay,
  onRecordSpotCheck,
  onRecordSettlement,
  onResetBankroll,
}: BlackjackTableViewProps) {
  // Rules & Preferences
  const [rules, setRules] = useState<TableRules>(DEFAULT_TABLE_RULES);
  const [unitSize, setUnitSize] = useState<10 | 25>(25);
  const [useDeviations, setUseDeviations] = useState<boolean>(false);
  const [showCardBadges, setShowCardBadges] = useState<boolean>(false);
  const [autoSpotCheckEnabled, setAutoSpotCheckEnabled] = useState<boolean>(false);
  const [peekActive, setPeekActive] = useState<boolean>(false);
  const [showRulesDrawer, setShowRulesDrawer] = useState<boolean>(false);

  // Panels: Strategy Chart & Misplayed History
  const [chartOpen, setChartOpen] = useState<boolean>(false);
  const [chartTab, setChartTab] = useState<'basic' | 'betting' | 'deviations'>('basic');
  const [chartHighlightOverride, setChartHighlightOverride] =
    useState<ChartHighlightTarget | null>(null);
  const [historyOpen, setHistoryOpen] = useState<boolean>(false);

  // Shoe & Table State
  const [shoe, setShoe] = useState<Card[]>(() => createShoe(DEFAULT_TABLE_RULES.decks));
  const [shoeCursor, setShoeCursor] = useState<number>(0);
  const [discardPile, setDiscardPile] = useState<Card[]>([]);
  const [playerHands, setPlayerHands] = useState<PlayerHandState[]>([]);
  const [dealerCards, setDealerCards] = useState<Card[]>([]);
  const [dealerHoleRevealed, setDealerHoleRevealed] = useState<boolean>(false);
  const [activeHandIndex, setActiveHandIndex] = useState<number>(0);
  const [phase, setPhase] = useState<TablePhase>('betting');

  // Betting, Insurance & Feedback
  const [betUnits, setBetUnits] = useState<number>(1);
  const [insuranceUnits, setInsuranceUnits] = useState<number>(0);
  const [settlements, setSettlements] = useState<HandSettlement[]>([]);
  const [roundNetUnits, setRoundNetUnits] = useState<number | null>(null);
  const [betCoach, setBetCoach] = useState<CoachMessage | null>(null);
  const [playCoach, setPlayCoach] = useState<CoachMessage | null>(null);
  const [playMisplayAlert, setPlayMisplayAlert] = useState<PlayMisplayAlert | null>(null);
  const [betMisplayAlert, setBetMisplayAlert] = useState<BetMisplayAlert | null>(null);
  const [reshuffleNotice, setReshuffleNotice] = useState<string | null>(null);

  // Inline Count Self-Test & Optional Periodic Exam Check
  const [selfRcInput, setSelfRcInput] = useState<string>('');
  const [selfTcInput, setSelfTcInput] = useState<string>('');
  const [selfCheckResult, setSelfCheckResult] = useState<CoachMessage | null>(null);
  const selfRcInputRef = useRef<HTMLInputElement>(null);

  const [handsSinceQuiz, setHandsSinceQuiz] = useState<number>(0);
  const [spotCheckOpen, setSpotCheckOpen] = useState<boolean>(false);
  const [quizRc, setQuizRc] = useState<string>('');
  const [quizTc, setQuizTc] = useState<string>('');
  const [quizFeedback, setQuizFeedback] = useState<CoachMessage | null>(null);

  const visibleCards = useMemo(
    () =>
      getVisibleCards({
        discardPile,
        playerHands,
        dealerCards,
        dealerHoleRevealed,
      }),
    [dealerCards, dealerHoleRevealed, discardPile, playerHands]
  );

  const visibleRunningCount = useMemo(
    () =>
      getVisibleRunningCount({
        discardPile,
        playerHands,
        dealerCards,
        dealerHoleRevealed,
      }),
    [dealerCards, dealerHoleRevealed, discardPile, playerHands]
  );

  const decksRemaining = getDecksRemaining(shoe.length, visibleCards.length);
  const trueCount = getTrueCount(visibleRunningCount, decksRemaining);
  const recommendedBet = getRecommendedBetUnits(trueCount, betSpreadProfile);
  const spreadChips = BET_SPREAD_TIERS[betSpreadProfile];

  const playMistakeCount = useMemo(
    () => mistakeHistory.filter((m) => m.kind === 'play').length,
    [mistakeHistory]
  );

  const hudVisible = !countHidden || peekActive;

  const activeHand = playerHands[activeHandIndex];
  const activeEval = activeHand ? evaluateHand(activeHand.cards, activeHand.fromSplit) : null;

  const canDouble =
    phase === 'playing' &&
    Boolean(activeHand) &&
    activeHand.cards.length === 2 &&
    !activeHand.isSplitAces &&
    (!activeHand.fromSplit || rules.doubleAfterSplit);

  const canSplit =
    phase === 'playing' &&
    Boolean(activeHand) &&
    activeHand.cards.length === 2 &&
    cardNumericValue(activeHand.cards[0].rank) === cardNumericValue(activeHand.cards[1].rank) &&
    playerHands.length < 4 &&
    !activeHand.isSplitAces;

  const canSurrender =
    phase === 'playing' &&
    rules.lateSurrender &&
    Boolean(activeHand) &&
    activeHand.cards.length === 2 &&
    !activeHand.fromSplit &&
    playerHands.length === 1;

  const liveChartHighlight = useMemo(() => {
    if (chartHighlightOverride) return chartHighlightOverride;
    if (phase === 'playing' && activeHand && dealerCards[0]) {
      return getChartHighlightTarget(activeHand.cards, dealerCards[0], canSplit, canDouble);
    }
    return null;
  }, [activeHand, canDouble, canSplit, chartHighlightOverride, dealerCards, phase]);

  const resetShoe = useCallback(
    (newRules: TableRules = rules, notice?: string) => {
      setShoe(createShoe(newRules.decks));
      setShoeCursor(0);
      setDiscardPile([]);
      setPlayerHands([]);
      setDealerCards([]);
      setDealerHoleRevealed(false);
      setActiveHandIndex(0);
      setPhase('betting');
      setSettlements([]);
      setRoundNetUnits(null);
      setInsuranceUnits(0);
      setPlayCoach(null);
      setBetCoach(null);
      setPlayMisplayAlert(null);
      setBetMisplayAlert(null);
      setSelfCheckResult(null);
      setHandsSinceQuiz(0);
      setSpotCheckOpen(false);
      setReshuffleNotice(notice ?? `Fresh ${newRules.decks}-deck shoe shuffled. Running Count = 0.`);
    },
    [rules]
  );

  const handleRulesChange = (patch: Partial<TableRules>) => {
    const next = { ...rules, ...patch };
    setRules(next);
    if (patch.decks !== undefined && patch.decks !== rules.decks) {
      resetShoe(next, `Switched to ${next.decks}-deck shoe. Running Count reset to 0.`);
    }
  };

  const toggleCountHidden = useCallback(() => {
    const nextHidden = !countHidden;
    onUpdatePreferences({ countHidden: nextHidden });
    setPeekActive(false);
    setSelfCheckResult(null);
  }, [countHidden, onUpdatePreferences]);

  const openChart = useCallback(
    (
      tab: 'basic' | 'betting' | 'deviations' = 'basic',
      highlight: ChartHighlightTarget | null = null
    ) => {
      setChartTab(tab);
      setChartHighlightOverride(highlight);
      setChartOpen(true);
      setHistoryOpen(false);
    },
    []
  );

  const finalizeRound = useCallback(
    (
      finalHands: PlayerHandState[],
      initialDealer: Card[],
      insUnits: number,
      currentShoe: Card[],
      currentCursor: number
    ) => {
      const nextDealer = [...initialDealer];
      let nextCursor = currentCursor;

      const hasLiveHand = finalHands.some((h) => {
        if (h.isSurrendered) return false;
        const ev = evaluateHand(h.cards, h.fromSplit);
        return !ev.isBust;
      });

      const anyNonBlackjackLive = finalHands.some((h) => {
        if (h.isSurrendered) return false;
        const ev = evaluateHand(h.cards, h.fromSplit);
        return !ev.isBust && !ev.isBlackjack;
      });

      const dealerEvalStart = evaluateHand(nextDealer, false);

      if (hasLiveHand && anyNonBlackjackLive && !dealerEvalStart.isBlackjack) {
        while (shouldDealerHit(nextDealer, rules.hitSoft17) && nextCursor < currentShoe.length) {
          nextDealer.push(currentShoe[nextCursor]);
          nextCursor += 1;
        }
      }

      const dealerFinalEval = evaluateHand(nextDealer, false);
      const handResults = finalHands.map((h) => settlePlayerHand(h, nextDealer));
      const handsNet = handResults.reduce((acc, s) => acc + s.netUnits, 0);
      const insNet =
        insUnits > 0 ? (dealerFinalEval.isBlackjack ? insUnits * 2 : -insUnits) : 0;
      const totalNetUnits = handsNet + insNet;

      setDealerCards(nextDealer);
      setDealerHoleRevealed(true);
      setShoeCursor(nextCursor);
      setPlayerHands(finalHands);
      setSettlements(handResults);
      setRoundNetUnits(totalNetUnits);
      setPhase('settled');
      setHandsSinceQuiz((prev) => prev + 1);

      onRecordSettlement(finalHands.length, totalNetUnits * unitSize);
    },
    [onRecordSettlement, rules.hitSoft17, unitSize]
  );

  const prepareNextBettingRound = useCallback(() => {
    const usedCards: Card[] = [...dealerCards];
    for (const h of playerHands) {
      usedCards.push(...h.cards);
    }
    const nextDiscard = [...discardPile, ...usedCards];
    const penetrationHit = nextDiscard.length / shoe.length >= rules.penetration;

    if (penetrationHit || shoeCursor + 20 > shoe.length) {
      resetShoe(
        rules,
        `Cut card reached (${Math.round(rules.penetration * 100)}% dealt) — Fresh ${
          rules.decks
        }-deck shoe shuffled!`
      );
      return;
    }

    setDiscardPile(nextDiscard);
    setPlayerHands([]);
    setDealerCards([]);
    setDealerHoleRevealed(false);
    setSettlements([]);
    setRoundNetUnits(null);
    setInsuranceUnits(0);
    setPlayCoach(null);
    setBetCoach(null);
    setPlayMisplayAlert(null);
    setBetMisplayAlert(null);
    setSelfCheckResult(null);
    setReshuffleNotice(null);
    setPhase('betting');

    if (countHidden && autoSpotCheckEnabled && handsSinceQuiz >= 4) {
      setSpotCheckOpen(true);
      setQuizRc('');
      setQuizTc('');
      setQuizFeedback(null);
    }
  }, [
    autoSpotCheckEnabled,
    countHidden,
    dealerCards,
    discardPile,
    handsSinceQuiz,
    playerHands,
    resetShoe,
    rules,
    shoe.length,
    shoeCursor,
  ]);

  const dealNewHand = useCallback(() => {
    if (phase !== 'betting' || spotCheckOpen) return;

    let activeShoe = shoe;
    let cursor = shoeCursor;
    let currentDiscard = discardPile;

    if (cursor + 16 > activeShoe.length) {
      activeShoe = createShoe(rules.decks);
      cursor = 0;
      currentDiscard = [];
      setShoe(activeShoe);
      setDiscardPile([]);
      setReshuffleNotice(`Fresh ${rules.decks}-deck shoe shuffled.`);
    }

    // Evaluate pre-deal bet spread against True Count before cards are dealt
    const preDecksLeft = getDecksRemaining(activeShoe.length, currentDiscard.length);
    const preRc = getVisibleRunningCount({
      discardPile: currentDiscard,
      playerHands: [],
      dealerCards: [],
      dealerHoleRevealed: false,
    });
    const preTc = getTrueCount(preRc, preDecksLeft);
    const betEval = evaluateBetDecision({
      betUnits,
      trueCount: preTc,
      runningCount: preRc,
      decksRemaining: preDecksLeft,
      profile: betSpreadProfile,
    });

    onRecordBet(betEval.isOptimal);
    setBetCoach({
      ok: betEval.isOptimal,
      title: betEval.title,
      detail: countHidden && !peekActive ? betEval.maskedDetail : betEval.detail,
    });

    if (!betEval.isOptimal) {
      onAddMistake({
        kind: 'bet',
        source: 'table',
        handLabel: `Pre-deal Bet (${betEval.regime})`,
        userAction: `${betUnits}u`,
        recommendedAction: `${betEval.recommendedUnits}u`,
        regime: betEval.regime,
        runningCount: preRc,
        trueCount: preTc,
        decksRemaining: preDecksLeft,
        reason: betEval.detail,
      });
      if (betSizingCoachEnabled) {
        setBetMisplayAlert({ evaluation: betEval, revealCount: false });
      } else {
        setBetMisplayAlert(null);
      }
    } else {
      setBetMisplayAlert(null);
    }

    const pCard1 = activeShoe[cursor];
    const dCard1 = activeShoe[cursor + 1];
    const pCard2 = activeShoe[cursor + 2];
    const dCard2 = activeShoe[cursor + 3];
    const nextCursor = cursor + 4;

    const initialHand: PlayerHandState = {
      id: `hand-${Date.now()}`,
      cards: [pCard1, pCard2],
      betUnits,
      fromSplit: false,
      isDoubled: false,
      isStood: false,
      isSurrendered: false,
    };
    const nextDealer = [dCard1, dCard2];

    setShoeCursor(nextCursor);
    setPlayerHands([initialHand]);
    setDealerCards(nextDealer);
    setDealerHoleRevealed(false);
    setActiveHandIndex(0);
    setSettlements([]);
    setRoundNetUnits(null);
    setInsuranceUnits(0);
    setPlayCoach(null);
    setPlayMisplayAlert(null);
    setSelfCheckResult(null);
    setReshuffleNotice(null);

    const playerEval = evaluateHand(initialHand.cards, false);
    const dealerEval = evaluateHand(nextDealer, false);

    if (dCard1.rank === 'A') {
      setPhase('insurance');
      return;
    }

    if (playerEval.isBlackjack || dealerEval.isBlackjack) {
      finalizeRound([initialHand], nextDealer, 0, activeShoe, nextCursor);
      return;
    }

    setPhase('playing');
  }, [
    betSizingCoachEnabled,
    betSpreadProfile,
    betUnits,
    countHidden,
    discardPile,
    finalizeRound,
    onAddMistake,
    onRecordBet,
    peekActive,
    phase,
    rules.decks,
    shoe,
    shoeCursor,
    spotCheckOpen,
  ]);

  const handleInsuranceChoice = useCallback(
    (takeInsurance: boolean) => {
      if (phase !== 'insurance' || !playerHands[0] || !dealerCards[0]) return;
      const advice = getInsuranceAdvice(trueCount, useDeviations);
      const isOptimal = takeInsurance === advice.takeInsurance;
      onRecordPlay(isOptimal);
      const userAction = takeInsurance ? 'TAKE INSURANCE' : 'DECLINE INSURANCE';
      const recAction = advice.takeInsurance ? 'TAKE INSURANCE' : 'DECLINE INSURANCE';

      setPlayCoach({
        ok: isOptimal,
        title: isOptimal
          ? takeInsurance
            ? 'Sharp Deviation! Took Insurance'
            : 'Correct! Declined Insurance'
          : `Strategy Coach: ${recAction}`,
        detail: advice.reason,
      });

      if (!isOptimal) {
        const handLabel = `Insurance (${playerHands[0].cards.map(formatCard).join(' ')}) vs A`;
        onAddMistake({
          kind: 'play',
          source: 'table',
          handLabel,
          playerCards: [...playerHands[0].cards],
          dealerUpcard: dealerCards[0],
          userAction,
          recommendedAction: recAction,
          isDeviation: advice.isDeviation,
          runningCount: visibleRunningCount,
          trueCount,
          decksRemaining,
          reason: advice.reason,
        });
        if (basicStrategyCoachEnabled) {
          setPlayMisplayAlert({
            handLabel,
            userAction,
            recommendedAction: recAction,
            reason: advice.reason,
            highlight: null,
          });
        }
      } else {
        setPlayMisplayAlert(null);
      }

      const insAmt = takeInsurance ? betUnits * 0.5 : 0;
      setInsuranceUnits(insAmt);

      const playerEval = evaluateHand(playerHands[0].cards, false);
      const dealerEval = evaluateHand(dealerCards, false);

      if (playerEval.isBlackjack || dealerEval.isBlackjack) {
        finalizeRound(playerHands, dealerCards, insAmt, shoe, shoeCursor);
        return;
      }

      setPhase('playing');
    },
    [
      basicStrategyCoachEnabled,
      betUnits,
      dealerCards,
      decksRemaining,
      finalizeRound,
      onAddMistake,
      onRecordPlay,
      phase,
      playerHands,
      shoe,
      shoeCursor,
      trueCount,
      useDeviations,
      visibleRunningCount,
    ]
  );

  const advanceOrSettle = useCallback(
    (updatedHands: PlayerHandState[], currentIdx: number, nextCursor: number) => {
      for (let i = currentIdx + 1; i < updatedHands.length; i++) {
        const h = updatedHands[i];
        const ev = evaluateHand(h.cards, h.fromSplit);
        if (!h.isStood && !h.isSurrendered && !ev.isBust && ev.total < 21) {
          setPlayerHands(updatedHands);
          setActiveHandIndex(i);
          setShoeCursor(nextCursor);
          return;
        }
      }
      finalizeRound(updatedHands, dealerCards, insuranceUnits, shoe, nextCursor);
    },
    [dealerCards, finalizeRound, insuranceUnits, shoe]
  );

  const handlePlayerAction = useCallback(
    (action: PlayerAction) => {
      if (phase !== 'playing' || !activeHand || dealerCards.length === 0) return;

      const decision = getOptimalDecision({
        playerCards: activeHand.cards,
        dealerUpcard: dealerCards[0],
        trueCount,
        runningCount: visibleRunningCount,
        rules,
        canDouble,
        canSplit,
        canSurrender,
        useDeviations,
      });

      const isOptimal = action === decision.action;
      onRecordPlay(isOptimal);
      setPlayCoach({
        ok: isOptimal,
        title: isOptimal
          ? decision.isDeviation
            ? `Deviation Nailed! (${action.toUpperCase()})`
            : `Optimal Play (${action.toUpperCase()})`
          : `Coach: Optimal was ${decision.action.toUpperCase()} (you chose ${action.toUpperCase()})`,
        detail: decision.reason,
      });

      if (!isOptimal) {
        const highlight = getChartHighlightTarget(
          activeHand.cards,
          dealerCards[0],
          canSplit,
          canDouble
        );
        const dealerLabel = dealerCards[0].rank;
        const handLabel = `${highlight?.handLabel ?? 'Hand'} vs ${dealerLabel}`;

        onAddMistake({
          kind: 'play',
          source: 'table',
          handLabel,
          playerCards: [...activeHand.cards],
          dealerUpcard: dealerCards[0],
          userAction: action.toUpperCase(),
          recommendedAction: decision.action.toUpperCase(),
          isDeviation: decision.isDeviation,
          runningCount: visibleRunningCount,
          trueCount,
          decksRemaining,
          reason: decision.reason,
        });

        if (basicStrategyCoachEnabled) {
          setPlayMisplayAlert({
            handLabel,
            userAction: action.toUpperCase(),
            recommendedAction: decision.action.toUpperCase(),
            reason: decision.reason,
            highlight,
          });
        }
      } else {
        setPlayMisplayAlert(null);
      }

      setSelfCheckResult(null);

      let cursor = shoeCursor;
      const handsCopy = playerHands.map((h) => ({ ...h, cards: [...h.cards] }));
      const current = handsCopy[activeHandIndex];

      if (action === 'stand') {
        current.isStood = true;
        advanceOrSettle(handsCopy, activeHandIndex, cursor);
        return;
      }

      if (action === 'surrender') {
        current.isSurrendered = true;
        current.isStood = true;
        finalizeRound(handsCopy, dealerCards, insuranceUnits, shoe, cursor);
        return;
      }

      if (action === 'hit') {
        if (cursor >= shoe.length) return;
        current.cards.push(shoe[cursor]);
        cursor += 1;
        const ev = evaluateHand(current.cards, current.fromSplit);
        if (ev.isBust || ev.total === 21) {
          current.isStood = true;
          advanceOrSettle(handsCopy, activeHandIndex, cursor);
        } else {
          setPlayerHands(handsCopy);
          setShoeCursor(cursor);
        }
        return;
      }

      if (action === 'double') {
        if (!canDouble || cursor >= shoe.length) return;
        current.betUnits *= 2;
        current.isDoubled = true;
        current.isStood = true;
        current.cards.push(shoe[cursor]);
        cursor += 1;
        advanceOrSettle(handsCopy, activeHandIndex, cursor);
        return;
      }

      if (action === 'split') {
        if (!canSplit || cursor + 1 >= shoe.length) return;
        const isAces = current.cards[0].rank === 'A';
        const cardA = current.cards[0];
        const cardB = current.cards[1];
        const drawA = shoe[cursor];
        const drawB = shoe[cursor + 1];
        cursor += 2;

        const splitHand1: PlayerHandState = {
          id: `${current.id}-a`,
          cards: [cardA, drawA],
          betUnits: current.betUnits,
          fromSplit: true,
          isSplitAces: isAces,
          isDoubled: false,
          isStood: isAces || evaluateHand([cardA, drawA], true).total === 21,
          isSurrendered: false,
        };
        const splitHand2: PlayerHandState = {
          id: `${current.id}-b`,
          cards: [cardB, drawB],
          betUnits: current.betUnits,
          fromSplit: true,
          isSplitAces: isAces,
          isDoubled: false,
          isStood: isAces || evaluateHand([cardB, drawB], true).total === 21,
          isSurrendered: false,
        };

        handsCopy.splice(activeHandIndex, 1, splitHand1, splitHand2);

        if (splitHand1.isStood) {
          advanceOrSettle(handsCopy, activeHandIndex, cursor);
        } else {
          setPlayerHands(handsCopy);
          setShoeCursor(cursor);
        }
      }
    },
    [
      activeHand,
      activeHandIndex,
      advanceOrSettle,
      basicStrategyCoachEnabled,
      canDouble,
      canSplit,
      canSurrender,
      dealerCards,
      decksRemaining,
      finalizeRound,
      insuranceUnits,
      onAddMistake,
      onRecordPlay,
      phase,
      playerHands,
      rules,
      shoe,
      shoeCursor,
      trueCount,
      useDeviations,
      visibleRunningCount,
    ]
  );

  // Zero-mouse keyboard shortcuts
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
          return;
        }
        if (historyOpen) {
          e.preventDefault();
          setHistoryOpen(false);
          return;
        }
        if (showRulesDrawer) {
          e.preventDefault();
          setShowRulesDrawer(false);
          return;
        }
        return;
      }

      if (key === 'r' && e.shiftKey) {
        e.preventDefault();
        resetShoe();
        return;
      }

      if (key === 'b') {
        e.preventDefault();
        onUpdatePreferences({ basicStrategyCoachEnabled: !basicStrategyCoachEnabled });
        return;
      }
      if (key === 'v') {
        e.preventDefault();
        onUpdatePreferences({ betSizingCoachEnabled: !betSizingCoachEnabled });
        return;
      }
      if (key === 'k') {
        e.preventDefault();
        toggleCountHidden();
        return;
      }
      if (key === 'c' && countHidden) {
        e.preventDefault();
        setPeekActive((p) => !p);
        return;
      }
      if (key === 't') {
        e.preventDefault();
        if (!countHidden) {
          onUpdatePreferences({ countHidden: true });
          setPeekActive(false);
          setSelfCheckResult(null);
          window.setTimeout(() => selfRcInputRef.current?.focus(), 0);
        } else if (selfCheckResult) {
          setSelfCheckResult(null);
          setSelfRcInput('');
          setSelfTcInput('');
        } else {
          setPeekActive(false);
          window.setTimeout(() => selfRcInputRef.current?.focus(), 0);
        }
        return;
      }
      if (key === 'g') {
        e.preventDefault();
        if (chartOpen) {
          setChartOpen(false);
          setChartHighlightOverride(null);
        } else {
          openChart('basic', null);
        }
        return;
      }
      if (key === 'm') {
        e.preventDefault();
        setHistoryOpen((v) => !v);
        setChartOpen(false);
        return;
      }
      if (key === 'o') {
        e.preventDefault();
        setShowRulesDrawer((v) => !v);
        return;
      }

      if (phase === 'betting' && !spotCheckOpen) {
        if (/^[1-5]$/.test(e.key)) {
          const tier = spreadChips[Number(e.key) - 1];
          if (tier !== undefined) {
            e.preventDefault();
            setBetUnits(tier);
          }
          return;
        }
        if (e.key === '-' || e.key === '_' || e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
          e.preventDefault();
          setBetUnits((u) => Math.max(1, u - 1));
          return;
        }
        if (e.key === '+' || e.key === '=' || e.key === 'ArrowRight' || e.key === 'ArrowUp') {
          e.preventDefault();
          setBetUnits((u) => Math.min(15, u + 1));
          return;
        }
        if (e.code === 'Space' || key === 'enter') {
          e.preventDefault();
          dealNewHand();
          return;
        }
      }

      if (phase === 'insurance') {
        if (key === 'y') {
          e.preventDefault();
          handleInsuranceChoice(true);
          return;
        }
        if (key === 'n' || e.code === 'Space') {
          e.preventDefault();
          handleInsuranceChoice(false);
          return;
        }
      }

      if (phase === 'settled' && (e.code === 'Space' || key === 'enter')) {
        e.preventDefault();
        prepareNextBettingRound();
        return;
      }

      if (phase === 'playing') {
        if (key === 'h') handlePlayerAction('hit');
        if (key === 's') handlePlayerAction('stand');
        if (key === 'd' && canDouble) handlePlayerAction('double');
        if (key === 'p' && canSplit) handlePlayerAction('split');
        if (key === 'r' && canSurrender) handlePlayerAction('surrender');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    basicStrategyCoachEnabled,
    betSizingCoachEnabled,
    canDouble,
    canSplit,
    canSurrender,
    chartOpen,
    countHidden,
    dealNewHand,
    handleInsuranceChoice,
    handlePlayerAction,
    historyOpen,
    onUpdatePreferences,
    openChart,
    phase,
    prepareNextBettingRound,
    resetShoe,
    selfCheckResult,
    showRulesDrawer,
    spotCheckOpen,
    spreadChips,
    toggleCountHidden,
  ]);

  const submitSelfCountTest = (e: React.FormEvent) => {
    e.preventDefault();
    const rcNum = Number(selfRcInput);
    if (selfRcInput.trim() === '' || Number.isNaN(rcNum)) return;

    const hasTcGuess = selfTcInput.trim() !== '' && !Number.isNaN(Number(selfTcInput));
    const tcNum = Number(selfTcInput);
    const rcOk = rcNum === visibleRunningCount;
    const tcOk = hasTcGuess
      ? isTrueCountAnswerAcceptable(tcNum, visibleRunningCount, decksRemaining)
      : true;
    const ok = rcOk && tcOk;

    onRecordSpotCheck(ok);

    const actualRcStr =
      visibleRunningCount > 0 ? `+${visibleRunningCount}` : `${visibleRunningCount}`;
    const actualTcStr = trueCount > 0 ? `+${trueCount}` : `${trueCount}`;
    const diff = rcNum - visibleRunningCount;

    setSelfCheckResult({
      ok,
      title: ok
        ? 'Count Accurate!'
        : !rcOk
        ? `Off by ${diff > 0 ? `+${diff}` : diff} on Running Count`
        : 'Running Count Right — True Count Off',
      detail: `Actual RC: ${actualRcStr} | Decks Left: ${decksRemaining.toFixed(
        1
      )} | True Count: ${actualTcStr} | Optimal Bet: ${recommendedBet.units}u`,
    });
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const submitSpotCheck = (e: React.FormEvent) => {
    e.preventDefault();
    const rcNum = Number(quizRc);
    const tcNum = Number(quizTc);
    if (quizRc.trim() === '' || quizTc.trim() === '' || Number.isNaN(rcNum) || Number.isNaN(tcNum)) {
      return;
    }
    const ok =
      rcNum === visibleRunningCount &&
      isTrueCountAnswerAcceptable(tcNum, visibleRunningCount, decksRemaining);
    onRecordSpotCheck(ok);
    setQuizFeedback({
      ok,
      title: ok ? 'Spot-Check Passed!' : 'Spot-Check Missed',
      detail: `Actual Running Count: ${
        visibleRunningCount > 0 ? `+${visibleRunningCount}` : visibleRunningCount
      } | Decks Left: ${decksRemaining.toFixed(1)} | True Count: ${
        trueCount > 0 ? `+${trueCount}` : trueCount
      }`,
    });
    setHandsSinceQuiz(0);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const handleInspectMistake = (mistake: MistakeRecord) => {
    if (mistake.kind === 'bet') {
      openChart('betting', null);
      return;
    }
    const highlight =
      mistake.playerCards && mistake.dealerUpcard
        ? getChartHighlightTarget(mistake.playerCards, mistake.dealerUpcard, true)
        : null;
    openChart('basic', highlight);
  };

  return (
    <div className="view-stack">
      {/* Top Status & Rules Trigger Bar */}
      <div className="panel table-topbar">
        <div className="table-kpis">
          <div className="mini-kpi">
            <span className="mini-kpi__label">Bankroll</span>
            <span className="mini-kpi__val mono text-gold">
              <Wallet size={14} className="inline-icon" /> ${formatMoney(bankroll)}
            </span>
          </div>
          <div className="mini-kpi">
            <span className="mini-kpi__label">Hands</span>
            <span className="mini-kpi__val mono">{handsPlayed}</span>
          </div>
          <div className="mini-kpi">
            <span className="mini-kpi__label">Play Acc.</span>
            <span className="mini-kpi__val mono">{formatAccuracy(playAccuracy)}</span>
          </div>
          <div className="mini-kpi">
            <span className="mini-kpi__label">Bet Acc.</span>
            <span className="mini-kpi__val mono">{formatAccuracy(betAccuracy)}</span>
          </div>
          <div className="mini-kpi">
            <span className="mini-kpi__label">Count Checks</span>
            <span className="mini-kpi__val mono">{formatAccuracy(spotCheckAccuracy)}</span>
          </div>
        </div>

        <div className="table-top-actions">
          <button
            type="button"
            className={`btn btn--ghost btn--sm ${showRulesDrawer ? 'is-active' : ''}`}
            onClick={() => setShowRulesDrawer((v) => !v)}
            title="Shortcut: O"
          >
            <Settings2 size={15} /> Table Rules<span className="shortcut-only"> (O)</span>
          </button>
        </div>
      </div>

      {/* Learning Mode & Study Tools Bar */}
      <div className="panel learning-tools-bar">
        <div className="learning-toggles">
          <button
            type="button"
            className={`mode-toggle-pill ${basicStrategyCoachEnabled ? 'is-on' : ''}`}
            aria-pressed={basicStrategyCoachEnabled}
            title="Shortcut: B"
            onClick={() =>
              onUpdatePreferences({
                basicStrategyCoachEnabled: !basicStrategyCoachEnabled,
              })
            }
          >
            <GraduationCap size={15} />
            <span>
              Basic Strategy Mode: {basicStrategyCoachEnabled ? 'ON' : 'OFF'}
              <span className="shortcut-only"> (B)</span>
            </span>
          </button>

          <button
            type="button"
            className={`mode-toggle-pill ${betSizingCoachEnabled ? 'is-on' : ''}`}
            aria-pressed={betSizingCoachEnabled}
            title="Shortcut: V"
            onClick={() =>
              onUpdatePreferences({
                betSizingCoachEnabled: !betSizingCoachEnabled,
              })
            }
          >
            <TrendingUp size={15} />
            <span>
              Bet Sizing Mode: {betSizingCoachEnabled ? 'ON' : 'OFF'}
              <span className="shortcut-only"> (V)</span>
            </span>
          </button>

          <button
            type="button"
            className={`mode-toggle-pill ${countHidden ? 'is-masked' : ''}`}
            aria-pressed={countHidden}
            title="Shortcut: K"
            onClick={toggleCountHidden}
          >
            {countHidden ? <EyeOff size={15} /> : <Eye size={15} />}
            <span>
              {countHidden ? 'Count Hidden' : 'Hide Count'}
              <span className="shortcut-only"> (K)</span>
            </span>
          </button>
        </div>

        <div className="learning-actions">
          <button
            type="button"
            className={`btn btn--sm ${chartOpen ? 'btn--primary' : 'btn--secondary'}`}
            title="Shortcut: G"
            onClick={() => {
              if (chartOpen) {
                setChartOpen(false);
              } else {
                openChart('basic', null);
              }
            }}
          >
            <BookOpen size={15} /> {chartOpen ? 'Hide Chart' : 'Strategy Chart'}
            <span className="shortcut-only"> (G)</span>
          </button>

          <button
            type="button"
            className={`btn btn--sm ${historyOpen ? 'btn--primary' : 'btn--secondary'}`}
            title="Shortcut: M"
            onClick={() => {
              setHistoryOpen((v) => !v);
              setChartOpen(false);
            }}
          >
            <History size={15} /> Misplayed Hands ({playMistakeCount})
            <span className="shortcut-only"> (M)</span>
          </button>
        </div>
      </div>

      {/* Collapsible Rules & Shoe Config Drawer */}
      {showRulesDrawer && (
        <div className="panel rules-drawer">
          <div className="rules-grid">
            <label>
              Shoe Decks
              <select
                value={rules.decks}
                onChange={(e) => handleRulesChange({ decks: Number(e.target.value) as 1 | 2 | 6 | 8 })}
              >
                <option value={1}>1 Deck</option>
                <option value={2}>2 Decks</option>
                <option value={6}>6 Decks (Standard)</option>
                <option value={8}>8 Decks</option>
              </select>
            </label>
            <label>
              Dealer Soft 17
              <select
                value={rules.hitSoft17 ? 'H17' : 'S17'}
                onChange={(e) => handleRulesChange({ hitSoft17: e.target.value === 'H17' })}
              >
                <option value="S17">Stands on Soft 17 (S17)</option>
                <option value="H17">Hits Soft 17 (H17)</option>
              </select>
            </label>
            <label>
              Unit Size
              <select
                value={unitSize}
                onChange={(e) => setUnitSize(Number(e.target.value) as 10 | 25)}
              >
                <option value={10}>$10 / unit</option>
                <option value={25}>$25 / unit</option>
              </select>
            </label>
            <label>
              Bet Spread Strategy
              <select
                value={betSpreadProfile}
                onChange={(e) =>
                  onUpdatePreferences({
                    betSpreadProfile: e.target.value as BetSpreadProfile,
                  })
                }
              >
                <option value="standard-1-12">1–12 Standard Spread</option>
                <option value="conservative-1-6">1–6 Conservative Spread</option>
              </select>
            </label>
            <label className="checkbox-stack">
              <span>Late Surrender</span>
              <input
                type="checkbox"
                checked={rules.lateSurrender}
                onChange={(e) => handleRulesChange({ lateSurrender: e.target.checked })}
              />
            </label>
            <label className="checkbox-stack">
              <span>Include Illustrious 18 Deviations</span>
              <input
                type="checkbox"
                checked={useDeviations}
                onChange={(e) => setUseDeviations(e.target.checked)}
              />
            </label>
            <label className="checkbox-stack">
              <span>Card Hi-Lo Tag Badges</span>
              <input
                type="checkbox"
                checked={showCardBadges}
                onChange={(e) => setShowCardBadges(e.target.checked)}
              />
            </label>
            <label className="checkbox-stack">
              <span>Auto Spot-Check (every 4 hands)</span>
              <input
                type="checkbox"
                checked={autoSpotCheckEnabled}
                onChange={(e) => setAutoSpotCheckEnabled(e.target.checked)}
              />
            </label>
          </div>
          <div className="rules-drawer__actions">
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => resetShoe()}>
              <RotateCcw size={14} /> Reshuffle Shoe
            </button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={onResetBankroll}>
              Reset Bankroll ($1,000)
            </button>
          </div>
        </div>
      )}

      {/* Strategy Chart Reference Drawer */}
      {chartOpen && (
        <StrategyChartPanel
          rules={rules}
          spreadProfile={betSpreadProfile}
          highlight={liveChartHighlight}
          initialTab={chartTab}
          onClose={() => {
            setChartOpen(false);
            setChartHighlightOverride(null);
          }}
        />
      )}

      {/* Misplayed Hands & Bet History Drawer */}
      {historyOpen && (
        <MistakeHistoryPanel
          mistakes={mistakeHistory}
          onClear={onClearMistakes}
          onRemove={onRemoveMistake}
          onInspectOnChart={handleInspectMistake}
          onClose={() => setHistoryOpen(false)}
        />
      )}

      {reshuffleNotice && (
        <div className="notice-banner">
          <ShieldCheck size={16} />
          <span>{reshuffleNotice}</span>
        </div>
      )}

      {/* Main Felt Table + Side HUD/Tray */}
      <div className="table-workspace">
        <div className="casino-felt">
          <div className="felt-ruleset-stamp mono">
            {rules.decks}D • {rules.hitSoft17 ? 'H17' : 'S17'} • DAS •{' '}
            {rules.lateSurrender ? 'LS' : 'No LS'} • BJ PAYS 3:2
          </div>

          {/* Dealer Area */}
          <div className="table-zone">
            <div className="zone-header">
              <span className="zone-label">Dealer</span>
              {dealerCards.length > 0 && (
                <span className="score-pill mono">
                  {dealerHoleRevealed
                    ? evaluateHand(dealerCards).total
                    : `${cardNumericValue(dealerCards[0].rank)} + ?`}
                </span>
              )}
            </div>
            <div className="hand-cards">
              {dealerCards.length === 0 ? (
                <div className="empty-seat-hint">Place your wager below to deal</div>
              ) : (
                dealerCards.map((card, idx) => (
                  <PlayingCard
                    key={card.id}
                    card={card}
                    faceDown={idx === 1 && !dealerHoleRevealed}
                    size="md"
                    showTag={showCardBadges && (idx !== 1 || dealerHoleRevealed)}
                  />
                ))
              )}
            </div>
          </div>

          {/* Player Hands Area */}
          <div className="table-zone">
            <div className="player-hands-grid">
              {playerHands.map((hand, idx) => {
                const ev = evaluateHand(hand.cards, hand.fromSplit);
                const isActive = phase === 'playing' && idx === activeHandIndex;
                const settlement = settlements[idx];
                return (
                  <div
                    key={hand.id}
                    className={`player-seat ${isActive ? 'is-active-hand' : ''}`}
                  >
                    <div className="zone-header">
                      <span className="zone-label">
                        {playerHands.length > 1 ? `Hand ${idx + 1}` : 'Your Hand'}
                      </span>
                      <span className="score-pill mono">
                        {ev.isSoft && !ev.isBlackjack ? `Soft ${ev.total}` : ev.total}
                        {ev.isBlackjack ? ' BJ' : ev.isBust ? ' BUST' : ''}
                      </span>
                      <span className="wager-pill mono">
                        {hand.betUnits}u (${formatMoney(hand.betUnits * unitSize)})
                      </span>
                    </div>

                    <div className="hand-cards">
                      {hand.cards.map((card) => (
                        <PlayingCard
                          key={card.id}
                          card={card}
                          size="md"
                          showTag={showCardBadges}
                        />
                      ))}
                    </div>

                    {settlement && (
                      <div className={`outcome-pill outcome--${settlement.outcome}`}>
                        {settlement.label}{' '}
                        <span className="mono">
                          ({settlement.netUnits > 0 ? `+${settlement.netUnits}` : settlement.netUnits}u)
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Prominent On-Felt Learning Mode Alerts */}
          {betSizingCoachEnabled && betMisplayAlert && (
            <div className="felt-alert felt-alert--bet" role="status">
              <div className="felt-alert__content">
                <div className="felt-alert__title">
                  <TrendingUp size={16} />
                  <strong>{betMisplayAlert.evaluation.title}</strong>
                </div>
                <p>
                  {countHidden && !betMisplayAlert.revealCount
                    ? betMisplayAlert.evaluation.maskedDetail
                    : betMisplayAlert.evaluation.detail}
                </p>
              </div>
              <div className="felt-alert__actions">
                {countHidden && !betMisplayAlert.revealCount && (
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() =>
                      setBetMisplayAlert((prev) => (prev ? { ...prev, revealCount: true } : null))
                    }
                  >
                    Reveal Exact Count
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => openChart('betting', null)}
                >
                  Bet Strategy Guide
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => setBetMisplayAlert(null)}
                  aria-label="Dismiss mis-bet alert"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          )}

          {basicStrategyCoachEnabled && playMisplayAlert && (
            <div className="felt-alert felt-alert--play" role="status">
              <div className="felt-alert__content">
                <div className="felt-alert__title">
                  <AlertTriangle size={16} />
                  <strong>
                    Basic Strategy Tip ({playMisplayAlert.handLabel}): Recommended{' '}
                    {playMisplayAlert.recommendedAction}
                  </strong>
                  <span className="muted tiny">(You played {playMisplayAlert.userAction})</span>
                </div>
                <p>{playMisplayAlert.reason}</p>
              </div>
              <div className="felt-alert__actions">
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => openChart('basic', playMisplayAlert.highlight)}
                >
                  View on Chart
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => setPlayMisplayAlert(null)}
                  aria-label="Dismiss basic strategy tip"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          )}

          {/* Periodic Exam Spot-Check Modal */}
          {spotCheckOpen && (
            <div className="spot-check-card">
              <h4>
                <AlertTriangle size={16} /> Periodic Count Spot-Check
              </h4>
              <p>Before placing your next bet, enter the current Running Count and True Count.</p>
              {!quizFeedback ? (
                <form className="spot-check-form" onSubmit={submitSpotCheck}>
                  <label>
                    Running Count
                    <input
                      type="number"
                      className="number-input mono"
                      value={quizRc}
                      onChange={(e) => setQuizRc(e.target.value)}
                      required
                    />
                  </label>
                  <label>
                    True Count
                    <input
                      type="number"
                      className="number-input mono"
                      value={quizTc}
                      onChange={(e) => setQuizTc(e.target.value)}
                      required
                    />
                  </label>
                  <button type="submit" className="btn btn--primary">
                    Submit Check
                  </button>
                </form>
              ) : (
                <div className="spot-check-result">
                  <div
                    className={`feedback-banner ${
                      quizFeedback.ok ? 'feedback-banner--ok' : 'feedback-banner--err'
                    }`}
                  >
                    <div>
                      <strong>{quizFeedback.title}</strong> — {quizFeedback.detail}
                    </div>
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => setSpotCheckOpen(false)}
                    >
                      Continue to Bet
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Action Controls */}
          <div className="table-controls-footer">
            {phase === 'betting' && !spotCheckOpen && (
              <div className="betting-bar">
                <div className="bet-chips-group">
                  <span className="muted">
                    Bet Units (1u = ${unitSize},{' '}
                    {betSpreadProfile === 'conservative-1-6' ? '1–6' : '1–12'} spread
                    <span className="shortcut-only"> • Keys 1–5, -/+</span>):
                  </span>
                  <div className="bet-unit-row">
                    {spreadChips.map((u, idx) => (
                      <button
                        key={u}
                        type="button"
                        title={`Shortcut: ${idx + 1}`}
                        className={`btn btn--chip mono ${betUnits === u ? 'is-selected' : ''}`}
                        onClick={() => setBetUnits(u)}
                      >
                        {u}u
                      </button>
                    ))}
                    <div className="unit-stepper">
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        aria-label="Decrease bet units"
                        onClick={() => setBetUnits((u) => Math.max(1, u - 1))}
                      >
                        <Minus size={14} />
                      </button>
                      <span className="mono">{betUnits}u</span>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        aria-label="Increase bet units"
                        onClick={() => setBetUnits((u) => Math.min(15, u + 1))}
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>
                </div>
                <button type="button" className="btn btn--primary btn--lg" onClick={dealNewHand}>
                  Deal Hand — ${formatMoney(betUnits * unitSize)}
                  <span className="shortcut-only"> (Space)</span>
                </button>
              </div>
            )}

            {phase === 'insurance' && (
              <div className="insurance-bar">
                <span>Dealer shows an Ace. Take Insurance ({betUnits * 0.5}u)?</span>
                <div className="action-bar">
                  <button
                    type="button"
                    className="btn btn--primary"
                    onClick={() => handleInsuranceChoice(true)}
                  >
                    Take Insurance<span className="shortcut-only"> (Y)</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn--secondary"
                    onClick={() => handleInsuranceChoice(false)}
                  >
                    Decline Insurance<span className="shortcut-only"> (N)</span>
                  </button>
                </div>
              </div>
            )}

            {phase === 'playing' && activeEval && (
              <div className="action-bar">
                <button
                  type="button"
                  className="btn btn--hit"
                  onClick={() => handlePlayerAction('hit')}
                >
                  Hit<span className="shortcut-only"> (H)</span>
                </button>
                <button
                  type="button"
                  className="btn btn--stand"
                  onClick={() => handlePlayerAction('stand')}
                >
                  Stand<span className="shortcut-only"> (S)</span>
                </button>
                <button
                  type="button"
                  className="btn btn--double"
                  disabled={!canDouble}
                  onClick={() => handlePlayerAction('double')}
                >
                  Double<span className="shortcut-only"> (D)</span>
                </button>
                <button
                  type="button"
                  className="btn btn--split"
                  disabled={!canSplit}
                  onClick={() => handlePlayerAction('split')}
                >
                  Split<span className="shortcut-only"> (P)</span>
                </button>
                {rules.lateSurrender && (
                  <button
                    type="button"
                    className="btn btn--surrender"
                    disabled={!canSurrender}
                    onClick={() => handlePlayerAction('surrender')}
                  >
                    Surrender<span className="shortcut-only"> (R)</span>
                  </button>
                )}
              </div>
            )}

            {phase === 'settled' && (
              <div className="settled-bar">
                <div className="settled-summary mono">
                  Round Net:{' '}
                  <strong
                    className={
                      (roundNetUnits ?? 0) > 0
                        ? 'text-emerald'
                        : (roundNetUnits ?? 0) < 0
                        ? 'text-rose'
                        : ''
                    }
                  >
                    {(roundNetUnits ?? 0) > 0 ? `+${roundNetUnits}` : roundNetUnits}u (
                    {(roundNetUnits ?? 0) >= 0 ? '+' : '-'}$
                    {formatMoney(Math.abs((roundNetUnits ?? 0) * unitSize))})
                  </strong>
                </div>
                <button
                  type="button"
                  className="btn btn--primary btn--lg"
                  onClick={prepareNextBettingRound}
                >
                  Next Hand<span className="shortcut-only"> (Space)</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Rail: Live Count HUD / Self-Test + Discard Tray + Coach */}
        <aside className="table-side-rail">
          <div className="panel hud-panel">
            <div className="hud-panel__header">
              <h3>{countHidden ? 'Count Self-Test' : 'Live Count HUD'}</h3>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={toggleCountHidden}
              >
                {countHidden ? <Eye size={14} /> : <EyeOff size={14} />}
                {countHidden ? 'Show Count' : 'Hide Count'}
              </button>
            </div>

            {hudVisible ? (
              <div className="hud-metrics">
                <div className="hud-metric-row">
                  <span>Running Count</span>
                  <strong
                    className={`mono ${
                      visibleRunningCount > 0
                        ? 'text-emerald'
                        : visibleRunningCount < 0
                        ? 'text-rose'
                        : ''
                    }`}
                  >
                    {visibleRunningCount > 0 ? `+${visibleRunningCount}` : visibleRunningCount}
                  </strong>
                </div>
                <div className="hud-metric-row">
                  <span>Decks Remaining</span>
                  <strong className="mono">{decksRemaining.toFixed(1)}</strong>
                </div>
                <div className="hud-metric-row">
                  <span>True Count</span>
                  <strong
                    className={`mono ${
                      trueCount >= 2 ? 'text-emerald' : trueCount < 0 ? 'text-rose' : ''
                    }`}
                  >
                    {trueCount > 0 ? `+${trueCount}` : trueCount}
                  </strong>
                </div>
                <div className="hud-metric-row">
                  <span>Shoe Regime</span>
                  <span className={`regime-pill regime-pill--${recommendedBet.regime}`}>
                    {recommendedBet.regime}
                  </span>
                </div>
                <div className="hud-metric-row">
                  <span>Recommended Bet</span>
                  <strong className="mono text-gold">
                    {recommendedBet.units}u (${formatMoney(recommendedBet.units * unitSize)})
                  </strong>
                </div>
                <div className="hud-metric-row muted tiny">
                  <span>Cards Seen</span>
                  <span className="mono">
                    {visibleCards.length} / {shoe.length}
                  </span>
                </div>

                {countHidden && peekActive && (
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    onClick={() => setPeekActive(false)}
                  >
                    <EyeOff size={14} /> Re-Hide Count<span className="shortcut-only"> (C)</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="self-test-box">
                <p className="muted tiny">
                  Count is hidden. Keep the count mentally and{' '}
                  <span className="shortcut-only">
                    press <kbd className="kbd-hint">T</kbd> to{' '}
                  </span>
                  test yourself anytime:
                </p>
                <form className="self-test-form" onSubmit={submitSelfCountTest}>
                  <label>
                    <span>Your Running Count</span>
                    <input
                      ref={selfRcInputRef}
                      type="number"
                      className="number-input mono"
                      value={selfRcInput}
                      onChange={(e) => setSelfRcInput(e.target.value)}
                      placeholder="e.g. +3"
                      required
                    />
                  </label>
                  <label>
                    <span>Your True Count (optional)</span>
                    <input
                      type="number"
                      className="number-input mono"
                      value={selfTcInput}
                      onChange={(e) => setSelfTcInput(e.target.value)}
                      placeholder="e.g. +1"
                    />
                  </label>
                  <div className="self-test-actions">
                    <button type="submit" className="btn btn--primary btn--sm">
                      <CheckCircle2 size={14} /> Check Count
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => setPeekActive(true)}
                    >
                      <Eye size={14} /> Peek<span className="shortcut-only"> (C)</span>
                    </button>
                  </div>
                </form>

                {selfCheckResult && (
                  <div
                    className={`coach-item ${
                      selfCheckResult.ok ? 'coach-item--ok' : 'coach-item--warn'
                    }`}
                  >
                    <strong>{selfCheckResult.title}</strong>
                    <p>{selfCheckResult.detail}</p>
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => {
                        setSelfCheckResult(null);
                        setSelfRcInput('');
                        setSelfTcInput('');
                      }}
                    >
                      Hide &amp; Keep Counting
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="panel tray-panel">
            <DiscardTray
              totalDecks={rules.decks}
              seenCardsCount={visibleCards.length}
              penetration={rules.penetration}
              hideNumeric={!hudVisible}
              label="Shoe & Discard Tray"
            />
          </div>

          {(betCoach || playCoach) && (
            <div className="panel coach-panel">
              <h3>Real-Time Coach</h3>
              {playCoach && (
                <div
                  className={`coach-item ${playCoach.ok ? 'coach-item--ok' : 'coach-item--warn'}`}
                >
                  <strong>{playCoach.title}</strong>
                  <p>{playCoach.detail}</p>
                </div>
              )}
              {betCoach && (
                <div
                  className={`coach-item ${betCoach.ok ? 'coach-item--ok' : 'coach-item--warn'}`}
                >
                  <strong>{betCoach.title}</strong>
                  <p>{betCoach.detail}</p>
                </div>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
