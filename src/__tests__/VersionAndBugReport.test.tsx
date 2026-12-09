import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import versionManifest from '../../public/version.json';
import { App } from '../App';
import * as versionModule from '../version';
import { APP_VERSION, BUG_REPORT_URL, isNewerVersion } from '../version';

describe('Version check & Report Bug link', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('keeps public/version.json in sync with APP_VERSION and compares semver strictly', () => {
    expect(versionManifest.version).toBe(APP_VERSION);
    expect(APP_VERSION).toBe('0.5.0');

    expect(isNewerVersion('0.5.1', '0.5.0')).toBe(true);
    expect(isNewerVersion('0.10.0', '0.9.0')).toBe(true);
    expect(isNewerVersion('v1.0.0', '0.5.0')).toBe(true);

    expect(isNewerVersion('0.5.0', '0.5.0')).toBe(false);
    expect(isNewerVersion('0.4.9', '0.5.0')).toBe(false);
    expect(isNewerVersion('invalid', '0.5.0')).toBe(false);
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

    const refreshLink = await screen.findByRole('link', { name: /Refresh to update/i });
    expect(screen.getByRole('status')).toHaveTextContent(/New version v9\.9\.9 is available/i);

    fireEvent.click(refreshLink);
    expect(reloadSpy).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Dismiss update notification/i }));
    expect(screen.queryByRole('link', { name: /Refresh to update/i })).not.toBeInTheDocument();
  });
});
