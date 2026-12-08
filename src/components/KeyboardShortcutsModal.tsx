import { Keyboard, X } from 'lucide-react';

interface KeyboardShortcutsModalProps {
  onClose: () => void;
}

interface ShortcutGroup {
  title: string;
  items: Array<{ keys: string; description: string }>;
}

const SHORTCUT_GROUPS: readonly ShortcutGroup[] = [
  {
    title: 'Global Navigation',
    items: [
      { keys: 'Alt + 1 .. 5', description: 'Jump to Academy, Speed, True Count, Strategy, or Table' },
      { keys: '[  /  ]', description: 'Previous / Next training tab' },
      { keys: '?', description: 'Toggle this Keyboard Shortcuts sheet' },
      { keys: 'Esc', description: 'Close open modal/drawer or unfocus text input' },
    ],
  },
  {
    title: 'Blackjack Table — Betting & Play',
    items: [
      { keys: '1 – 5', description: 'Select bet spread unit chip' },
      { keys: '- / +  or  ← / →', description: 'Adjust wager ±1 unit' },
      { keys: 'Space / Enter', description: 'Deal Hand or advance to Next Hand' },
      { keys: 'H / S / D / P / R', description: 'Hit / Stand / Double / Split / Surrender' },
      { keys: 'Y / N', description: 'Take / Decline Insurance' },
    ],
  },
  {
    title: 'Blackjack Table — Learning & Count',
    items: [
      { keys: 'B', description: 'Toggle Basic Strategy Mode (misplay tips)' },
      { keys: 'V', description: 'Toggle Bet Sizing Mode (mis-bet alerts)' },
      { keys: 'K', description: 'Hide / Show Count HUD' },
      { keys: 'C', description: 'Peek at Count (while hidden)' },
      { keys: 'T', description: 'Open & focus Test Your Count input (or clear result)' },
      { keys: 'G', description: 'Toggle Strategy & Bet Sizing Chart' },
      { keys: 'M', description: 'Toggle Misplayed Hands History' },
      { keys: 'O', description: 'Toggle Table Rules drawer' },
      { keys: 'Shift + R', description: 'Reshuffle shoe' },
    ],
  },
  {
    title: 'Drills & Academy',
    items: [
      { keys: 'Speed Drill', description: '1–5 (pair net) • 1–3 or ←/↓/→ (single) • Space deal/next • B batch • M mode • A auto-deal' },
      { keys: 'True Count', description: '←/→ Decks ±0.5 • T focus True Count • 1–5 bet tier • Enter/Space submit & next' },
      { keys: 'Strategy & I18', description: '1–5 filter • H/S/D/P/R play • Y/N insurance • G chart • M history • Space next' },
      { keys: 'Academy', description: '1–5 select module • M mark complete • Space next pair (Module 3)' },
    ],
  },
];

export function KeyboardShortcutsModal({ onClose }: KeyboardShortcutsModalProps) {
  return (
    <div
      className="shortcuts-modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="panel shortcuts-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard Shortcuts"
      >
        <div className="drawer-panel__header">
          <div>
            <h2 className="drawer-panel__title">
              <Keyboard size={18} /> Keyboard Shortcuts (Mouse-Free Play)
            </h2>
            <p className="muted tiny">
              Press <kbd className="kbd-hint">Esc</kbd> from any input field to return to hotkeys.
            </p>
          </div>
          <button type="button" className="btn btn--ghost btn--sm" onClick={onClose}>
            <X size={16} /> Close (Esc)
          </button>
        </div>

        <div className="shortcuts-grid">
          {SHORTCUT_GROUPS.map((group) => (
            <section key={group.title} className="shortcut-group">
              <h3>{group.title}</h3>
              <div className="shortcut-list">
                {group.items.map((item) => (
                  <div key={item.keys} className="shortcut-row">
                    <kbd className="kbd-pill mono">{item.keys}</kbd>
                    <span>{item.description}</span>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
