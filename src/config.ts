/** First puzzle day (local date). Hunch #1 is played on this day. */
export const LAUNCH_DATE = '2026-12-03';
/** Link at the end of the share text. Set VITE_SITE_URL (see .env); falls back to wherever the app is served. */
export const SITE_URL = import.meta.env.VITE_SITE_URL || `${location.origin}${import.meta.env.BASE_URL}`;
