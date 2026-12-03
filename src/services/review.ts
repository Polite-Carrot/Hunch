import { plugins } from './native.ts';
import { kv } from '../data/storage.ts';

/**
 * The OS store-review sheet (iOS SKStoreReviewController / Android In-App Review),
 * native app only. Asked at a happy moment: a winning finish, after a few games,
 * at most three times and no more than once every 60 days. The OS applies its own
 * cap on top (iOS shows it at most three times a year) and may show nothing at all.
 * There is no "do you like us?" pre-question: both stores forbid filtering who gets asked.
 */
const KEY = 'reviewAsks';
const MIN_GAMES = 3;
const MAX_ASKS = 3;
const GAP_MS = 60 * 86_400_000;

export async function maybeAskForReview(gamesPlayed: number, won: boolean): Promise<void> {
  const r = plugins().InAppReview;
  if (!r || !won || gamesPlayed < MIN_GAMES) return;
  const asks = (await kv.get<number[]>(KEY)) ?? [];
  if (asks.length >= MAX_ASKS || Date.now() - (asks.at(-1) ?? 0) < GAP_MS) return;
  await kv.set(KEY, [...asks, Date.now()]);
  await r.requestReview().catch(() => {});
}
