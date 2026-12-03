import { plugins } from './native.ts';

export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed';

/** Native share sheet on mobile (and in the Capacitor app), clipboard everywhere else. */
export async function shareResult(text: string): Promise<ShareOutcome> {
  const native = plugins().Share;
  if (native) {
    try {
      await native.share({ text });
      return 'shared';
    } catch {
      return 'cancelled';
    }
  }
  const mobile = matchMedia('(pointer: coarse)').matches;
  if (mobile && navigator.share) {
    try {
      await navigator.share({ text });
      return 'shared';
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return 'cancelled';
      // fall through to clipboard
    }
  }
  return (await copy(text)) ? 'copied' : 'failed';
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Legacy fallback (older WebViews, insecure contexts).
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}
