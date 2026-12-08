import { Card, Rank } from './types';

export type HiLoTag = -1 | 0 | 1;

export function getHiLoTag(rank: Rank): HiLoTag {
  if (rank === '2' || rank === '3' || rank === '4' || rank === '5' || rank === '6') {
    return 1;
  }
  if (rank === '7' || rank === '8' || rank === '9') {
    return 0;
  }
  return -1;
}

export function sumHiLoCount(cards: readonly Card[]): number {
  let total = 0;
  for (const card of cards) {
    total += getHiLoTag(card.rank);
  }
  return total;
}

export function getDecksRemaining(totalCards: number, seenCardsCount: number): number {
  const remainingCards = Math.max(0, totalCards - seenCardsCount);
  return Math.max(0.25, remainingCards / 52);
}

export function getExactTrueCount(runningCount: number, decksRemaining: number): number {
  const safeDecks = Math.max(0.25, decksRemaining);
  return runningCount / safeDecks;
}

/**
 * Standard casino Hi-Lo True Count: half-deck resolution, truncated toward zero.
 */
export function getTrueCount(runningCount: number, decksRemaining: number): number {
  const safeDecks = Math.max(0.25, decksRemaining);
  const halfDeckEstimate = Math.max(0.5, Math.round(safeDecks * 2) / 2);
  const truncated = Math.trunc(runningCount / halfDeckEstimate);
  return truncated === 0 ? 0 : truncated;
}

/**
 * Accepts truncated exact TC, rounded exact TC, or half-deck truncated TC
 * so boundary true-count drill answers are graded fairly while showing exact math.
 */
export function isTrueCountAnswerAcceptable(
  userTc: number,
  runningCount: number,
  decksRemaining: number
): boolean {
  const exact = getExactTrueCount(runningCount, decksRemaining);
  const normalizeZero = (n: number) => (n === 0 ? 0 : n);
  const accepted = new Set<number>([
    normalizeZero(Math.trunc(exact)),
    normalizeZero(Math.round(exact)),
    normalizeZero(getTrueCount(runningCount, decksRemaining)),
  ]);
  return accepted.has(normalizeZero(userTc));
}

export type BetSpreadProfile = 'standard-1-12' | 'conservative-1-6';

export const BET_SPREAD_TIERS: Record<BetSpreadProfile, readonly number[]> = {
  'standard-1-12': [1, 2, 4, 8, 12],
  'conservative-1-6': [1, 2, 3, 4, 6],
};

export type CountRegime = 'unfavourable' | 'neutral' | 'favourable';

export interface BetSpreadRecommendation {
  units: number;
  edgePercent: number;
  regime: CountRegime;
  label: string;
  advice: string;
}

export function getRecommendedBetUnits(
  trueCount: number,
  profile: BetSpreadProfile = 'standard-1-12'
): BetSpreadRecommendation {
  if (trueCount <= -2) {
    return {
      units: 1,
      edgePercent: -1.5,
      regime: 'unfavourable',
      label: 'Unfavourable Shoe (Min Bet / Sit Out)',
      advice:
        'Low cards remain dense — dealer escapes stiff hands and player blackjacks drop. Bet strict 1u minimum (or Wong out).',
    };
  }
  if (trueCount <= 1) {
    return {
      units: 1,
      edgePercent: -0.5,
      regime: 'neutral',
      label: 'Table Minimum',
      advice:
        'House still holds ~0.5% edge. Flat-bet 1u and preserve bankroll until True Count reaches +2.',
    };
  }
  if (trueCount === 2) {
    return {
      units: 2,
      edgePercent: 0.5,
      regime: 'favourable',
      label: 'Small Advantage',
      advice: 'First positive-EV threshold (~+0.5% edge) — step up to 2 units.',
    };
  }
  if (trueCount === 3) {
    return {
      units: profile === 'conservative-1-6' ? 3 : 4,
      edgePercent: 1.0,
      regime: 'favourable',
      label: 'Solid Advantage',
      advice: 'Solid player advantage (~+1.0% edge) — press wager in proportion to your edge.',
    };
  }
  if (trueCount === 4) {
    return {
      units: profile === 'conservative-1-6' ? 4 : 8,
      edgePercent: 1.5,
      regime: 'favourable',
      label: 'Strong Advantage',
      advice:
        'High 10/Ace concentration boosts 3:2 blackjacks, doubles, and dealer busts.',
    };
  }
  return {
    units: profile === 'conservative-1-6' ? 6 : 12,
    edgePercent: 2.0,
    regime: 'favourable',
    label: 'Max Spread',
    advice: 'Maximum player advantage (+2.0%+ edge) — deploy top spread bet.',
  };
}

export type BetDecisionErrorType =
  | 'none'
  | 'overbet_unfavourable'
  | 'overbet_neutral'
  | 'underbet_favourable'
  | 'overbet_favourable';

export interface BetDecisionEvaluation {
  isOptimal: boolean;
  recommendedUnits: number;
  regime: CountRegime;
  errorType: BetDecisionErrorType;
  title: string;
  detail: string;
  maskedDetail: string;
}

export function evaluateBetDecision(params: {
  betUnits: number;
  trueCount: number;
  runningCount: number;
  decksRemaining: number;
  profile?: BetSpreadProfile;
}): BetDecisionEvaluation {
  const profile = params.profile ?? 'standard-1-12';
  const rec = getRecommendedBetUnits(params.trueCount, profile);
  const tcStr = params.trueCount >= 0 ? `+${params.trueCount}` : `${params.trueCount}`;
  const rcStr = params.runningCount >= 0 ? `+${params.runningCount}` : `${params.runningCount}`;

  if (params.betUnits === rec.units) {
    return {
      isOptimal: true,
      recommendedUnits: rec.units,
      regime: rec.regime,
      errorType: 'none',
      title: `Optimal Bet (${params.betUnits}u)`,
      detail: `Pre-deal True Count ${tcStr} (RC ${rcStr}, ${params.decksRemaining.toFixed(
        1
      )}d left): ${rec.label}. ${rec.advice}`,
      maskedDetail: `Optimal sizing (${params.betUnits}u) for the current ${rec.regime} shoe. ${rec.advice}`,
    };
  }

  if (params.trueCount <= -2 && params.betUnits > 1) {
    return {
      isOptimal: false,
      recommendedUnits: rec.units,
      regime: rec.regime,
      errorType: 'overbet_unfavourable',
      title: `Mis-Bet on Unfavourable Count (Bet ${params.betUnits}u, Rec ${rec.units}u)`,
      detail: `Shoe is unfavourable at TC ${tcStr} (RC ${rcStr}, ~${Math.abs(
        rec.edgePercent
      ).toFixed(1)}% house edge). Never raise bets in negative counts — drop to strict 1u minimum (or sit out).`,
      maskedDetail: `Unfavourable shoe: you bet ${params.betUnits}u when strict 1u minimum (or sitting out) is recommended to protect your bankroll.`,
    };
  }

  if (params.trueCount >= -1 && params.trueCount <= 1 && params.betUnits > 1) {
    return {
      isOptimal: false,
      recommendedUnits: rec.units,
      regime: rec.regime,
      errorType: 'overbet_neutral',
      title: `Mis-Bet on Neutral Count (Bet ${params.betUnits}u, Rec ${rec.units}u)`,
      detail: `At TC ${tcStr} (RC ${rcStr}), the house still holds ~0.5% edge. Stay flat at 1u minimum until True Count reaches +2.`,
      maskedDetail: `Neutral / house-edge shoe: you bet ${params.betUnits}u before the shoe turned favourable. Stay flat at 1u minimum.`,
    };
  }

  if (params.trueCount >= 2 && params.betUnits < rec.units) {
    return {
      isOptimal: false,
      recommendedUnits: rec.units,
      regime: rec.regime,
      errorType: 'underbet_favourable',
      title: `Mis-Bet on Favourable Count — Under-Bet (${params.betUnits}u vs Rec ${rec.units}u)`,
      detail: `Shoe is favourable at TC ${tcStr} (RC ${rcStr}, ~+${rec.edgePercent.toFixed(
        1
      )}% player edge). Betting only ${params.betUnits}u leaves EV on the table — ramp to ${
        rec.units
      }u.`,
      maskedDetail: `Favourable shoe: you under-bet ${params.betUnits}u when ${rec.units}u is recommended to capture your positive edge.`,
    };
  }

  return {
    isOptimal: false,
    recommendedUnits: rec.units,
    regime: rec.regime,
    errorType: 'overbet_favourable',
    title: `Mis-Bet on Favourable Count — Over-Bet (${params.betUnits}u vs Rec ${rec.units}u)`,
    detail: `At TC ${tcStr} (RC ${rcStr}), Kelly-proportioned sizing is ${rec.units}u (~+${rec.edgePercent.toFixed(
      1
    )}% edge). Betting ${params.betUnits}u increases variance and risk of ruin.`,
    maskedDetail: `Favourable shoe: you bet ${params.betUnits}u above the recommended ${rec.units}u spread tier, increasing variance.`,
  };
}

export interface BetStrategyGuideRow {
  tcRange: string;
  regime: CountRegime;
  edgeLabel: string;
  standardUnits: string;
  conservativeUnits: string;
  rationale: string;
}

export const BET_STRATEGY_GUIDE_ROWS: readonly BetStrategyGuideRow[] = [
  {
    tcRange: '≤ -2',
    regime: 'unfavourable',
    edgeLabel: '-1.5% or worse',
    standardUnits: '1u (or sit out)',
    conservativeUnits: '1u (or sit out)',
    rationale:
      'Unfavourable shoe rich in 2–6s. Play minimum 1u only or Wong out; never chase losses.',
  },
  {
    tcRange: '-1 to +1',
    regime: 'neutral',
    edgeLabel: '-0.5% to 0.0%',
    standardUnits: '1u',
    conservativeUnits: '1u',
    rationale: 'House still holds a slight edge. Flat-bet table minimum and wait patiently.',
  },
  {
    tcRange: '+2',
    regime: 'favourable',
    edgeLabel: '+0.5%',
    standardUnits: '2u',
    conservativeUnits: '2u',
    rationale: 'Favourable inflection point — begin scaling up into the positive edge.',
  },
  {
    tcRange: '+3',
    regime: 'favourable',
    edgeLabel: '+1.0%',
    standardUnits: '4u',
    conservativeUnits: '3u',
    rationale: 'Solid advantage; also crosses the +3 Insurance index threshold.',
  },
  {
    tcRange: '+4',
    regime: 'favourable',
    edgeLabel: '+1.5%',
    standardUnits: '8u',
    conservativeUnits: '4u',
    rationale: 'Strong 10/Ace density fuels blackjacks, doubles, and dealer busts.',
  },
  {
    tcRange: '≥ +5',
    regime: 'favourable',
    edgeLabel: '+2.0%+',
    standardUnits: '12u',
    conservativeUnits: '6u',
    rationale: 'Monster shoe — deploy maximum spread bet while staying disciplined.',
  },
];
