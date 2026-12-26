// UPS Control: composes the Google Play graphics (8 phone screenshots + feature graphic).
// Usage: node render.mjs [--lang en,tr] [--only 1,3,feature] [--out dir]
// Uses the Chrome driver and the fonts of MetaFrame-Banner-Studio.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SHOTS, FEATURE } from './copy.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const studio = process.env.MF_STUDIO || path.join(here, '../../../../MetaFrame-Banner-Studio');
const { chromium } = createRequire(path.join(studio, 'package.json'))('playwright-core');
const arg = (n) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : null; };
const PLAY = { en: 'en-US', tr: 'tr-TR', ja: 'ja-JP', de: 'de-DE', ko: 'ko-KR', fr: 'fr-FR', es: 'es-ES', pt: 'pt-BR', it: 'it-IT', ru: 'ru-RU', zh: 'zh-CN', id: 'id' };
const langs = arg('lang')?.split(',') ?? Object.keys(PLAY).filter((l) => SHOTS.every((s) => s[l]) && FEATURE[l]);
const only = arg('only')?.split(',');
const out = arg('out') ?? path.join(here, '../play-upload');
const url = (p) => pathToFileURL(p).href;
const FALLBACK = { ja: "'Yu Gothic UI','Meiryo'", ko: "'Malgun Gothic'", zh: "'Microsoft YaHei UI','Microsoft YaHei'", ru: "'Segoe UI'" };

// The bodies of the app. A capture on its own body colour has no visible edge, so its parts lie on the card itself.
const BODY = { orange: ['#D64000', '#fff'], black: ['#161616', '#fff'], white: ['#E6E4DE', '#141414'], blue: ['#1F4FC4', '#fff'], green: ['#0B6B4A', '#fff'], yellow: ['#F2BE00', '#141414'], pink: ['#F0A9BB', '#141414'], purple: ['#64307A', '#fff'] };
const U = 446; // width of a capture in the units used below
// from = [x, y, w, h] on a capture; s = pixels per unit; x, y = place on the card
const piece = (img, [px, py, w, h], { x, y, s, r = 0, css = '' }) => `<div class="piece" style="left:${x}px;top:${y}px;width:${w * s}px;height:${h * s}px;border-radius:${r}px;${css}"><img src="${url(path.join(here, '../raw', img + '.png'))}" style="width:${U * s}px;left:${-px * s}px;top:${-py * s}px"></div>`;
// The dial of the first screen with its scale: middle at 223, 326
const dial = (img, cx, cy, s) => piece(img, [0, 121, U, 420], { x: cx - 223 * s, y: cy - 205 * s, s });

const LAYOUT = [
  { body: 'orange', top: 90, art: () => dial('home-orange', 540, 1330, 3.75) },
  { body: 'black', bottom: 100, art: () => piece('outage-orange', [24, 72, 402, 36], { x: 66, y: 84, s: 2.36 }) + piece('outage-orange', [24, 552, 402, 178], { x: 66, y: 250, s: 2.36 }) + piece('outage-orange', [20, 765, 208, 96], { x: 48, y: 740, s: 4.75 }) },
  { body: 'white', bottom: 90, art: () => piece('log-white', [8, 160, 430, 606], { x: 56, y: -8, s: 2.25 }) },
  { body: 'blue', top: 90, art: () => piece('device-blue', [0, 140, U, 330], { x: 170, y: 560, s: 2.6 }) + piece('device-blue', [0, 546, U, 235], { x: 0, y: 1345, s: 1080 / U }) },
  { body: 'green', top: 735, art: () => piece('ai-green', [30, 140, 386, 382], { x: 230, y: -400, s: 2.75 }) + piece('report-green', [22, 510, 402, 285], { x: 66, y: 1200, s: 2.36 }) },
  { body: 'white', top: 90, art: () => Object.keys(BODY).map((b, i) => { const s = 3.3, w = 135 / s, y0 = 100; return piece('home-' + b, [223 + (i - 4) * w, y0, w, 440], { x: i * 135, y: 560, s, css: `height:1360px;background:${BODY[b][0]}` }); }).join('') },
  { body: 'yellow', top: 90, art: () => piece('details-yellow', [18, 640, 410, 145], { x: 48, y: 590, s: 2.41 }) + piece('details-yellow', [10, 140, 426, 380], { x: 18, y: 1000, s: 2.45 }) },
  { body: 'pink', bottom: 100, art: () => piece('home-pink', [18, 762, 206, 104], { x: -50, y: 150, s: 5.7, css: 'rotate:-9deg' }) + piece('home-pink', [222, 762, 206, 104], { x: -10, y: 730, s: 5.7, css: 'rotate:-9deg' }) },
];
const SAFE = 88; // Google Play crops the feature graphic to 16:9 on some cards
const rich = (s) => s.split('\n').map((l) => `<span class="line">${l}</span>`).join('');

function page({ lang, body, copy, art, feature, top, bottom }) {
  const [bg, ink] = BODY[body];
  const cjk = /ja|zh|ko/.test(lang);
  return `<!doctype html><html lang="${lang}"><meta charset="utf-8"><style>
@font-face{font-family:'Instrument Sans';font-weight:700;src:url('${url(path.join(studio, 'fonts/InstrumentSans-Bold.ttf'))}')}
@font-face{font-family:'Instrument Sans';font-weight:400;src:url('${url(path.join(studio, 'fonts/InstrumentSans-Regular.ttf'))}')}
*{box-sizing:border-box;margin:0}
body{width:${feature ? 1024 : 1080}px;height:${feature ? 500 : 1920}px;overflow:hidden;position:relative;background:${bg};color:${ink};font-family:'Instrument Sans',${FALLBACK[lang] ? FALLBACK[lang] + ',' : ''}'Segoe UI',sans-serif}
.copy{position:absolute;z-index:5;${feature ? `left:${SAFE}px;top:0;width:400px;height:500px;display:flex;flex-direction:column;justify-content:center` : `left:70px;right:70px;${top !== undefined ? `top:${top}px` : `bottom:${bottom}px`}`}}
h1{font-weight:700;letter-spacing:${cjk ? '-.01em' : '-.032em'};line-height:${cjk ? 1.18 : 1.03};font-size:${feature ? 66 : cjk ? 122 : 140}px}
.line{display:block;white-space:nowrap;width:max-content}
p{line-height:1.34;font-size:${feature ? 25 : 46}px;margin-top:${feature ? 18 : 28}px;text-wrap:balance;${{ ko: 'word-break:keep-all;', zh: 'word-break:keep-all;', ja: 'word-break:auto-phrase;' }[lang] ?? ''}}
.piece{position:absolute;overflow:hidden}.piece img{position:absolute;display:block}
</style><body><div class="copy"><h1>${rich(copy[0])}</h1><p>${copy[1]}</p></div>${art()}</body></html>`;
}

// Runs in the page: shrinks the headline until it fits, then reports real problems
function fit({ feature }) {
  const h = document.querySelector('h1'), max = feature ? 390 : 940;
  let size = parseFloat(getComputedStyle(h).fontSize);
  const widest = () => Math.max(...[...h.querySelectorAll('.line')].map((l) => l.getBoundingClientRect().width));
  while (widest() > max && size > 20) h.style.fontSize = --size + 'px';
  const issues = [];
  const t = document.querySelector('.copy').getBoundingClientRect();
  if (!feature) for (const e of document.querySelectorAll('.piece')) {
    const b = e.getBoundingClientRect();
    if (b.top < t.bottom + 20 && b.bottom > t.top - 20) issues.push(`text ${Math.round(t.top)}-${Math.round(t.bottom)} meets a picture at ${Math.round(b.top)}-${Math.round(b.bottom)}`);
  }
  if (size < (feature ? 40 : 76)) issues.push(`headline only ${size}px`);
  for (const i of document.images) if (!i.naturalWidth) issues.push('image missing: ' + i.src);
  if (!document.fonts.check("700 20px 'Instrument Sans'")) issues.push('font missing');
  return issues;
}

const jobs = langs.flatMap((lang) => [
  ...SHOTS.map((s, i) => ({ id: String(i + 1), lang, copy: s[lang], ...LAYOUT[i], file: `phoneScreenshots/0${i + 1}.png` })),
  { id: 'feature', lang, feature: true, body: 'orange', copy: FEATURE[lang], file: 'featureGraphic/feature.png', art: () => dial('home-orange', 724, 262, 1.13) },
]).filter((j) => !only || only.includes(j.id)).map((j, n) => ({ ...j, n }));

const browser = await chromium.launch({
  executablePath: process.env.MF_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: ['--font-render-hinting=none', '--disable-lcd-text', '--force-color-profile=srgb', '--allow-file-access-from-files'],
});
const tmp = fs.mkdtempSync(path.join(here, '.render-'));
const total = jobs.length;
let bad = 0;
const worker = async () => {
  const p = await browser.newPage();
  for (let j; (j = jobs.shift()); ) {
    const html = path.join(tmp, j.n + '.html');
    fs.writeFileSync(html, page(j));
    await p.setViewportSize(j.feature ? { width: 1024, height: 500 } : { width: 1080, height: 1920 });
    await p.goto(url(html), { waitUntil: 'load' });
    await p.evaluate(() => document.fonts.ready);
    const issues = await p.evaluate(fit, { feature: !!j.feature });
    const file = path.join(out, PLAY[j.lang], j.file);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await p.screenshot({ path: file });
    if (issues.length) { bad++; console.log(`! ${j.lang} ${j.id}: ${issues.join('; ')}`); }
  }
};
try { await Promise.all(Array.from({ length: 4 }, worker)); } finally { await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`${total} images, ${bad} with problems`);
