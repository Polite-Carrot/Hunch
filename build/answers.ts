/**
 * Static, crawlable answer pages for past daily puzzles: /answers/ and /answers/YYYY-MM-DD/.
 *
 * A day is only published once it is over everywhere on Earth (midnight UTC-12,
 * i.e. 36 hours after the day starts in UTC), so a page never spoils a puzzle
 * someone can still play. The Pages workflow rebuilds nightly to publish the
 * newest day. ANSWERS_NOW=YYYY-MM-DD overrides "now" for testing.
 */
import { readdirSync, readFileSync } from 'node:fs';

interface Q {
  question: string;
  options: string[];
  correctIndex: number;
  odds: number;
  category: string;
  funFact: string;
}
export interface Day {
  date: string;
  number: number;
  questions: Q[];
}

const ODDS = ['', 'Evens', '2/1', '3/1'];
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const longDate = (d: string) =>
  new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export function publishedDays(dir = 'public/puzzles'): Day[] {
  const now = process.env.ANSWERS_NOW ? Date.parse(process.env.ANSWERS_NOW + 'T23:59:59Z') : Date.now();
  return readdirSync(dir)
    .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
    .sort()
    .map((f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) as Day)
    .filter((d) => Date.parse(d.date + 'T00:00:00Z') + 36 * 3600e3 <= now);
}

const CSS = `
:root{--bg:#0b0c14;--surface:#151722;--line:#262a3a;--text:#f2f3f7;--muted:#9aa0b4;--accent:#c4f542;--ok:#3ddc84;color-scheme:dark light}
@media (prefers-color-scheme:light){:root{--bg:#f3f2ec;--surface:#fff;--line:#e2e0d6;--text:#101118;--muted:#5d6070;--accent:#4f7a00;--ok:#16883f}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:16px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{max-width:680px;margin:0 auto;padding:20px 20px 48px}a{color:inherit}
.top{display:flex;justify-content:space-between;align-items:center;margin-bottom:28px}.brand{font-weight:900;font-size:20px;text-decoration:none;letter-spacing:-.02em}
.eyebrow{color:var(--accent);font-weight:800;font-size:13px;letter-spacing:.08em;text-transform:uppercase;margin:0}
h1{font-size:clamp(32px,8vw,46px);line-height:1;letter-spacing:-.04em;margin:8px 0 12px}h2{font-size:18px;margin:0 0 10px;line-height:1.35}
.lede{color:var(--muted);margin:0 0 24px}.cta{display:inline-block;background:var(--accent);color:#0b0c14;font-weight:800;padding:12px 22px;border-radius:99px;text-decoration:none}
@media (prefers-color-scheme:light){.cta{background:#101118;color:#fff}}
ol.qs{list-style:none;padding:0;margin:28px 0;display:grid;gap:14px;counter-reset:q}
.qs>li{background:var(--surface);border:1px solid var(--line);border-radius:20px;padding:18px 20px;counter-increment:q}
.meta{color:var(--muted);font-size:13px;font-weight:700;margin-bottom:6px}.meta:before{content:"Q" counter(q) " · "}
ul.opts{list-style:none;padding:0;margin:0 0 10px;display:grid;grid-template-columns:1fr 1fr;gap:6px}
.opts li{border:1px solid var(--line);border-radius:12px;padding:8px 12px;font-size:15px;color:var(--muted)}
.opts li.ok{border-color:var(--ok);color:var(--text);font-weight:700}.opts li.ok:after{content:" ✓";color:var(--ok)}
.fact{margin:0;color:var(--muted);font-size:15px}.nav{display:flex;justify-content:space-between;gap:12px;margin:28px 0}
.days{list-style:none;padding:0;display:grid;gap:8px}.days a{display:flex;justify-content:space-between;background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:12px 16px;text-decoration:none}
.days span{color:var(--muted)}footer{color:var(--muted);font-size:14px;margin-top:32px}
`;

function page(o: { title: string; description: string; canonical: string; base: string; body: string; jsonLd: object }) {
  return `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(o.title)}</title>
<meta name="description" content="${esc(o.description)}">
${o.canonical ? `<link rel="canonical" href="${o.canonical}">` : ''}
<meta property="og:type" content="article"><meta property="og:title" content="${esc(o.title)}"><meta property="og:description" content="${esc(o.description)}">
${o.canonical ? `<meta property="og:url" content="${o.canonical}">` : ''}
<link rel="icon" href="${o.base}favicon.ico" sizes="48x48"><link rel="icon" href="${o.base}icons/icon.svg" type="image/svg+xml"><link rel="icon" href="${o.base}icons/favicon-96.png" type="image/png" sizes="96x96">
<script type="application/ld+json">${JSON.stringify(o.jsonLd).replace(/</g, '\\u003c')}</script>
<style>${CSS.trim()}</style>
</head>
<body><main>
<div class="top"><a class="brand" href="${o.base}">● hunch</a><a class="cta" href="${o.base}">Play today’s Hunch</a></div>
${o.body}
<footer>Hunch is a free daily trivia game: eight questions, 100 chips, and you stake on how sure you are. <a href="${o.base}">Play today’s puzzle</a> · <a href="${o.base}answers/">All past answers</a></footer>
</main></body>
</html>
`;
}

export function answerPages(days: Day[], base: string, site: string): Map<string, string> {
  const out = new Map<string, string>();
  const url = (path: string) => (site ? site + path : '');
  days.forEach((d, i) => {
    const title = `Hunch #${d.number} answers – ${longDate(d.date)}`;
    const prev = days[i - 1];
    const next = days[i + 1];
    const qs = d.questions
      .map(
        (q) => `<li><div class="meta">${esc(q.category)} · pays ${ODDS[q.odds]}</div><h2>${esc(q.question)}</h2>
<ul class="opts">${q.options.map((o, k) => `<li${k === q.correctIndex ? ' class="ok"' : ''}>${esc(o)}</li>`).join('')}</ul>
<p class="fact"><b>Answer: ${esc(q.options[q.correctIndex])}.</b> ${esc(q.funFact)}</p></li>`,
      )
      .join('\n');
    const body = `<p class="eyebrow">${esc(longDate(d.date))}</p>
<h1>Hunch #${d.number} answers</h1>
<p class="lede">All ${d.questions.length} questions and answers from the Hunch daily trivia quiz on ${esc(longDate(d.date))}, with the odds each one paid.</p>
<ol class="qs">${qs}</ol>
<nav class="nav">${prev ? `<a href="${base}answers/${prev.date}/">← #${prev.number}</a>` : '<span></span>'}<a href="${base}answers/">All days</a>${next ? `<a href="${base}answers/${next.date}/">#${next.number} →</a>` : '<span></span>'}</nav>
<p><a class="cta" href="${base}">Think you can beat today’s? Play Hunch →</a></p>`;
    out.set(
      `answers/${d.date}/index.html`,
      page({
        title,
        description: `Answers to Hunch #${d.number} (${longDate(d.date)}): ${d.questions
          .slice(0, 3)
          .map((q) => q.question)
          .join(' ')} …and more.`.slice(0, 300),
        canonical: url(`answers/${d.date}/`),
        base,
        body,
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'Quiz',
          name: title,
          about: 'General knowledge trivia',
          educationalLevel: 'General',
          datePublished: d.date,
          isPartOf: { '@type': 'WebApplication', name: 'Hunch', url: url('') || undefined },
          hasPart: d.questions.map((q) => ({
            '@type': 'Question',
            name: q.question,
            eduQuestionType: 'Multiple choice',
            acceptedAnswer: { '@type': 'Answer', text: q.options[q.correctIndex] },
            suggestedAnswer: q.options.filter((_, k) => k !== q.correctIndex).map((t) => ({ '@type': 'Answer', text: t })),
          })),
        },
      }),
    );
  });
  const list = [...days]
    .reverse()
    .map((d) => `<li><a href="${base}answers/${d.date}/"><b>Hunch #${d.number}</b><span>${esc(longDate(d.date))}</span></a></li>`)
    .join('\n');
  out.set(
    'answers/index.html',
    page({
      title: 'Hunch answers – every past daily trivia quiz',
      description: 'Questions and answers from every past Hunch daily trivia quiz. Eight general knowledge questions a day, with fun facts.',
      canonical: url('answers/'),
      base,
      body: `<p class="eyebrow">Archive</p><h1>Past Hunch answers</h1>
<p class="lede">Every past puzzle with its questions, answers and fun facts. Today’s answers appear once the day is over everywhere, so there are no spoilers.</p>
<ul class="days">${list || '<li>The first answers appear the day after launch.</li>'}</ul>`,
      jsonLd: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Past Hunch answers', url: url('answers/') || undefined },
    }),
  );
  return out;
}
