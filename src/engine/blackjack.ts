import { sumHiLoCount } from './counting';
import { cardNumericValue } from './shoe';
import { Card } from './types';

export interface HandEvaluation {
  total: number;
  isSoft: boolean;
  isBlackjack: boolean;
  isBust: boolean;
  isPair: boolean;
}

export function evaluateHand(cards: readonly Card[], fromSplit = false): HandEvaluation {
  let total = 0;
  let aces = 0;

  for (const card of cards) {
    if (card.rank === 'A') {
      aces += 1;
      total += 11;
    } else {
      total += cardNumericValue(card.rank);
    }
  }

  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }

  const isSoft = aces > 0 && total <= 21;
  const isBlackjack = !fromSplit && cards.length === 2 && total === 21;
  const isBust = total > 21;
  const isPair =
    cards.length === 2 && cardNumericValue(cards[0].rank) === cardNumericValue(cards[1].rank);

  return {
    total,
    isSoft,
    isBlackjack,
    isBust,
    isPair,
  };
}

export function shouldDealerHit(dealerCards: readonly Card[], hitSoft17: boolean): boolean {
  const evalResult = evaluateHand(dealerCards);
  if (evalResult.total < 17) return true;
  if (evalResult.total === 17 && evalResult.isSoft && hitSoft17) return true;
  return false;
}

export interface PlayerHandState {
  id: string;
  cards: Card[];
  betUnits: number;
  fromSplit: boolean;
  isSplitAces?: boolean;
  isDoubled: boolean;
  isStood: boolean;
  isSurrendered: boolean;
}

export type HandOutcomeType =
  | 'blackjack'
  | 'win'
  | 'loss'
  | 'push'
  | 'surrender'
  | 'bust';

export interface HandSettlement {
  outcome: HandOutcomeType;
  netUnits: number;
  label: string;
}

export function settlePlayerHand(
  hand: PlayerHandState,
  dealerCards: readonly Card[]
): HandSettlement {
  if (hand.isSurrendered) {
    return {
      outcome: 'surrender',
      netUnits: -0.5 * hand.betUnits,
      label: 'Surrendered (-0.5u)',
    };
  }

  const playerEval = evaluateHand(hand.cards, hand.fromSplit);
  const dealerEval = evaluateHand(dealerCards, false);

  if (playerEval.isBust) {
    return {
      outcome: 'bust',
      netUnits: -hand.betUnits,
      label: 'Bust',
    };
  }

  if (playerEval.isBlackjack && !dealerEval.isBlackjack) {
    return {
      outcome: 'blackjack',
      netUnits: 1.5 * hand.betUnits,
      label: 'Blackjack! (3:2)',
    };
  }

  if (dealerEval.isBlackjack && !playerEval.isBlackjack) {
    return {
      outcome: 'loss',
      netUnits: -hand.betUnits,
      label: 'Dealer Blackjack',
    };
  }

  if (playerEval.isBlackjack && dealerEval.isBlackjack) {
    return {
      outcome: 'push',
      netUnits: 0,
      label: 'Push (Both BJ)',
    };
  }

  if (dealerEval.isBust) {
    return {
      outcome: 'win',
      netUnits: hand.betUnits,
      label: 'Win (Dealer Bust)',
    };
  }

  if (playerEval.total > dealerEval.total) {
    return {
      outcome: 'win',
      netUnits: hand.betUnits,
      label: `Win (${playerEval.total} vs ${dealerEval.total})`,
    };
  }

  if (playerEval.total < dealerEval.total) {
    return {
      outcome: 'loss',
      netUnits: -hand.betUnits,
      label: `Loss (${playerEval.total} vs ${dealerEval.total})`,
    };
  }

  return {
    outcome: 'push',
    netUnits: 0,
    label: `Push (${playerEval.total})`,
  };
}

/**
 * Computes all cards visible to the counter (discard pile + live player hands + dealer upcard
 * + dealer hole card ONLY once dealerHoleRevealed is true).
 */
export function getVisibleCards(params: {
  discardPile: readonly Card[];
  playerHands: readonly PlayerHandState[];
  dealerCards: readonly Card[];
  dealerHoleRevealed: boolean;
}): Card[] {
  const visible: Card[] = [...params.discardPile];
  for (const hand of params.playerHands) {
    visible.push(...hand.cards);
  }
  if (params.dealerCards.length > 0) {
    visible.push(params.dealerCards[0]);
    if (params.dealerHoleRevealed) {
      for (let i = 1; i < params.dealerCards.length; i++) {
        visible.push(params.dealerCards[i]);
      }
    }
  }
  return visible;
}

export function getVisibleRunningCount(params: {
  discardPile: readonly Card[];
  playerHands: readonly PlayerHandState[];
  dealerCards: readonly Card[];
  dealerHoleRevealed: boolean;
}): number {
  return sumHiLoCount(getVisibleCards(params));
}
