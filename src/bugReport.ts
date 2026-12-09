import { APP_VERSION, BUG_REPORT_URL } from './version';

export const NEW_BUG_ISSUE_URL = `${BUG_REPORT_URL}/new`;

export interface BugScreenshotAttachment {
  blob: Blob;
  previewUrl: string;
  filename: string;
  source: 'captured' | 'uploaded';
}

export function collectSameOriginCss(): string {
  if (typeof document === 'undefined') return '';
  const chunks: string[] = [];

  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const rules = sheet.cssRules;
      if (!rules) continue;
      for (const rule of Array.from(rules)) {
        chunks.push(rule.cssText);
      }
    } catch {
      // Cross-origin stylesheets (e.g., Google Fonts) cannot be read; skip safely.
    }
  }

  return chunks.join('\n');
}

export function syncFormValuesToClone(original: Element, clone: Element): void {
  const origInputs = original.querySelectorAll('input');
  const cloneInputs = clone.querySelectorAll('input');
  origInputs.forEach((origInput, idx) => {
    const cloneInput = cloneInputs[idx];
    if (!cloneInput) return;
    if (origInput.type === 'checkbox' || origInput.type === 'radio') {
      if (origInput.checked) {
        cloneInput.setAttribute('checked', 'checked');
      } else {
        cloneInput.removeAttribute('checked');
      }
    } else {
      cloneInput.setAttribute('value', origInput.value);
    }
  });

  const origTextareas = original.querySelectorAll('textarea');
  const cloneTextareas = clone.querySelectorAll('textarea');
  origTextareas.forEach((origArea, idx) => {
    const cloneArea = cloneTextareas[idx];
    if (!cloneArea) return;
    cloneArea.textContent = origArea.value;
  });

  const origSelects = original.querySelectorAll('select');
  const cloneSelects = clone.querySelectorAll('select');
  origSelects.forEach((origSelect, idx) => {
    const cloneSelect = cloneSelects[idx];
    if (!cloneSelect) return;
    Array.from(cloneSelect.options).forEach((opt, optIdx) => {
      if (optIdx === origSelect.selectedIndex) {
        opt.setAttribute('selected', 'selected');
      } else {
        opt.removeAttribute('selected');
      }
    });
  });
}

function loadSvgImage(svgMarkup: string, timeoutMs = 1500): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;

    const finish = (result: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(result);
    };

    const timer = window.setTimeout(() => finish(null), timeoutMs);
    img.onload = () => finish(img);
    img.onerror = () => finish(null);
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
  });
}

/**
 * Captures an HTMLElement snapshot into a PNG Blob using same-origin CSS + SVG foreignObject.
 * Returns null cleanly when unsupported (e.g., jsdom or tainted canvas).
 */
export async function captureElementScreenshot(
  targetEl: HTMLElement | null,
  filename = `countedge-bug-v${APP_VERSION}.png`
): Promise<BugScreenshotAttachment | null> {
  if (
    !targetEl ||
    typeof document === 'undefined' ||
    typeof window === 'undefined' ||
    typeof XMLSerializer === 'undefined' ||
    /jsdom/i.test(navigator.userAgent)
  ) {
    return null;
  }

  try {
    const rect = targetEl.getBoundingClientRect();
    const width = Math.max(320, Math.ceil(targetEl.scrollWidth || rect.width));
    const height = Math.max(240, Math.ceil(targetEl.scrollHeight || rect.height));
    const scale = Math.min(window.devicePixelRatio || 1, 2, 4096 / width, 4096 / height);

    const clone = targetEl.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('[data-bug-capture-ignore="true"]').forEach((node) => node.remove());
    syncFormValuesToClone(targetEl, clone);

    const bodyBg = getComputedStyle(document.body).backgroundColor || '#08100c';
    const css = collectSameOriginCss();
    const serializedNode = new XMLSerializer().serializeToString(clone);

    const svgMarkup = [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">`,
      `<foreignObject width="100%" height="100%">`,
      `<div xmlns="http://www.w3.org/1999/xhtml" style="background:${bodyBg};color:#f2f7f4;min-height:${height}px;width:${width}px;">`,
      `<style>${css}</style>`,
      serializedNode,
      `</div>`,
      `</foreignObject>`,
      `</svg>`,
    ].join('');

    const img = await loadSvgImage(svgMarkup);
    if (!img) return null;

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.scale(scale, scale);
    ctx.fillStyle = bodyBg;
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((result) => resolve(result), 'image/png');
    });
    if (!blob) return null;

    return {
      blob,
      previewUrl: URL.createObjectURL(blob),
      filename,
      source: 'captured',
    };
  } catch {
    return null;
  }
}

export function fileToScreenshotAttachment(file: File): BugScreenshotAttachment {
  const previewUrl =
    typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
      ? URL.createObjectURL(file)
      : '';
  return {
    blob: file,
    previewUrl,
    filename: file.name || `countedge-bug-v${APP_VERSION}.png`,
    source: 'uploaded',
  };
}

export function revokeScreenshotAttachment(attachment: BugScreenshotAttachment | null): void {
  if (!attachment || typeof URL === 'undefined' || typeof URL.revokeObjectURL !== 'function') {
    return;
  }
  if (attachment.previewUrl.startsWith('blob:')) {
    URL.revokeObjectURL(attachment.previewUrl);
  }
}

export async function copyScreenshotToClipboard(blob: Blob): Promise<boolean> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard ||
    typeof navigator.clipboard.write !== 'function' ||
    typeof ClipboardItem === 'undefined'
  ) {
    return false;
  }

  try {
    const mimeType = blob.type || 'image/png';
    await navigator.clipboard.write([new ClipboardItem({ [mimeType]: blob })]);
    return true;
  } catch {
    return false;
  }
}

export function downloadScreenshot(attachment: BugScreenshotAttachment): void {
  if (typeof document === 'undefined') return;
  const link = document.createElement('a');
  link.href = attachment.previewUrl;
  link.download = attachment.filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function buildGitHubBugIssueUrl(params: {
  title?: string;
  description?: string;
  activeTabLabel: string;
  includeScreenshot: boolean;
}): string {
  const title = (params.title ?? '').trim() || `Bug Report (v${APP_VERSION})`;
  const details = (params.description ?? '').trim() || '_Describe what happened or what you expected._';
  const viewport =
    typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'unknown';

  const sections = ['## What happened?', details];
  if (params.includeScreenshot) {
    sections.push(
      '',
      '## Screenshot',
      '<!-- Paste your copied screenshot right below (Ctrl+V / Cmd+V or long-press -> Paste), or drag/attach the downloaded PNG: -->'
    );
  }
  sections.push(
    '',
    '## Environment',
    `- **App Version**: v${APP_VERSION}`,
    `- **Active View**: ${params.activeTabLabel}`,
    `- **Viewport**: ${viewport}`
  );

  const query = new URLSearchParams({
    title,
    body: sections.join('\n'),
  });
  return `${NEW_BUG_ISSUE_URL}?${query.toString()}`;
}
