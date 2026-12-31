// Uygulama simgeleri ve iOS açılış ekranları
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node-tools/')('playwright');
const mark = (c) => `<g fill="${c}"><rect x="-20" y="240" width="456" height="32" rx="16"/><rect x="150" y="96" width="74" height="320" rx="18"/><rect x="240" y="138" width="56" height="236" rx="16"/><rect x="312" y="184" width="40" height="144" rx="13"/></g>`;
const svg = (bg, c, s = 1) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%"><rect width="512" height="512" fill="${bg}"/><g transform="translate(${256 - 256 * s} ${256 - 256 * s}) scale(${s})">${mark(c)}</g></svg>`;
const b = await chromium.launch(), p = await b.newPage();
const shot = async (w, h, html, path) => { await p.setViewportSize({ width: w, height: h }); await p.setContent(`<style>*{margin:0}body{background:#000}</style>${html}`); await p.screenshot({ path }) };
mkdirSync('public/icons', { recursive: true }); mkdirSync('public/splash', { recursive: true });
for (const [n, s, k] of [['icon-192', 192, 1], ['icon-512', 512, 1], ['apple-touch-icon', 180, 1], ['maskable-512', 512, .8]]) await shot(s, s, svg('#000', '#fff', k), `public/icons/${n}.png`);
// CSS genişlik × yükseklik × ölçek
const D = [[375, 667, 2], [375, 812, 3], [390, 844, 3], [393, 852, 3], [402, 874, 3], [414, 896, 2], [414, 896, 3], [420, 912, 3], [428, 926, 3], [430, 932, 3], [440, 956, 3]];
let out = '';
for (const [w, h, r] of D) for (const m of ['light', 'dark']) {
  const bg = m === 'dark' ? '#000' : '#fff', c = m === 'dark' ? '#fff' : '#000', f = `splash/${w}x${h}@${r}-${m}.png`, W = w * r, H = h * r, s = 96 * r;
  await shot(W, H, `<div style="background:${bg};width:${W}px;height:${H}px;display:grid;place-items:center"><svg viewBox="140 90 300 332" width="${s}" height="${s}">${mark(c)}</svg></div>`, `public/${f}`);
  out += `<link rel="apple-touch-startup-image" media="(device-width:${w}px) and (device-height:${h}px) and (-webkit-device-pixel-ratio:${r}) and (orientation:portrait) and (prefers-color-scheme:${m})" href="./${f}">\n`;
}
writeFileSync('tools/splash.html', out); await b.close();
