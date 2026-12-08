export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';

export type Rank =
  | 'A'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '10'
  | 'J'
  | 'Q'
  | 'K';

export interface Card {
  id: string;
  rank: Rank;
  suit: Suit;
}

export type PlayerAction = 'hit' | 'stand' | 'double' | 'split' | 'surrender';

export interface TableRules {
  decks: 1 | 2 | 6 | 8;
  hitSoft17: boolean;
  doubleAfterSplit: boolean;
  lateSurrender: boolean;
  penetration: number;
}

export const DEFAULT_TABLE_RULES: TableRules = {
  decks: 6,
  hitSoft17: false,
  doubleAfterSplit: true,
  lateSurrender: true,
  penetration: 0.75,
};
