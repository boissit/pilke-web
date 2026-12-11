/**
 * Renders the share card, `public/og/pilke-<lang>.png`, the image a link to the
 * site unfurls with (`og:image`, `twitter:image`).
 *
 *   npm run og
 *
 * `card.html` is the drawing. This fills it with the wordmark, the sparkle, the
 * hero's photograph and the hero's headline as `etusivu.yaml` has it, photographs it
 * in Chromium at 1200 × 630 and writes a palette PNG through sharp, which keeps the
 * file well under the ~300 KB a chat app will still fetch. The headline is read from
 * the copy rather than typed here, so the card says what the front page says.
 *
 * Chromium is the one Playwright keeps in its cache (`npx playwright-core install
 * chromium` once), or whatever `CHROME` points at.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { chromium } from 'playwright-core';
import sharp from 'sharp';
import { parse } from 'yaml';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const at = (...path) => join(root, ...path);

/** The sparkle's path and box, read out of the module every other sparkle is drawn from. */
function sparkle() {
  const source = readFileSync(at('src/components/sparkleArtwork.ts'), 'utf8');
  const path = source.match(/SPARKLE_PATH =\s*'([^']+)'/)?.[1];
  const box = source.match(/SPARKLE_BOX = \{ x: ([\d.]+), y: ([\d.]+), width: ([\d.]+), height: ([\d.]+) \}/);
  if (!path || !box) throw new Error('render: no SPARKLE_PATH or SPARKLE_BOX in sparkleArtwork.ts.');
  return { path, viewBox: box.slice(1).join(' ') };
}

function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const cache = join(homedir(), 'Library/Caches/ms-playwright');
  const builds = existsSync(cache) ? readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse() : [];
  for (const build of builds) {
    const app = join(cache, build, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
    if (existsSync(app)) return app;
  }
  return undefined; // Playwright's own lookup, on a machine where it installed one.
}

const copy = parse(readFileSync(at('src/content/copy/etusivu.yaml'), 'utf8'));
const wordmark = readFileSync(at('src/assets/brand/pilke-wordmark.svg'), 'utf8').replace(/<title>[\s\S]*?<\/title>/, '');
const template = readFileSync(at('scripts/og/card.html'), 'utf8');
const { path: sparklePath, viewBox: sparkleViewBox } = sparkle();

mkdirSync(at('public/og'), { recursive: true });

const browser = await chromium.launch({ executablePath: findChrome() });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });

for (const lang of ['fi', 'en']) {
  // The soft hyphen is a break for a phone-width column; the card has room for the word.
  const headline = copy['hero.title'][lang].replace(/­/g, '');
  const fill = {
    lang,
    fonts: pathToFileURL(at('public/fonts')).href,
    hero: pathToFileURL(at(`src/assets/photos/hero-cutout-${lang}.png`)).href,
    // Inline, because a mask image is fetched with CORS and a file: URL fails it.
    phoneMask: `data:image/png;base64,${readFileSync(at('src/assets/photos/hero-cutout-phone.png')).toString('base64')}`,
    wordmark,
    headline,
    sparklePath,
    sparkleViewBox,
  };
  const html = template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!(key in fill)) throw new Error(`render: card.html asks for {{${key}}}, which nothing fills.`);
    return fill[key];
  });

  const file = at('scripts/og', `.card-${lang}.html`);
  writeFileSync(file, html);
  await page.goto(pathToFileURL(file).href);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => [...document.images].every((img) => img.complete && img.naturalWidth > 0));

  const shot = await page.screenshot({ type: 'png' });
  const out = at('public/og', `pilke-${lang}.png`);
  const info = await sharp(shot).png({ palette: true, quality: 90, effort: 10 }).toFile(out);
  rmSync(file);
  console.log(`${out.replace(`${root}/`, '')}: ${info.width}×${info.height}, ${Math.round(info.size / 1024)} KB`);
}

await browser.close();
