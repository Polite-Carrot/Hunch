import { defineConfig, type Plugin } from 'vite';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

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
        if (file.endsWith('.map')) continue;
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
        if (rel.startsWith('puzzles/')) continue; // runtime-cached per day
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

export default defineConfig({
  // Sub-path hosting (e.g. GitHub Pages project sites serve from /<repo>/). Must end in '/'.
  base: process.env.BASE_PATH || '/',
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  build: {
    target: 'es2020',
    cssMinify: true,
    modulePreload: { polyfill: false },
    reportCompressedSize: false,
  },
  plugins: [inlineCss(), { ...serviceWorker(), enforce: 'post' }],
});
