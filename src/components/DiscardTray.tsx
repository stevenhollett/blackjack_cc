interface DiscardTrayProps {
  totalDecks: number;
  seenCardsCount: number;
  penetration?: number;
  hideNumeric?: boolean;
  label?: string;
}

export function DiscardTray({
  totalDecks,
  seenCardsCount,
  penetration = 0.75,
  hideNumeric = false,
  label = 'Discard Tray',
}: DiscardTrayProps) {
  const totalCards = totalDecks * 52;
  const ratio = Math.min(1, Math.max(0, seenCardsCount / totalCards));
  const decksDiscarded = seenCardsCount / 52;
  const cutPercent = Math.min(100, Math.max(10, penetration * 100));

  // Render crisp deck divider tick marks along the clear acrylic wall
  const ticks = [];
  for (let d = 1; d < totalDecks; d++) {
    const pct = (d / totalDecks) * 100;
    ticks.push(
      <div
        key={d}
        className="discard-tray__tick"
        style={{ bottom: `${pct}%` }}
        title={`${d} deck${d > 1 ? 's' : ''}`}
      />
    );
  }

  return (
    <div className="discard-tray-wrapper">
      <div className="discard-tray__header">
        <span className="discard-tray__title">{label}</span>
        {!hideNumeric && (
          <span className="discard-tray__metric mono">
            {decksDiscarded.toFixed(1)} / {totalDecks}d
          </span>
        )}
      </div>

      <div
        className="discard-tray__acrylic"
        role="img"
        aria-label={`Discard tray showing ${decksDiscarded.toFixed(2)} of ${totalDecks} decks dealt`}
      >
        <div
          className="discard-tray__cut-line"
          style={{ bottom: `${cutPercent}%` }}
          title={`Cut card (${Math.round(penetration * 100)}% penetration)`}
        >
          <span>CUT</span>
        </div>

        <div className="discard-tray__stack" style={{ height: `${ratio * 100}%` }}>
          <div className="discard-tray__edges" />
        </div>

        {ticks}
      </div>

      {!hideNumeric ? (
        <div className="discard-tray__footer mono">
          {Math.max(0, totalDecks - decksDiscarded).toFixed(1)} decks left
        </div>
      ) : (
        <div className="discard-tray__footer muted">Estimate by sight ({totalDecks}D shoe)</div>
      )}
    </div>
  );
}
