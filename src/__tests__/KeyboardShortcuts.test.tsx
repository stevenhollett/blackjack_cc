import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import * as shoeModule from '../engine/shoe';
import { Card } from '../engine/types';

function makeOrderedShoe(): Card[] {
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

describe('Zero-Mouse Keyboard Shortcuts', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.spyOn(shoeModule, 'createShoe').mockImplementation(() => makeOrderedShoe());
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('opens and closes shortcuts modal with ? and Esc, and navigates tabs with ] / [ / Alt+5', () => {
    render(<App />);

    fireEvent.keyDown(window, { key: '?' });
    expect(screen.getByRole('dialog', { name: /Keyboard Shortcuts/i })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: /Keyboard Shortcuts/i })).not.toBeInTheDocument();

    // ] moves Academy -> Speed Drill
    fireEvent.keyDown(window, { key: ']' });
    expect(screen.getByText(/Speed Counting & Deck Countdown/i)).toBeInTheDocument();

    // [ moves back to Academy
    fireEvent.keyDown(window, { key: '[' });
    expect(screen.getByText(/Hi-Lo Counting Academy & Reference/i)).toBeInTheDocument();

    // Alt+5 jumps directly to Blackjack Table
    fireEvent.keyDown(window, { key: '5', code: 'Digit5', altKey: true });
    expect(screen.getByText(/Live Count HUD/i)).toBeInTheDocument();
  });

  it('allows full zero-mouse Blackjack Table betting, play, chart, history, and self-test', () => {
    vi.useFakeTimers();
    render(<App />);

    fireEvent.keyDown(window, { key: '5', code: 'Digit5', altKey: true });

    // Select 4th bet tier (8u) with key '4', then Space to Deal Hand
    fireEvent.keyDown(window, { key: '4' });
    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    expect(screen.getAllByText(/Mis-Bet on Neutral Count/i).length).toBeGreaterThanOrEqual(1);

    // Stand with 's' on Hard 16 vs 9 -> triggers Basic Strategy misplay tip
    fireEvent.keyDown(window, { key: 's' });
    expect(
      screen.getByText(/Basic Strategy Tip \(Hard 16 vs 9\): Recommended SURRENDER/i)
    ).toBeInTheDocument();

    // Open Strategy Chart with 'g' and close with 'Escape'
    fireEvent.keyDown(window, { key: 'g' });
    expect(screen.getByText(/Basic Strategy & Bet Sizing Reference/i)).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByText(/Basic Strategy & Bet Sizing Reference/i)).not.toBeInTheDocument();

    // Open Misplayed Hands history with 'm' and close with 'Escape'
    fireEvent.keyDown(window, { key: 'm' });
    expect(screen.getByText(/Misplayed Hands & Bet Review/i)).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByText(/Misplayed Hands & Bet Review/i)).not.toBeInTheDocument();

    // Advance to Next Hand with Space
    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    expect(screen.getByRole('button', { name: /Deal Hand/i })).toBeInTheDocument();

    // Press 'k' to Hide Count, then 't' to focus Running Count self-test input
    fireEvent.keyDown(window, { key: 'k' });
    expect(screen.getByText(/Count Self-Test/i)).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 't' });
    vi.runAllTimers();
    const rcInput = screen.getByPlaceholderText('e.g. +3');
    expect(document.activeElement).toBe(rcInput);

    // Escape blurs input so hotkeys resume immediately
    fireEvent.keyDown(rcInput, { key: 'Escape' });
    expect(document.activeElement).not.toBe(rcInput);
    vi.useRealTimers();
  });

  it('supports zero-mouse Speed Drill reflex answers and Full-Deck Countdown start', () => {
    render(<App />);

    fireEvent.keyDown(window, { key: '2', code: 'Digit2', altKey: true });

    // Key '3' submits '0' in 2-card Pair Reflex
    fireEvent.keyDown(window, { key: '3' });
    expect(screen.getByText(/Net Hi-Lo value is/i)).toBeInTheDocument();

    // Switch to Countdown with 'm', then start with Space
    fireEvent.keyDown(window, { key: 'm' });
    expect(screen.getByRole('button', { name: /Start Deck Countdown/i })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    expect(screen.getAllByText(/2 Held Back/i).length).toBeGreaterThanOrEqual(1);
  });

  it('marks all visible keyboard shortcut labels with .shortcut-only or .kbd-hint so mobile CSS hides them', () => {
    const { container } = render(<App />);

    // Header Shortcuts button & footer hint & nav kbd badges
    expect(screen.getByRole('button', { name: /Shortcuts \(\?\)/i })).toHaveClass('shortcut-only');
    expect(screen.getByText(/Press \? for Shortcuts/i)).toHaveClass('shortcut-only');
    expect(container.querySelectorAll('.nav-btn .kbd-hint')).toHaveLength(5);

    // Speed Drill hint
    fireEvent.keyDown(window, { key: '2', code: 'Digit2', altKey: true });
    expect(screen.getByText(/Shortcuts: 1 \(-2\)/i)).toHaveClass('shortcut-only');

    // True Count Drill hint
    fireEvent.keyDown(window, { key: '3', code: 'Digit3', altKey: true });
    expect(screen.getByText(/Shortcuts: ←\/→ Decks/i)).toHaveClass('shortcut-only');

    // Blackjack Table shortcut labels
    fireEvent.keyDown(window, { key: '5', code: 'Digit5', altKey: true });
    expect(screen.getByText(/\(Space\)/i)).toHaveClass('shortcut-only');
    expect(screen.getByText(/\(B\)/i)).toHaveClass('shortcut-only');
    expect(screen.getByText(/\(V\)/i)).toHaveClass('shortcut-only');
    expect(screen.getByText(/\(K\)/i)).toHaveClass('shortcut-only');
    expect(screen.getByText(/\(G\)/i)).toHaveClass('shortcut-only');
    expect(screen.getByText(/\(M\)/i)).toHaveClass('shortcut-only');
    expect(screen.getByText(/\(O\)/i)).toHaveClass('shortcut-only');
  });
});
