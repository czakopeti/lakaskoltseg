import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { onRequestPost, onRequestGet, osszesit, ervenyes, ESEMENYEK } from '../functions/api/meres.js';
import { UTAK } from '../kozos/utak.js';

/** Memóriabeli KV metaadattal, a Cloudflare-éhez hasonló felülettel. */
function kv({ hibas = false } = {}) {
  const m = new Map();
  return {
    m,
    async get(k) { return m.get(k)?.v ?? null; },
    async put(k, v, o = {}) { if (hibas) throw new Error('KV-korlát'); m.set(k, { v, metadata: o.metadata }); },
    async list({ prefix }) { return { keys: [...m.entries()].filter(([k]) => k.startsWith(prefix)).map(([name, x]) => ({ name, metadata: x.metadata })), list_complete: true }; },
  };
}
const keres = (b, origin = 'https://ingatlanmerleg.pages.dev') =>
  new Request('https://ingatlanmerleg.pages.dev/api/meres', { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: typeof b === 'string' ? b : JSON.stringify(b) });
const honap = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Budapest' }).format(new Date()).slice(0, 7);

test('mérés: események számlálása oldalanként, havi összesítő és befejezési arány', async () => {
  const env = { SZAVAZAT: kv() };
  const kuld = (ut, esemeny) => onRequestPost({ request: keres({ ut, esemeny }), env });
  for (let i = 0; i < 4; i++) assert.equal((await kuld('/forrasok/', 'indit')).status, 200);
  for (let i = 0; i < 3; i++) await kuld('/forrasok/', 'kesz');
  await kuld('/rolunk/', 'indit');
  await kuld('/rolunk/', 'mentes');
  const o = await (await onRequestGet({ request: new Request(`https://ingatlanmerleg.pages.dev/api/meres?honap=${honap}`), env })).json();
  assert.equal(o.honap, honap);
  assert.equal(o.oldalak['/forrasok/'].indit, 4);
  assert.equal(o.oldalak['/forrasok/'].kesz, 3);
  assert.equal(o.oldalak['/forrasok/'].befejezesi_arany, 75);
  assert.equal(o.oldalak['/rolunk/'].befejezesi_arany, 0);
  assert.equal(o.osszesen.indit, 5);
  assert.equal(o.osszesen.kesz, 3);
  assert.equal(o.osszesen.mentes, 1);
  assert.equal(o.osszesen.befejezesi_arany, 60);
  // a kulcsban nincs semmi a látogatóról: hónap, oldal, esemény
  for (const k of env.SZAVAZAT.m.keys()) assert.match(k, /^n:\d{4}-\d{2}-\d{2}:\/[a-z0-9\-/]*:[a-z]+$/);
  // napi bontás: ma minden esemény
  const ma = Object.keys(o.napok);
  assert.equal(ma.length, 1);
  assert.equal(o.napok[ma[0]].osszesen.indit, 5);
  assert.equal(o.napok[ma[0]].oldalak['/forrasok/'].kesz, 3);
});

test('mérés: csak ismert oldalra és eseményre, idegen oldalról semmit', async () => {
  const env = { SZAVAZAT: kv() };
  assert.equal((await onRequestPost({ request: keres({ ut: '/nincs-ilyen/', esemeny: 'indit' }), env })).status, 400);
  assert.equal((await onRequestPost({ request: keres({ ut: '/forrasok/', esemeny: 'barmi' }), env })).status, 400);
  assert.equal((await onRequestPost({ request: keres({ ut: '/forrasok/', esemeny: 'indit' }, 'https://gonosz.example'), env })).status, 403);
  assert.equal((await onRequestPost({ request: keres('nem json'), env })).status, 400);
  assert.equal((await onRequestPost({ request: keres({ ut: '/forrasok/', esemeny: 'indit', x: 'a'.repeat(400) }), env })).status, 413);
  assert.equal(env.SZAVAZAT.m.size, 0);
  assert.equal(ervenyes(null), false);
  assert.equal(ervenyes({ ut: '/', esemeny: 'tovabb' }), true);
});

test('mérés: KV-hiba és hiányzó tároló esetén sem dob hibát a látogatónak', async () => {
  assert.equal((await onRequestPost({ request: keres({ ut: '/', esemeny: 'tovabb' }), env: { SZAVAZAT: kv({ hibas: true }) } })).status, 202);
  assert.equal((await onRequestPost({ request: keres({ ut: '/', esemeny: 'tovabb' }), env: {} })).status, 200);
  assert.equal((await onRequestGet({ request: new Request('https://ingatlanmerleg.pages.dev/api/meres?honap=2026-1'), env: { SZAVAZAT: kv() } })).status, 400);
});

test('mérés: az összesítő más hónap kulcsait kihagyja', () => {
  const o = osszesit([{ name: 'm:2026-10:/:indit', metadata: { n: 5 } }, { name: 'm:2026-11:/:indit', metadata: { n: 2 } }, { name: 'sz:/', metadata: null }], '2026-11');
  assert.equal(o.osszesen.indit, 2);
  assert.equal(o.osszesen.befejezesi_arany, 0);
  assert.deepEqual(Object.keys(o.osszesen).filter((k) => k !== 'befejezesi_arany'), ESEMENYEK);
});

test('mérés: az oldallista egyezik a megépített oldalakkal', () => {
  const web = new URL('../web/', import.meta.url).pathname;
  for (const u of UTAK) assert.ok(existsSync(`${web}${u}index.html`), `hiányzik: ${u}`);
  const konyvtarak = readdirSync(web, { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(`${web}${d.name}/index.html`)).map((d) => `${d.name}/`);
  for (const d of konyvtarak) assert.ok(UTAK.includes(d), `nincs a mérés listáján: ${d}`);
});

test('mérés: a régi havi és az új napi kulcsok együtt adják a hónapot, napra bontva', () => {
  const o = osszesit([
    { name: 'm:2026-11:/lakasarak/:indit', metadata: { n: 10 } },
    { name: 'n:2026-11-24:/lakasarak/:indit', metadata: { n: 2 } },
    { name: 'n:2026-11-25:/lakasarak/:indit', metadata: { n: 3 } },
    { name: 'n:2026-11-25:/lakasarak/:kesz', metadata: { n: 1 } },
    { name: 'n:2026-12-01:/lakasarak/:indit', metadata: { n: 9 } },
  ], '2026-11');
  assert.equal(o.oldalak['/lakasarak/'].indit, 15);
  assert.equal(o.osszesen.kesz, 1);
  assert.deepEqual(Object.keys(o.napok), ['napra nem bontott', '2026-11-24', '2026-11-25']);
  assert.equal(o.napok['2026-11-25'].osszesen.indit, 3);
  assert.equal(o.napok['2026-11-25'].oldalak['/lakasarak/'].kesz, 1);
});

test('mérés: táblázatos nézet', async () => {
  const { tabla } = await import('../functions/api/meres.js');
  const o = osszesit([{ name: 'n:2026-11-25:/lakasarak/:indit', metadata: { n: 3 } }], '2026-11');
  const h = await tabla(o).text();
  assert.match(h, /2026-11-25/);
  assert.match(h, /\/lakasarak\//);
});

test('mérés: érkezés forrása', async () => {
  const { erkezesForras } = await import('../forras/js/megjelenites.mjs');
  const h = 'ingatlanmerleg.hu';
  assert.equal(erkezesForras('https://chatgpt.com/', null, h), 'chatgpt');
  assert.equal(erkezesForras('', 'chatgpt.com', h), 'chatgpt');
  assert.equal(erkezesForras('https://www.google.hu/', null, h), 'google');
  assert.equal(erkezesForras('https://gemini.google.com/', null, h), 'gemini');
  assert.equal(erkezesForras('https://www.bing.com/', null, h), 'bing');
  assert.equal(erkezesForras('https://www.perplexity.ai/', null, h), 'perplexity');
  assert.equal(erkezesForras('https://l.facebook.com/', null, h), 'facebook');
  assert.equal(erkezesForras('https://telex.hu/cikk', null, h), 'mas');
  assert.equal(erkezesForras('', null, h), 'kozvetlen');
  assert.equal(erkezesForras('https://ingatlanmerleg.hu/lakasarak/', null, h), null);
  const env = { SZAVAZAT: kv() };
  assert.equal((await onRequestPost({ request: keres({ ut: '/', esemeny: 'erk_chatgpt' }), env })).status, 200);
  const o = await (await onRequestGet({ request: new Request(`https://ingatlanmerleg.pages.dev/api/meres?honap=${honap}`), env })).json();
  assert.equal(o.osszesen.erk_chatgpt, 1);
  assert.equal(o.osszesen.befejezesi_arany, null);
});

test('mérés: forráscsoportok', async () => {
  const { forrasCsoport } = await import('../forras/js/megjelenites.mjs');
  assert.equal(forrasCsoport('chatgpt'), 'ai');
  assert.equal(forrasCsoport('gemini'), 'ai');
  assert.equal(forrasCsoport('google'), 'kereso');
  assert.equal(forrasCsoport('kozvetlen'), 'egyeb');
  assert.equal(forrasCsoport(null), 'belso');
  const env = { SZAVAZAT: kv() };
  assert.equal((await onRequestPost({ request: keres({ ut: '/', esemeny: 'kesz_ai' }), env })).status, 200);
  const { tabla } = await import('../functions/api/meres.js');
  const o = await (await onRequestGet({ request: new Request(`https://ingatlanmerleg.pages.dev/api/meres?honap=${honap}`), env })).json();
  assert.equal(o.osszesen.kesz_ai, 1);
  assert.match(await tabla(o).text(), /AI-asszisztens/);
});

test('mérés: robotok felismerése', async () => {
  const { robotE } = await import('../forras/js/megjelenites.mjs');
  assert.equal(robotE('Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'), true);
  assert.equal(robotE('Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)'), true);
  assert.equal(robotE('Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; OAI-SearchBot/1.0)'), true);
  assert.equal(robotE('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/120.0 Safari/537.36'), true);
  assert.equal(robotE('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', false), false);
  assert.equal(robotE('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'), false);
  assert.equal(robotE('Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0 Mobile Safari/537.36'), false);
  assert.equal(robotE('Mozilla/5.0 (Windows NT 10.0) Chrome/131.0', true), true);
});
