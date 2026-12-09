import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import * as shoeModule from '../engine/shoe';
import { Card } from '../engine/types';
import { formatMoney } from '../state/useTrainerStats';

function makeOrderedShoe(): Card[] {
  // Deal order: p1, d1, p2, d2, then plenty of filler cards
  const riggedTop: Card[] = [
    { id: 'rig-p1', rank: '10', suit: 'spades' },
    { id: 'rig-d1', rank: '9', suit: 'clubs' },
    { id: 'rig-p2', rank: '6', suit: 'hearts' },
    { id: 'rig-d2', rank: '8', suit: 'diamonds' },
  ];
  const base = shoeModule.createDeck(0);
  const shoe: Card[] = [...riggedTop];
  for (let i = 0; i < 6; i++) {
    shoe.push(...base.map((c, idx) => ({ ...c, id: `pad-${i}-${idx}` })));
  }
  return shoe;
}

describe('Blackjack Table Learning Features', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.spyOn(shoeModule, 'createShoe').mockImplementation(() => makeOrderedShoe());
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('supports basic strategy mode misplay tips, strategy chart, count hiding self-test, bet sizing alerts, and misplayed hands history', () => {
    render(<App />);

    // Navigate to Blackjack Table
    fireEvent.click(screen.getByRole('button', { name: /Blackjack Table/i }));

    // 1. Toggle Hide Count and test self-check
    fireEvent.click(screen.getAllByRole('button', { name: /Hide Count/i })[0]);
    expect(screen.getByText(/Count Self-Test/i)).toBeInTheDocument();
    expect(screen.queryByText(/Decks Remaining/i)).not.toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('e.g. +3'), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: /Check Count/i }));
    expect(screen.getByText(/Count Accurate!/i)).toBeInTheDocument();

    // Un-hide for next assertions or keep hidden — let's keep hidden to verify masked bet alert too!
    // 2. Bet 8u on neutral TC 0 shoe -> triggers Bet Sizing Mode mis-bet alert
    fireEvent.click(screen.getByRole('button', { name: '8u' }));
    fireEvent.click(screen.getByRole('button', { name: /Deal Hand/i }));

    expect(screen.getAllByText(/Mis-Bet on Neutral Count/i).length).toBeGreaterThanOrEqual(1);

    // 3. Player holds Hard 16 vs Dealer 9 (optimal Basic Strategy w/ LS = SURRENDER)
    // Intentionally click Stand (S) -> triggers Basic Strategy Tip + records in Misplayed Hands
    fireEvent.click(screen.getByRole('button', { name: /Stand \(S\)/i }));

    expect(
      screen.getByText(/Basic Strategy Tip \(Hard 16 vs 9\): Recommended SURRENDER/i)
    ).toBeInTheDocument();

    // 4. Open Misplayed Hands history and verify the misplay is recorded with cards & actions
    fireEvent.click(screen.getByRole('button', { name: /Misplayed Hands \(1\)/i }));
    expect(screen.getByText(/Misplayed Hands & Bet Review/i)).toBeInTheDocument();
    expect(screen.getByText(/Your Play: STAND/i)).toBeInTheDocument();
    expect(screen.getByText(/Recommended: SURRENDER/i)).toBeInTheDocument();

    // Switch to Mis-Bets tab inside history
    fireEvent.click(screen.getByRole('button', { name: /Mis-Bets \(1\)/i }));
    expect(screen.getByText(/Your Bet: 8u/i)).toBeInTheDocument();
    expect(screen.getByText(/Recommended: 1u/i)).toBeInTheDocument();

    // 5. Open Strategy Chart and switch between Basic Strategy and Bet Sizing Strategy
    fireEvent.click(screen.getByRole('button', { name: /Strategy Chart/i }));
    expect(screen.getByText(/Basic Strategy & Bet Sizing Reference/i)).toBeInTheDocument();
    expect(screen.getByText('Hard 16')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Bet Sizing Strategy/i }));
    expect(screen.getByText(/Unfavourable & Neutral Counts/i)).toBeInTheDocument();
    expect(screen.getByText(/Favourable Counts/i)).toBeInTheDocument();

    // 6. Toggle Basic Strategy Mode OFF
    const modeBtn = screen.getByRole('button', { name: /Basic Strategy Mode: ON/i });
    fireEvent.click(modeBtn);
    expect(screen.getByRole('button', { name: /Basic Strategy Mode: OFF/i })).toBeInTheDocument();
  });

  it('formats fractional money values to two decimal places across Round Net and Bankroll', () => {
    expect(formatMoney(0)).toBe('0');
    expect(formatMoney(25)).toBe('25');
    expect(formatMoney(1000)).toBe('1,000');
    expect(formatMoney(37.5)).toBe('37.50');
    expect(formatMoney(12.5)).toBe('12.50');
    expect(formatMoney(1037.5)).toBe('1,037.50');
    expect(formatMoney(987.5)).toBe('987.50');
    expect(formatMoney(12.25)).toBe('12.25');

    // Surrender Hard 16 vs 9 at $25/unit -> -0.5u (-$12.50), Bankroll $987.50
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Blackjack Table/i }));
    fireEvent.click(screen.getByRole('button', { name: /Deal Hand/i }));
    fireEvent.click(screen.getByRole('button', { name: /Surrender \(R\)/i }));

    expect(screen.getByText(/-0\.5u \(-\$12\.50\)/)).toBeInTheDocument();
    expect(screen.getByText(/\$987\.50/)).toBeInTheDocument();
    expect(screen.queryByText(/-\$12\.5\)/)).not.toBeInTheDocument();
    expect(screen.queryByText(/\$987\.5$/)).not.toBeInTheDocument();

    // Natural 3:2 Blackjack at $25/unit from fresh $1,000 -> +1.5u (+$37.50), Bankroll $1,037.50
    cleanup();
    window.localStorage.clear();
    vi.restoreAllMocks();

    const makeBlackjackShoe = (): Card[] => {
      const riggedTop: Card[] = [
        { id: 'bj-p1', rank: 'A', suit: 'spades' },
        { id: 'bj-d1', rank: '9', suit: 'clubs' },
        { id: 'bj-p2', rank: 'K', suit: 'hearts' },
        { id: 'bj-d2', rank: '8', suit: 'diamonds' },
      ];
      const base = shoeModule.createDeck(0);
      const shoe: Card[] = [...riggedTop];
      for (let i = 0; i < 6; i++) {
        shoe.push(...base.map((c, idx) => ({ ...c, id: `bj-pad-${i}-${idx}` })));
      }
      return shoe;
    };

    vi.spyOn(shoeModule, 'createShoe').mockImplementation(() => makeBlackjackShoe());
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Blackjack Table/i }));
    fireEvent.click(screen.getByRole('button', { name: /Deal Hand/i }));

    expect(screen.getByText(/\+1\.5u \(\+\$37\.50\)/)).toBeInTheDocument();
    expect(screen.getByText(/\$1,037\.50/)).toBeInTheDocument();
    expect(screen.queryByText(/\+\$37\.5\)/)).not.toBeInTheDocument();
  });

  it('explains 3-card Soft 17 vs 4 (D fallback to HIT) in tip and View on Chart banner/legend', () => {
    cleanup();
    window.localStorage.clear();
    vi.restoreAllMocks();

    const makeSoft17Shoe = (): Card[] => {
      const riggedTop: Card[] = [
        { id: 's17-p1', rank: '3', suit: 'diamonds' },
        { id: 's17-d1', rank: '4', suit: 'spades' },
        { id: 's17-p2', rank: 'A', suit: 'diamonds' },
        { id: 's17-d2', rank: '2', suit: 'hearts' },
        { id: 's17-p3', rank: '3', suit: 'spades' },
        { id: 's17-d3', rank: '8', suit: 'hearts' },
        { id: 's17-d4', rank: 'K', suit: 'spades' },
      ];
      const base = shoeModule.createDeck(0);
      const shoe: Card[] = [...riggedTop];
      for (let i = 0; i < 6; i++) {
        shoe.push(...base.map((c, idx) => ({ ...c, id: `s17-pad-${i}-${idx}` })));
      }
      return shoe;
    };

    vi.spyOn(shoeModule, 'createShoe').mockImplementation(() => makeSoft17Shoe());
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Blackjack Table/i }));
    fireEvent.click(screen.getByRole('button', { name: /Deal Hand/i }));

    // Soft 14 (3♦, A♦) vs 4 -> Hit draws 3♠ for 3-card Soft 17
    fireEvent.click(screen.getByRole('button', { name: /Hit \(H\)/i }));
    expect(screen.getByText('Soft 17')).toBeInTheDocument();

    // Stand on 3-card Soft 17 vs 4 -> misplay alert explains D fallback to HIT
    fireEvent.click(screen.getByRole('button', { name: /Stand \(S\)/i }));
    expect(
      screen.getByText(/Basic Strategy Tip \(Soft 17 vs 4\): Recommended HIT/i)
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(/Chart play is D \(Double, else Hit\)/i).length
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/3-card hand/i).length).toBeGreaterThanOrEqual(1);

    // View on Chart shows explicit D fallback label and distinct D / Ds legend chips
    fireEvent.click(screen.getByRole('button', { name: /View on Chart/i }));
    expect(screen.getByText(/Chart Play: D \(Double, else Hit → HIT\)/i)).toBeInTheDocument();
    expect(screen.getByText('D = Double (else Hit)')).toBeInTheDocument();
    expect(screen.getByText('Ds = Double (else Stand)')).toBeInTheDocument();
  });
});
