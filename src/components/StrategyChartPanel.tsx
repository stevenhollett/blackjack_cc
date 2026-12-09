import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Layers, Sparkles, TrendingUp, X } from 'lucide-react';
import { BET_STRATEGY_GUIDE_ROWS, BetSpreadProfile } from '../engine/counting';
import {
  ChartCode,
  ChartHighlightTarget,
  DEALER_COLS,
  FAB_4_LIST,
  getEffectiveCharts,
  ILLUSTRIOUS_18_LIST,
} from '../engine/strategy';
import { TableRules } from '../engine/types';

interface StrategyChartPanelProps {
  rules: TableRules;
  spreadProfile?: BetSpreadProfile;
  highlight?: ChartHighlightTarget | null;
  initialTab?: 'basic' | 'betting' | 'deviations';
  onClose: () => void;
}

function chartCellClass(code: ChartCode): string {
  if (code === 'H') return 'cell-hit';
  if (code === 'S') return 'cell-stand';
  if (code === 'D' || code === 'Ds') return 'cell-double';
  if (code === 'P' || code === 'Ph') return 'cell-split';
  return 'cell-surrender';
}

function formatHighlightedChartPlay(code: ChartCode, canDouble?: boolean): string {
  if (code === 'D') {
    return canDouble === false ? 'D (Double, else Hit → HIT)' : 'D (Double, else Hit)';
  }
  if (code === 'Ds') {
    return canDouble === false ? 'Ds (Double, else Stand → STAND)' : 'Ds (Double, else Stand)';
  }
  return code;
}

export function StrategyChartPanel({
  rules,
  spreadProfile = 'standard-1-12',
  highlight,
  initialTab = 'basic',
  onClose,
}: StrategyChartPanelProps) {
  const [tab, setTab] = useState<'basic' | 'betting' | 'deviations'>(initialTab);
  const [subSection, setSubSection] = useState<'hard' | 'soft' | 'pairs'>(
    highlight ? (highlight.section === 'pair' ? 'pairs' : highlight.section) : 'hard'
  );

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (highlight) {
      setSubSection(highlight.section === 'pair' ? 'pairs' : highlight.section);
    }
  }, [highlight]);

  const effective = useMemo(() => getEffectiveCharts(rules), [rules]);

  const highlightedCode = useMemo(() => {
    if (!highlight || highlight.dealerCol === undefined) return null;
    if (highlight.section === 'pair') {
      return effective.pairs[highlight.rowKey]?.[highlight.dealerCol] ?? null;
    }
    if (highlight.section === 'soft') {
      return effective.soft[highlight.rowKey]?.[highlight.dealerCol] ?? null;
    }
    return effective.hard[highlight.rowKey]?.[highlight.dealerCol] ?? null;
  }, [effective, highlight]);

  return (
    <section className="panel drawer-panel" aria-label="Strategy and Bet Sizing Reference">
      <div className="drawer-panel__header">
        <div>
          <h3 className="drawer-panel__title">
            <BookOpen size={18} /> Basic Strategy &amp; Bet Sizing Reference
          </h3>
          <p className="muted tiny">
            Rules matched: {rules.decks}D • {rules.hitSoft17 ? 'H17' : 'S17'} •{' '}
            {rules.doubleAfterSplit ? 'DAS' : 'No DAS'} •{' '}
            {rules.lateSurrender ? 'Late Surrender' : 'No Surrender'}
          </p>
        </div>

        <button type="button" className="btn btn--ghost btn--sm" onClick={onClose}>
          <X size={16} /> Close
        </button>
      </div>

      <div className="subtab-bar">
        <button
          type="button"
          className={`subtab-btn ${tab === 'basic' ? 'is-active' : ''}`}
          onClick={() => setTab('basic')}
        >
          <Layers size={14} /> Basic Strategy Chart
        </button>
        <button
          type="button"
          className={`subtab-btn ${tab === 'betting' ? 'is-active' : ''}`}
          onClick={() => setTab('betting')}
        >
          <TrendingUp size={14} /> Bet Sizing Strategy
        </button>
        <button
          type="button"
          className={`subtab-btn ${tab === 'deviations' ? 'is-active' : ''}`}
          onClick={() => setTab('deviations')}
        >
          <Sparkles size={14} /> Illustrious 18 &amp; Fab 4
        </button>
      </div>

      {tab === 'basic' && (
        <div className="chart-panel-body">
          {highlight && (
            <div className="chart-highlight-banner">
              <strong>
                Active Spot: {highlight.handLabel}
                {highlight.dealerCol !== undefined
                  ? ` vs Dealer ${highlight.dealerCol === 11 ? 'A' : highlight.dealerCol}`
                  : ''}
              </strong>
              {highlightedCode && (
                <span className={`legend-chip ${chartCellClass(highlightedCode)}`}>
                  Chart Play: {formatHighlightedChartPlay(highlightedCode, highlight.canDouble)}
                </span>
              )}
            </div>
          )}

          <div className="chart-controls-row">
            <div className="segmented">
              <button
                type="button"
                className={subSection === 'hard' ? 'is-active' : ''}
                onClick={() => setSubSection('hard')}
              >
                Hard Totals
              </button>
              <button
                type="button"
                className={subSection === 'soft' ? 'is-active' : ''}
                onClick={() => setSubSection('soft')}
              >
                Soft Totals
              </button>
              <button
                type="button"
                className={subSection === 'pairs' ? 'is-active' : ''}
                onClick={() => setSubSection('pairs')}
              >
                Pairs
              </button>
            </div>

            <div className="chart-legend">
              <span className="legend-chip cell-hit">H = Hit</span>
              <span className="legend-chip cell-stand">S = Stand</span>
              <span className="legend-chip cell-double">D = Double (else Hit)</span>
              <span className="legend-chip cell-double">Ds = Double (else Stand)</span>
              <span className="legend-chip cell-split">P/Ph = Split</span>
              <span className="legend-chip cell-surrender">Rh/Rs/Rp = Surrender</span>
            </div>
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
                {subSection === 'hard' &&
                  Object.entries(effective.hard)
                    .sort((a, b) => Number(b[0]) - Number(a[0]))
                    .map(([total, row]) => {
                      const rowNum = Number(total);
                      return (
                        <tr key={total}>
                          <th className="row-label">Hard {total}</th>
                          {DEALER_COLS.map((col) => {
                            const isTarget =
                              highlight?.section === 'hard' &&
                              highlight.rowKey === rowNum &&
                              highlight.dealerCol === col;
                            return (
                              <td
                                key={col}
                                className={`${chartCellClass(row[col])} ${
                                  isTarget ? 'cell-highlight' : ''
                                }`}
                              >
                                {row[col]}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}

                {subSection === 'soft' &&
                  Object.entries(effective.soft)
                    .sort((a, b) => Number(b[0]) - Number(a[0]))
                    .map(([total, row]) => {
                      const rowNum = Number(total);
                      return (
                        <tr key={total}>
                          <th className="row-label">
                            A,{rowNum - 11} ({total})
                          </th>
                          {DEALER_COLS.map((col) => {
                            const isTarget =
                              highlight?.section === 'soft' &&
                              highlight.rowKey === rowNum &&
                              highlight.dealerCol === col;
                            return (
                              <td
                                key={col}
                                className={`${chartCellClass(row[col])} ${
                                  isTarget ? 'cell-highlight' : ''
                                }`}
                              >
                                {row[col]}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}

                {subSection === 'pairs' &&
                  Object.entries(effective.pairs)
                    .sort((a, b) => Number(b[0]) - Number(a[0]))
                    .map(([pair, row]) => {
                      const pairNum = Number(pair);
                      const label = pair === '11' ? 'A,A' : `${pair},${pair}`;
                      return (
                        <tr key={pair}>
                          <th className="row-label">{label}</th>
                          {DEALER_COLS.map((col) => {
                            const isTarget =
                              highlight?.section === 'pair' &&
                              highlight.rowKey === pairNum &&
                              highlight.dealerCol === col;
                            return (
                              <td
                                key={col}
                                className={`${chartCellClass(row[col])} ${
                                  isTarget ? 'cell-highlight' : ''
                                }`}
                              >
                                {row[col]}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'betting' && (
        <div className="bet-guide-body">
          <div className="info-grid-2">
            <div className="callout callout--negative">
              <h4>Unfavourable &amp; Neutral Counts (TC &le; +1)</h4>
              <ul>
                <li>
                  <strong>Drop to 1 unit immediately</strong> whenever True Count is +1 or lower.
                </li>
                <li>
                  At <strong>TC &le; -2</strong>, the remaining shoe favors the dealer — bet strict
                  1u minimum or sit out / Wong out to preserve bankroll.
                </li>
                <li>
                  Never raise bets after a loss in a negative shoe (Martingale chasing compounds
                  negative EV).
                </li>
              </ul>
            </div>
            <div className="callout callout--positive">
              <h4>Favourable Counts (TC &ge; +2)</h4>
              <ul>
                <li>
                  <strong>TC +2</strong> is your inflection point (~+0.5% edge) — step up to 2u.
                </li>
                <li>
                  Scale proportionally up to <strong>TC +5+</strong> (approx. 0.5% edge gained per
                  +1 True Count) to maximize Kelly growth while controlling risk of ruin.
                </li>
                <li>
                  Active Spread Profile:{' '}
                  <strong>
                    {spreadProfile === 'conservative-1-6' ? '1–6 Conservative' : '1–12 Standard'}
                  </strong>
                  .
                </li>
              </ul>
            </div>
          </div>

          <div className="chart-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>True Count</th>
                  <th>Regime</th>
                  <th>Est. Edge</th>
                  <th className={spreadProfile === 'standard-1-12' ? 'text-gold' : ''}>
                    1–12 Spread
                  </th>
                  <th className={spreadProfile === 'conservative-1-6' ? 'text-gold' : ''}>
                    1–6 Spread
                  </th>
                  <th>Why</th>
                </tr>
              </thead>
              <tbody>
                {BET_STRATEGY_GUIDE_ROWS.map((row) => (
                  <tr key={row.tcRange}>
                    <td className="mono">{row.tcRange}</td>
                    <td>
                      <span className={`regime-pill regime-pill--${row.regime}`}>
                        {row.regime}
                      </span>
                    </td>
                    <td className="mono">{row.edgeLabel}</td>
                    <td className="mono">{row.standardUnits}</td>
                    <td className="mono">{row.conservativeUnits}</td>
                    <td className="muted">{row.rationale}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'deviations' && (
        <div className="i18-tables">
          <h4>Illustrious 18 Index Deviations</h4>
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
    </section>
  );
}
