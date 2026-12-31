import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';

const version = JSON.parse(readFileSync('package.json', 'utf8')).version;
const walk = (d: string): string[] => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p] });
export default defineConfig({
  base: './',
  define: { __VERSION__: JSON.stringify(version) },
  build: { target: 'safari16', assetsInlineLimit: 0, modulePreload: { polyfill: false } },
  plugins: [preact(), {
    name: 'lyeq', apply: 'build',
    transformIndexHtml: h => h.replace('<!--splash-->', existsSync('tools/splash.html') ? readFileSync('tools/splash.html', 'utf8') : ''),
    closeBundle() {
      const all = walk('dist').map(f => relative('dist', f).replaceAll('\\', '/')).filter(f => f !== 'sw.js' && !f.startsWith('splash/') && f !== '.nojekyll');
      const img = all.filter(f => f.startsWith('img/') && f !== 'img/thumbs.webp'), shell = all.filter(f => !img.includes(f));
      const hash = (l: string[]) => { const h = createHash('sha1'); l.sort().forEach(f => h.update(f).update(readFileSync(join('dist', f)))); return h.digest('hex').slice(0, 10) };
      const sw = readFileSync('tools/sw.js', 'utf8').replaceAll('__VERSION__', `${version}-${hash(shell)}`).replaceAll('__IMGHASH__', hash(img))
        .replace('__SHELL__', JSON.stringify(shell.map(f => './' + f))).replace('__IMAGES__', JSON.stringify(img.map(f => './' + f)));
      writeFileSync('dist/sw.js', sw); writeFileSync('dist/.nojekyll', '');
    },
  }],
  test: { environment: 'node' },
} as any);
