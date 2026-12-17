import { render } from 'preact';
import { App } from './app.tsx';
import './styles.css';
import { mountFallingChips } from './components/fallingChips.ts';
import { watchSystemTheme } from './services/theme.ts';

// Swap the static, crawlable page (index.html #seo) for the app.
document.getElementById('seo')?.remove();
watchSystemTheme();
render(<App />, document.getElementById('app')!);

// Ambient falling chips, added after first paint so they never delay it.
(globalThis.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 200)))(() => mountFallingChips());

// The native (Capacitor) shell ships the app shell on-device, so no service worker there.
const native = (globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();
if (import.meta.env.PROD && !native && 'serviceWorker' in navigator) {
  addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {}));
}
