import { useEffect, useRef, useState } from 'react';
import { Bug, Camera, Check, Copy, Download, ExternalLink, Upload, X } from 'lucide-react';
import {
  BugScreenshotAttachment,
  buildGitHubBugIssueUrl,
  copyScreenshotToClipboard,
  downloadScreenshot,
  fileToScreenshotAttachment,
} from '../bugReport';
import { APP_VERSION, BUG_REPORT_URL } from '../version';

interface BugReportModalProps {
  activeTabLabel: string;
  screenshot: BugScreenshotAttachment | null;
  isCapturing: boolean;
  onRetakeScreenshot: () => void;
  onReplaceScreenshot: (next: BugScreenshotAttachment | null) => void;
  onClose: () => void;
}

export function BugReportModal({
  activeTabLabel,
  screenshot,
  isCapturing,
  onRetakeScreenshot,
  onReplaceScreenshot,
  onClose,
}: BugReportModalProps) {
  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [includeScreenshot, setIncludeScreenshot] = useState<boolean>(Boolean(screenshot));
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [copiedOnly, setCopiedOnly] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (screenshot) {
      setIncludeScreenshot(true);
    }
  }, [screenshot]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onReplaceScreenshot(fileToScreenshotAttachment(file));
    setIncludeScreenshot(true);
    setStatusNote(`Attached "${file.name}".`);
    e.target.value = '';
  };

  const handleCopyOnly = async () => {
    if (!screenshot) return;
    const copied = await copyScreenshotToClipboard(screenshot.blob);
    if (copied) {
      setCopiedOnly(true);
      setStatusNote('Screenshot copied to clipboard — press Ctrl+V (or Paste) in GitHub.');
    } else {
      downloadScreenshot(screenshot);
      setStatusNote('Clipboard image copy unsupported here — PNG downloaded instead.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const shouldAttach = Boolean(includeScreenshot && screenshot);
    const issueUrl = buildGitHubBugIssueUrl({
      title,
      description,
      activeTabLabel,
      includeScreenshot: shouldAttach,
    });

    if (shouldAttach && screenshot) {
      // Trigger clipboard copy & popup synchronously within the user gesture handler.
      const copyPromise = copyScreenshotToClipboard(screenshot.blob);
      window.open(issueUrl, '_blank', 'noopener,noreferrer');
      const copied = await copyPromise;
      if (copied) {
        setStatusNote(
          'Screenshot copied to clipboard — press Ctrl+V (or Paste) in the GitHub issue tab!'
        );
      } else {
        downloadScreenshot(screenshot);
        setStatusNote('Screenshot downloaded — drag or attach it in the GitHub issue tab.');
      }
      return;
    }

    window.open(issueUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div
      className="shortcuts-modal-backdrop"
      data-bug-capture-ignore="true"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="panel shortcuts-modal bug-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Report a Bug"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-panel__header">
          <div>
            <h2 className="drawer-panel__title">
              <Bug size={18} /> Report a Bug
            </h2>
            <p className="muted tiny">
              Pre-fills a GitHub issue for CountEdge <span className="mono">v{APP_VERSION}</span> ({activeTabLabel}).
            </p>
          </div>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            aria-label="Close bug report dialog"
            onClick={onClose}
          >
            <X size={16} /> Close
          </button>
        </div>

        <form className="bug-form" onSubmit={handleSubmit}>
          <label className="bug-form-field">
            <span>Summary (optional)</span>
            <input
              type="text"
              className="text-input"
              placeholder="Short summary (optional)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>

          <label className="bug-form-field">
            <span>Details (optional)</span>
            <textarea
              className="text-input bug-textarea"
              rows={3}
              placeholder="Steps or what looked wrong (optional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>

          <div className="bug-screenshot-box">
            <div className="bug-screenshot-header">
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={includeScreenshot}
                  disabled={!screenshot}
                  onChange={(e) => setIncludeScreenshot(e.target.checked)}
                />
                <strong>Attach a screenshot</strong>
              </label>
              {screenshot && (
                <span className="muted tiny mono">
                  {screenshot.source === 'captured' ? 'Auto-captured screen' : 'Attached file'} •{' '}
                  {screenshot.filename}
                </span>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="sr-only-input"
              aria-label="Choose screenshot image file"
              onChange={handleFileChange}
            />

            {isCapturing && <p className="muted tiny">Capturing current screen...</p>}

            {!isCapturing && screenshot && includeScreenshot && (
              <>
                <img
                  src={screenshot.previewUrl}
                  alt="Bug screenshot preview"
                  className="bug-screenshot-preview"
                />
                <div className="bug-screenshot-actions">
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={onRetakeScreenshot}
                  >
                    <Camera size={14} /> Retake Screen
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload size={14} /> Choose Image...
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={handleCopyOnly}
                  >
                    {copiedOnly ? <Check size={14} /> : <Copy size={14} />}{' '}
                    {copiedOnly ? 'Copied' : 'Copy Image'}
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => downloadScreenshot(screenshot)}
                  >
                    <Download size={14} /> Download PNG
                  </button>
                </div>
                <p className="muted tiny bug-screenshot-hint">
                  GitHub issue URLs cannot upload binary files automatically — clicking{' '}
                  <strong>Copy Screenshot &amp; Open GitHub Issue</strong> copies this image (or
                  downloads it automatically if clipboard copy isn&apos;t supported) so you can
                  paste (<code>Ctrl+V</code> / Paste) or attach it right into the issue.
                </p>
              </>
            )}

            {!isCapturing && (!screenshot || !includeScreenshot) && (
              <div className="bug-screenshot-actions">
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={onRetakeScreenshot}
                >
                  <Camera size={14} /> Capture Current Screen
                </button>
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={14} /> Choose Screenshot File...
                </button>
              </div>
            )}
          </div>

          {statusNote && (
            <div className="bug-status-note" role="status">
              {statusNote}
            </div>
          )}

          <div className="bug-modal-footer">
            <a
              href={BUG_REPORT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn--ghost btn--sm"
            >
              <ExternalLink size={14} /> View Existing Issues
            </a>
            <button type="submit" className="btn btn--primary">
              <Bug size={15} />{' '}
              {includeScreenshot && screenshot
                ? 'Copy Screenshot & Open GitHub Issue'
                : 'Open Pre-filled GitHub Issue'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
