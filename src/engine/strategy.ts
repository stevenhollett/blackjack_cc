import { evaluateHand } from './blackjack';
import { cardNumericValue } from './shoe';
import { Card, PlayerAction, TableRules } from './types';

export type DealerCol = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11; // 11 = Ace

export type ChartCode = 'H' | 'S' | 'D' | 'Ds' | 'P' | 'Ph' | 'Rh' | 'Rs' | 'Rp';

export const DEALER_COLS: readonly DealerCol[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

/**
 * Multi-deck Hard Totals Basic Strategy (rows: 5..21, cols: 2..11 [A]).
 * Codes: H = Hit, S = Stand, D = Double (else Hit), Rh = Surrender (else Hit).
 */
export const HARD_CHART: Record<number, Record<DealerCol, ChartCode>> = {
  5: { 2: 'H', 3: 'H', 4: 'H', 5: 'H', 6: 'H', 7: 'H', 8: 'H', 9: 'H', 10: 'H', 11: 'H' },
  6: { 2: 'H', 3: 'H', 4: 'H', 5: 'H', 6: 'H', 7: 'H', 8: 'H', 9: 'H', 10: 'H', 11: 'H' },
  7: { 2: 'H', 3: 'H', 4: 'H', 5: 'H', 6: 'H', 7: 'H', 8: 'H', 9: 'H', 10: 'H', 11: 'H' },
  8: { 2: 'H', 3: 'H', 4: 'H', 5: 'H', 6: 'H', 7: 'H', 8: 'H', 9: 'H', 10: 'H', 11: 'H' },
  9: { 2: 'H', 3: 'D', 4: 'D', 5: 'D', 6: 'D', 7: 'H', 8: 'H', 9: 'H', 10: 'H', 11: 'H' },
  10: { 2: 'D', 3: 'D', 4: 'D', 5: 'D', 6: 'D', 7: 'D', 8: 'D', 9: 'D', 10: 'H', 11: 'H' },
  11: { 2: 'D', 3: 'D', 4: 'D', 5: 'D', 6: 'D', 7: 'D', 8: 'D', 9: 'D', 10: 'D', 11: 'H' },
  12: { 2: 'H', 3: 'H', 4: 'S', 5: 'S', 6: 'S', 7: 'H', 8: 'H', 9: 'H', 10: 'H', 11: 'H' },
  13: { 2: 'S', 3: 'S', 4: 'S', 5: 'S', 6: 'S', 7: 'H', 8: 'H', 9: 'H', 10: 'H', 11: 'H' },
  14: { 2: 'S', 3: 'S', 4: 'S', 5: 'S', 6: 'S', 7: 'H', 8: 'H', 9: 'H', 10: 'H', 11: 'H' },
  15: { 2: 'S', 3: 'S', 4: 'S', 5: 'S', 6: 'S', 7: 'H', 8: 'H', 9: 'H', 10: 'Rh', 11: 'H' },
  16: { 2: 'S', 3: 'S', 4: 'S', 5: 'S', 6: 'S', 7: 'H', 8: 'H', 9: 'Rh', 10: 'Rh', 11: 'Rh' },
  17: { 2: 'S', 3: 'S', 4: 'S', 5: 'S', 6: 'S', 7: 'S', 8: 'S', 9: 'S', 10: 'S', 11: 'S' },
  18: { 2: 'S', 3: 'S', 4: 'S', 5: 'S', 6: 'S', 7: 'S', 8: 'S', 9: 'S', 10: 'S', 11: 'S' },
  19: { 2: 'S', 3: 'S', 4: 'S', 5: 'S', 6: 'S', 7: 'S', 8: 'S', 9: 'S', 10: 'S', 11: 'S' },
  20: { 2: 'S', 3: 'S', 4: 'S', 5: 'S', 6: 'S', 7: 'S', 8: 'S', 9: 'S', 10: 'S', 11: 'S' },
  21: { 2: 'S', 3: 'S', 4: 'S', 5: 'S', 6: 'S', 7: 'S', 8: 'S', 9: 'S', 10: 'S', 11: 'S' },
};

/**
 * Multi-deck Soft Totals Basic Strategy (rows: 13 [A,2] .. 20 [A,9]).
 * Codes: H = Hit, S = Stand, D = Double (else Hit), Ds = Double (else Stand).
 */
export const SOFT_CHART: Record<number, Record<DealerCol, ChartCode>> = {
  13: { 2: 'H', 3: 'H', 4: 'H', 5: 'D', 6: 'D', 7: 'H', 8: 'H', 9: 'H', 10: 'H', 11: 'H' },
  14: { 2: 'H', 3: 'H', 4: 'H', 5: 'D', 6: 'D', 7: 'H', 8: 'H', 9: 'H', 10: 'H', 11: 'H' },
  15: { 2: 'H', 3: 'H', 4: 'D', 5: 'D', 6: 'D', 7: 'H', 8: 'H', 9: 'H', 10: 'H', 11: 'H' },
  16: { 2: 'H', 3: 'H', 4: 'D', 5: 'D', 6: 'D', 7: 'H', 8: 'H', 9: 'H', 10: 'H', 11: 'H' },
  17: { 2: 'H', 3: 'D', 4: 'D', 5: 'D', 6: 'D', 7: 'H', 8: 'H', 9: 'H', 10: 'H', 11: 'H' },
  18: { 2: 'S', 3: 'Ds', 4: 'Ds', 5: 'Ds', 6: 'Ds', 7: 'S', 8: 'S', 9: 'H', 10: 'H', 11: 'H' },
  19: { 2: 'S', 3: 'S', 4: 'S', 5: 'S', 6: 'S', 7: 'S', 8: 'S', 9: 'S', 10: 'S', 11: 'S' },
  20: { 2: 'S', 3: 'S', 4: 'S', 5: 'S', 6: 'S', 7: 'S', 8: 'S', 9: 'S', 10: 'S', 11: 'S' },
};

/**
 * Multi-deck Pairs Basic Strategy (pair value: 2..11 [A,A]).
 * Codes: P = Split, Ph = Split if DAS else Hit, S = Stand, H = Hit, D = Double.
 */
export const PAIR_CHART: Record<number, Record<DealerCol, ChartCode>> = {
  2: { 2: 'Ph', 3: 'Ph', 4: 'P', 5: 'P', 6: 'P', 7: 'P', 8: 'H', 9: 'H', 10: 'H', 11: 'H' },
  3: { 2: 'Ph', 3: 'Ph', 4: 'P', 5: 'P', 6: 'P', 7: 'P', 8: 'H', 9: 'H', 10: 'H', 11: 'H' },
  4: { 2: 'H', 3: 'H', 4: 'H', 5: 'Ph', 6: 'Ph', 7: 'H', 8: 'H', 9: 'H', 10: 'H', 11: 'H' },
  5: { 2: 'D', 3: 'D', 4: 'D', 5: 'D', 6: 'D', 7: 'D', 8: 'D', 9: 'D', 10: 'H', 11: 'H' },
  6: { 2: 'Ph', 3: 'P', 4: 'P', 5: 'P', 6: 'P', 7: 'H', 8: 'H', 9: 'H', 10: 'H', 11: 'H' },
  7: { 2: 'P', 3: 'P', 4: 'P', 5: 'P', 6: 'P', 7: 'P', 8: 'H', 9: 'H', 10: 'H', 11: 'H' },
  8: { 2: 'P', 3: 'P', 4: 'P', 5: 'P', 6: 'P', 7: 'P', 8: 'P', 9: 'P', 10: 'P', 11: 'P' },
  9: { 2: 'P', 3: 'P', 4: 'P', 5: 'P', 6: 'P', 7: 'S', 8: 'P', 9: 'P', 10: 'S', 11: 'S' },
  10: { 2: 'S', 3: 'S', 4: 'S', 5: 'S', 6: 'S', 7: 'S', 8: 'S', 9: 'S', 10: 'S', 11: 'S' },
  11: { 2: 'P', 3: 'P', 4: 'P', 5: 'P', 6: 'P', 7: 'P', 8: 'P', 9: 'P', 10: 'P', 11: 'P' },
};

export interface DeviationRuleSpec {
  rank: number;
  handLabel: string;
  dealerLabel: string;
  basicPlay: string;
  deviationPlay: string;
  indexLabel: string;
  note: string;
}

export const ILLUSTRIOUS_18_LIST: DeviationRuleSpec[] = [
  { rank: 1, handLabel: 'Insurance', dealerLabel: 'A', basicPlay: 'Decline', deviationPlay: 'Take Insurance', indexLabel: 'TC >= +3', note: '1/3+ remaining cards are 10s' },
  { rank: 2, handLabel: '16', dealerLabel: '10', basicPlay: 'Hit (if no Surr.)', deviationPlay: 'Stand', indexLabel: 'TC >= 0 (RC > 0)', note: 'High card busts dealer less often vs staying on 16' },
  { rank: 3, handLabel: '15', dealerLabel: '10', basicPlay: 'Hit (if no Surr.)', deviationPlay: 'Stand', indexLabel: 'TC >= +4', note: 'Rich 10-shoe makes hitting 15 too likely to bust' },
  { rank: 4, handLabel: '10,10', dealerLabel: '5', basicPlay: 'Stand', deviationPlay: 'Split', indexLabel: 'TC >= +5', note: 'Greedy split in monster shoes against weak 5' },
  { rank: 5, handLabel: '10,10', dealerLabel: '6', basicPlay: 'Stand', deviationPlay: 'Split', indexLabel: 'TC >= +4', note: 'Greedy split in monster shoes against weak 6' },
  { rank: 6, handLabel: '10', dealerLabel: '10', basicPlay: 'Hit', deviationPlay: 'Double', indexLabel: 'TC >= +4', note: 'Extra 10s make 20 likely enough to double' },
  { rank: 7, handLabel: '12', dealerLabel: '3', basicPlay: 'Hit', deviationPlay: 'Stand', indexLabel: 'TC >= +2', note: 'Avoid busting 12 when 10s are plentiful' },
  { rank: 8, handLabel: '12', dealerLabel: '2', basicPlay: 'Hit', deviationPlay: 'Stand', indexLabel: 'TC >= +3', note: 'Dealer busts 2 more often with 10-rich deck' },
  { rank: 9, handLabel: '11', dealerLabel: 'A', basicPlay: 'Hit (S17)', deviationPlay: 'Double', indexLabel: 'TC >= +1', note: 'Basic Strategy already doubles in H17' },
  { rank: 10, handLabel: '9', dealerLabel: '2', basicPlay: 'Hit', deviationPlay: 'Double', indexLabel: 'TC >= +1', note: 'High card richness boosts 19 chance + dealer bust' },
  { rank: 11, handLabel: '10', dealerLabel: 'A', basicPlay: 'Hit', deviationPlay: 'Double', indexLabel: 'TC >= +4', note: 'Strong 10 density flips EV to Double' },
  { rank: 12, handLabel: '9', dealerLabel: '7', basicPlay: 'Hit', deviationPlay: 'Double', indexLabel: 'TC >= +3', note: '9 vs 7 profits from extra 10s/As' },
  { rank: 13, handLabel: '16', dealerLabel: '9', basicPlay: 'Hit (if no Surr.)', deviationPlay: 'Stand', indexLabel: 'TC >= +5', note: 'Stop hitting 16 when bust risk spikes' },
  { rank: 14, handLabel: '13', dealerLabel: '2', basicPlay: 'Stand', deviationPlay: 'Hit', indexLabel: 'TC <= -1', note: 'Negative deck favors hitting stiff 13 vs 2' },
  { rank: 15, handLabel: '12', dealerLabel: '4', basicPlay: 'Stand', deviationPlay: 'Hit', indexLabel: 'TC < 0 (RC < 0)', note: 'Low cards left favor hitting 12 vs 4' },
  { rank: 16, handLabel: '12', dealerLabel: '5', basicPlay: 'Stand', deviationPlay: 'Hit', indexLabel: 'TC <= -2', note: 'Negative count reduces dealer 5 bust rate' },
  { rank: 17, handLabel: '12', dealerLabel: '6', basicPlay: 'Stand', deviationPlay: 'Hit', indexLabel: 'TC <= -1', note: 'Negative count reduces dealer 6 bust rate' },
  { rank: 18, handLabel: '13', dealerLabel: '3', basicPlay: 'Stand', deviationPlay: 'Hit', indexLabel: 'TC <= -2', note: 'Low-card rich shoe supports hitting 13 vs 3' },
];

export const FAB_4_LIST: DeviationRuleSpec[] = [
  { rank: 1, handLabel: '14', dealerLabel: '10', basicPlay: 'Hit', deviationPlay: 'Surrender', indexLabel: 'TC >= +3', note: 'Fab 4: Surrender 14 vs 10 in rich shoes' },
  { rank: 2, handLabel: '15', dealerLabel: '10', basicPlay: 'Surrender', deviationPlay: 'Hit', indexLabel: 'TC < 0 (RC < 0)', note: 'Fab 4: Skip surrender in negative counts' },
  { rank: 3, handLabel: '15', dealerLabel: '9', basicPlay: 'Hit', deviationPlay: 'Surrender', indexLabel: 'TC >= +2', note: 'Fab 4: Surrender 15 vs 9 at TC +2+' },
  { rank: 4, handLabel: '15', dealerLabel: 'A', basicPlay: 'Hit (S17)', deviationPlay: 'Surrender', indexLabel: 'TC >= +1', note: 'Fab 4: Surrender 15 vs A at TC +1+ (S17) / -1 (H17)' },
];

function resolveChartCode(
  code: ChartCode,
  canDouble: boolean,
  canSplit: boolean,
  canSurrender: boolean,
  doubleAfterSplit: boolean
): PlayerAction {
  switch (code) {
    case 'H':
      return 'hit';
    case 'S':
      return 'stand';
    case 'D':
      return canDouble ? 'double' : 'hit';
    case 'Ds':
      return canDouble ? 'double' : 'stand';
    case 'P':
      return canSplit ? 'split' : 'hit';
    case 'Ph':
      return canSplit && doubleAfterSplit ? 'split' : 'hit';
    case 'Rh':
      return canSurrender ? 'surrender' : 'hit';
    case 'Rs':
      return canSurrender ? 'surrender' : 'stand';
    case 'Rp':
      return canSurrender ? 'surrender' : canSplit ? 'split' : 'hit';
  }
}

export interface StrategyDecisionParams {
  playerCards: readonly Card[];
  dealerUpcard: Card;
  trueCount: number;
  runningCount: number;
  rules: TableRules;
  canDouble: boolean;
  canSplit: boolean;
  canSurrender: boolean;
  useDeviations: boolean;
}

export interface StrategyDecisionResult {
  action: PlayerAction;
  basicAction: PlayerAction;
  isDeviation: boolean;
  deviationName?: string;
  indexThreshold?: string;
  reason: string;
}

export function getInsuranceAdvice(trueCount: number, useDeviations: boolean): {
  takeInsurance: boolean;
  isDeviation: boolean;
  reason: string;
} {
  if (useDeviations && trueCount >= 3) {
    return {
      takeInsurance: true,
      isDeviation: true,
      reason:
        'Illustrious 18 #1: Take Insurance at True Count +3 or higher because at least 1/3 of remaining cards are 10-values, making Insurance +EV.',
    };
  }
  return {
    takeInsurance: false,
    isDeviation: false,
    reason:
      trueCount >= 3
        ? 'Deviations are disabled, so Basic Strategy says decline Insurance.'
        : 'Decline Insurance: below True Count +3, fewer than 1/3 of remaining cards are 10s (-EV bet).',
  };
}

function getDealerCol(dealerUpcard: Card): DealerCol {
  const val = cardNumericValue(dealerUpcard.rank);
  return val as DealerCol;
}

function getBasicStrategyAction(params: StrategyDecisionParams): {
  action: PlayerAction;
  chartCode: ChartCode;
  handCategory: 'pair' | 'soft' | 'hard';
  keyLabel: string;
} {
  const dealerCol = getDealerCol(params.dealerUpcard);
  const evalHand = evaluateHand(params.playerCards);

  if (params.canSplit && evalHand.isPair) {
    const pairVal = cardNumericValue(params.playerCards[0].rank);
    let code = PAIR_CHART[pairVal][dealerCol];
    // H17 nuance: surrender 8,8 vs Ace if late surrender allowed
    if (pairVal === 8 && dealerCol === 11 && params.rules.hitSoft17 && params.canSurrender) {
      code = 'Rp';
    }
    const resolved = resolveChartCode(
      code,
      params.canDouble,
      params.canSplit,
      params.canSurrender,
      params.rules.doubleAfterSplit
    );
    // If pair chart yielded hit/stand fallback only because split wasn't taken (e.g. 5,5 or 10,10), it's still valid;
    // for 4,4 or 6,6 when DAS=false and Ph -> hit, that matches Basic Strategy.
    return {
      action: resolved,
      chartCode: code,
      handCategory: 'pair',
      keyLabel: `Pair of ${pairVal === 11 ? 'Aces' : `${pairVal}s`}`,
    };
  }

  if (evalHand.isSoft && evalHand.total >= 13 && evalHand.total <= 20) {
    let code = SOFT_CHART[evalHand.total][dealerCol];
    if (params.rules.hitSoft17) {
      if (evalHand.total === 18 && dealerCol === 2) code = 'Ds';
      if (evalHand.total === 19 && dealerCol === 6) code = 'Ds';
    }
    return {
      action: resolveChartCode(
        code,
        params.canDouble,
        false,
        params.canSurrender,
        params.rules.doubleAfterSplit
      ),
      chartCode: code,
      handCategory: 'soft',
      keyLabel: `Soft ${evalHand.total}`,
    };
  }

  const clampedTotal = Math.max(5, Math.min(21, evalHand.total));
  let code = HARD_CHART[clampedTotal][dealerCol];
  if (params.rules.hitSoft17) {
    if (clampedTotal === 11 && dealerCol === 11) code = 'D';
    if (clampedTotal === 15 && dealerCol === 11) code = 'Rh';
    if (clampedTotal === 17 && dealerCol === 11) code = 'Rs';
  }
  return {
    action: resolveChartCode(
      code,
      params.canDouble,
      false,
      params.canSurrender,
      params.rules.doubleAfterSplit
    ),
    chartCode: code,
    handCategory: 'hard',
    keyLabel: `Hard ${clampedTotal}`,
  };
}

function getBasicStrategyReason(
  keyLabel: string,
  handCategory: 'pair' | 'soft' | 'hard',
  dealerLabel: string,
  action: PlayerAction,
  total: number,
  dealerCol: DealerCol,
  chartCode: ChartCode,
  cardCount: number
): string {
  const base = `Basic Strategy: ${keyLabel} vs ${dealerLabel} → ${action.toUpperCase()}.`;
  if (action === 'surrender') {
    return `${base} Late surrender saves half your bet against a high-equity dealer ${dealerLabel}.`;
  }
  if (handCategory === 'pair') {
    if (action === 'split') {
      if (keyLabel.includes('Aces') || keyLabel.includes('8s')) {
        return `${base} Always split Aces and 8s to turn weak/mediocre totals into two strong starting hands.`;
      }
      return `${base} Splitting exploits the dealer's bust-prone ${dealerLabel} upcard (especially with DAS).`;
    }
    if (keyLabel.includes('10s')) {
      return `${base} Never split 10s in Basic Strategy — 20 already wins ~80% of the time.`;
    }
    if (keyLabel.includes('5s')) {
      return `${base} Treat 5,5 as Hard 10 (never split) to double down or draw onto a strong base.`;
    }
  }
  if (handCategory === 'soft') {
    if (action === 'double') {
      return `${base} Soft hands cannot bust on one card, making doubles vs dealer ${dealerLabel} strongly +EV.`;
    }
    const noDoubleWhy =
      cardCount > 2
        ? `doubling isn't allowed on a ${cardCount}-card hand`
        : 'doubling after split is disabled';
    if (chartCode === 'D' && action === 'hit') {
      if (total === 17) {
        return `${base} Chart play is D (Double, else Hit): since ${noDoubleWhy}, fall back to HIT — never stand on Soft 17 because you cannot bust on one card and 17 never beats a standing dealer hand.`;
      }
      return `${base} Chart play is D (Double, else Hit): since ${noDoubleWhy}, fall back to HIT — Soft ${total} cannot bust on one card and improves easily.`;
    }
    if (chartCode === 'Ds' && action === 'stand') {
      return `${base} Chart play is Ds (Double, else Stand): since ${noDoubleWhy}, fall back to STAND — Soft ${total} is already strong enough to lock in when you can't double.`;
    }
    if (total === 18 && dealerCol >= 9) {
      return `${base} Soft 18 is an underdog vs dealer ${dealerLabel}; hitting improves your EV without bust risk.`;
    }
    if (action === 'hit') {
      if (total === 17) {
        return `${base} Never stand on Soft 17 — you have 0% bust risk on one card, and 17 can never beat a standing dealer hand.`;
      }
      return `${base} Soft ${total} cannot bust on one card; always hit to improve a weak total when doubling isn't optimal.`;
    }
  }
  if (action === 'double') {
    return `${base} Strong base total (${total}) gives high odds of landing 19–21 against dealer ${dealerLabel}.`;
  }
  if (total === 12 && (dealerCol === 2 || dealerCol === 3)) {
    return `${base} Hitting 12 vs ${dealerLabel} loses less long-term than standing on a weak 12.`;
  }
  if (total >= 13 && total <= 16 && dealerCol >= 7) {
    return `${base} Dealer ${dealerLabel} is likely to make 17+, so hitting stiff ${total} outperforms standing.`;
  }
  if (total >= 12 && total <= 16 && dealerCol <= 6) {
    return `${base} Let the dealer bust their weak ${dealerLabel} upcard rather than risking a bust.`;
  }
  return base;
}

export interface ChartHighlightTarget {
  section: 'pair' | 'soft' | 'hard';
  rowKey: number;
  dealerCol?: DealerCol;
  handLabel: string;
  canDouble?: boolean;
}

export function getEffectiveCharts(rules: TableRules): {
  hard: Record<number, Record<DealerCol, ChartCode>>;
  soft: Record<number, Record<DealerCol, ChartCode>>;
  pairs: Record<number, Record<DealerCol, ChartCode>>;
} {
  const hard: Record<number, Record<DealerCol, ChartCode>> = {};
  for (const [k, row] of Object.entries(HARD_CHART)) {
    hard[Number(k)] = { ...row };
  }
  const soft: Record<number, Record<DealerCol, ChartCode>> = {};
  for (const [k, row] of Object.entries(SOFT_CHART)) {
    soft[Number(k)] = { ...row };
  }
  const pairs: Record<number, Record<DealerCol, ChartCode>> = {};
  for (const [k, row] of Object.entries(PAIR_CHART)) {
    pairs[Number(k)] = { ...row };
  }

  if (rules.hitSoft17) {
    hard[11][11] = 'D';
    hard[15][11] = 'Rh';
    hard[17][11] = 'Rs';
    soft[18][2] = 'Ds';
    soft[19][6] = 'Ds';
    pairs[8][11] = 'Rp';
  }

  if (!rules.doubleAfterSplit) {
    for (const pairKey of Object.keys(pairs)) {
      const p = Number(pairKey);
      for (const col of DEALER_COLS) {
        if (pairs[p][col] === 'Ph') pairs[p][col] = 'H';
      }
    }
  }

  if (!rules.lateSurrender) {
    for (const rowKey of Object.keys(hard)) {
      const r = Number(rowKey);
      for (const col of DEALER_COLS) {
        if (hard[r][col] === 'Rh') hard[r][col] = 'H';
        if (hard[r][col] === 'Rs') hard[r][col] = 'S';
      }
    }
    if (pairs[8][11] === 'Rp') pairs[8][11] = 'P';
  }

  return { hard, soft, pairs };
}

export function getChartHighlightTarget(
  playerCards: readonly Card[],
  dealerUpcard?: Card,
  canSplit = true,
  canDouble = playerCards.length === 2
): ChartHighlightTarget | null {
  if (playerCards.length === 0) return null;
  const evalHand = evaluateHand(playerCards);
  const dealerCol = dealerUpcard ? getDealerCol(dealerUpcard) : undefined;
  const doubleFlag = canDouble ? {} : { canDouble: false };

  if (canSplit && evalHand.isPair) {
    const pairVal = cardNumericValue(playerCards[0].rank);
    const label = pairVal === 11 ? 'Pair of Aces' : `Pair of ${pairVal}s`;
    return { section: 'pair', rowKey: pairVal, dealerCol, handLabel: label, ...doubleFlag };
  }

  if (evalHand.isSoft && evalHand.total >= 13 && evalHand.total <= 20) {
    return {
      section: 'soft',
      rowKey: evalHand.total,
      dealerCol,
      handLabel: `Soft ${evalHand.total}`,
      ...doubleFlag,
    };
  }

  const clampedTotal = Math.max(5, Math.min(21, evalHand.total));
  return {
    section: 'hard',
    rowKey: clampedTotal,
    dealerCol,
    handLabel: `Hard ${clampedTotal}`,
    ...doubleFlag,
  };
}

export function getOptimalDecision(params: StrategyDecisionParams): StrategyDecisionResult {
  const dealerCol = getDealerCol(params.dealerUpcard);
  const dealerLabel = dealerCol === 11 ? 'A' : String(dealerCol);
  const evalHand = evaluateHand(params.playerCards);
  const tc = params.trueCount;
  const rc = params.runningCount;

  const basic = getBasicStrategyAction(params);

  if (!params.useDeviations) {
    return {
      action: basic.action,
      basicAction: basic.action,
      isDeviation: false,
      reason: getBasicStrategyReason(
        basic.keyLabel,
        basic.handCategory,
        dealerLabel,
        basic.action,
        evalHand.total,
        dealerCol,
        basic.chartCode,
        params.playerCards.length
      ),
    };
  }

  // 1. Pair 10,10 vs 5 & 6 (Illustrious 18 #4 & #5)
  if (
    params.canSplit &&
    evalHand.isPair &&
    cardNumericValue(params.playerCards[0].rank) === 10
  ) {
    if (dealerCol === 5 && tc >= 5) {
      return {
        action: 'split',
        basicAction: basic.action,
        isDeviation: true,
        deviationName: 'Illustrious 18 #4 (10,10 vs 5)',
        indexThreshold: 'TC >= +5',
        reason: `Illustrious 18 #4: Split 10s vs 5 at TC ${tc >= 0 ? `+${tc}` : tc} (index TC >= +5) to capitalize on a 10-rich shoe.`,
      };
    }
    if (dealerCol === 6 && tc >= 4) {
      return {
        action: 'split',
        basicAction: basic.action,
        isDeviation: true,
        deviationName: 'Illustrious 18 #5 (10,10 vs 6)',
        indexThreshold: 'TC >= +4',
        reason: `Illustrious 18 #5: Split 10s vs 6 at TC +${tc} (index TC >= +4) against dealer's weakest stiff card.`,
      };
    }
  }

  // Only evaluate Hard/Total deviations when not an active soft hand (or for hard 9/10/11/12/13/14/15/16)
  if (!evalHand.isSoft) {
    const total = evalHand.total;

    // Fab 4 Surrenders (checked before Hit/Stand when surrender is allowed)
    if (params.canSurrender) {
      if (total === 14 && dealerCol === 10 && tc >= 3) {
        return {
          action: 'surrender',
          basicAction: basic.action,
          isDeviation: true,
          deviationName: 'Fab 4 #1 (14 vs 10)',
          indexThreshold: 'TC >= +3',
          reason: `Fab 4 Surrender: Surrender 14 vs 10 at TC +${tc} (index TC >= +3).`,
        };
      }
      if (total === 15 && dealerCol === 9 && tc >= 2) {
        return {
          action: 'surrender',
          basicAction: basic.action,
          isDeviation: true,
          deviationName: 'Fab 4 #3 (15 vs 9)',
          indexThreshold: 'TC >= +2',
          reason: `Fab 4 Surrender: Surrender 15 vs 9 at TC +${tc} (index TC >= +2).`,
        };
      }
      const fab15AThreshold = params.rules.hitSoft17 ? -1 : 1;
      if (total === 15 && dealerCol === 11 && tc >= fab15AThreshold && basic.action !== 'surrender') {
        return {
          action: 'surrender',
          basicAction: basic.action,
          isDeviation: true,
          deviationName: 'Fab 4 #4 (15 vs A)',
          indexThreshold: `TC >= ${fab15AThreshold >= 0 ? `+${fab15AThreshold}` : fab15AThreshold}`,
          reason: `Fab 4 Surrender: Surrender 15 vs A at TC ${tc >= 0 ? `+${tc}` : tc} (index TC >= ${fab15AThreshold >= 0 ? `+${fab15AThreshold}` : fab15AThreshold}).`,
        };
      }
      if (total === 15 && dealerCol === 10 && (tc < 0 || (tc === 0 && rc < 0))) {
        return {
          action: 'hit',
          basicAction: basic.action,
          isDeviation: true,
          deviationName: 'Fab 4 #2 (15 vs 10)',
          indexThreshold: 'TC < 0 (RC < 0)',
          reason: 'Fab 4 Index: In negative counts (RC < 0), hitting 15 vs 10 beats surrendering.',
        };
      }
    }

    // Illustrious 18 Hard Double Deviations
    if (params.canDouble) {
      if (total === 11 && dealerCol === 11 && !params.rules.hitSoft17 && tc >= 1) {
        return {
          action: 'double',
          basicAction: basic.action,
          isDeviation: true,
          deviationName: 'Illustrious 18 #9 (11 vs A)',
          indexThreshold: 'TC >= +1',
          reason: `Illustrious 18 #9: Double 11 vs A in S17 games at TC +${tc} (index TC >= +1).`,
        };
      }
      if (total === 10 && dealerCol === 10 && tc >= 4) {
        return {
          action: 'double',
          basicAction: basic.action,
          isDeviation: true,
          deviationName: 'Illustrious 18 #6 (10 vs 10)',
          indexThreshold: 'TC >= +4',
          reason: `Illustrious 18 #6: Double 10 vs 10 at TC +${tc} (index TC >= +4).`,
        };
      }
      if (total === 10 && dealerCol === 11 && tc >= 4) {
        return {
          action: 'double',
          basicAction: basic.action,
          isDeviation: true,
          deviationName: 'Illustrious 18 #11 (10 vs A)',
          indexThreshold: 'TC >= +4',
          reason: `Illustrious 18 #11: Double 10 vs A at TC +${tc} (index TC >= +4).`,
        };
      }
      if (total === 9 && dealerCol === 2 && tc >= 1) {
        return {
          action: 'double',
          basicAction: basic.action,
          isDeviation: true,
          deviationName: 'Illustrious 18 #10 (9 vs 2)',
          indexThreshold: 'TC >= +1',
          reason: `Illustrious 18 #10: Double 9 vs 2 at TC +${tc} (index TC >= +1).`,
        };
      }
      if (total === 9 && dealerCol === 7 && tc >= 3) {
        return {
          action: 'double',
          basicAction: basic.action,
          isDeviation: true,
          deviationName: 'Illustrious 18 #12 (9 vs 7)',
          indexThreshold: 'TC >= +3',
          reason: `Illustrious 18 #12: Double 9 vs 7 at TC +${tc} (index TC >= +3).`,
        };
      }
    }

    // Illustrious 18 Hit / Stand Deviations
    if (total === 16 && dealerCol === 10 && !params.canSurrender && (tc > 0 || (tc === 0 && rc > 0))) {
      return {
        action: 'stand',
        basicAction: basic.action,
        isDeviation: true,
        deviationName: 'Illustrious 18 #2 (16 vs 10)',
        indexThreshold: 'RC > 0 / TC >= 0',
        reason: 'Illustrious 18 #2: Stand on 16 vs 10 whenever the Running Count is positive (RC > 0).',
      };
    }
    if (total === 15 && dealerCol === 10 && !params.canSurrender && tc >= 4) {
      return {
        action: 'stand',
        basicAction: basic.action,
        isDeviation: true,
        deviationName: 'Illustrious 18 #3 (15 vs 10)',
        indexThreshold: 'TC >= +4',
        reason: `Illustrious 18 #3: Stand on 15 vs 10 at TC +${tc} (index TC >= +4) when surrender is unavailable.`,
      };
    }
    if (total === 16 && dealerCol === 9 && !params.canSurrender && tc >= 5) {
      return {
        action: 'stand',
        basicAction: basic.action,
        isDeviation: true,
        deviationName: 'Illustrious 18 #13 (16 vs 9)',
        indexThreshold: 'TC >= +5',
        reason: `Illustrious 18 #13: Stand on 16 vs 9 at TC +${tc} (index TC >= +5) when surrender is unavailable.`,
      };
    }
    if (total === 12 && dealerCol === 3 && tc >= 2) {
      return {
        action: 'stand',
        basicAction: basic.action,
        isDeviation: true,
        deviationName: 'Illustrious 18 #7 (12 vs 3)',
        indexThreshold: 'TC >= +2',
        reason: `Illustrious 18 #7: Stand on 12 vs 3 at TC +${tc} (index TC >= +2).`,
      };
    }
    if (total === 12 && dealerCol === 2 && tc >= 3) {
      return {
        action: 'stand',
        basicAction: basic.action,
        isDeviation: true,
        deviationName: 'Illustrious 18 #8 (12 vs 2)',
        indexThreshold: 'TC >= +3',
        reason: `Illustrious 18 #8: Stand on 12 vs 2 at TC +${tc} (index TC >= +3).`,
      };
    }
    if (total === 12 && dealerCol === 4 && (tc < 0 || (tc === 0 && rc < 0))) {
      return {
        action: 'hit',
        basicAction: basic.action,
        isDeviation: true,
        deviationName: 'Illustrious 18 #15 (12 vs 4)',
        indexThreshold: 'RC < 0 / TC < 0',
        reason: 'Illustrious 18 #15: Hit 12 vs 4 in negative counts (RC < 0).',
      };
    }
    if (total === 12 && dealerCol === 5 && tc <= -2) {
      return {
        action: 'hit',
        basicAction: basic.action,
        isDeviation: true,
        deviationName: 'Illustrious 18 #16 (12 vs 5)',
        indexThreshold: 'TC <= -2',
        reason: `Illustrious 18 #16: Hit 12 vs 5 at TC ${tc} (index TC <= -2).`,
      };
    }
    if (total === 12 && dealerCol === 6 && tc <= -1) {
      return {
        action: 'hit',
        basicAction: basic.action,
        isDeviation: true,
        deviationName: 'Illustrious 18 #17 (12 vs 6)',
        indexThreshold: 'TC <= -1',
        reason: `Illustrious 18 #17: Hit 12 vs 6 at TC ${tc} (index TC <= -1).`,
      };
    }
    if (total === 13 && dealerCol === 2 && tc <= -1) {
      return {
        action: 'hit',
        basicAction: basic.action,
        isDeviation: true,
        deviationName: 'Illustrious 18 #14 (13 vs 2)',
        indexThreshold: 'TC <= -1',
        reason: `Illustrious 18 #14: Hit 13 vs 2 at TC ${tc} (index TC <= -1).`,
      };
    }
    if (total === 13 && dealerCol === 3 && tc <= -2) {
      return {
        action: 'hit',
        basicAction: basic.action,
        isDeviation: true,
        deviationName: 'Illustrious 18 #18 (13 vs 3)',
        indexThreshold: 'TC <= -2',
        reason: `Illustrious 18 #18: Hit 13 vs 3 at TC ${tc} (index TC <= -2).`,
      };
    }
  }

  return {
    action: basic.action,
    basicAction: basic.action,
    isDeviation: false,
    reason: getBasicStrategyReason(
      basic.keyLabel,
      basic.handCategory,
      dealerLabel,
      basic.action,
      evalHand.total,
      dealerCol,
      basic.chartCode,
      params.playerCards.length
    ),
  };
}
