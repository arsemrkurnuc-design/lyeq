import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';

// Kardeş uygulama: ortak parçalar ../src içinde, çıktı ../dist/lyew klasörüne
const here = dirname(fileURLToPath(import.meta.url)), out = join(here, '../dist/lyew'), rd = (f: string) => readFileSync(join(here, f), 'utf8');
const OLD = ['Blvj5Zc8', 'BvZzI0L7']; // Lyeq'in bu klasörü tanımayan yayımlanmış sürümleri (tools/shim.js)
const version = '1.0.0', walk = (d: string): string[] => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p] });
const anim = () => `<svg class="i-m"><g class="i-j">${rd('tools/mark.svg').trim()}</g><rect class="i-line" x="-3000" y="-1.5" width="6000" height="3" fill="#fff"/></svg>`;
export default defineConfig({
  root: here, base: './',
  define: { __VERSION__: JSON.stringify(version) },
  server: { fs: { allow: ['..'] } },
  worker: { format: 'es' },
  build: { outDir: out, emptyOutDir: true, target: 'safari16', assetsInlineLimit: 0, modulePreload: { polyfill: false } },
  plugins: [preact(), {
    name: 'lyew', enforce: 'pre',
    transformIndexHtml: { order: 'pre', handler: (h: string) => h.replace('<!--splash-->', existsSync(join(here, 'tools/splash.html')) ? rd('tools/splash.html') : '').replaceAll('<!--mark-->', anim()) },
    closeBundle() {
      if (!existsSync(join(out, 'index.html'))) return;
      const all = walk(out).map(f => relative(out, f).replaceAll('\\', '/'));
      all.filter(f => f.endsWith('.wasm')).forEach(f => rmSync(join(out, f))); // çalıştırıcı model/ içinde, sıkıştırılmış
      const shell = all.filter(f => f !== 'sw.js' && !/^(splash|model)\//.test(f) && !f.endsWith('.wasm')).sort(), h = createHash('sha1');
      shell.forEach(f => h.update(f).update(readFileSync(join(out, f))));
      for (const f of OLD) writeFileSync(join(out, `assets/index-${f}.js`), rd('tools/shim.js'));
      writeFileSync(join(out, 'sw.js'), rd('tools/sw.js').replace('__VERSION__', `${version}-${h.digest('hex').slice(0, 10)}`).replace('__SHELL__', JSON.stringify(shell.map(f => './' + f))));
    },
  }],
} as any);
