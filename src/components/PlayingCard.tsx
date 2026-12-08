import { getHiLoTag } from '../engine/counting';
import { SUIT_SYMBOLS } from '../engine/shoe';
import { Card } from '../engine/types';

interface PlayingCardProps {
  card?: Card;
  faceDown?: boolean;
  size?: 'sm' | 'md' | 'lg';
  showTag?: boolean;
  highlight?: boolean;
}

export function PlayingCard({
  card,
  faceDown = false,
  size = 'md',
  showTag = false,
  highlight = false,
}: PlayingCardProps) {
  if (faceDown || !card) {
    return (
      <div
        className={`playing-card playing-card--${size} playing-card--back ${
          highlight ? 'playing-card--highlight' : ''
        }`}
        aria-label="Face-down card"
      >
        <div className="playing-card__back-pattern" />
      </div>
    );
  }

  const isRed = card.suit === 'hearts' || card.suit === 'diamonds';
  const symbol = SUIT_SYMBOLS[card.suit];
  const tag = getHiLoTag(card.rank);
  const tagLabel = tag === 1 ? '+1' : tag === -1 ? '-1' : '0';
  const tagClass = tag === 1 ? 'tag-pos' : tag === -1 ? 'tag-neg' : 'tag-zero';

  return (
    <div
      className={`playing-card playing-card--${size} ${
        isRed ? 'playing-card--red' : 'playing-card--black'
      } ${highlight ? 'playing-card--highlight' : ''}`}
      aria-label={`${card.rank} of ${card.suit}`}
    >
      <div className="playing-card__corner playing-card__corner--tl">
        <span className="playing-card__rank">{card.rank}</span>
        <span className="playing-card__suit">{symbol}</span>
      </div>
      <div className="playing-card__center">{symbol}</div>
      <div className="playing-card__corner playing-card__corner--br">
        <span className="playing-card__rank">{card.rank}</span>
        <span className="playing-card__suit">{symbol}</span>
      </div>
      {showTag && <span className={`card-hilo-badge ${tagClass}`}>{tagLabel}</span>}
    </div>
  );
}
