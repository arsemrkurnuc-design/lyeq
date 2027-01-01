// `npm run build && npm run preview` açıkken: npm run e2e:lyew [grup]
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire('/opt/node-tools/')('playwright');
const URL0 = process.env.URL ?? 'http://localhost:4173/lyew/', only = process.argv[2], PH = process.env.PHOTOS ?? '/tmp/lyew-photos/' /* pizza.jpg, soup.jpg, wall.jpg */;
const b = await chromium.launch(); let bad = 0, good = 0;
const ok = (c, m) => { if (c) good++; else { bad++; console.log('  HATA:', m) } };
const eq = (a, e, m) => ok(JSON.stringify(a) === JSON.stringify(e), `${m}: ${JSON.stringify(a)} ≠ ${JSON.stringify(e)}`);
async function page(o = {}) {
  const c = await b.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, locale: 'en-US', timezoneId: 'Europe/Rome', serviceWorkers: 'block', acceptDownloads: true, ...o });
  const p = await c.newPage(); p.setDefaultTimeout(6000); p.errs = [];
  p.on('pageerror', e => p.errs.push(String(e))); p.on('console', m => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && p.errs.push(m.text()));
  if (o.at) await p.clock.install({ time: new Date(o.at) });
  await p.goto(URL0); await p.waitForSelector('.tabs'); if (!o.intro) await p.locator('#intro').evaluateAll(l => l.forEach(x => x.remove())); return p;
}
const btn = (p, name, exact = true) => p.getByRole('button', { name, exact });
const settle = p => p.waitForTimeout(430);
const add = async p => { await btn(p, 'Add food').click(); await settle(p) };
const top = p => p.locator('.wrap:not(.out) .sheet').last();
const find = async (p, q) => { await p.locator('.sheet input[type=search]').last().fill(q); await p.waitForTimeout(60) };
const first = p => top(p).locator('.frow b').first().innerText();
const log = async (p, q) => { await add(p); await find(p, q); await top(p).locator('.frow').first().click(); await settle(p); await top(p).getByRole('button', { name: 'Add', exact: true }).click(); await settle(p) };
const type = async (p, s) => { for (const k of s) await top(p).locator('.npad').getByRole('button', { name: k, exact: true }).click() };
const all = (p, s = 'entries') => p.evaluate(s => new Promise(r => { const q = indexedDB.open('lyew'); q.onsuccess = () => { const g = q.result.transaction(s).objectStore(s).getAll(); g.onsuccess = () => { q.result.close(); r(g.result) } } }), s);
const wide = async (p, m) => { const o = await p.evaluate(() => { const W = document.getElementById('app').getBoundingClientRect(); return [...document.querySelectorAll('#app *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > W.right + 1 || r.left < W.left - 1) && !e.closest('.snap,.fbar') && r.top < innerHeight && r.bottom > 0 }).slice(0, 3).map(e => e.className + ':' + e.textContent.slice(0, 30)) }); eq(o, [], `taşma (${m})`) };
const goal = async p => {
  await btn(p, 'Set a goal').click(); await settle(p); await p.getByRole('radio', { name: 'Male', exact: true }).click();
  for (const [l, v] of [['Age', '25'], ['Height', '180'], ['Weight', '80']]) { await p.locator('.nrow', { hasText: l }).click(); await settle(p); await type(p, v); await btn(p, 'OK').click(); await settle(p) }
  await p.getByRole('radio', { name: /^Active/ }).click(); await p.getByRole('radio', { name: 'Stay' }).click();
};
const model = async p => { await btn(p, /^Download \d+ MB$/).click(); await p.waitForFunction(() => /Is it one of these|I can’t see food|That didn’t work|stopped/.test(document.querySelector('.ph')?.textContent), null, { timeout: 60000 }) };
const photo = async (p, f) => { await add(p); await p.locator('.shoot input').first().setInputFiles(PH + f); await settle(p) };

const T = {
  async ilk() { // yeni kullanıcı: hedef, ekleme, düzeltme, silme, geri al
    const p = await page(); ok(await p.getByText('Eaten today').isVisible(), 'hedefsiz özet');
    await goal(p); await wide(p, 'hedef'); eq(await p.locator('.gres .figure b').innerText(), '2,800', 'hesap'); await btn(p, 'Save 2,800 kcal a day').click(); await settle(p);
    eq(await p.locator('.sum p b').innerText(), '2,800', 'kalan'); eq((await all(p, 'weights')).length, 1, 'kilo kaydı');
    await add(p); await find(p, 'mercimek'); eq(await first(p), 'Lentil soup', 'Türkçe arama'); ok((await top(p).locator('.frow small').first().innerText()).includes('mercimek çorbası'), 'eşleşen ad');
    await top(p).locator('.frow').first().click(); await settle(p); await wide(p, 'porsiyon');
    const k0 = Number(await top(p).locator('.pkcal b').innerText()); await btn(p, 'More').click(); const k2 = Number(await top(p).locator('.pkcal b').innerText()); ok(Math.abs(k2 - k0 * 2) <= 1, 'iki kase');
    await top(p).getByRole('radio', { name: 'Lunch' }).click(); await btn(p, 'Add').click(); await settle(p);
    const e = (await all(p))[0]; eq([e.f, e.m, e.g], ['lentil-soup', 1, 560], 'kayıt'); eq(await p.locator('.sum p b').innerText(), (2800 - k2).toLocaleString('en-US'), 'kalan düşer');
    await p.locator('.meal .frow').click(); await settle(p); await p.locator('.gram').click(); await settle(p); ok((await p.locator('.gram b.old').innerText()) !== '0 g', 'eski gram soluk durur'); await type(p, '100'); eq(await p.locator('.gram b').innerText(), '100 g', 'yazılan gram'); await btn(p, 'OK').click(); await btn(p, 'Save').click(); await settle(p);
    eq((await all(p))[0].g, 100, 'gram düzeltme'); await p.locator('.meal .frow').click(); await settle(p); await btn(p, 'Delete').click(); await settle(p); eq((await all(p)).length, 0, 'silindi');
    await btn(p, 'Undo').click(); await settle(p); eq((await all(p)).length, 1, 'geri al'); await p.reload(); await p.waitForSelector('.meal .frow'); eq(await p.locator('.meal .frow').count(), 1, 'yenileyince durur'); return p;
  },
  async arama() {
    const p = await page(); await add(p);
    for (const [q, w] of [['karbonara', 'Spaghetti carbonara'], ['kuru fasulye', 'Bean stew'], ['pollo alla griglia', 'Grilled chicken breast'], ['tiramisu', 'Tiramisù'], ['iskender', 'İskender kebab'], ['cag kebabi', 'Cağ kebab'], ['kuzu sis', 'Lamb shish'], ['yumurta', 'Fried egg'], ['mela', 'Apple'], ['carbonra', 'Spaghetti carbonara'], ['cig kofte', 'Çiğ köfte'], ['ekmek', 'Bread'], ['pilav', 'Turkish rice pilaf'], ['caffe', 'Espresso'], ['yogurt', 'Yogurt'], ['pizza', 'Pizza margherita'], ['süt', 'Milk, whole'], ['muz', 'Banana'], ['uovo', 'Fried egg'], ['tavuk', ''], ['makarna', ''], ['bread', 'Bread'], ['chicken', ''], ['insalata', ''], ['cola', 'Cola'], ['peynir', '']]) { await find(p, q); const r = await first(p); if (w) eq(r, w, `arama "${q}"`); else ok(r, q) }
    await find(p, 'qwxz'); ok(await p.getByText('Nothing called “qwxz”').isVisible(), 'bulunamadı yazısı');
    await btn(p, 'Just the calories').click(); await settle(p); await type(p, '350'); await btn(p, 'Add').click(); await settle(p); const e = (await all(p))[0]; eq([e.n, e.v[0], e.x], ['qwxz', 350, 1], 'yalnızca kalori');
    await p.locator('.meal .frow').click(); await settle(p); ok(!(await p.locator('.gram').count()), 'gramı yok'); await p.locator('.wrap .scrim').click({ position: { x: 100, y: 40 } }); await settle(p);
    await add(p); await btn(p, 'New food').click(); await settle(p); const F = top(p); await F.getByLabel('Name').fill('Nonna cake'); ok(await btn(p, 'Save').isDisabled(), 'kalorisiz kaydolmaz');
    await F.getByLabel('Calories, kcal').fill('410,5'); await F.getByLabel('Protein, g').fill('60'); await F.getByLabel('Fat, g').fill('70'); ok(await p.getByText('can’t add up').isVisible(), 'tutarsız değer uyarısı'); await F.getByLabel('Fat, g').fill('20'); await F.getByLabel('Your usual portion, g').fill('90'); await wide(p, 'yeni yemek');
    await btn(p, 'Save').click(); await settle(p); await btn(p, 'Add').click(); await settle(p); eq((await all(p, 'foods'))[0].v, [410.5, 60, 0, 20], 'kendi yemeğim'); eq((await all(p)).length, 2, 'eklendi');
    await add(p); await find(p, 'nonna'); eq(await first(p), 'Nonna cake', 'kendi yemeğim aranır'); await find(p, ''); ok(await p.getByText('Recent').isVisible(), 'son yenenler'); return p;
  },
  async gunler() { // geçmiş gün, dünü tekrarla, gelişim
    const p = await page({ at: '2026-10-14T12:30:00' }); await log(p, 'banana'); await p.locator('.fweek button').nth(1).click(); await settle(p); ok(await p.getByText('Back to today').isVisible(), 'geçmiş gün');
    await log(p, 'lasagne'); await log(p, 'tiramisu'); let es = await all(p); eq(es.filter(e => e.d === '2026-10-13').length, 2, 'düne yazıldı'); ok(await p.locator('.fweek button').nth(4).isDisabled(), 'yarın kapalı');
    await p.getByText('Back to today').click(); await settle(p); eq(await p.locator('.same').count(), 0, 'öğle dolu, tekrar teklif edilmez');
    await p.locator('.meal .frow').click(); await settle(p); await btn(p, 'Delete').click(); await settle(p); await p.locator('.same').click(); await settle(p); es = await all(p); eq(es.filter(e => e.d === '2026-10-14').map(e => e.f).sort(), ['lasagne', 'tiramisu'], 'dünkü gibi');
    await btn(p, 'Progress').click(); await settle(p); await wide(p, 'gelişim'); eq(await p.locator('.cal .did').count(), 2, 'takvim'); eq(await p.locator('.bar-g path').count(), 2, 'sütunlar'); ok(await p.getByText('From 1 logged day').isVisible(), 'ortalama');
    for (const v of ['80.5', '79.8']) { await p.locator('.h3row .link').click(); await settle(p); await type(p, v); await btn(p, 'Save').click(); await settle(p) } eq((await all(p, 'weights')).map(w => w.kg), [79.8], 'günde tek kilo');
    await p.locator('.cal .did').first().click(); await settle(p); ok((await p.locator('h1').innerText()).startsWith('Tuesday'), 'takvimden güne'); eq(await p.locator('.meal .frow').count(), 2, 'günün yemekleri'); return p;
  },
  async foto() { // gerçek modelle: indir, tanı, dokunup seç, ekle
    const p = await page(); await photo(p, 'pizza.jpg'); ok(await p.getByText('One download first').isVisible(), 'ilk indirme'); await model(p);
    const g = await p.locator('.page .frow b').allInnerTexts(); ok(g.slice(0, 4).some(x => /Pizza/.test(x)), 'pizza tanındı: ' + g); await wide(p, 'fotoğraf');
    await p.locator('.page .frow', { hasText: 'Pizza' }).first().tap(); await settle(p); await p.locator('.count button, .plates button').last().tap(); await p.locator('.gram').tap(); await settle(p); for (const k of '165') await p.locator('.npad').getByRole('button', { name: k, exact: true }).tap(); await btn(p, 'OK').tap(); await btn(p, 'Add').tap(); await settle(p); eq((await all(p))[0].g, 165, 'fotoğrafta gram yazma'); ok(await btn(p, /^Done, /, false).isVisible(), 'bitti düğmesi');
    await p.locator('.snap').click({ position: { x: 100, y: 120 } }); await p.waitForFunction(() => document.querySelector('.ph').textContent === 'Is it one of these?', null, { timeout: 20000 }); ok(await p.locator('.spot').isVisible(), 'seçim karesi'); await btn(p, 'Whole photo').click(); await settle(p); eq(await p.locator('.spot').count(), 0, 'bütün fotoğraf');
    await btn(p, /^Done, /, false).click(); await settle(p); const e = (await all(p))[0]; ok(e.ph && (await all(p, 'images')).length === 1, 'küçük fotoğraf saklandı'); await p.waitForSelector('.pic[style]');
    await photo(p, 'soup.jpg'); await p.waitForFunction(() => document.querySelector('.ph')?.textContent === 'Is it one of these?', null, { timeout: 20000 }); const s = await p.locator('.page .frow b').allInnerTexts(); ok(s.length >= 4, 'ikinci foto indirmesiz: ' + s);
    await btn(p, 'Search by name').click(); await settle(p); await find(p, 'minestrone'); await top(p).locator('.frow').first().click(); await settle(p); await btn(p, 'Add').click(); await settle(p); await btn(p, /^Done, /, false).click(); await settle(p); eq((await all(p)).length, 2, 'adıyla eklendi');
    await photo(p, 'wall.jpg'); await p.waitForFunction(() => /these|see food/.test(document.querySelector('.ph')?.textContent), null, { timeout: 20000 }); eq(await p.locator('.ph').innerText(), 'I can’t see food here', 'yemek değil'); return p;
  },
  async kopma() { // indirme yarıda kesilir, kaldığı yerden sürer
    const p = await page(); let n = 0, cut = true; await p.route('**/model/*', r => { n++; return cut && /m[4-7]/.test(r.request().url()) ? r.abort() : r.continue() }); await photo(p, 'pizza.jpg'); await btn(p, /^Download/, false).click(); await p.getByText('The download stopped').waitFor({ timeout: 20000 });
    ok(await btn(p, 'Search by name').isVisible(), 'indirmeden de aranır'); cut = false; await p.waitForTimeout(600); n = 0; await btn(p, 'Try again').click(); await p.getByText('Is it one of these?').waitFor({ timeout: 40000 }); ok(n >= 4 && n < 9, `kaldığı yerden: ${n} parça`);
    await p.locator('.page').getByRole('button', { name: 'Back', exact: true }).click(); await settle(p); await btn(p, 'Settings').click(); await settle(p); ok(await p.getByText('On your phone, works offline').isVisible(), 'ayarlarda hazır'); await p.locator('.nrow', { hasText: 'Food recognition' }).click(); await settle(p); await btn(p, 'Remove').last().click(); await settle(p); ok(await p.getByText('MB, only once').isVisible(), 'kaldırıldı'); return p;
  },
  async yedek() {
    const p = await page(); await goal(p); await btn(p, /^Save/, false).click(); await settle(p); await log(p, 'risotto'); await log(p, 'apple'); await btn(p, 'Settings').click(); await settle(p); await wide(p, 'ayarlar');
    const [d] = await Promise.all([p.waitForEvent('download'), btn(p, 'Back up').click()]); const f = await d.path(), t = readFileSync(f, 'utf8'); eq(JSON.parse(t).entries.length, 2, 'yedekte');
    await btn(p, 'Delete all data').click(); await settle(p); await btn(p, 'Delete all').click(); await settle(p); eq((await all(p)).length, 0, 'hepsi silindi'); const inp = p.locator('.page input[type=file]');
    await inp.setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"lyeq","workouts":[]}') }); ok(await p.getByText('This is a Lyeq workout backup.').isVisible(), 'yanlış yedek');
    await inp.setInputFiles({ name: 'y.json', mimeType: 'application/json', buffer: Buffer.from(t) }); await p.getByText('2 foods restored').waitFor(); await p.locator('.page').getByRole('button', { name: 'Back', exact: true }).click(); await settle(p); eq(await p.locator('.meal .frow').count(), 2, 'geri geldi'); ok(await p.getByText(/of 2,800 eaten/).isVisible(), 'hedef de döndü'); return p;
  },
  async cevrimdisi() {
    const p = await page({ serviceWorkers: 'allow' }); await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 }); await p.context().setOffline(true); await p.reload(); await p.waitForSelector('.tabs'); await log(p, 'espresso'); eq((await all(p)).length, 1, 'çevrimdışı kayıt'); return p;
  },
  async kardes() { // Lyeq'in çevrimdışı katmanı bu klasöre karışmamalı
    const c = await b.newContext({ viewport: { width: 393, height: 852 } }), p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(String(e))); await p.goto(URL0.replace('lyew/', '')); await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 }); await p.goto(URL0); await p.waitForSelector('.plusbtn'); eq(await p.title(), 'Lyew', 'kardeş açılır');
    await p.waitForFunction(() => navigator.serviceWorker.controller?.scriptURL.includes('/lyew/'), null, { timeout: 15000 }); await p.goto(URL0.replace('lyew/', '')); await p.waitForSelector('.tabs'); eq(await p.title(), 'Lyeq', 'Lyeq yerinde'); eq((await p.evaluate(() => caches.keys())).filter(k => /^lye[wq]-app/.test(k)).length, 2, 'iki uygulamanın da dosyaları durur'); return p;
  },
  async acilis() {
    const p = await page({ intro: true }); ok(await p.locator('#intro').count() === 1, 'açılış var'); await p.waitForSelector('#intro', { state: 'detached' }); await p.reload(); await p.waitForSelector('.tabs'); ok(!(await p.locator('#intro').isVisible().catch(() => false)), 'yenilemede oynamaz'); return p;
  },
  async maymun() { // rastgele dokunuş: hata yok, taşma yok, kayıtlar sağlam
    const p = await page(); let r = Number(process.env.SEED ?? 7); const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; const until = Date.now() + 35e3; let n = 0;
    while (Date.now() < until) {
      const did = await p.evaluate(([a, z]) => { const L = [...document.querySelectorAll('.wrap:not(.out)')].at(-1) ?? document.querySelector('.root'), l = [...L.querySelectorAll('button:not(:disabled),input')].filter(e => e.offsetParent && !/^(Download|Back up|Take|Restore)/.test(e.textContent) && e.type !== 'file'); const e = l[Math.floor(a * l.length)]; if (!e) return 0; if (e.tagName === 'INPUT') { e.focus(); e.value = ['pizza', '12', 'çay', '-1', '1e9', ''][Math.floor(z * 6)]; e.dispatchEvent(new Event('input', { bubbles: true })) } else e.click(); return 1 }, [rnd(), rnd()]);
      n++; await p.waitForTimeout(did ? 25 : 300); if (n % 60 === 0) { await p.waitForTimeout(500); await wide(p, 'maymun ' + n) } if (n % 25 === 0) await p.goBack().catch(() => {}); if (n % 150 === 0 || !p.url().startsWith(URL0)) { await p.goto(URL0); await p.waitForSelector('.tabs') }
    }
    await p.goto(URL0); await p.waitForSelector('.tabs'); const es = await all(p); ok(es.every(e => e.n && e.v.length === 4 && e.v.every(x => x >= 0 && x < 1e5) && e.g > 0 && e.m >= 0 && e.m < 4), 'kayıtlar sağlam'); console.log('  ', n, 'dokunuş,', es.length, 'kayıt'); return p;
  },
  async dar() { // 320 px ve uzun adlar
    const p = await page({ viewport: { width: 320, height: 568 } }); await goal(p); await btn(p, /^Save/, false).click(); await settle(p); await log(p, 'mixed cold cuts'); await log(p, 'teriyaki'); await wide(p, 'dar bugün'); await p.locator('.meal .frow').first().click(); await settle(p); await wide(p, 'dar porsiyon'); await p.locator('.gram').click(); await settle(p); await wide(p, 'dar tuşlar');
    ok(await p.evaluate(() => { const r = document.querySelector('.npad .next').getBoundingClientRect(); return r.bottom <= innerHeight }), 'tuşlar ekrana sığar'); await btn(p, 'OK').click(); await p.locator('.wrap .scrim').click({ position: { x: 100, y: 10 } }); await settle(p); await btn(p, 'Progress').click(); await settle(p); await wide(p, 'dar gelişim'); return p;
  },
};
for (const k of Object.keys(T)) {
  if (only && !only.split(',').includes(k)) continue; const t = Date.now(), g0 = bad;
  try { const p = await T[k](); eq(p.errs, [], k + ' konsol'); await p.context().close() } catch (e) { bad++; console.log('  HATA:', k, String(e).split('\n').slice(0, 4).join(' | ')) }
  console.log(bad === g0 ? '✓' : '✗', k, ((Date.now() - t) / 1000).toFixed(1) + 's');
}
await b.close(); console.log(`${good} geçti, ${bad} kaldı`); process.exit(bad ? 1 : 0);
