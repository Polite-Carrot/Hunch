import { plugins } from './native.ts';

const KEY = 'hunch:haptics';
let enabled = (() => {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
})();
export const hapticsOn = () => enabled;
export function setHaptics(on: boolean) {
  enabled = on;
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    /* private mode */
  }
}
/** Whether this device can vibrate at all (native app, or a browser with navigator.vibrate: not iOS Safari). */
export const canVibrate = () => !!plugins().Haptics || typeof navigator.vibrate === 'function';

const vibrate = (ms: number | number[]) => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* unsupported */
  }
};

/** Light selection tick — the stake slider. */
export function tick() {
  if (!enabled) return;
  const h = plugins().Haptics;
  if (h) h.selectionChanged().catch(() => {});
  else vibrate(4);
}

export function impact() {
  if (!enabled) return;
  const h = plugins().Haptics;
  if (h) h.impact({ style: 'MEDIUM' }).catch(() => {});
  else vibrate(12);
}

export function notify(type: 'SUCCESS' | 'ERROR') {
  if (!enabled) return;
  const h = plugins().Haptics;
  if (h) h.notification({ type }).catch(() => {});
  else vibrate(type === 'SUCCESS' ? [10, 40, 10] : [30, 30, 30]);
}
