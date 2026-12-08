import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  RotateCcw,
  Settings2,
  ShieldCheck,
  Wallet,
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
  getDecksRemaining,
  getRecommendedBetUnits,
  getTrueCount,
} from '../engine/counting';
import { cardNumericValue, createShoe } from '../engine/shoe';
import { getInsuranceAdvice, getOptimalDecision } from '../engine/strategy';
import { Card, DEFAULT_TABLE_RULES, PlayerAction, TableRules } from '../engine/types';
import { AccuracyStat, formatAccuracy } from '../state/useTrainerStats';
import { DiscardTray } from './DiscardTray';
import { PlayingCard } from './PlayingCard';

interface BlackjackTableViewProps {
  bankroll: number;
  handsPlayed: number;
  playAccuracy: AccuracyStat;
  betAccuracy: AccuracyStat;
  spotCheckAccuracy: AccuracyStat;
  onRecordBet: (isOptimal: boolean) => void;
  onRecordPlay: (isOptimal: boolean) => void;
  onRecordSpotCheck: (isCorrect: boolean) => void;
  onRecordSettlement: (handsResolved: number, netDollarChange: number) => void;
  onResetBankroll: () => void;
}

type HudMode = 'always' | 'peek' | 'exam';
type TablePhase = 'betting' | 'insurance' | 'playing' | 'settled';

interface CoachMessage {
  ok: boolean;
  title: string;
  detail: string;
}

export function BlackjackTableView({
  bankroll,
  handsPlayed,
  playAccuracy,
  betAccuracy,
  spotCheckAccuracy,
  onRecordBet,
  onRecordPlay,
  onRecordSpotCheck,
  onRecordSettlement,
  onResetBankroll,
}: BlackjackTableViewProps) {
  // Rules & Preferences
  const [rules, setRules] = useState<TableRules>(DEFAULT_TABLE_RULES);
  const [unitSize, setUnitSize] = useState<10 | 25>(25);
  const [useDeviations, setUseDeviations] = useState<boolean>(true);
  const [showCardBadges, setShowCardBadges] = useState<boolean>(false);
  const [hudMode, setHudMode] = useState<HudMode>('always');
  const [peekActive, setPeekActive] = useState<boolean>(false);
  const [showRulesDrawer, setShowRulesDrawer] = useState<boolean>(false);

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
  const [reshuffleNotice, setReshuffleNotice] = useState<string | null>(null);

  // Exam Spot-Check Quiz every 4 hands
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
  const recommendedBet = getRecommendedBetUnits(trueCount);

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

      // Dealer draws only if there is at least one non-busted, non-surrendered hand
      // (and if not resolved purely by natural BJ)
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
    setReshuffleNotice(null);
    setPhase('betting');

    if (hudMode === 'exam' && handsSinceQuiz >= 4) {
      setSpotCheckOpen(true);
      setQuizRc('');
      setQuizTc('');
      setQuizFeedback(null);
    }
  }, [
    dealerCards,
    discardPile,
    handsSinceQuiz,
    hudMode,
    playerHands,
    resetShoe,
    rules,
    shoe.length,
    shoeCursor,
  ]);

  const dealNewHand = useCallback(() => {
    if (phase !== 'betting' || spotCheckOpen) return;

    // Ensure enough cards remain if user deals immediately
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

    // Grade bet spread against True Count before cards are dealt
    const preDecksLeft = getDecksRemaining(activeShoe.length, currentDiscard.length);
    const preRc = getVisibleRunningCount({
      discardPile: currentDiscard,
      playerHands: [],
      dealerCards: [],
      dealerHoleRevealed: false,
    });
    const preTc = getTrueCount(preRc, preDecksLeft);
    const optimalBet = getRecommendedBetUnits(preTc);
    const isOptimalBet = betUnits === optimalBet.units;
    onRecordBet(isOptimalBet);
    setBetCoach({
      ok: isOptimalBet,
      title: isOptimalBet
        ? `Optimal Bet (${betUnits}u)`
        : `Bet Spread Tip: Recommended ${optimalBet.units}u (you bet ${betUnits}u)`,
      detail: `Pre-deal True Count was ${preTc >= 0 ? `+${preTc}` : preTc} (${
        optimalBet.label
      }).`,
    });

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
    betUnits,
    discardPile,
    finalizeRound,
    onRecordBet,
    phase,
    rules.decks,
    shoe,
    shoeCursor,
    spotCheckOpen,
  ]);

  const handleInsuranceChoice = (takeInsurance: boolean) => {
    if (phase !== 'insurance') return;
    const advice = getInsuranceAdvice(trueCount, useDeviations);
    const isOptimal = takeInsurance === advice.takeInsurance;
    onRecordPlay(isOptimal);
    setPlayCoach({
      ok: isOptimal,
      title: isOptimal
        ? takeInsurance
          ? 'Sharp Deviation! Took Insurance'
          : 'Correct! Declined Insurance'
        : `Strategy Coach: ${advice.takeInsurance ? 'Take' : 'Decline'} Insurance`,
      detail: advice.reason,
    });

    const insAmt = takeInsurance ? betUnits * 0.5 : 0;
    setInsuranceUnits(insAmt);

    const playerEval = evaluateHand(playerHands[0].cards, false);
    const dealerEval = evaluateHand(dealerCards, false);

    if (playerEval.isBlackjack || dealerEval.isBlackjack) {
      finalizeRound(playerHands, dealerCards, insAmt, shoe, shoeCursor);
      return;
    }

    setPhase('playing');
  };

  const advanceOrSettle = useCallback(
    (
      updatedHands: PlayerHandState[],
      currentIdx: number,
      nextCursor: number
    ) => {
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
      canDouble,
      canSplit,
      canSurrender,
      dealerCards,
      finalizeRound,
      insuranceUnits,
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

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const key = e.key.toLowerCase();
      if (key === 'c' && hudMode === 'peek') {
        setPeekActive((p) => !p);
        return;
      }
      if (phase === 'betting' && !spotCheckOpen && (e.code === 'Space' || key === 'enter')) {
        e.preventDefault();
        dealNewHand();
        return;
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
    canDouble,
    canSplit,
    canSurrender,
    dealNewHand,
    handlePlayerAction,
    hudMode,
    phase,
    prepareNextBettingRound,
    spotCheckOpen,
  ]);

  const submitSpotCheck = (e: React.FormEvent) => {
    e.preventDefault();
    const rcNum = Number(quizRc);
    const tcNum = Number(quizTc);
    if (quizRc.trim() === '' || quizTc.trim() === '' || Number.isNaN(rcNum) || Number.isNaN(tcNum)) {
      return;
    }
    const ok = rcNum === visibleRunningCount && tcNum === trueCount;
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
  };

  const hudVisible = hudMode === 'always' || (hudMode === 'peek' && peekActive);

  return (
    <div className="view-stack">
      {/* Top Status & Controls Bar */}
      <div className="panel table-topbar">
        <div className="table-kpis">
          <div className="mini-kpi">
            <span className="mini-kpi__label">Bankroll</span>
            <span className="mini-kpi__val mono text-gold">
              <Wallet size={14} className="inline-icon" /> ${bankroll.toLocaleString()}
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
          {hudMode === 'exam' && (
            <div className="mini-kpi">
              <span className="mini-kpi__label">Count Quiz</span>
              <span className="mini-kpi__val mono">{formatAccuracy(spotCheckAccuracy)}</span>
            </div>
          )}
        </div>

        <div className="table-top-actions">
          <div className="segmented" title="Count HUD visibility">
            <button
              type="button"
              className={hudMode === 'always' ? 'is-active' : ''}
              onClick={() => setHudMode('always')}
            >
              Show HUD
            </button>
            <button
              type="button"
              className={hudMode === 'peek' ? 'is-active' : ''}
              onClick={() => {
                setHudMode('peek');
                setPeekActive(false);
              }}
            >
              Peek (C)
            </button>
            <button
              type="button"
              className={hudMode === 'exam' ? 'is-active' : ''}
              onClick={() => setHudMode('exam')}
            >
              Exam Mode
            </button>
          </div>

          <button
            type="button"
            className={`btn btn--ghost btn--sm ${showRulesDrawer ? 'is-active' : ''}`}
            onClick={() => setShowRulesDrawer((v) => !v)}
          >
            <Settings2 size={15} /> Rules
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
            <label className="checkbox-stack">
              <span>Late Surrender</span>
              <input
                type="checkbox"
                checked={rules.lateSurrender}
                onChange={(e) => handleRulesChange({ lateSurrender: e.target.checked })}
              />
            </label>
            <label className="checkbox-stack">
              <span>Illustrious 18 Deviations</span>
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
                        {hand.betUnits}u (${hand.betUnits * unitSize})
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

          {/* Spot-Check Exam Modal */}
          {spotCheckOpen && (
            <div className="spot-check-card">
              <h4>
                <AlertTriangle size={16} /> Exam Mode Spot-Check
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
                  <span className="muted">Bet Units (1u = ${unitSize}):</span>
                  <div className="bet-unit-row">
                    {[1, 2, 4, 8, 12].map((u) => (
                      <button
                        key={u}
                        type="button"
                        className={`btn btn--chip mono ${betUnits === u ? 'is-selected' : ''}`}
                        onClick={() => setBetUnits(u)}
                      >
                        {u}u
                      </button>
                    ))}
                  </div>
                </div>
                <button type="button" className="btn btn--primary btn--lg" onClick={dealNewHand}>
                  Deal Hand — ${betUnits * unitSize} (Space)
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
                    Take Insurance
                  </button>
                  <button
                    type="button"
                    className="btn btn--secondary"
                    onClick={() => handleInsuranceChoice(false)}
                  >
                    Decline Insurance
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
                  Hit (H)
                </button>
                <button
                  type="button"
                  className="btn btn--stand"
                  onClick={() => handlePlayerAction('stand')}
                >
                  Stand (S)
                </button>
                <button
                  type="button"
                  className="btn btn--double"
                  disabled={!canDouble}
                  onClick={() => handlePlayerAction('double')}
                >
                  Double (D)
                </button>
                <button
                  type="button"
                  className="btn btn--split"
                  disabled={!canSplit}
                  onClick={() => handlePlayerAction('split')}
                >
                  Split (P)
                </button>
                {rules.lateSurrender && (
                  <button
                    type="button"
                    className="btn btn--surrender"
                    disabled={!canSurrender}
                    onClick={() => handlePlayerAction('surrender')}
                  >
                    Surrender (R)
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
                    {Math.abs((roundNetUnits ?? 0) * unitSize)})
                  </strong>
                </div>
                <button
                  type="button"
                  className="btn btn--primary btn--lg"
                  onClick={prepareNextBettingRound}
                >
                  Next Hand (Space)
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Rail: Live Count HUD & Discard Tray */}
        <aside className="table-side-rail">
          <div className="panel hud-panel">
            <div className="hud-panel__header">
              <h3>Live Count HUD</h3>
              {hudMode === 'peek' && (
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => setPeekActive((p) => !p)}
                >
                  {peekActive ? <EyeOff size={14} /> : <Eye size={14} />}
                  {peekActive ? 'Hide' : 'Peek (C)'}
                </button>
              )}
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
                  <span>Recommended Bet</span>
                  <strong className="mono text-gold">
                    {recommendedBet.units}u (${recommendedBet.units * unitSize})
                  </strong>
                </div>
                <div className="hud-metric-row muted tiny">
                  <span>Cards Seen</span>
                  <span className="mono">
                    {visibleCards.length} / {shoe.length}
                  </span>
                </div>
              </div>
            ) : (
              <div className="hud-hidden-box">
                <EyeOff size={22} className="muted" />
                <p className="muted">
                  {hudMode === 'peek'
                    ? 'HUD masked. Click Peek or press C to verify your count.'
                    : 'Exam Mode active. Spot-check triggers every 4 hands.'}
                </p>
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
