import { ExternalLink, History, X } from 'lucide-react';
import { APP_VERSION } from '../version';
import { GITHUB_COMMITS_URL, VERSION_HISTORY } from '../versionHistory';

interface VersionHistoryModalProps {
  onClose: () => void;
}

export function VersionHistoryModal({ onClose }: VersionHistoryModalProps) {
  return (
    <div
      className="shortcuts-modal-backdrop"
      data-bug-capture-ignore="true"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="panel shortcuts-modal version-history-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Version History"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-panel__header">
          <div>
            <h2 className="drawer-panel__title">
              <History size={18} /> Version History
            </h2>
            <p className="muted tiny">
              CountEdge release notes • Currently running <span className="mono">v{APP_VERSION}</span>
            </p>
          </div>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            aria-label="Close version history"
            onClick={onClose}
          >
            <X size={16} /> Close
          </button>
        </div>

        <div className="version-history-list">
          {VERSION_HISTORY.map((entry) => {
            const isCurrent = entry.version === APP_VERSION;
            return (
              <article
                key={entry.version}
                className={`version-entry ${isCurrent ? 'version-entry--current' : ''}`}
              >
                <div className="version-entry__header">
                  <div className="version-entry__title-group">
                    <span className="version-entry__tag mono">v{entry.version}</span>
                    {isCurrent && <span className="version-current-pill">Current</span>}
                    <h3 className="version-entry__title">{entry.title}</h3>
                  </div>
                  <time className="muted tiny mono" dateTime={entry.date}>
                    {entry.date}
                  </time>
                </div>
                <ul className="version-entry__highlights">
                  {entry.highlights.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>

        <div className="bug-modal-footer">
          <a
            href={GITHUB_COMMITS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn--ghost btn--sm"
          >
            <ExternalLink size={14} /> View Commit Log on GitHub
          </a>
          <button type="button" className="btn btn--secondary btn--sm" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
