import { render } from 'preact';
import { App } from './app.tsx';
import './styles.css';

// Swap the static, crawlable page (index.html #seo) for the app.
document.getElementById('seo')?.remove();
render(<App />, document.getElementById('app')!);

// The native (Capacitor) shell ships the app shell on-device, so no service worker there.
const native = (globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();
if (import.meta.env.PROD && !native && 'serviceWorker' in navigator) {
  addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {}));
}
