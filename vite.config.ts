import { defineConfig, loadEnv, type Plugin } from 'vite';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { allDays, answerPages, publishedDays, sharePages } from './build/answers.ts';

/**
 * Generates /sw.js at build time from sw/sw.js, injecting the precache list
 * (every emitted asset + static public files except puzzles) and a content
 * hash as the cache version. No Workbox: the whole worker is ~1.5KB.
 */
function serviceWorker(): Plugin {
  let base = '/';
  return {
    name: 'hunch-sw',
    apply: 'build',
    configResolved(c) {
      base = c.base;
    },
    generateBundle(_opts, bundle) {
      const hash = createHash('sha256');
      const urls = new Set<string>([base]);
      for (const [file, chunk] of Object.entries(bundle)) {
        if (file.endsWith('.map') || file.startsWith('puzzles/') || file.startsWith('answers/') || file.startsWith('d/') || file === 'robots.txt' || file === 'sitemap.xml') continue;
        urls.add(base + file);
        hash.update(chunk.type === 'chunk' ? chunk.code : chunk.source);
      }
      const walk = (dir: string): string[] =>
        readdirSync(dir).flatMap((f) => {
          const p = join(dir, f);
          return statSync(p).isDirectory() ? walk(p) : [p];
        });
      for (const p of walk('public')) {
        const rel = relative('public', p).replaceAll('\\', '/');
        if (rel.startsWith('puzzles/')) continue; // runtime-cached per month
        if (rel === 'og.jpg' || rel.startsWith('og/') || rel === 'CNAME') continue; // link-preview image / Pages config, not app files
        urls.add(base + rel);
        hash.update(readFileSync(p));
      }
      const template = readFileSync('sw/sw.js', 'utf8');
      hash.update(template);
      const version = hash.digest('hex').slice(0, 10);
      const source = template
        .replace('__VERSION__', version)
        .replace('__BASE__', JSON.stringify(base))
        .replace('__PRECACHE__', JSON.stringify([...urls].sort()));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

/**
 * Monthly puzzle packs: bundles public/puzzles/YYYY-MM-DD.json into one
 * puzzles/YYYY-MM.json per month, so a client downloads a month in one request
 * and has every day of it offline. Day files are kept as a fallback.
 */
function puzzlePacks(): Plugin {
  const build = () => {
    const months = new Map<string, unknown[]>();
    for (const f of readdirSync('public/puzzles').filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort()) {
      const month = f.slice(0, 7);
      if (!months.has(month)) months.set(month, []);
      months.get(month)!.push(JSON.parse(readFileSync(join('public/puzzles', f), 'utf8')));
    }
    return new Map([...months].map(([month, puzzles]) => [month, JSON.stringify({ month, puzzles })]));
  };
  return {
    name: 'hunch-puzzle-packs',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const m = req.url?.match(/\/puzzles\/(\d{4}-\d{2})\.json(\?|$)/);
        if (!m) return next();
        const pack = build().get(m[1]);
        res.statusCode = pack ? 200 : 404;
        res.setHeader('content-type', 'application/json');
        res.end(pack ?? '{}');
      });
    },
    generateBundle() {
      for (const [month, source] of build()) this.emitFile({ type: 'asset', fileName: `puzzles/${month}.json`, source });
    },
  };
}

/** robots.txt, sitemap.xml and the static answer pages for past days (build/answers.ts). */
function seoFiles(siteUrl: string): Plugin {
  let base = '/';
  return {
    name: 'hunch-seo-files',
    apply: 'build',
    configResolved(c) {
      base = c.base;
    },
    generateBundle() {
      const days = publishedDays();
      for (const [fileName, source] of answerPages(days, base, siteUrl)) this.emitFile({ type: 'asset', fileName, source });
      for (const [fileName, source] of sharePages(allDays(), base, siteUrl)) this.emitFile({ type: 'asset', fileName, source });
      if (!siteUrl) return this.warn('VITE_SITE_URL not set: skipping robots.txt / sitemap.xml');
      const today = new Date().toISOString().slice(0, 10);
      const url = (loc: string, lastmod: string, freq: string, pri: string) =>
        `  <url><loc>${siteUrl}${loc}</loc><lastmod>${lastmod}</lastmod><changefreq>${freq}</changefreq><priority>${pri}</priority></url>\n`;
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}sitemap.xml\n` });
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source:
          `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
          url('', today, 'daily', '1.0') +
          url('answers/today/', today, 'daily', '0.9') +
          url('answers/', today, 'daily', '0.8') +
          days.map((d) => url(`answers/${d.date}/`, d.date, 'yearly', '0.6')).join('') +
          `</urlset>\n`,
      });
    },
  };
}

/** Inlines the (small) stylesheet into index.html: one fewer render-blocking round trip. */
function inlineCss(): Plugin {
  return {
    name: 'hunch-inline-css',
    apply: 'build',
    enforce: 'post',
    generateBundle(_opts, bundle) {
      const html = bundle['index.html'];
      if (!html || html.type !== 'asset') return;
      let source = String(html.source);
      for (const [file, asset] of Object.entries(bundle)) {
        if (!file.endsWith('.css') || asset.type !== 'asset') continue;
        const tag = new RegExp(`<link rel="stylesheet"[^>]*href="[^"]*/${file.replace(/[.]/g, '\\.')}"[^>]*>`);
        if (!tag.test(source)) continue;
        source = source.replace(tag, () => `<style>${asset.source}</style>`);
        delete bundle[file];
      }
      html.source = source;
    },
  };
}

export default defineConfig(({ mode }) => ({
  // Sub-path hosting (e.g. GitHub Pages project sites serve from /<repo>/). Must end in '/'.
  base: process.env.BASE_PATH || '/',
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  build: {
    target: 'es2020',
    cssMinify: true,
    modulePreload: { polyfill: false },
    reportCompressedSize: false,
  },
  plugins: [puzzlePacks(), seoFiles(loadEnv(mode, process.cwd()).VITE_SITE_URL ?? ''), inlineCss(), { ...serviceWorker(), enforce: 'post' }],
}));
