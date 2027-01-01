// Logo: eğik kule. Kat kat çizilir ki açılışta üst üste otursun. → tools/mark.svg
import { writeFileSync } from 'node:fs';
const C = 250, arch = (x, y, w, h) => `M${x} ${y + h}V${y + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${y + h}z`;
const floor = (w, y, h, n, aw, ah) => { const x = C - w / 2, gap = (w - n * aw) / (n + 1); let d = `M${x + 5} ${y}h${w - 10}a5 5 0 0 1 5 5v${h - 10}a5 5 0 0 1-5 5h${10 - w}a5 5 0 0 1-5-5v${10 - h}a5 5 0 0 1 5-5z`; for (let i = 0; i < n; i++) d += arch(x + gap + i * (aw + gap), y + (h - ah) / 2 + 2, aw, ah); return d };
const F = []; let y = 424; const add = (w, h, n, aw, ah) => { y -= h; F.push(floor(w, y, h, n, aw, ah)); y -= 8 };
add(172, 74, 1, 34, 50); for (let i = 0; i < 4; i++) add(172, 46, 4, 22, 28); add(118, 50, 2, 24, 32);
writeFileSync(new URL('mark.svg', import.meta.url), `<g class="i-lean" transform="rotate(8 ${C + 86} 424)">${F.map((d, i) => `<path class="i-k i-k${i}" d="${d}" fill="#fff" fill-rule="evenodd"/>`).join('')}</g><path class="i-g" d="M96 436h320" stroke="#fff" stroke-width="12" stroke-linecap="round"/>`);
