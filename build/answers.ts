/**
 * Static, crawlable answer pages for past daily puzzles: /answers/ and /answers/YYYY-MM-DD/.
 *
 * A day is only published once it is over everywhere on Earth (midnight UTC-12,
 * i.e. 36 hours after the day starts in UTC), so a page never spoils a puzzle
 * someone can still play. The Pages workflow rebuilds nightly to publish the
 * newest day. ANSWERS_NOW=YYYY-MM-DD overrides "now" for testing.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';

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

/** Every daily puzzle on disk, published or not. */
export function allDays(dir = 'public/puzzles'): Day[] {
  return readdirSync(dir)
    .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
    .sort()
    .map((f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) as Day);
}

export function publishedDays(dir = 'public/puzzles'): Day[] {
  const now = process.env.ANSWERS_NOW ? Date.parse(process.env.ANSWERS_NOW + 'T23:59:59Z') : Date.now();
  return allDays(dir).filter((d) => Date.parse(d.date + 'T00:00:00Z') + 36 * 3600e3 <= now);
}

/** Link-preview image for a day (made by scripts/make-og.mjs), else the site-wide one. */
const ogImage = (date: string, site: string) => (site ? site + (existsSync(`public/og/${date}.jpg`) ? `og/${date}.jpg` : 'og.jpg') : '');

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
.days span{color:var(--muted)}
.lock{background:var(--surface);border:1px dashed var(--line);border-radius:20px;padding:20px;margin:0 0 28px}.lock p{margin:0 0 14px;color:var(--muted)}
.you{float:right;font-size:13px;font-weight:800}.you.ok{color:var(--ok)}.you.bad{color:#ff4d5e}
.top nav{display:flex;gap:16px;align-items:center}.top nav a.plain{color:var(--muted);font-weight:700;font-size:15px}footer{color:var(--muted);font-size:14px;margin-top:32px}
`;

function page(o: { title: string; description: string; canonical: string; base: string; body: string; jsonLd: object; image?: string; head?: string }) {
  return `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(o.title)}</title>
<meta name="description" content="${esc(o.description)}">
${o.canonical ? `<link rel="canonical" href="${o.canonical}">` : ''}
<meta property="og:type" content="article"><meta property="og:title" content="${esc(o.title)}"><meta property="og:description" content="${esc(o.description)}">
${o.canonical ? `<meta property="og:url" content="${o.canonical}">` : ''}
<meta property="og:site_name" content="Hunch">
${o.image ? `<meta property="og:image" content="${o.image}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${o.image}">` : ''}
${o.head ?? ''}
<link rel="icon" href="${o.base}favicon.ico" sizes="48x48"><link rel="icon" href="${o.base}icons/icon.svg" type="image/svg+xml"><link rel="icon" href="${o.base}icons/favicon-96.png" type="image/png" sizes="96x96">
<script type="application/ld+json">${JSON.stringify(o.jsonLd).replace(/</g, '\\u003c')}</script>
<style>${CSS.trim()}</style>
</head>
<body><main>
<div class="top"><a class="brand" href="${o.base}">● hunch</a><nav><a class="plain" href="${o.base}answers/today/">Today’s answers</a><a class="cta" href="${o.base}">Play</a></nav></div>
${o.body}
<footer>Hunch is a free daily trivia game: eight questions, 100 chips, and you stake on how sure you are. <a href="${o.base}">Play today’s puzzle</a> · <a href="${o.base}answers/today/">Today’s answers</a> · <a href="${o.base}answers/">All past answers</a></footer>
</main></body>
</html>
`;
}

const qList = (d: Day) =>
  d.questions
    .map(
      (q) => `<li><div class="meta">${esc(q.category)} · pays ${ODDS[q.odds]}</div><h2>${esc(q.question)}</h2>
<ul class="opts">${q.options.map((o, k) => `<li${k === q.correctIndex ? ' class="ok"' : ''}>${esc(o)}</li>`).join('')}</ul>
<p class="fact"><b>Answer: ${esc(q.options[q.correctIndex])}.</b> ${esc(q.funFact)}</p></li>`,
    )
    .join('\n');

const crumbs = (url: (p: string) => string, items: [string, string][]) => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: url(path) || undefined })),
});

export function answerPages(days: Day[], base: string, site: string): Map<string, string> {
  const out = new Map<string, string>();
  const url = (path: string) => (site ? site + path : '');
  days.forEach((d, i) => {
    const title = `Hunch #${d.number} answers – ${longDate(d.date)}`;
    const prev = days[i - 1];
    const next = days[i + 1];
    const qs = qList(d);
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
        image: ogImage(d.date, site),
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            crumbs(url, [['Hunch', ''], ['Answers', 'answers/'], [`Hunch #${d.number}`, `answers/${d.date}/`]]),
            quiz(d, title, url),
          ],
        },
      }),
    );
  });
  return finish(out, days, base, url);
}

function quiz(d: Day, title: string, url: (p: string) => string) {
  return {
          '@type': 'Quiz',
          name: title,
          url: url(`answers/${d.date}/`) || undefined,
          inLanguage: 'en-GB',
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
  };
}

function finish(out: Map<string, string>, days: Day[], base: string, url: (p: string) => string) {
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
      image: url('og.jpg'),
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          crumbs(url, [['Hunch', ''], ['Answers', 'answers/']]),
          { '@type': 'CollectionPage', name: 'Past Hunch answers', url: url('answers/') || undefined },
        ],
      },
    }),
  );
  out.set('answers/today/index.html', todayPage(days.at(-1), base, url));
  return out;
}

/**
 * /answers/today/: one stable URL for "hunch answers today". Crawlers see the
 * latest published day. A player who has finished today's puzzle on this
 * device gets today's answers too, read from their own history in
 * localStorage, so nothing is spoiled for anyone who hasn't played.
 */
function todayPage(latest: Day | undefined, base: string, url: (p: string) => string) {
  const script = `(function(){
var p=function(n){return String(n).padStart(2,'0')},d=new Date(),k=d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());
var h=[];try{h=JSON.parse(localStorage.getItem('hunch:history.v1'))||[]}catch(e){}
var r=h.filter(function(x){return x.date===k&&x.mode==='classic'})[0];if(!r)return;
var e=function(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')};
fetch(${JSON.stringify(base)}+'puzzles/'+k+'.json').then(function(x){return x.ok?x.json():null}).then(function(z){if(!z)return;
var o=['','Evens','2/1','3/1'];
document.getElementById('today').innerHTML='<p class="eyebrow">Today · you played this</p><h1>Hunch #'+z.number+' answers</h1><p class="lede">'+(r.bust?'You went bust on Q'+r.turns.length:'You finished on '+r.chips.toLocaleString('en-GB')+' chips')+'. Here is every answer with its fun fact. Only you can see this until the day is over.</p><ol class="qs">'+z.questions.map(function(q,i){var t=r.turns[i];
return '<li>'+(t?'<span class="you '+(t.correct?'ok':'bad')+'">'+(t.correct?'You got it ✓':'You missed it ✗')+'</span>':'')+'<div class="meta">'+e(q.category)+' · pays '+o[q.odds]+'</div><h2>'+e(q.question)+'</h2><ul class="opts">'+q.options.map(function(a,j){return '<li'+(j===q.correctIndex?' class="ok"':'')+'>'+e(a)+'</li>'}).join('')+'</ul><p class="fact"><b>Answer: '+e(q.options[q.correctIndex])+'.</b> '+e(q.funFact)+'</p></li>'}).join('')+'</ol>';
}).catch(function(){});})();`;
  const body = `<div id="today"><p class="eyebrow">Today</p><h1>Today’s Hunch answers</h1>
<div class="lock"><p>Finished today’s puzzle? Your answers and the fun facts behind them show up here on the device you played on. To keep it fair, everyone else sees them once the day is over everywhere.</p><a class="cta" href="${base}">Play today’s Hunch →</a></div></div>
${
  latest
    ? `<h2>Latest public answers: <a href="${base}answers/${latest.date}/">Hunch #${latest.number}</a></h2><p class="lede">${esc(longDate(latest.date))}</p><ol class="qs">${qList(latest)}</ol>`
    : ''
}
<p><a href="${base}answers/">All past answers →</a></p>
<script>${script}</script>`;
  return page({
    title: 'Hunch answers today – today’s daily trivia answers',
    description: latest
      ? `Today’s Hunch answers, plus the latest public quiz: Hunch #${latest.number} (${longDate(latest.date)}) with every question, answer and fun fact.`
      : 'Today’s Hunch daily trivia answers.',
    canonical: url('answers/today/'),
    base,
    body,
    image: url('og.jpg'),
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [crumbs(url, [['Hunch', ''], ['Answers', 'answers/'], ['Today', 'answers/today/']])].concat(
        latest ? [quiz(latest, `Hunch #${latest.number} answers – ${longDate(latest.date)}`, url) as never] : [],
      ),
    },
  });
}

/**
 * /d/<number>/: the link in a day's share text. It exists for its link
 * preview (that day's image) and sends people straight to the game.
 * Not indexed; contains no answers, so every day can be built ahead.
 */
export function sharePages(days: Day[], base: string, site: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const d of days) {
    const title = `Hunch #${d.number} – can you beat my score?`;
    const self = site ? `${site}d/${d.number}/` : '';
    out.set(
      `d/${d.number}/index.html`,
      `<!doctype html>
<html lang="en-GB"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="robots" content="noindex">
<meta name="description" content="${esc(longDate(d.date))}. Eight trivia questions, 100 chips: stake on how sure you are. Play the daily Hunch.">
<meta property="og:type" content="website"><meta property="og:site_name" content="Hunch">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(longDate(d.date))} · 8 questions · 100 chips. Bet on what you know.">
${self ? `<meta property="og:url" content="${self}">` : ''}
${site ? `<meta property="og:image" content="${ogImage(d.date, site)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">` : ''}
<meta name="twitter:card" content="summary_large_image">${site ? `<meta name="twitter:image" content="${ogImage(d.date, site)}">` : ''}
<link rel="icon" href="${base}favicon.ico" sizes="48x48">
<script>location.replace(${JSON.stringify(base)})</script>
<style>body{background:#0b0c14;color:#f3f4f8;font:18px system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0}a{color:#c4f542}</style>
</head><body><p><a href="${base}">Play Hunch #${d.number} →</a></p></body></html>
`,
    );
  }
  return out;
}
