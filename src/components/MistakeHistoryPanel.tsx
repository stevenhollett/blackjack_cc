import { useMemo, useState } from 'react';
import { BookOpen, History, Trash2, X } from 'lucide-react';
import { MistakeRecord } from '../state/useTrainerStats';
import { PlayingCard } from './PlayingCard';

interface MistakeHistoryPanelProps {
  mistakes: MistakeRecord[];
  onClear: () => void;
  onRemove: (id: string) => void;
  onInspectOnChart?: (mistake: MistakeRecord) => void;
  onClose: () => void;
}

export function MistakeHistoryPanel({
  mistakes,
  onClear,
  onRemove,
  onInspectOnChart,
  onClose,
}: MistakeHistoryPanelProps) {
  const [filter, setFilter] = useState<'play' | 'bet' | 'all'>('play');

  const playMistakes = useMemo(
    () => mistakes.filter((m) => m.kind === 'play'),
    [mistakes]
  );
  const betMistakes = useMemo(
    () => mistakes.filter((m) => m.kind === 'bet'),
    [mistakes]
  );

  const visibleMistakes = useMemo(() => {
    if (filter === 'play') return playMistakes;
    if (filter === 'bet') return betMistakes;
    return mistakes;
  }, [betMistakes, filter, mistakes, playMistakes]);

  const topLeaks = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of playMistakes) {
      counts.set(m.handLabel, (counts.get(m.handLabel) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);
  }, [playMistakes]);

  return (
    <section className="panel drawer-panel" aria-label="Misplayed Hands History">
      <div className="drawer-panel__header">
        <div>
          <h3 className="drawer-panel__title">
            <History size={18} /> Misplayed Hands &amp; Bet Review
          </h3>
          <p className="muted tiny">
            Review past mistakes to spot recurring strategy leaks and count-based betting errors.
          </p>
        </div>

        <div className="drawer-header-actions">
          {mistakes.length > 0 && (
            <button type="button" className="btn btn--ghost btn--sm" onClick={onClear}>
              <Trash2 size={14} /> Clear History
            </button>
          )}
          <button type="button" className="btn btn--ghost btn--sm" onClick={onClose}>
            <X size={16} /> Close
          </button>
        </div>
      </div>

      <div className="subtab-bar">
        <button
          type="button"
          className={`subtab-btn ${filter === 'play' ? 'is-active' : ''}`}
          onClick={() => setFilter('play')}
        >
          Misplayed Hands ({playMistakes.length})
        </button>
        <button
          type="button"
          className={`subtab-btn ${filter === 'bet' ? 'is-active' : ''}`}
          onClick={() => setFilter('bet')}
        >
          Mis-Bets ({betMistakes.length})
        </button>
        <button
          type="button"
          className={`subtab-btn ${filter === 'all' ? 'is-active' : ''}`}
          onClick={() => setFilter('all')}
        >
          All ({mistakes.length})
        </button>
      </div>

      {topLeaks.length > 0 && playMistakes.length >= 2 && (
        <div className="leaks-summary">
          <span className="muted tiny">Top Recurring Spots:</span>
          {topLeaks.map(([label, count]) => (
            <span key={label} className="badge-outline mono">
              {label} ×{count}
            </span>
          ))}
        </div>
      )}

      {visibleMistakes.length === 0 ? (
        <div className="empty-history-box">
          <p className="muted">
            {filter === 'play'
              ? 'No misplayed hands recorded yet. Play hands at the table or in Strategy Drill to build your review log.'
              : filter === 'bet'
              ? 'No bet-sizing mistakes recorded yet.'
              : 'No mistakes recorded yet — clean play!'}
          </p>
        </div>
      ) : (
        <div className="mistake-list">
          {visibleMistakes.map((item) => {
            const tcStr = item.trueCount >= 0 ? `+${item.trueCount}` : `${item.trueCount}`;
            const rcStr =
              item.runningCount >= 0 ? `+${item.runningCount}` : `${item.runningCount}`;
            return (
              <article key={item.id} className="mistake-card">
                <div className="mistake-card__top">
                  <div className="mistake-card__meta">
                    <span className="badge-outline">
                      {item.source === 'table' ? 'Table' : 'Drill'} •{' '}
                      {item.kind === 'play' ? 'Hand Play' : 'Bet Size'}
                    </span>
                    <strong className="mistake-card__title">{item.handLabel}</strong>
                    <span className="muted mono tiny">
                      TC {tcStr} | RC {rcStr} | {item.decksRemaining.toFixed(1)}d left
                    </span>
                  </div>

                  <div className="mistake-card__actions">
                    {onInspectOnChart && (
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => onInspectOnChart(item)}
                      >
                        <BookOpen size={14} />{' '}
                        {item.kind === 'play' ? 'Show on Chart' : 'Bet Guide'}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => onRemove(item.id)}
                      aria-label={`Remove ${item.handLabel} from history`}
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>

                {item.kind === 'play' && item.playerCards && item.dealerUpcard && (
                  <div className="mistake-cards-row">
                    <div className="mistake-hand-group">
                      <span className="tiny muted">Your Hand</span>
                      <div className="card-row-compact">
                        {item.playerCards.map((c) => (
                          <PlayingCard key={c.id} card={c} size="sm" />
                        ))}
                      </div>
                    </div>
                    <div className="mistake-hand-group">
                      <span className="tiny muted">Dealer</span>
                      <div className="card-row-compact">
                        <PlayingCard card={item.dealerUpcard} size="sm" />
                      </div>
                    </div>
                  </div>
                )}

                <div className="mistake-compare-row">
                  <span className="compare-pill compare-pill--bad">
                    Your {item.kind === 'play' ? 'Play' : 'Bet'}: {item.userAction}
                  </span>
                  <span className="compare-pill compare-pill--good">
                    Recommended: {item.recommendedAction}
                  </span>
                  {item.regime && (
                    <span className={`regime-pill regime-pill--${item.regime}`}>{item.regime}</span>
                  )}
                </div>

                <p className="mistake-reason">{item.reason}</p>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
