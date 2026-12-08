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

export interface BetSpreadRecommendation {
  units: number;
  edgePercent: number;
  label: string;
}

export function getRecommendedBetUnits(trueCount: number): BetSpreadRecommendation {
  if (trueCount <= 1) {
    return { units: 1, edgePercent: -0.5, label: 'Table Minimum' };
  }
  if (trueCount === 2) {
    return { units: 2, edgePercent: 0.5, label: 'Small Advantage' };
  }
  if (trueCount === 3) {
    return { units: 4, edgePercent: 1.0, label: 'Solid Advantage' };
  }
  if (trueCount === 4) {
    return { units: 8, edgePercent: 1.5, label: 'Strong Advantage' };
  }
  return { units: 12, edgePercent: 2.0, label: 'Max Spread' };
}
