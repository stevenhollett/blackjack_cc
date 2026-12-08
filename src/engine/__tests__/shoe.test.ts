import { describe, expect, it } from 'vitest';
import { sumHiLoCount } from '../counting';
import { cardNumericValue, createDeck, createShoe, formatCard } from '../shoe';

describe('shoe', () => {
  it('creates a 52-card deck with unique card IDs and balanced Hi-Lo sum of 0', () => {
    const deck = createDeck(0);
    expect(deck).toHaveLength(52);
    const ids = new Set(deck.map((c) => c.id));
    expect(ids.size).toBe(52);
    expect(sumHiLoCount(deck)).toBe(0);
  });

  it('creates an N-deck shoe with N * 52 cards and total Hi-Lo sum of 0', () => {
    for (const decks of [1, 2, 6, 8]) {
      const shoe = createShoe(decks);
      expect(shoe).toHaveLength(decks * 52);
      expect(new Set(shoe.map((c) => c.id)).size).toBe(decks * 52);
      expect(sumHiLoCount(shoe)).toBe(0);
    }
  });

  it('computes numeric values and card labels accurately', () => {
    expect(cardNumericValue('A')).toBe(11);
    expect(cardNumericValue('K')).toBe(10);
    expect(cardNumericValue('Q')).toBe(10);
    expect(cardNumericValue('J')).toBe(10);
    expect(cardNumericValue('10')).toBe(10);
    expect(cardNumericValue('7')).toBe(7);
    expect(cardNumericValue('2')).toBe(2);
    expect(formatCard({ id: '1', rank: 'A', suit: 'spades' })).toBe('A♠');
    expect(formatCard({ id: '2', rank: '10', suit: 'hearts' })).toBe('10♥');
  });
});
