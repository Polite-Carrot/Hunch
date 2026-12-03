import { plugins } from './native.ts';

const vibrate = (ms: number | number[]) => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* unsupported */
  }
};

/** Light selection tick — the stake slider. */
export function tick() {
  const h = plugins().Haptics;
  if (h) h.selectionChanged().catch(() => {});
  else vibrate(4);
}

export function impact() {
  const h = plugins().Haptics;
  if (h) h.impact({ style: 'MEDIUM' }).catch(() => {});
  else vibrate(12);
}

export function notify(type: 'SUCCESS' | 'ERROR') {
  const h = plugins().Haptics;
  if (h) h.notification({ type }).catch(() => {});
  else vibrate(type === 'SUCCESS' ? [10, 40, 10] : [30, 30, 30]);
}
