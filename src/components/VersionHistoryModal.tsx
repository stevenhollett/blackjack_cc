import { useState } from 'react';
import { CheckCircle2, ExternalLink, History, RefreshCw, X } from 'lucide-react';
import { APP_VERSION, reloadApp, UpdateCheckStatus } from '../version';
import { GITHUB_COMMITS_URL, VERSION_HISTORY } from '../versionHistory';

interface VersionHistoryModalProps {
  onCheckForUpdates: () => Promise<UpdateCheckStatus>;
  onClose: () => void;
}

export function VersionHistoryModal({
  onCheckForUpdates,
  onClose,
}: VersionHistoryModalProps) {
  const [isChecking, setIsChecking] = useState<boolean>(false);
  const [checkStatus, setCheckStatus] = useState<UpdateCheckStatus | null>(null);

  const handleManualCheck = async () => {
    setIsChecking(true);
    try {
      const result = await onCheckForUpdates();
      setCheckStatus(result);
    } finally {
      setIsChecking(false);
    }
  };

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
          <div className="drawer-header-actions">
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              disabled={isChecking}
              onClick={() => {
                void handleManualCheck();
              }}
            >
              <RefreshCw size={14} /> {isChecking ? 'Checking...' : 'Check for Updates'}
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              aria-label="Close version history"
              onClick={onClose}
            >
              <X size={16} /> Close
            </button>
          </div>
        </div>

        {checkStatus && checkStatus.state === 'up-to-date' && (
          <div className="version-check-status version-check-status--ok" role="status">
            <CheckCircle2 size={15} />
            <span>
              You&apos;re up to date (<strong className="mono">v{APP_VERSION}</strong> is the latest
              release).
            </span>
          </div>
        )}

        {checkStatus && checkStatus.state === 'update-available' && (
          <div className="version-check-status version-check-status--update" role="status">
            <RefreshCw size={15} />
            <span>
              New version <strong className="mono">v{checkStatus.version}</strong> is available!{' '}
              <a
                href="#refresh-to-update"
                className="update-banner__link"
                onClick={(e) => {
                  e.preventDefault();
                  reloadApp(checkStatus.version);
                }}
              >
                Refresh to update
              </a>
            </span>
          </div>
        )}

        {checkStatus && checkStatus.state === 'error' && (
          <div className="version-check-status version-check-status--err" role="status">
            <span>Unable to check for updates right now.</span>
          </div>
        )}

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
