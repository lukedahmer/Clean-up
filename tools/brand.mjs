// Regenerates the app icons and the home-screen name from config.js.
// Run after changing chapterName, letters or colors:  node tools/brand.mjs
// Needs Node 18+ and Playwright (npx playwright install chromium if it's missing).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sandbox = { window: {} };
vm.runInNewContext(readFileSync(join(root, 'config.js'), 'utf8'), sandbox);
const C = sandbox.window.CALENDAR_CONFIG;
const brand = C.brandColor || '#9b1b30';
const accent = C.accentColor || '#f2c14e';
const letters = (C.letters || '').trim();
const name = C.chapterName || 'Chapter Calendar';
const shortName = (C.appName || (letters ? letters + ' Calendar' : 'Calendar')).trim();
const title = C.tagline ? `${name} · ${C.tagline}` : name;

const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const rgb = h => { const n = parseInt(h.replace('#', ''), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const onBrand = lum(rgb(brand)) > 0.35 ? '#17131a' : '#ffffff';
const contrast = (a, b) => { const x = lum(rgb(a)), y = lum(rgb(b)); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
// The page's header strip uses the accent, or a deeper shade of the chapter color if the accent would blend into the page.
const deeper = '#' + rgb(brand).map(v => Math.round(v * 0.62).toString(16).padStart(2, '0')).join('');
const strip = contrast(accent, onBrand) >= 1.6 ? accent : deeper;

// The artwork sits inside the middle 80% so Android's round/squircle masks never cut it.
function svg() {
  const page = `
    <rect x="112" y="128" width="288" height="272" rx="40" fill="${onBrand}"/>
    <path d="M112 168a40 40 0 0 1 40-40h208a40 40 0 0 1 40 40v42H112z" fill="${strip}"/>
    <rect x="170" y="96" width="30" height="72" rx="15" fill="${onBrand}" stroke="${brand}" stroke-width="10"/>
    <rect x="312" y="96" width="30" height="72" rx="15" fill="${onBrand}" stroke="${brand}" stroke-width="10"/>`;
  const body = letters
    ? `<text x="256" y="326" text-anchor="middle" dominant-baseline="middle" font-family="Roboto Slab, DejaVu Serif, serif" font-weight="800"
         font-size="${letters.length > 2 ? 92 : 124}" fill="${brand}">${esc(letters)}</text>`
    : [0, 1, 2].flatMap(r => [0, 1, 2, 3].map(c =>
        `<rect x="${150 + c * 56}" y="${240 + r * 50}" width="40" height="34" rx="8" fill="${brand}" opacity="${r === 1 && c === 2 ? 1 : 0.22}"/>`)).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="${brand}"/>${page}${body}</svg>`;
}

const icon = svg();
mkdirSync(join(root, 'icons'), { recursive: true });
writeFileSync(join(root, 'icons/icon.svg'), icon + '\n');

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = await import('playwright'); }
const browser = await playwright.chromium.launch();
const pageHtml = `<!DOCTYPE html><html><head>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Roboto+Slab:wght@800&display=block">
<style>html,body{margin:0;background:transparent}svg{display:block;width:100vw;height:100vh}</style></head><body>${icon}</body></html>`;
for (const [file, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['icon-maskable-512.png', 512], ['apple-touch-icon.png', 180]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(pageHtml, { waitUntil: 'networkidle' }).catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(root, 'icons', file) });
  await page.close();
}
await browser.close();

const manifestPath = join(root, 'manifest.webmanifest');
const m = JSON.parse(readFileSync(manifestPath, 'utf8'));
Object.assign(m, { name: title, short_name: shortName, background_color: brand, theme_color: brand });
writeFileSync(manifestPath, JSON.stringify(m, null, 2) + '\n');

const indexPath = join(root, 'index.html');
writeFileSync(indexPath, readFileSync(indexPath, 'utf8')
  .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
  .replace(/(<meta name="theme-color" content=")[^"]*/, `$1${brand}`)
  .replace(/(<meta name="apple-mobile-web-app-title" content=")[^"]*/, `$1${esc(shortName)}`));

console.log(`Icons and app name updated for "${name}" (${shortName}).`);
