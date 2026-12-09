import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import versionManifest from '../../public/version.json';
import { ACTIVE_TAB_STORAGE_KEY, App } from '../App';
import * as bugReportModule from '../bugReport';
import * as versionModule from '../version';
import { APP_VERSION, BUG_REPORT_URL, buildUpdateReloadUrl, isNewerVersion } from '../version';
import { VERSION_HISTORY } from '../versionHistory';

describe('Version check & Report Bug link', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, '', '/');
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    window.history.replaceState(null, '', '/');
  });

  it('keeps public/version.json in sync with APP_VERSION and compares semver strictly', () => {
    expect(versionManifest.version).toBe(APP_VERSION);
    expect(VERSION_HISTORY[0].version).toBe(APP_VERSION);
    expect(APP_VERSION).toBe('0.9.1');

    expect(isNewerVersion('0.9.2', '0.9.1')).toBe(true);
    expect(isNewerVersion('0.10.0', '0.9.1')).toBe(true);
    expect(isNewerVersion('v1.0.0', '0.9.1')).toBe(true);

    expect(isNewerVersion('0.9.1', '0.9.1')).toBe(false);
    expect(isNewerVersion('0.9.0', '0.9.1')).toBe(false);
    expect(isNewerVersion('invalid', '0.9.1')).toBe(false);
  });

  it('renders an external Report Bug link in the footer pointing to GitHub issues', () => {
    render(<App />);

    const link = screen.getByRole('link', { name: /Report Bug/i });
    expect(link).toHaveAttribute('href', BUG_REPORT_URL);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getByText(`v${APP_VERSION}`)).toBeInTheDocument();
  });

  it('does not show the update banner when version.json matches the running version', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ version: APP_VERSION }),
    } as Response);

    render(<App />);

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalled();
    });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Refresh to update/i })).not.toBeInTheDocument();
  });

  it('shows a dismissible Refresh to update banner when a newer version is available', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ version: '9.9.9' }),
    } as Response);
    const reloadSpy = vi.spyOn(versionModule, 'reloadApp').mockImplementation(() => {});

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Speed Drill/i }));

    const refreshLink = await screen.findByRole('link', { name: /Refresh to update/i });
    expect(screen.getByRole('status')).toHaveTextContent(/New version v9\.9\.9 is available/i);

    fireEvent.click(refreshLink);
    expect(reloadSpy).toHaveBeenCalledWith('9.9.9', 'speed');

    fireEvent.click(screen.getByRole('button', { name: /Dismiss update notification/i }));
    expect(screen.queryByRole('link', { name: /Refresh to update/i })).not.toBeInTheDocument();
  });

  it('captures a screenshot before opening Report a Bug modal and copies it when opening GitHub Issue', async () => {
    const fakeAttachment: bugReportModule.BugScreenshotAttachment = {
      blob: new Blob(['png-bytes'], { type: 'image/png' }),
      previewUrl: 'blob:mock-screenshot',
      filename: 'countedge-bug-v0.9.1.png',
      source: 'captured',
    };
    const captureSpy = vi
      .spyOn(bugReportModule, 'captureElementScreenshot')
      .mockResolvedValue(fakeAttachment);
    const copySpy = vi
      .spyOn(bugReportModule, 'copyScreenshotToClipboard')
      .mockResolvedValue(true);
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

    render(<App />);

    fireEvent.click(screen.getByRole('link', { name: /Report Bug/i }));

    const dialog = await screen.findByRole('dialog', { name: /Report a Bug/i });
    expect(captureSpy).toHaveBeenCalledTimes(1);
    expect(dialog).toBeInTheDocument();

    const attachCheckbox = screen.getByRole('checkbox', { name: /Attach a screenshot/i });
    expect(attachCheckbox).toBeChecked();
    expect(screen.getByAltText(/Bug screenshot preview/i)).toHaveAttribute(
      'src',
      'blob:mock-screenshot'
    );

    fireEvent.change(screen.getByPlaceholderText(/Short summary/i), {
      target: { value: 'Soft 17 display glitch' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Copy Screenshot & Open GitHub Issue/i }));

    expect(copySpy).toHaveBeenCalledWith(fakeAttachment.blob);
    expect(openSpy).toHaveBeenCalledTimes(1);
    const openedUrl = new URL(openSpy.mock.calls[0][0] as string);
    expect(`${openedUrl.origin}${openedUrl.pathname}`).toBe(`${BUG_REPORT_URL}/new`);
    expect(openedUrl.searchParams.get('title')).toBe('Soft 17 display glitch');
    expect(openedUrl.searchParams.get('body')).toContain('## Screenshot');
    expect(openedUrl.searchParams.get('body')).toContain(`v${APP_VERSION}`);

    await screen.findByText(/Screenshot copied to clipboard/i);
  });

  it('downloads the screenshot automatically when clipboard image copy is unsupported', async () => {
    const fakeAttachment: bugReportModule.BugScreenshotAttachment = {
      blob: new Blob(['png-bytes'], { type: 'image/png' }),
      previewUrl: 'blob:fallback-screenshot',
      filename: 'countedge-bug-v0.9.1.png',
      source: 'captured',
    };
    vi.spyOn(bugReportModule, 'captureElementScreenshot').mockResolvedValue(fakeAttachment);
    vi.spyOn(bugReportModule, 'copyScreenshotToClipboard').mockResolvedValue(false);
    const downloadSpy = vi
      .spyOn(bugReportModule, 'downloadScreenshot')
      .mockImplementation(() => {});
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

    render(<App />);

    fireEvent.click(screen.getByRole('link', { name: /Report Bug/i }));
    await screen.findByRole('dialog', { name: /Report a Bug/i });

    fireEvent.click(screen.getByRole('button', { name: /Copy Screenshot & Open GitHub Issue/i }));

    await waitFor(() => {
      expect(downloadSpy).toHaveBeenCalledWith(fakeAttachment);
    });
    expect(openSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Screenshot downloaded/i)).toBeInTheDocument();
  });

  it('allows uploading an image file when auto-capture returns null and toggling attachment off', async () => {
    vi.spyOn(bugReportModule, 'captureElementScreenshot').mockResolvedValue(null);
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

    render(<App />);

    fireEvent.click(screen.getByRole('link', { name: /Report Bug/i }));
    await screen.findByRole('dialog', { name: /Report a Bug/i });

    const attachCheckbox = screen.getByRole('checkbox', { name: /Attach a screenshot/i });
    expect(attachCheckbox).not.toBeChecked();
    expect(
      screen.getByRole('button', { name: /Open Pre-filled GitHub Issue/i })
    ).toBeInTheDocument();

    const fileInput = screen.getByLabelText(/Choose screenshot image file/i) as HTMLInputElement;
    const uploadedFile = new File(['img-data'], 'phone-shot.png', { type: 'image/png' });
    fireEvent.change(fileInput, { target: { files: [uploadedFile] } });

    expect(attachCheckbox).toBeChecked();
    expect(
      screen.getByRole('button', { name: /Copy Screenshot & Open GitHub Issue/i })
    ).toBeInTheDocument();

    // Unchecking switches back to non-screenshot submission without ## Screenshot
    fireEvent.click(attachCheckbox);
    expect(attachCheckbox).not.toBeChecked();

    fireEvent.click(screen.getByRole('button', { name: /Open Pre-filled GitHub Issue/i }));
    expect(openSpy).toHaveBeenCalledTimes(1);
    const openedUrl = new URL(openSpy.mock.calls[0][0] as string);
    expect(openedUrl.searchParams.get('body')).not.toContain('## Screenshot');
  });

  it('opens the Version History modal when clicking the footer version badge and closes on Escape', () => {
    render(<App />);

    const versionButton = screen.getByRole('button', {
      name: new RegExp(`Version v${APP_VERSION} — View version history`, 'i'),
    });
    fireEvent.click(versionButton);

    const dialog = screen.getByRole('dialog', { name: /Version History/i });
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveTextContent('Current');
    expect(dialog).toHaveTextContent('Active-Play Update Checks & Manual Update Check');
    expect(dialog).toHaveTextContent('v0.7.0');
    expect(dialog).toHaveTextContent('v0.1.0');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: /Version History/i })).not.toBeInTheDocument();
  });

  it('supports manual Check for Updates inside the Version History modal', async () => {
    let remoteVersion = APP_VERSION;
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => ({
      ok: true,
      json: async () => ({ version: remoteVersion }),
    }) as Response);

    render(<App />);
    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1));

    fireEvent.click(
      screen.getByRole('button', {
        name: new RegExp(`Version v${APP_VERSION} — View version history`, 'i'),
      })
    );

    const checkBtn = screen.getByRole('button', { name: /Check for Updates/i });
    fireEvent.click(checkBtn);
    await screen.findByText(/You're up to date/i);
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    // Immediate second manual check bypasses throttle (force: true) and detects newer release
    remoteVersion = '9.9.9';
    fireEvent.click(screen.getByRole('button', { name: /Check for Updates/i }));
    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: /Version History/i })).toHaveTextContent(
        /New version v9\.9\.9 is available!/i
      );
    });
    expect(screen.getAllByRole('link', { name: /Refresh to update/i }).length).toBeGreaterThanOrEqual(1);
    expect(fetchSpy).toHaveBeenCalledTimes(3);
  });

  it('checks for updates during continuous single-tab play every 60 seconds', async () => {
    let now = 1_000_000;
    vi.spyOn(Date, 'now').mockImplementation(() => now);

    let remoteVersion = APP_VERSION;
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => ({
      ok: true,
      json: async () => ({ version: remoteVersion }),
    }) as Response);

    render(<App />);
    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1));

    // Interaction at +30s is within the 60s active-play interval -> no re-fetch
    now += 30_000;
    fireEvent.pointerDown(window);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Interaction after 60s (+61s total) triggers an active-play check and reveals banner
    now += 31_000;
    remoteVersion = '9.9.9';
    fireEvent.pointerDown(window);

    await screen.findByRole('link', { name: /Refresh to update/i });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('persists the active training section across page refreshes and falls back safely on invalid values', () => {
    render(<App />);

    // Navigate to Speed Drill and simulate a browser refresh (unmount without clearing localStorage)
    fireEvent.click(screen.getByRole('button', { name: /Speed Drill/i }));
    expect(screen.getByText(/Speed Counting & Deck Countdown/i)).toBeInTheDocument();
    expect(window.localStorage.getItem(ACTIVE_TAB_STORAGE_KEY)).toBe('speed');

    cleanup();
    render(<App />);
    expect(screen.getByText(/Speed Counting & Deck Countdown/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Speed Drill/i })).toHaveClass('is-active');

    // Switch via Alt+5 to Blackjack Table and simulate another refresh
    fireEvent.keyDown(window, { key: '5', code: 'Digit5', altKey: true });
    expect(screen.getByText(/Live Count HUD/i)).toBeInTheDocument();

    cleanup();
    render(<App />);
    expect(screen.getByText(/Live Count HUD/i)).toBeInTheDocument();

    // Corrupt/unknown storage key falls back safely to Academy
    cleanup();
    window.localStorage.setItem(ACTIVE_TAB_STORAGE_KEY, 'unknown-tab');
    render(<App />);
    expect(screen.getByText(/Hi-Lo Counting Academy & Reference/i)).toBeInTheDocument();
  });

  it('builds cache-busted cross-version reload URLs and restores/cleans _tab query parameters', () => {
    expect(buildUpdateReloadUrl('https://stevenhollett.github.io/blackjack_cc/', '0.9.2', 'table')).toBe(
      'https://stevenhollett.github.io/blackjack_cc/?_v=0.9.2&_tab=table'
    );

    window.localStorage.clear();
    window.history.replaceState(null, '', '/?_v=0.9.1&_tab=truecount');

    render(<App />);

    expect(screen.getByText(/True Count & Discard Tray/i)).toBeInTheDocument();
    expect(window.localStorage.getItem(ACTIVE_TAB_STORAGE_KEY)).toBe('truecount');
    expect(window.location.search).toBe('');
  });
});
