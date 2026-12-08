import { describe, expect, it } from 'vitest';
import {
  evaluateHand,
  getVisibleRunningCount,
  PlayerHandState,
  settlePlayerHand,
  shouldDealerHit,
} from '../blackjack';
import { Card } from '../types';

const c = (rank: Card['rank'], suit: Card['suit'] = 'spades', id = `${rank}-${suit}`): Card => ({
  id,
  rank,
  suit,
});

describe('blackjack', () => {
  it('handles soft and hard Ace transitions accurately', () => {
    const soft17 = evaluateHand([c('A'), c('6')]);
    expect(soft17.total).toBe(17);
    expect(soft17.isSoft).toBe(true);
    expect(soft17.isBust).toBe(false);

    const hard17 = evaluateHand([c('A'), c('6'), c('10')]);
    expect(hard17.total).toBe(17);
    expect(hard17.isSoft).toBe(false);
    expect(hard17.isBust).toBe(false);

    const bust22 = evaluateHand([c('A'), c('6'), c('10'), c('5')]);
    expect(bust22.total).toBe(22);
    expect(bust22.isBust).toBe(true);
  });

  it('distinguishes natural blackjack from 21 after split', () => {
    const natural = evaluateHand([c('A'), c('K')], false);
    expect(natural.isBlackjack).toBe(true);

    const split21 = evaluateHand([c('A'), c('K')], true);
    expect(split21.total).toBe(21);
    expect(split21.isBlackjack).toBe(false);
  });

  it('enforces dealer S17 vs H17 drawing rules', () => {
    const soft17 = [c('A'), c('6')];
    expect(shouldDealerHit(soft17, false)).toBe(false);
    expect(shouldDealerHit(soft17, true)).toBe(true);

    const hard17 = [c('10'), c('7')];
    expect(shouldDealerHit(hard17, true)).toBe(false);
    expect(shouldDealerHit([c('10'), c('6')], false)).toBe(true);
  });

  it('excludes unrevealed dealer hole card from visible running count until revealed', () => {
    const playerHands: PlayerHandState[] = [
      {
        id: 'h1',
        cards: [c('5'), c('6')], // +1 +1 = +2
        betUnits: 1,
        fromSplit: false,
        isDoubled: false,
        isStood: false,
        isSurrendered: false,
      },
    ];
    const dealerCards = [c('10'), c('2')]; // upcard -1, hole card +1

    // Before reveal: 5(+1) + 6(+1) + 10(-1) = +1
    expect(
      getVisibleRunningCount({
        discardPile: [],
        playerHands,
        dealerCards,
        dealerHoleRevealed: false,
      })
    ).toBe(1);

    // After reveal: 5(+1) + 6(+1) + 10(-1) + 2(+1) = +2
    expect(
      getVisibleRunningCount({
        discardPile: [],
        playerHands,
        dealerCards,
        dealerHoleRevealed: true,
      })
    ).toBe(2);
  });

  it('settles blackjack (3:2), surrender (-0.5u), win, loss, and push', () => {
    const baseHand: PlayerHandState = {
      id: 'h1',
      cards: [c('A'), c('Q')],
      betUnits: 2,
      fromSplit: false,
      isDoubled: false,
      isStood: true,
      isSurrendered: false,
    };
    expect(settlePlayerHand(baseHand, [c('10'), c('9')]).netUnits).toBe(3);
    expect(settlePlayerHand({ ...baseHand, isSurrendered: true }, [c('10'), c('9')]).netUnits).toBe(
      -1
    );
    expect(
      settlePlayerHand(
        { ...baseHand, cards: [c('10'), c('9')] },
        [c('10'), c('9')]
      ).outcome
    ).toBe('push');
  });
});
