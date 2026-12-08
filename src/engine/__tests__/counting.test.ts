import { describe, expect, it } from 'vitest';
import {
  getDecksRemaining,
  getExactTrueCount,
  getHiLoTag,
  getRecommendedBetUnits,
  getTrueCount,
  isTrueCountAnswerAcceptable,
  sumHiLoCount,
} from '../counting';
import { Rank } from '../types';

describe('counting', () => {
  it('assigns correct Hi-Lo tags to every rank', () => {
    const low: Rank[] = ['2', '3', '4', '5', '6'];
    const neutral: Rank[] = ['7', '8', '9'];
    const high: Rank[] = ['10', 'J', 'Q', 'K', 'A'];

    low.forEach((r) => expect(getHiLoTag(r)).toBe(1));
    neutral.forEach((r) => expect(getHiLoTag(r)).toBe(0));
    high.forEach((r) => expect(getHiLoTag(r)).toBe(-1));
  });

  it('sums Hi-Lo counts for arbitrary card sequences', () => {
    const cards = [
      { id: '1', rank: '2' as Rank, suit: 'spades' as const },
      { id: '2', rank: '5' as Rank, suit: 'hearts' as const },
      { id: '3', rank: '8' as Rank, suit: 'clubs' as const },
      { id: '4', rank: 'K' as Rank, suit: 'diamonds' as const },
    ];
    expect(sumHiLoCount(cards)).toBe(1);
  });

  it('calculates decks remaining with a 0.25-deck floor', () => {
    expect(getDecksRemaining(312, 0)).toBe(6);
    expect(getDecksRemaining(312, 156)).toBe(3);
    expect(getDecksRemaining(312, 310)).toBe(0.25);
  });

  it('calculates exact and half-deck truncated True Counts for positive and negative values', () => {
    expect(getExactTrueCount(9, 3)).toBe(3);
    expect(getTrueCount(9, 3)).toBe(3);
    expect(getTrueCount(5, 2.2)).toBe(2); // 2.2 -> 2.0 half-deck -> trunc(5/2) = 2
    expect(getTrueCount(-7, 2)).toBe(-3); // trunc(-3.5) = -3
    expect(getTrueCount(-1, 4)).toBe(0); // avoid -0
  });

  it('accepts boundary-fair True Count answers in drills', () => {
    // RC = +7, Decks = 2.25 => exact 3.11, half-deck 2.5 => 2
    expect(isTrueCountAnswerAcceptable(3, 7, 2.25)).toBe(true);
    expect(isTrueCountAnswerAcceptable(2, 7, 2.25)).toBe(true);
    expect(isTrueCountAnswerAcceptable(5, 7, 2.25)).toBe(false);
  });

  it('maps True Count to 1-12 unit bet spread', () => {
    expect(getRecommendedBetUnits(0).units).toBe(1);
    expect(getRecommendedBetUnits(1).units).toBe(1);
    expect(getRecommendedBetUnits(2).units).toBe(2);
    expect(getRecommendedBetUnits(3).units).toBe(4);
    expect(getRecommendedBetUnits(4).units).toBe(8);
    expect(getRecommendedBetUnits(5).units).toBe(12);
    expect(getRecommendedBetUnits(8).units).toBe(12);
  });
});
