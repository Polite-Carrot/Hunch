/**
 * Capacitor plugins are reached through the global bridge the native shell
 * injects (window.Capacitor.Plugins), so the web bundle carries zero
 * Capacitor code. On the web these are simply undefined.
 */
interface CapPlugins {
  Haptics?: {
    impact(o: { style: 'LIGHT' | 'MEDIUM' | 'HEAVY' }): Promise<void>;
    notification(o: { type: 'SUCCESS' | 'WARNING' | 'ERROR' }): Promise<void>;
    selectionChanged(): Promise<void>;
  };
  Share?: { share(o: { text: string; title?: string }): Promise<unknown> };
  /** @capacitor/local-notifications */
  LocalNotifications?: {
    checkPermissions(): Promise<{ display: PermissionState }>;
    requestPermissions(): Promise<{ display: PermissionState }>;
    schedule(o: {
      notifications: { id: number; title: string; body: string; schedule: { at: Date; allowWhileIdle?: boolean } }[];
    }): Promise<unknown>;
    cancel(o: { notifications: { id: number }[] }): Promise<void>;
  };
  /** @capacitor-community/in-app-review */
  InAppReview?: { requestReview(): Promise<void> };
}

type PermissionState = 'prompt' | 'prompt-with-rationale' | 'granted' | 'denied';

export function plugins(): CapPlugins {
  const cap = (globalThis as { Capacitor?: { isNativePlatform?: () => boolean; Plugins?: CapPlugins } }).Capacitor;
  return cap?.isNativePlatform?.() ? (cap.Plugins ?? {}) : {};
}
