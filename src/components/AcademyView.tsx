import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Circle, RefreshCw, Sparkles } from 'lucide-react';
import { isEditableElement } from '../App';
import {
  getHiLoTag,
  getRecommendedBetUnits,
  getTrueCount,
  sumHiLoCount,
} from '../engine/counting';
import { createDeck, shuffleCards } from '../engine/shoe';
import {
  ChartCode,
  DEALER_COLS,
  FAB_4_LIST,
  HARD_CHART,
  ILLUSTRIOUS_18_LIST,
  PAIR_CHART,
  SOFT_CHART,
} from '../engine/strategy';
import { Card, Rank } from '../engine/types';
import { PlayingCard } from './PlayingCard';

interface AcademyViewProps {
  completedLessons: string[];
  onToggleLesson: (lessonId: string) => void;
}

const LESSONS = [
  { id: 'why-counting', title: '1. Why Counting Works' },
  { id: 'hilo-tags', title: '2. The Hi-Lo Tags' },
  { id: 'pair-cancel', title: '3. Pair Cancellation' },
  { id: 'true-count', title: '4. True Count & Spread' },
  { id: 'strategy-charts', title: '5. Strategy & Illustrious 18' },
] as const;

const SAMPLE_CARDS: Record<'low' | 'neutral' | 'high', Card[]> = {
  low: (['2', '3', '4', '5', '6'] as Rank[]).map((rank, idx) => ({
    id: `sample-low-${rank}`,
    rank,
    suit: idx % 2 === 0 ? 'hearts' : 'spades',
  })),
  neutral: (['7', '8', '9'] as Rank[]).map((rank, idx) => ({
    id: `sample-neu-${rank}`,
    rank,
    suit: idx % 2 === 0 ? 'clubs' : 'diamonds',
  })),
  high: (['10', 'J', 'Q', 'K', 'A'] as Rank[]).map((rank, idx) => ({
    id: `sample-hi-${rank}`,
    rank,
    suit: idx % 2 === 0 ? 'spades' : 'diamonds',
  })),
};

function chartCellClass(code: ChartCode): string {
  if (code === 'H') return 'cell-hit';
  if (code === 'S') return 'cell-stand';
  if (code === 'D' || code === 'Ds') return 'cell-double';
  if (code === 'P' || code === 'Ph') return 'cell-split';
  return 'cell-surrender';
}

export function AcademyView({ completedLessons, onToggleLesson }: AcademyViewProps) {
  const [activeLesson, setActiveLesson] = useState<string>('why-counting');
  const [chartTab, setChartTab] = useState<'hard' | 'soft' | 'pairs' | 'i18'>('hard');

  // Interactive Pair Cancellation Demo state
  const [pairDeck, setPairDeck] = useState<Card[]>(() => shuffleCards(createDeck(0)));
  const [pairIdx, setPairIdx] = useState<number>(0);

  const currentPair = useMemo(() => {
    if (pairIdx + 2 > pairDeck.length) return [];
    return [pairDeck[pairIdx], pairDeck[pairIdx + 1]];
  }, [pairDeck, pairIdx]);

  const seenPairCards = useMemo(() => pairDeck.slice(0, pairIdx + 2), [pairDeck, pairIdx]);
  const pairDelta = currentPair.length === 2 ? sumHiLoCount(currentPair) : 0;
  const cumulativePairRc = sumHiLoCount(seenPairCards);

  // Interactive True Count Calculator state
  const [calcRc, setCalcRc] = useState<number>(8);
  const [calcDecksLeft, setCalcDecksLeft] = useState<number>(2);
  const calcTc = getTrueCount(calcRc, calcDecksLeft);
  const calcSpread = getRecommendedBetUnits(calcTc);

  const handleNextPair = useCallback(() => {
    if (pairIdx + 4 > pairDeck.length) {
      setPairDeck(shuffleCards(createDeck(0)));
      setPairIdx(0);
    } else {
      setPairIdx((prev) => prev + 2);
    }
  }, [pairDeck.length, pairIdx]);

  const handleResetPairs = useCallback(() => {
    setPairDeck(shuffleCards(createDeck(0)));
    setPairIdx(0);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isEditableElement(e.target) || e.key === '?') return;
      if (e.key === '[' || e.key === ']') return;

      const key = e.key.toLowerCase();
      if (/^[1-5]$/.test(e.key)) {
        const chosen = LESSONS[Number(e.key) - 1];
        if (chosen) {
          e.preventDefault();
          setActiveLesson(chosen.id);
        }
        return;
      }
      if (key === 'm') {
        e.preventDefault();
        onToggleLesson(activeLesson);
        return;
      }
      if (activeLesson === 'pair-cancel') {
        if (e.code === 'Space') {
          e.preventDefault();
          handleNextPair();
        } else if (key === 'r') {
          e.preventDefault();
          handleResetPairs();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeLesson, handleNextPair, handleResetPairs, onToggleLesson]);

  const isDone = completedLessons.includes(activeLesson);

  return (
    <div className="view-stack">
      <div className="panel academy-header-panel">
        <div>
          <h2 className="section-title">Hi-Lo Counting Academy & Reference</h2>
          <p className="section-subtitle">
            Master the fundamentals step-by-step, then drill speed, deck estimation, and table play.
          </p>
        </div>
        <div className="lesson-progress-pill">
          <Sparkles size={16} />
          <span>
            {completedLessons.length} / {LESSONS.length} Modules Completed
          </span>
        </div>
      </div>

      <div className="academy-layout">
        <aside className="panel lesson-sidebar">
          <h3 className="sidebar-heading">Curriculum</h3>
          <div className="lesson-nav-list">
            {LESSONS.map((lesson) => {
              const done = completedLessons.includes(lesson.id);
              const active = activeLesson === lesson.id;
              return (
                <button
                  key={lesson.id}
                  type="button"
                  className={`lesson-nav-btn ${active ? 'is-active' : ''} ${done ? 'is-done' : ''}`}
                  onClick={() => setActiveLesson(lesson.id)}
                >
                  {done ? (
                    <CheckCircle2 size={18} className="text-emerald" />
                  ) : (
                    <Circle size={18} className="text-muted" />
                  )}
                  <span>{lesson.title}</span>
                </button>
              );
            })}
          </div>
        </aside>

        <section className="panel lesson-content">
          {activeLesson === 'why-counting' && (
            <div className="lesson-body">
              <h3>1. Why Card Counting Works</h3>
              <p>
                Unlike roulette or craps, Blackjack has <strong>memory</strong>. Cards dealt in earlier
                hands are gone until the dealer reshuffles. Because Blackjack pays <strong>3:2</strong> on
                naturals and dealers must hit stiff hands (12–16), the remaining composition shifts the
                house edge:
              </p>
              <div className="info-grid-2">
                <div className="callout callout--positive">
                  <h4>Deck Rich in 10s &amp; Aces (Positive Count)</h4>
                  <ul>
                    <li>Player receives more 3:2 natural Blackjacks.</li>
                    <li>Double downs (especially on 9, 10, 11) land on 19–21 more often.</li>
                    <li>Dealer busts more frequently when forced to hit stiff hands (12–16).</li>
                    <li>Insurance &amp; Surrender deviations become profitable.</li>
                  </ul>
                </div>
                <div className="callout callout--negative">
                  <h4>Deck Rich in Small Cards 2–6 (Negative Count)</h4>
                  <ul>
                    <li>Small cards help the dealer rescue stiff 12–16 hands without busting.</li>
                    <li>Player Blackjacks drop significantly.</li>
                    <li>Basic Strategy alone faces a ~0.5% house edge — bet table minimum!</li>
                  </ul>
                </div>
              </div>
              <p className="tip-banner">
                Card counting is not memorizing every card — it is tracking the{' '}
                <strong>ratio of high cards to low cards</strong> left in the shoe.
              </p>
            </div>
          )}

          {activeLesson === 'hilo-tags' && (
            <div className="lesson-body">
              <h3>2. The Hi-Lo System (+1 / 0 / -1)</h3>
              <p>
                Hi-Lo assigns every rank one of three values. Because there are twenty{' '}
                <code>+1</code> cards (2–6) and twenty <code>-1</code> cards (10–A) in every 52-card deck,
                counting a complete deck always returns to <strong>0</strong>.
              </p>

              <div className="hilo-groups">
                <div className="hilo-group-card">
                  <div className="hilo-group-header">
                    <span className="tag-pill tag-pos">+1 Low Cards</span>
                    <span className="muted">Good for player when removed</span>
                  </div>
                  <div className="card-row-compact">
                    {SAMPLE_CARDS.low.map((card) => (
                      <PlayingCard key={card.id} card={card} size="sm" showTag />
                    ))}
                  </div>
                </div>

                <div className="hilo-group-card">
                  <div className="hilo-group-header">
                    <span className="tag-pill tag-zero">0 Neutral Cards</span>
                    <span className="muted">Ignored — count stays unchanged</span>
                  </div>
                  <div className="card-row-compact">
                    {SAMPLE_CARDS.neutral.map((card) => (
                      <PlayingCard key={card.id} card={card} size="sm" showTag />
                    ))}
                  </div>
                </div>

                <div className="hilo-group-card">
                  <div className="hilo-group-header">
                    <span className="tag-pill tag-neg">-1 High Cards</span>
                    <span className="muted">Hurts remaining shoe when dealt</span>
                  </div>
                  <div className="card-row-compact">
                    {SAMPLE_CARDS.high.map((card) => (
                      <PlayingCard key={card.id} card={card} size="sm" showTag />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeLesson === 'pair-cancel' && (
            <div className="lesson-body">
              <h3>3. Pair Cancellation (How Pros Count Effortlessly)</h3>
              <p>
                Never count one card at a time at a live table. Wait until each player gets 2 cards and
                read the <strong>pair net value</strong>. Any low card (<code>+1</code>) paired with a
                high card (<code>-1</code>) immediately cancels to <strong>0</strong>!
              </p>

              <div className="interactive-demo-box">
                <div className="pair-demo-stage">
                  <div className="pair-cards-row">
                    {currentPair.map((card) => (
                      <PlayingCard key={card.id} card={card} size="lg" showTag />
                    ))}
                  </div>
                  <div className="pair-math-panel">
                    <div className="math-line">
                      <span>Card Tags:</span>
                      <strong className="mono">
                        {currentPair
                          .map((c) => {
                            const t = getHiLoTag(c.rank);
                            return t > 0 ? '+1' : String(t);
                          })
                          .join('  +  ')}
                      </strong>
                    </div>
                    <div className="math-line">
                      <span>Pair Net Change:</span>
                      <strong
                        className={`mono ${
                          pairDelta > 0 ? 'text-emerald' : pairDelta < 0 ? 'text-amber' : 'text-muted'
                        }`}
                      >
                        {pairDelta > 0 ? `+${pairDelta}` : pairDelta}
                        {pairDelta === 0 && currentPair.length === 2 ? ' (Canceled!)' : ''}
                      </strong>
                    </div>
                    <div className="math-line">
                      <span>Cumulative Running Count:</span>
                      <strong className="mono">
                        {cumulativePairRc > 0 ? `+${cumulativePairRc}` : cumulativePairRc}
                      </strong>
                    </div>
                    <div className="math-line muted">
                      <span>Cards Seen:</span>
                      <span className="mono">{seenPairCards.length} / 52</span>
                    </div>
                  </div>
                </div>

                <div className="demo-actions">
                  <button type="button" className="btn btn--primary" onClick={handleNextPair}>
                    Deal Next Pair
                  </button>
                  <button type="button" className="btn btn--ghost" onClick={handleResetPairs}>
                    <RefreshCw size={15} />
                    Reshuffle Deck
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeLesson === 'true-count' && (
            <div className="lesson-body">
              <h3>4. Running Count → True Count &amp; Bet Spread</h3>
              <p>
                A Running Count of <strong>+6</strong> means huge advantage with 1 deck left (
                <code>+6 ÷ 1 = TC +6</code>), but barely any edge with 6 decks left (
                <code>+6 ÷ 6 = TC +1</code>). Always divide Running Count by estimated{' '}
                <strong>Decks Remaining</strong>:
              </p>

              <div className="interactive-demo-box">
                <div className="calc-controls">
                  <label className="slider-field">
                    <span>
                      Running Count (RC):{' '}
                      <strong className="mono">{calcRc > 0 ? `+${calcRc}` : calcRc}</strong>
                    </span>
                    <input
                      type="range"
                      min={-16}
                      max={24}
                      step={1}
                      value={calcRc}
                      onChange={(e) => setCalcRc(Number(e.target.value))}
                    />
                  </label>
                  <label className="slider-field">
                    <span>
                      Decks Remaining:{' '}
                      <strong className="mono">{calcDecksLeft.toFixed(1)} decks</strong>
                    </span>
                    <input
                      type="range"
                      min={0.5}
                      max={6}
                      step={0.5}
                      value={calcDecksLeft}
                      onChange={(e) => setCalcDecksLeft(Number(e.target.value))}
                    />
                  </label>
                </div>

                <div className="calc-result-grid">
                  <div className="stat-tile">
                    <span className="stat-tile__label">Formula</span>
                    <span className="stat-tile__value mono">
                      {calcRc > 0 ? `+${calcRc}` : calcRc} ÷ {calcDecksLeft.toFixed(1)} ={' '}
                      {(calcRc / calcDecksLeft).toFixed(2)}
                    </span>
                  </div>
                  <div className="stat-tile">
                    <span className="stat-tile__label">True Count (Truncated)</span>
                    <span
                      className={`stat-tile__value mono ${
                        calcTc >= 2 ? 'text-emerald' : calcTc < 0 ? 'text-rose' : ''
                      }`}
                    >
                      {calcTc > 0 ? `+${calcTc}` : calcTc}
                    </span>
                  </div>
                  <div className="stat-tile">
                    <span className="stat-tile__label">Recommended Bet</span>
                    <span className="stat-tile__value mono text-gold">
                      {calcSpread.units} {calcSpread.units === 1 ? 'Unit' : 'Units'} (
                      {calcSpread.label})
                    </span>
                  </div>
                  <div className="stat-tile">
                    <span className="stat-tile__label">Approx. Edge</span>
                    <span className="stat-tile__value mono">
                      {calcSpread.edgePercent > 0
                        ? `+${calcSpread.edgePercent.toFixed(1)}%`
                        : `${calcSpread.edgePercent.toFixed(1)}%`}
                    </span>
                  </div>
                </div>
              </div>

              <table className="data-table">
                <thead>
                  <tr>
                    <th>True Count</th>
                    <th>Approx. Edge</th>
                    <th>1–12 Unit Bet Spread</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="mono">&le; +1</td>
                    <td className="mono">-0.5% to 0%</td>
                    <td className="mono">1 unit</td>
                    <td>Table minimum (or Wong out at -2)</td>
                  </tr>
                  <tr>
                    <td className="mono">+2</td>
                    <td className="mono">+0.5%</td>
                    <td className="mono">2 units</td>
                    <td>First positive-EV ramp</td>
                  </tr>
                  <tr>
                    <td className="mono">+3</td>
                    <td className="mono">+1.0%</td>
                    <td className="mono">4 units</td>
                    <td>Solid edge + Insurance threshold</td>
                  </tr>
                  <tr>
                    <td className="mono">+4</td>
                    <td className="mono">+1.5%</td>
                    <td className="mono">8 units</td>
                    <td>Strong edge + key doubles/splits</td>
                  </tr>
                  <tr>
                    <td className="mono">&ge; +5</td>
                    <td className="mono">+2.0%+</td>
                    <td className="mono">12 units</td>
                    <td>Max bet spread</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {activeLesson === 'strategy-charts' && (
            <div className="lesson-body">
              <h3>5. Multi-Deck Basic Strategy &amp; Illustrious 18 Deviations</h3>
              <p>
                Counting only adds profit if your underlying play is near-perfect. Learn Basic
                Strategy first, then memorize the <strong>Illustrious 18</strong> +{' '}
                <strong>Fab 4 Surrenders</strong> that account for ~80% of all index-play gain.
              </p>

              <div className="subtab-bar">
                <button
                  type="button"
                  className={`subtab-btn ${chartTab === 'hard' ? 'is-active' : ''}`}
                  onClick={() => setChartTab('hard')}
                >
                  Hard Totals
                </button>
                <button
                  type="button"
                  className={`subtab-btn ${chartTab === 'soft' ? 'is-active' : ''}`}
                  onClick={() => setChartTab('soft')}
                >
                  Soft Totals
                </button>
                <button
                  type="button"
                  className={`subtab-btn ${chartTab === 'pairs' ? 'is-active' : ''}`}
                  onClick={() => setChartTab('pairs')}
                >
                  Pairs
                </button>
                <button
                  type="button"
                  className={`subtab-btn ${chartTab === 'i18' ? 'is-active' : ''}`}
                  onClick={() => setChartTab('i18')}
                >
                  Illustrious 18 &amp; Fab 4
                </button>
              </div>

              {chartTab !== 'i18' ? (
                <>
                  <div className="chart-legend">
                    <span className="legend-chip cell-hit">H = Hit</span>
                    <span className="legend-chip cell-stand">S = Stand</span>
                    <span className="legend-chip cell-double">D = Double (else Hit)</span>
                    <span className="legend-chip cell-double">Ds = Double (else Stand)</span>
                    <span className="legend-chip cell-split">P/Ph = Split</span>
                    <span className="legend-chip cell-surrender">Rh = Surrender (else Hit)</span>
                  </div>
                  <div className="chart-scroll">
                    <table className="strategy-matrix">
                      <thead>
                        <tr>
                          <th>Hand</th>
                          {DEALER_COLS.map((col) => (
                            <th key={col}>{col === 11 ? 'A' : col}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {chartTab === 'hard' &&
                          Object.entries(HARD_CHART)
                            .sort((a, b) => Number(b[0]) - Number(a[0]))
                            .map(([total, row]) => (
                              <tr key={total}>
                                <th className="row-label">Hard {total}</th>
                                {DEALER_COLS.map((col) => (
                                  <td key={col} className={chartCellClass(row[col])}>
                                    {row[col]}
                                  </td>
                                ))}
                              </tr>
                            ))}
                        {chartTab === 'soft' &&
                          Object.entries(SOFT_CHART)
                            .sort((a, b) => Number(b[0]) - Number(a[0]))
                            .map(([total, row]) => (
                              <tr key={total}>
                                <th className="row-label">
                                  A,{Number(total) - 11} ({total})
                                </th>
                                {DEALER_COLS.map((col) => (
                                  <td key={col} className={chartCellClass(row[col])}>
                                    {row[col]}
                                  </td>
                                ))}
                              </tr>
                            ))}
                        {chartTab === 'pairs' &&
                          Object.entries(PAIR_CHART)
                            .sort((a, b) => Number(b[0]) - Number(a[0]))
                            .map(([pair, row]) => {
                              const label = pair === '11' ? 'A,A' : `${pair},${pair}`;
                              return (
                                <tr key={pair}>
                                  <th className="row-label">{label}</th>
                                  {DEALER_COLS.map((col) => (
                                    <td key={col} className={chartCellClass(row[col])}>
                                      {row[col]}
                                    </td>
                                  ))}
                                </tr>
                              );
                            })}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <div className="i18-tables">
                  <h4>Illustrious 18 (Ordered by Profit Impact)</h4>
                  <div className="chart-scroll">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Hand vs Dealer</th>
                          <th>Basic</th>
                          <th>Deviation</th>
                          <th>Index</th>
                          <th>Why</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ILLUSTRIOUS_18_LIST.map((item) => (
                          <tr key={item.rank}>
                            <td className="mono">{item.rank}</td>
                            <td className="mono">
                              {item.handLabel} vs {item.dealerLabel}
                            </td>
                            <td>{item.basicPlay}</td>
                            <td className="text-emerald">
                              <strong>{item.deviationPlay}</strong>
                            </td>
                            <td className="mono text-gold">{item.indexLabel}</td>
                            <td className="muted">{item.note}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <h4>Fab 4 Late Surrender Deviations</h4>
                  <div className="chart-scroll">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Hand vs Dealer</th>
                          <th>Basic</th>
                          <th>Deviation</th>
                          <th>Index</th>
                        </tr>
                      </thead>
                      <tbody>
                        {FAB_4_LIST.map((item) => (
                          <tr key={item.rank}>
                            <td className="mono">{item.rank}</td>
                            <td className="mono">
                              {item.handLabel} vs {item.dealerLabel}
                            </td>
                            <td>{item.basicPlay}</td>
                            <td className="text-emerald">
                              <strong>{item.deviationPlay}</strong>
                            </td>
                            <td className="mono text-gold">{item.indexLabel}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="lesson-footer">
            <button
              type="button"
              className={`btn ${isDone ? 'btn--secondary' : 'btn--primary'}`}
              onClick={() => onToggleLesson(activeLesson)}
            >
              {isDone ? 'Completed (Click to Unmark)' : 'Mark Module Complete'}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
