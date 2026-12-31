// Baştan sona testler: `npm run build && npm run preview` açıkken `npm run e2e [grup]`
import { createRequire } from 'node:module';
import { seed } from './seed.mjs';
const { chromium } = createRequire('/opt/node-tools/')('playwright');
const URL0 = process.env.URL ?? 'http://localhost:4173/', only = process.argv[2];
const b = await chromium.launch(); let bad = 0, good = 0;
const ok = (c, m) => { if (c) good++; else { bad++; console.log('  HATA:', m) } };
const eq = (a, e, m) => ok(JSON.stringify(a) === JSON.stringify(e), `${m}: ${JSON.stringify(a)} ≠ ${JSON.stringify(e)}`);
async function page(o = {}) {
  const c = await b.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, locale: 'en-US', timezoneId: 'Europe/Istanbul', serviceWorkers: 'block', acceptDownloads: true, ...o });
  const p = await c.newPage(); p.setDefaultTimeout(6000); p.errs = [];
  p.on('pageerror', e => p.errs.push(String(e))); p.on('console', m => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && p.errs.push(m.text()));
  if (o.noroute); else if (o.music) await c.route(/itunes\.apple\.com|open\.spotify\.com/, o.music); else await c.route(/itunes\.apple\.com|open\.spotify\.com/, r => r.abort());
  if (o.clock) await p.clock.install(); if (o.init) await p.addInitScript(o.init);
  await p.goto(URL0); await p.waitForSelector('.tabs'); if (!o.intro) await p.waitForSelector('#intro', { state: 'detached' }); return p;
}
const btn = (p, name, exact = true) => p.getByRole('button', { name, exact });
const settle = p => p.waitForTimeout(420);
const back = async p => { await p.locator('.page:not(.out)').last().getByRole('button', { name: 'Back', exact: true }).click(); await settle(p) };
const tab = async (p, t) => { await p.locator('.tabs').getByText(t, { exact: true }).click(); await settle(p) };
const live = p => p.evaluate(() => JSON.parse(localStorage.getItem('lyeq-active') || 'null'));
const load = async (p, w) => { await btn(p, 'Settings').click(); await settle(p); await p.locator('.page input[type=file]').setInputFiles({ name: 'y.json', mimeType: 'application/json', buffer: Buffer.from(seed(Date.now(), w)) }); await p.waitForSelector('text=restored'); await back(p) };
const begin = async (p, mode) => { await p.locator('.next-card .btn').click(); await settle(p); if (mode) await p.locator('.modes').getByText(mode, { exact: true }).click(); await btn(p, 'Start workout').click(); await settle(p); await settle(p) };
const type = async (p, s) => { for (const k of s) await p.locator('.keys').getByRole('button', { name: k, exact: true }).click() };
const wide = async (p, m) => { const o = await p.evaluate(() => { const W = document.getElementById('app').getBoundingClientRect(); return [...document.querySelectorAll('.page:last-of-type *, .live.in *, .tabview *, .sheet *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > W.right + 1 || r.left < W.left - 1) && !e.closest('.groups,.cover,.live:not(.in),.fill') && r.top < innerHeight && r.bottom > 0 }).slice(0, 3).map(e => e.className + ':' + e.textContent.slice(0, 30)) }); eq(o, [], `taşma (${m})`) };

const T = {
  async ilk() { // yeni kullanıcı: ilk antrenman, tuş takımı, bitiş
    const p = await page(); await begin(p);
    await p.locator('.tick').first().click(); ok(await p.locator('.pad').isVisible(), 'kilosuz tik klavyeyi açmalı');
    await type(p, '62.5'); await btn(p, 'Next').click(); await type(p, '8'); await btn(p, 'Finish set').click();
    let a = await live(p), s = a.w.entries[0].sets; eq([s[0].w, s[0].r, s[0].done], [62.5, 8, true], 'ilk set'); eq(s[1].t.w, 62.5, 'kilo sonraki sete geçmeli'); eq(a.timer.k, 'rest', 'dinlenme başlamalı');
    ok(!s[0].pr, 'ilk antrenmanda rekor olmamalı');
    await p.locator('.tick').nth(1).click(); a = await live(p); eq(a.w.entries[0].sets[1].w, 62.5, 'öneriyle tek dokunuş');
    await p.locator('.tick').nth(1).click(); a = await live(p); eq([a.w.entries[0].sets[1].done, a.timer], [false, null], 'geri alınca dinlenme durmalı');
    // artır / azalt / sil / virgül
    await p.locator('.set:not(.hd)').nth(1).locator('.cell').first().click(); await btn(p, 'Increase').click(); a = await live(p); eq(a.w.entries[0].sets[1].w, 65, '+2,5');
    await btn(p, 'Decrease').click(); await btn(p, 'Decrease').click(); a = await live(p); eq(a.w.entries[0].sets[1].w, 60, '-2,5');
    await type(p, '1.25'); await type(p, '9'); a = await live(p); eq(a.w.entries[0].sets[1].w, 1.25, 'iki ondalık sınırı');
    for (let i = 0; i < 5; i++) await btn(p, 'Delete').click(); a = await live(p); eq(a.w.entries[0].sets[1].w, null, 'silince boşalmalı');
    await btn(p, 'Close keypad').click();
    await p.locator('.ttl').click(); await settle(p); await p.locator('.sheet input').fill('Morning push'); await p.keyboard.press('Enter'); await settle(p);
    await p.getByText('How did it go?').click(); await settle(p); await p.locator('.sheet textarea').fill('Uyku iyi.\nOmuz biraz sıkışık.'); await btn(p, 'Save').click(); await settle(p);
    await btn(p, 'Finish').click(); await settle(p); ok(await p.getByText('not ticked').isVisible(), 'eksik set uyarısı'); await btn(p, 'Finish and save').click(); await settle(p); await settle(p);
    ok(await p.locator('.fresh h1').getByText('Morning push').isVisible(), 'özet ekranı'); ok(await p.getByText('Omuz biraz sıkışık.').isVisible(), 'not özetde'); eq(await live(p), null, 'aktif temizlenmeli');
    await btn(p, 'Done').click(); await settle(p); await p.reload(); await p.waitForSelector('.tabs'); await tab(p, 'Progress'); ok(await p.locator('.wlist').getByText('Morning push').isVisible(), 'yenilemeden sonra geçmişte');
    return p;
  },
  async sayac() { // sayaçlar, kapanıp açılma, geç kalan uyarı
    const p = await page({ clock: true }); await p.clock.runFor(500);
    const w = ms => p.clock.runFor(ms);
    await p.locator('.next-card .btn').click(); await w(500); await btn(p, 'Start workout').click(); await w(1000);
    await btn(p, 'Start set').click(); await w(34000); ok(/^0:3[34]$/.test(await p.locator('.dock .clk').textContent()), 'set sayacı');
    await btn(p, 'Finish set').click(); await w(300); ok(await p.locator('.pad').isVisible(), 'kilo yoksa sorulmalı');
    await type(p, '60'); await btn(p, 'Next').click(); await type(p, '7'); await btn(p, 'Finish set').click(); await w(300);
    let a = await live(p); eq([a.w.entries[0].sets[0].dur, a.w.entries[0].sets[0].r], [34, 7], 'set süresi kaydı');
    ok(Math.abs(a.timer.end - a.timer.t0 - 150000) < 50, 'şablondaki dinlenme'); await btn(p, '15 seconds more').click(); await btn(p, '15 seconds more').click(); await btn(p, '15 seconds less').click();
    a = await live(p); ok(Math.abs(a.timer.end - a.timer.t0 - 165000) < 50, '±15'); await w(60000);
    await p.reload(); await w(1500); ok(await p.locator('.mini').isVisible(), 'yenileyince mini çubuk'); await p.locator('.mini').click(); await w(600);
    const left = await p.locator('.dock .clk').textContent(); ok(/^1:4\d$/.test(left), `yenileyince süre sürmeli: ${left}`);
    await w(110000); ok(await p.getByText('Rest is over').isVisible(), 'dinlenme bitti'); ok(/^\+/.test(await p.locator('.dock .clk').textContent()), 'aşan süre');
    await btn(p, 'Start set').click(); await w(20000); await btn(p, 'Finish set').click(); await w(300); a = await live(p); eq([a.w.entries[0].sets[1].done, a.w.entries[0].sets[1].dur, a.w.entries[0].sets[1].w], [true, 20, 60], 'ikinci set tek dokunuş');
    await btn(p, 'Minimize').click(); await w(600); ok(/Rest/.test(await p.locator('.mini').textContent()), 'mini çubukta dinlenme');
    // unutulan antrenman: 9 saat sonra bitir
    await w(1000); await p.clock.fastForward(9 * 36e5); await p.locator('.mini').click(); await w(600); await btn(p, 'Finish').click(); await w(400); await btn(p, 'Finish and save').click(); await w(800);
    const d = await p.locator('.fresh .stats dd').first().textContent(); ok(/^\d min$/.test(d), `unutulan süre düzeltilmeli: ${d}`);
    return p;
  },
  async modlar() { // her bölgenin kendi tarzı, rehber, aynı modla kıyas
    const p = await page(); await load(p, 12); const g = n => p.locator('.gmodes button').filter({ hasText: n }), opt = n => p.locator('.mopts').getByText(n, { exact: true });
    await p.locator('.next-card .btn').click(); await settle(p); eq(await p.locator('.gmodes b').allTextContents(), ['Chest', 'Shoulders', 'Triceps'], 'bölgeler');
    await g('Chest').click(); await settle(p); ok(await p.getByText('How are you training chest today?').isVisible(), 'bölge sorusu'); await opt('Failure').click(); ok(await p.getByText('Last set to failure').isVisible(), 'rehber'); ok(/2 exercises, 6 sets \+ 2 warm-up/.test(await p.locator('.mplan').textContent()), 'plan özeti'); await wide(p, 'mod');
    await btn(p, 'Where these numbers come from').click(); await settle(p); ok((await p.locator('.srcs a').count()) >= 6, 'kaynaklar'); await wide(p, 'kaynaklar'); await back(p); await btn(p, 'Use for chest').click(); await settle(p);
    ok(/Failure/.test(await g('Chest').textContent()) && /Standard/.test(await g('Triceps').textContent()), 'yalnızca göğüs değişmeli');
    await btn(p, 'Start workout').click(); await settle(p); await settle(p); let a = await live(p); const grp = (x, ...ids) => x.w.entries.filter(e => ids.includes(e.ex));
    eq(a.w.entries.map(e => e.mode), ['fail', 'fail', 'std', 'std', 'std'], 'bölge modları'); eq(a.w.entries[0].sets.map(s => s.type), ['w', 'w', 'n', 'n', 'f'], 'ısınma + son set failure'); ok(a.w.entries[0].sets[0].t.w >= 20, 'ısınma kilosu');
    ok(await p.locator('.set.hd').first().getByText('Last standard').isVisible(), 'failure geçmişi yokken son standart');
    for (let k = 0; k < 4; k++) await p.locator('.tick').nth(k).click(); await p.locator('.tick').nth(4).click(); ok(await p.getByText('Reps you managed').isVisible(), 'failure setinde tekrar sorulur'); await type(p, '9'); await btn(p, 'Finish set').click(); a = await live(p); eq(a.w.entries[0].sets[4].r, 9, 'failure tekrarı');
    const cs = async (from, m, use) => { await btn(p, from).click(); await settle(p); await opt(m).click(); await btn(p, use).click(); await settle(p); return live(p) };
    a = await cs('Triceps style: Standard', 'Volume', 'Use for triceps'); eq([a.w.entries.at(-1).mode, a.w.entries[0].mode], ['vol', 'fail'], 'tek bölge canlı değişim'); ok(a.w.entries.at(-1).sets.filter(s => s.type === 'n').length > 3, 'hacim set ekler');
    a = await cs('Shoulders style: Standard', 'Light', 'Use for all'); ok(a.w.entries.every(e => e.mode === 'light'), 'hepsine uygula'); eq(a.w.entries[0].sets.filter(s => s.done).length, 5, 'yapılan setler kalmalı');
    a = await cs('Chest style: Light', 'Failure', 'Use for chest'); eq(a.w.entries[0].sets.length, 5, 'gidip gelince şişmemeli');
    // bitir, sonra aynı şablonu failure ile aç: son failure ile kıyaslanmalı
    await btn(p, 'Finish').click(); await settle(p); await btn(p, 'Finish and save').click(); await settle(p); await settle(p); ok(await p.getByText('Chest: Failure').isVisible(), 'özette tarz'); await btn(p, 'Done').click(); await settle(p);
    await p.locator('.tpls').getByText('Push', { exact: true }).click(); await settle(p); await btn(p, 'Start').last().click(); await settle(p); await btn(p, 'Start workout').click(); await settle(p); await settle(p);
    ok(await p.locator('.set.hd').first().getByText('Previous').isVisible(), 'standart, standartla'); a = await live(p); const std = a.w.entries[0].sets[0].t.w;
    a = await cs('Chest style: Standard', 'Failure', 'Use for chest'); ok(await p.locator('.set.hd').first().getByText('Last failure').isVisible(), 'failure, son failure ile'); ok(std > 0, 'standart öneri'); await wide(p, 'last failure');
    return p;
  },
  async duzen() { // set türü, ısınma, silme, not, sıralama
    const p = await page(); await load(p, 12); await begin(p); let a;
    await btn(p, 'Bench Press options').click(); await settle(p); await btn(p, 'Add warm-up set').click(); await settle(p); a = await live(p); eq(a.w.entries[0].sets[0].type, 'w', 'ısınma başa');
    await p.locator('.no').last().click(); await settle(p); await p.locator('.menu button').filter({ hasText: /^Drop set/ }).click(); await settle(p); a = await live(p); eq(a.w.entries.at(-1).sets.at(-1).type, 'd', 'drop set');
    await p.locator('.no').last().click(); await settle(p); await btn(p, 'Delete set').click(); await settle(p); const m = a.w.entries.at(-1).sets.length; a = await live(p); eq(a.w.entries.at(-1).sets.length, m - 1, 'set silme');
    // hareket notu, çıkar + geri al, değiştir, sırala, ekle
    await btn(p, 'Bench Press options').click(); await settle(p); await btn(p, 'Edit note', false).or(btn(p, 'Add note')).first().click(); await settle(p); await p.locator('.sheet textarea').fill('Koltuk 4'); await btn(p, 'Save').click(); await settle(p); ok(await p.getByText('Koltuk 4').isVisible(), 'hareket notu');
    await btn(p, 'Bench Press options').click(); await settle(p); await btn(p, 'Remove exercise').click(); await settle(p); a = await live(p); ok(!a.w.entries.some(e => e.ex === 'bench-press'), 'çıkarıldı');
    await btn(p, 'Undo').click(); a = await live(p); eq(a.w.entries[0].ex, 'bench-press', 'geri al yerine koymalı'); eq(a.w.entries[0].note, 'Koltuk 4', 'geri al notu korumalı');
    await btn(p, 'Lateral Raise options').click(); await settle(p); await btn(p, 'Swap exercise').click(); await settle(p); await p.locator('.sheet input[type=search]').fill('kablo yana'); await p.locator('.sheet .exrow').first().click(); await settle(p); a = await live(p); ok(a.w.entries.some(e => e.ex === 'cable-lateral-raise'), 'değiştir');
    await btn(p, 'Bench Press options').click(); await settle(p); await btn(p, 'Reorder').click(); await settle(p);
    const g = p.locator('.grip').first(), bx = await g.boundingBox(); await p.mouse.move(bx.x + 20, bx.y + 30); await p.mouse.down(); await p.mouse.move(bx.x + 20, bx.y + 100, { steps: 6 }); await p.mouse.move(bx.x + 20, bx.y + 160, { steps: 6 }); await p.mouse.up(); a = await live(p); eq(a.w.entries.findIndex(e => e.ex === 'bench-press'), 2, 'sürükleyerek sıralama');
    await p.locator('.scrim').click({ position: { x: 100, y: 10 } }); await settle(p);
    await btn(p, 'Add exercises').click(); await settle(p); await p.locator('.sheet .info').first().click(); await settle(p); ok(await p.locator('.mlist li').count() > 1, 'seçiciden detay'); await back(p); await p.locator('.sheet .groups').getByText('Abs').click(); await p.locator('.sheet .exrow').nth(0).click(); await p.locator('.sheet .exrow').nth(2).click(); await btn(p, 'Add 2 exercises').click(); await settle(p); a = await live(p); eq(a.w.entries.slice(-2).map(e => e.ex), ['plank', 'crunch'], 'çoklu ekleme');
    // süre hareketi
    await p.locator('.entry').filter({ hasText: 'Plank' }).locator('.cell').first().click(); await type(p, '130'); a = await live(p); eq(a.w.entries.at(-2).sets[0].s, 90, '130 → 1:30'); await btn(p, 'Finish set').click(); a = await live(p); ok(a.w.entries.at(-2).sets[0].done, 'süre seti');
    await wide(p, 'antrenman'); return p;
  },
  async rekor() {
    const p = await page(); await load(p, 8); await begin(p); await p.locator('.cell').first().click(); await type(p, '120'); await btn(p, 'Next').click(); await type(p, '8'); await btn(p, 'Finish set').click();
    ok(await p.locator('.set .pr').first().isVisible(), 'rekor etiketi'); await btn(p, 'Finish').click(); await settle(p); await btn(p, 'Finish and save').click(); await settle(p); await settle(p); ok(await p.locator('.prline').getByText('120 × 8').isVisible(), 'özette rekor');
    ok(await p.locator('.offer').isVisible(), 'şablon güncelleme önerisi'); await p.locator('.offer').click(); await settle(p); await btn(p, 'Done').click(); await settle(p);
    ok(/today/.test(await p.locator('.tpls').textContent()), 'son yapılma'); ok(/Pull/.test(await p.locator('.next-card').textContent()), 'sıradaki şablon döner');
    // geçmişi düzenle, tekrar yap, sil + geri al
    await tab(p, 'Progress'); await p.locator('.wlist button').first().click(); await settle(p); await btn(p, 'Options').click(); await settle(p); await btn(p, 'Edit').click(); await settle(p);
    await p.locator('.page .cell').nth(1).click(); await type(p, '6'); await btn(p, 'Done').click(); await btn(p, 'Increase Duration').click(); await wide(p, 'düzenle'); await btn(p, 'Save').click(); await settle(p); ok(await p.locator('.done-ex').getByText('120 × 6').isVisible(), 'geçmiş düzenleme');
    await btn(p, 'Options').click(); await settle(p); await btn(p, 'Delete workout').click(); await settle(p); ok(!/today/.test(await p.locator('.wlist').first().textContent()), 'silindi'); await btn(p, 'Undo').click(); await p.locator('.wlist button').first().click(); await settle(p); ok(await p.locator('.done-ex').getByText('120 × 6').isVisible(), 'geri alındı');
    await btn(p, 'Options').click(); await settle(p); await btn(p, 'Do it again').click(); await settle(p); ok((await live(p)).w.entries.length === 1, 'tekrar yap'); eq(await p.locator('.page:not(.out)').count(), 0, 'antrenman üstünde sayfa kalmamalı'); return p;
  },
  async sablon() {
    const p = await page(); await btn(p, 'New').click(); await settle(p); await btn(p, 'Start from scratch').click(); await settle(p); await p.locator('.sheet input').fill('Göğüs günü'); await btn(p, 'Create').click(); await settle(p); await settle(p);
    await btn(p, 'Add exercises').click(); await settle(p); await p.locator('.sheet input[type=search]').fill('şınav'); ok((await p.locator('.sheet .exrow').count()) >= 2, 'Türkçe arama'); await p.locator('.sheet input[type=search]').fill('SINAV'); await p.locator('.sheet .exrow').first().click(); await p.locator('.sheet input[type=search]').fill('pec deck'); await p.locator('.sheet .exrow').first().click(); await btn(p, 'Add 2 exercises').click(); await settle(p);
    await p.locator('.titems .tx').first().click(); await settle(p); await btn(p, 'Increase Sets').click(); await btn(p, 'Increase Min reps').click(); await btn(p, 'Decrease Rest').click(); await p.locator('.scrim').click({ position: { x: 100, y: 10 } }); await settle(p); ok(await p.getByText('4 × 9–12 · 1:15 rest').isVisible(), 'şablon ayarı');
    await p.locator('.titems .tx').first().click(); await settle(p); await btn(p, 'Remove from template').click(); await settle(p); eq(await p.locator('.titems li').count(), 1, 'şablondan çıkar'); await btn(p, 'Undo').click(); eq(await p.locator('.titems li').count(), 2, 'şablon geri al');
    await wide(p, 'şablon'); await back(p); await p.reload(); await p.waitForSelector('.tabs'); ok(await p.locator('.tpls').getByText('Göğüs günü').isVisible(), 'şablon kalıcı');
    await btn(p, 'New').click(); await settle(p); await btn(p, 'At Home, No Equipment', false).click(); await settle(p); await btn(p, 'Template options').click(); await settle(p); await btn(p, 'Delete template').click(); await settle(p); ok(!(await p.locator('.tpls').getByText('At Home, No Equipment').count()), 'şablon sil');
    // kendi hareketi
    await tab(p, 'Exercises'); await btn(p, 'Add your own exercise').click(); await settle(p); await p.locator('.sheet input.field').fill('Landmine Press'); await p.locator('.sheet .chips').first().getByText('Shoulders').click(); await p.locator('.sheet input[type=file]').setInputFiles('public/icons/icon-192.png'); await p.waitForSelector('.photo-in img'); await wide(p, 'hareket formu'); await btn(p, 'Save').click(); await settle(p); ok(await p.getByText('Yours').isVisible(), 'özel hareket'); await p.locator('.exrow').first().click(); await settle(p); ok(await p.locator('.motion .solo').isVisible(), 'özel foto');
    await btn(p, 'Options').click(); await settle(p); await btn(p, 'Delete exercise').click(); await settle(p); await btn(p, 'Delete').click(); await settle(p); ok(!(await p.getByText('Landmine Press').count()), 'özel hareket sil'); return p;
  },
  async sarki() {
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'); const asked = [];
    const p = await page({ music: r => { const u = r.request().url(); asked.push(u); if (u.includes('oembed')) return r.fulfill({ json: { title: 'Yellow <b>x</b>', thumbnail_url: 'data:image/png;base64,' + png.toString('base64') }, headers: { 'access-control-allow-origin': '*' } }); if (u.includes('media=music')) return r.abort(); if (u.includes('/search') && asked.filter(x => x.includes('/search')).length === 1) return r.fulfill({ status: 403, headers: { 'access-control-allow-origin': '*' } }); return r.fulfill({ json: { results: [{ trackName: 'Lose Yourself', artistName: 'Eminem' }, { trackName: 'Lose Yourself', artistName: 'Eminem' }, { trackName: 'Stan', artistName: 'Eminem' }] }, headers: { 'access-control-allow-origin': '*' } }) } });
    await begin(p); await btn(p, 'Add songs').click(); await settle(p); const q = p.locator('.sheet textarea'); await q.fill('eminem'); await p.waitForSelector('.sheet .song >> text=/^Stan$/'); eq(await p.getByText('Lose Yourself').count(), 1, 'tekrarlar ayıklanmalı'); await p.getByText('Stan', { exact: true }).click();
    await q.fill('https://open.spotify.com/track/abc?si=1\nTarkan - Kuzu Kuzu\n3. Sezen Aksu – Gülümse'); await btn(p, 'Add 3 songs').click(); await p.waitForFunction(() => JSON.parse(localStorage.getItem('lyeq-active')).w.songs.length === 4);
    const s = (await live(p)).w.songs; eq(s.map(x => [x.artist, x.title]), [['Eminem', 'Stan'], ['Spotify', 'Yellow <b>x</b>'], ['Tarkan', 'Kuzu Kuzu'], ['Sezen Aksu', 'Gülümse']], 'şarkılar');
    await p.locator('.sheet input[type=file]').setInputFiles([{ name: 'a.png', mimeType: 'image/png', buffer: png }]); await p.waitForFunction(() => JSON.parse(localStorage.getItem('lyeq-active')).w.shots.length === 1);
    await p.locator('.sheet input[type=file]').setInputFiles([{ name: 'a.txt', mimeType: 'image/png', buffer: Buffer.from('bozuk') }]); await p.waitForSelector('text=Couldn’t add this image');
    await btn(p, 'Done').click(); await settle(p); await p.locator('.shots button').click(); await settle(p); ok(await p.locator('.viewer img').isVisible(), 'görsel büyütme'); await btn(p, 'Close').click(); await settle(p);
    await btn(p, 'Remove Stan').click(); eq((await live(p)).w.songs.length, 3, 'şarkı çıkar'); await btn(p, 'Undo').click(); eq((await live(p)).w.songs[0].title, 'Stan', 'şarkı geri al');
    ok(asked.filter(u => u.includes('/search')).length === 2 && !asked.some(u => u.includes('media=music')), 'red gelince yeniden dener, iPhone yönlendirmesine takılmaz'); ok(asked.every(u => !/@|lyeq/.test(u)), 'arama dışında veri gitmemeli'); return p;
  },
  async yedek() {
    const p = await page(); await load(p, 6); await btn(p, 'Settings').click(); await settle(p); const [d] = await Promise.all([p.waitForEvent('download'), btn(p, 'Back up').click()]); ok(/^lyeq-backup-\d{4}-\d\d-\d\d\.json$/.test(d.suggestedFilename()), 'yedek adı');
    const f = await d.path(); await btn(p, 'Delete all data').click(); await settle(p); await btn(p, 'Delete all').click(); await p.waitForSelector('text=Deleted'); await back(p); await tab(p, 'Progress'); ok(await p.getByText('Waiting for your first workout').isVisible(), 'silindi'); await tab(p, 'Workout');
    await btn(p, 'Settings').click(); await settle(p); const inp = p.locator('.page input[type=file]'); await inp.setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') }); await p.waitForSelector('text=isn’t a Lyeq backup'); await inp.setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('bozuk') }); await p.waitForSelector('text=couldn’t be read');
    await inp.setInputFiles(f); await p.waitForSelector('text=restored'); await inp.setInputFiles(f); await settle(p); await back(p); await p.reload(); await p.waitForSelector('.tabs'); await tab(p, 'Progress'); const n = await p.locator('.wlist li').count(); eq(n, 3, 'geri yükleme'); const all = await p.getByText(/All \(\d+\)/).textContent(); ok(Number(all.match(/\d+/)[0]) < 20, `çift kayıt olmamalı: ${all}`); return p;
  },
  async acilis() { // animasyon: oynar, kendini kaldırır, dokununca geçer, gerektiğinde hiç çıkmaz
    const has = p => p.locator('#intro').count(), vis = p => p.locator('#intro').isVisible();
    let p = await page({ intro: true }); ok(await vis(p), 'açılış görünmeli'); const t = Date.now(); await p.waitForSelector('#intro', { state: 'detached' }); ok(Date.now() - t < 3000, 'açılış kısa olmalı'); ok(await p.locator('.next-card').isVisible(), 'ana ekrana düşer');
    await p.reload(); await p.waitForSelector('.tabs'); ok(!(await has(p)) || !(await vis(p)), 'yenilemede oynamaz'); await begin(p); await p.evaluate(() => sessionStorage.clear()); await p.reload(); await p.waitForSelector('.tabs'); ok(!(await has(p)) || !(await vis(p)), 'antrenman sürerken oynamaz'); eq(p.errs, [], 'konsol'); await p.context().close();
    p = await page({ intro: true }); await p.mouse.click(200, 200); ok(await p.locator('#intro.open').count() || !(await has(p)), 'dokununca hemen açılır'); await p.waitForSelector('#intro', { state: 'detached' }); await p.context().close();
    p = await page({ intro: true, reducedMotion: 'reduce' }); ok(!(await has(p)), 'hareketi azalt açıkken yok'); return p;
  },
  async kaslar() { // figür: renkler, seçim, önce/arka
    const p = await page(); await tab(p, 'Exercises'); await p.locator('.exrow').first().click(); await settle(p);
    eq(await p.locator('.body svg').count(), 2, 'ön ve arka'); eq(await p.locator('.mlist li').first().textContent(), 'Mid chestMain', 'ana bölge'); const fill = await p.locator('.mu.l5').first().evaluate(e => getComputedStyle(e).fill); eq(fill, 'rgb(221, 51, 39)', 'ana bölge kırmızı');
    await p.locator('.mlist button').nth(1).click(); eq(await p.locator('.mu.on').count(), 2, 'listeden seçince iki yanda vurgu'); await p.locator('.mu.l5').first().click(); ok(await p.locator('.mlist [aria-pressed=true]').getByText('Mid chest').isVisible(), 'figürden seçim'); await wide(p, 'figür'); return p;
  },
  async cevrimdisi() {
    const p = await page({ serviceWorkers: 'allow', noroute: true }); await p.evaluate(() => navigator.serviceWorker.ready); const n = await p.evaluate(async () => { let n = 0; for (let i = 0; i < 100 && n < 140; i++) { const k = (await caches.keys()).find(x => x.startsWith('lyeq-img')); if (k) n = (await (await caches.open(k)).keys()).length; await new Promise(r => setTimeout(r, 250)) } return n }); eq(n, 140, 'fotoğraflar telefona inmeli');
    await p.reload(); await p.waitForSelector('.tabs'); await p.context().setOffline(true); await p.reload(); await p.waitForSelector('.tabs'); ok(true, 'çevrimdışı açılış'); await tab(p, 'Exercises'); await p.locator('.exrow').nth(70).click(); await p.waitForSelector('.motion.ok'); ok(true, 'çevrimdışı fotoğraf'); await back(p); await tab(p, 'Workout'); await begin(p); ok(await p.locator('.live.in').isVisible(), 'çevrimdışı antrenman'); return p;
  },
  async ses() { // ses kapalıyken hiçbir ses oturumu açılmaz; açıkken 'ambient'
    const init = () => { window.__a = []; const s = { set type(v) { __a.push(v) } }; Object.defineProperty(navigator, 'audioSession', { value: s }); const O = window.AudioContext; window.AudioContext = class extends O { constructor() { super(); __a.push('ctx') } }; const pl = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { __a.push('play'); return pl.call(this) } };
    const p = await page({ init }); eq(await p.evaluate(() => __a), ['ambient', 'ctx'], 'plaka sesi de ambient ile, medya öğesi yok'); await btn(p, 'Settings').click(); await settle(p); await p.getByRole('switch', { name: /Plates/ }).click(); await back(p); await p.evaluate(() => sessionStorage.clear()); await p.reload(); await p.waitForSelector('.tabs'); await p.waitForSelector('#intro', { state: 'detached' }); await load(p, 6); await begin(p); await p.locator('.tick').first().click(); await btn(p, 'Skip').click(); await btn(p, 'Start set').click(); eq(await p.evaluate(() => __a), [], 'ses kapalıyken oturum açılmamalı'); await btn(p, 'Minimize').click(); await settle(p);
    await btn(p, 'Settings').click(); await settle(p); await p.getByRole('switch', { name: /Beep/ }).click(); await back(p); await p.locator('.mini').click(); await settle(p); await btn(p, 'Finish set').click(); eq(await p.evaluate(() => __a), ['ambient', 'ctx'], 'önce ambient, sonra bağlam'); return p;
  },
  async olcu() { // dar ve geniş ekran, uzun yazılar
    for (const [w, h] of [[320, 568], [430, 932], [1024, 768]]) {
      const p = await page({ viewport: { width: w, height: h } }); await load(p, 12); await wide(p, `ana ${w}`); await btn(p, 'Settings').click(); await settle(p); await wide(p, `ayarlar ${w}`); await back(p);
      await tab(p, 'Exercises'); await wide(p, `liste ${w}`); await p.locator('.exrow').nth(3).click(); await settle(p); await wide(p, `hareket ${w}`); await back(p); await tab(p, 'Progress'); await wide(p, `gelişim ${w}`); await p.locator('.bar-g').nth(5).click(); await p.locator('.tabview').evaluate(e => e.scrollTo(0, 9999)); await wide(p, `gelişim alt ${w}`); await tab(p, 'Workout');
      await begin(p); await p.locator('.ttl').click(); await settle(p); await p.locator('.sheet input').fill('Çok uzun bir antrenman adı ama gerçekten uzun olanından'); await btn(p, 'Save').click(); await settle(p); await wide(p, `antrenman ${w}`); await p.locator('.cell').first().click(); await settle(p); await wide(p, `klavye ${w}`); await type(p, '1234.5'); await wide(p, `büyük sayı ${w}`); await btn(p, 'Close keypad').click(); await p.locator('.tick').nth(1).click(); await settle(p); await wide(p, `dinlenme ${w}`); await btn(p, 'Minimize').click(); await settle(p); await wide(p, `mini ${w}`); eq(p.errs, [], `konsol ${w}`); await p.context().close();
    }
  },
  async geri() { // sistem geri tuşu / kenardan kaydırma
    const p = await page(); await tab(p, 'Exercises'); await p.locator('.exrow').first().click(); await settle(p); await p.goBack(); await settle(p); eq(await p.locator('.page').count(), 0, 'geri sayfayı kapatır'); await tab(p, 'Workout'); await begin(p); await btn(p, 'Finish').click(); await settle(p); await p.goBack(); await settle(p); eq(await p.locator('.sheet').count(), 0, 'geri pencereyi kapatır'); ok(await p.locator('.live.in').isVisible(), 'antrenman açık kalır'); await p.goBack(); await settle(p); ok(await p.locator('.mini').isVisible(), 'geri küçültür'); ok(await live(p), 'antrenman kaybolmaz'); return p;
  },
  async maymun() { // 3 tohumla rastgele dokunma: hata yok, veri bozulmuyor
    await Promise.all([1, 2, 3].map(async sd => {
      const p = await page({ reducedMotion: 'reduce' }); await load(p, 6); let x = sd * 7919; const rnd = () => (x = (x * 48271) % 2147483647) / 2147483647; const log = [];
      for (let i = 0; i < 260; i++) {
        const r = await p.evaluate(k => { const top = [...document.querySelectorAll('.wrap:not(.out),.over:not(.out),.page:not(.out)')].at(-1) ?? document.querySelector('.live.in') ?? document.querySelector('.root'); const l = [...top.querySelectorAll('button:not(:disabled),.bar-g')].filter(e => { const r = e.getBoundingClientRect(); return r.width && !/Delete all|Back up/.test(e.textContent) }); if (!l.length) { document.querySelector('.wrap:not(.out) .scrim')?.dispatchEvent(new MouseEvent('click', { bubbles: true })); return 'scrim' } const e = l[Math.floor(k * l.length)]; if (e.closest('.keys') && !e.classList.contains('next')) e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); else e.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); return e.getAttribute('aria-label') || e.textContent.slice(0, 24) }, rnd());
        log.push(r); await p.waitForTimeout(25); if (i % 60 === 59) { await p.reload(); await p.waitForSelector('.tabs') } if (p.errs.length) break;
      }
      eq(p.errs, [], `maymun ${sd} (${log.slice(-6).join(' > ')})`);
      const badv = await p.evaluate(async () => { const d = await new Promise(r => { const q = indexedDB.open('lyeq'); q.onsuccess = () => r(q.result) }); const a = await new Promise(r => { const q = d.transaction('workouts').objectStore('workouts').getAll(); q.onsuccess = () => r(q.result) }); return a.filter(w => !(w.end > w.start) || !w.entries.length || w.entries.some(e => !e.sets.length || e.sets.some(s => !s.done || [s.w, s.r, s.s, s.d].some(v => v != null && !(v >= 0))))).length }); eq(badv, 0, 'bozuk kayıt'); await p.context().close();
    }));
  },
};
await Promise.all(Object.entries(T).filter(([k]) => !only || only.split(',').includes(k)).map(async ([k, f]) => {
  const t = Date.now(); try { const p = await f(); if (p) { eq(p.errs, [], `${k} konsol`); await p.context().close() } } catch (e) { bad++; if (process.env.SHOT) for (const c of b.contexts()) for (const q of c.pages()) await q.screenshot({ path: `${process.env.SHOT}/fail-${k}.png` }).catch(() => {}); console.log('  ÇÖKTÜ', k, String(e.message).split('\n').slice(0, 5).join(' | ')) } console.log(k, `${((Date.now() - t) / 1000).toFixed(1)} sn`);
}));
console.log(bad ? `${bad} hata, ${good} geçti` : `Hepsi geçti (${good} kontrol)`); await b.close(); process.exit(bad ? 1 : 0);
