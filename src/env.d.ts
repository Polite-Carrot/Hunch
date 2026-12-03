interface ImportMetaEnv {
  /** Base URL for daily puzzle JSON. Defaults to same-origin /puzzles/. */
  readonly VITE_PUZZLE_BASE?: string;
  /** Public URL of the site (share link, canonical URL, social tags). */
  readonly VITE_SITE_URL?: string;
}
