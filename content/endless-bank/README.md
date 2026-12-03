# Question bank (from Endless Puzzle)

`questions.js` and `bank.js` are copied unchanged from
[Polite-Carrot/Endless-Puzzle](https://github.com/Polite-Carrot/Endless-Puzzle) (`js/`), commit `5d3788d`.
That's about 7,400 fact-checked questions in 8 categories and 4 difficulties, each with a "why" explanation.

They are **not shipped** to players. `npm run content` (`scripts/build-content.mjs`)
deals questions out of the bank into Hunch's JSON:

- `public/puzzles/levels/*.json` holds the level packs.
- `public/puzzles/YYYY-MM-DD.json` holds the daily puzzles, for days that don't have one yet.

Everything already dealt is kept as it is, and no question is used twice anywhere.
