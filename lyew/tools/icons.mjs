// Uygulama simgeleri: halka elma. Açılış ekranları (düz siyah) kardeş uygulamadan kopyalanır.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/node-tools/')('playwright');
process.chdir(new URL('..', import.meta.url).pathname);
export const mark = readFileSync('tools/mark.svg', 'utf8');
const svg = s => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%"><rect width="512" height="512" fill="#000"/><g transform="translate(${256 - 256 * s} ${256 - 256 * s}) scale(${s})">${mark}</g></svg>`;
const b = await chromium.launch(), p = await b.newPage(); mkdirSync('public/icons', { recursive: true });
for (const [n, s, k] of [['icon-192', 192, 1], ['icon-512', 512, 1], ['apple-touch-icon', 180, 1], ['maskable-512', 512, .8]]) { await p.setViewportSize({ width: s, height: s }); await p.setContent(`<style>*{margin:0}body{background:#000}</style>${svg(k)}`); await p.screenshot({ path: `public/icons/${n}.png` }) }
await b.close(); cpSync('../public/splash', 'public/splash', { recursive: true }); writeFileSync('tools/splash.html', readFileSync('../tools/splash.html', 'utf8'));
