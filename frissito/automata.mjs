// Önálló frissítők (KSH éves infláció, PMÁP-kamat, KSH lakás-négyzetméterárak): azok a számok, amelyeket a gép maga is be tud hozni a hivatalos forrásból.
// Mindegyik ugyanúgy működik: letölti az oldalt, kiolvassa a számot, és csak akkor írja át az adatot,
// ha a szám hihető. Ha a kiolvasás nem sikerül, vagy a szám valószínűtlenül nagyot ugrik, a régi érték marad,
// és a jelentésbe kerül (a workflow ebből jegyet nyit). Minden átírás a data/valtozasok.json naplóba is bekerül.
import { olvas, ir, maBudapest, GYOKER } from '../forras/adat.mjs';
import { szovegge } from './figyelo.mjs';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { IA, nevlista, tomorit, hiheto as iaHiheto, arindex, ARINDEX_URL, ARINDEX_OLDAL, KERESET, keresetFeldolgoz, keresetHiheto } from './ingatlanadattar.mjs';
import { ARJOV, arJovFeldolgoz, arJovHiheto } from './eurostat.mjs';
import { HNT, xlsxLap, hntFeldolgoz, hntHiheto } from './hnt.mjs';
import { KSHMON, jarasKeresetFeldolgoz, jarasKeresetHiheto } from './kshmonitor.mjs';
import { LAKBER, lakberFeldolgoz, lakberHiheto, keresendoHonapok } from './lakber.mjs';
import { EPKOLT, EPINDEX, epKoltsegFeldolgoz, epIndexFeldolgoz, epKoltsegHiheto, latin2 } from './epitesikoltseg.mjs';

const szam = (s) => Number(String(s).replace(',', '.'));
const hu = (n) => String(n).replace('.', ',');

/** A KSH decemberi gyorstájékoztatójából (angol változat) az adott év átlagos inflációja, vagy null. */
export function kshEvesInflacio(html, ev) {
  const t = szovegge(html);
  // „In 2025, prices were up by 4.4% on average compared to the previous year.”
  const a = t.match(new RegExp(`In ${ev},? (?:consumer )?prices (?:were|went) (up|down) by (-?[\\d.]+)% on average`, 'i'));
  // A cím: „Prices increase by 3.3% in December and by 4.4% on average in 2025”, illetve „… and 3.7% higher on average in 2024”
  const b = t.match(new RegExp(`(?:by )?(-?[\\d.]+)% (?:(higher|lower) )?on average in ${ev}`, 'i'));
  const x = a ? (a[1].toLowerCase() === 'down' ? -1 : 1) * szam(a[2]) : null;
  const y = b ? (b[2]?.toLowerCase() === 'lower' ? -1 : 1) * szam(b[1]) : null;
  if (x == null && y == null) return null;
  if (x != null && y != null && x !== y) return null; // a két hely ellentmond: inkább ember nézze meg
  return x ?? y;
}
export const kshUrl = (ev) => `https://www.ksh.hu/en/first-releases/far/efar${String(ev).slice(2)}12.html`;

/** Az Államkincstár PMÁP-oldaláról a meghirdetett kamat („KAMAT: 4,50%”), vagy null. */
export function pmapKamat(html) {
  const m = szovegge(html).match(/KAMAT:?\s*(\d{1,2}(?:[.,]\d{1,2})?)\s*%/);
  return m ? szam(m[1]) : null;
}

// A KSH STADAT-táblák angol HTML-je: a „Country” sorok településtípusonként, a használt és az új lakásokra külön.
const TIPUS_EN = [['capital', 'fovaros'], ['county seats', 'megyeszekhely'], ['towns', 'varos'], ['villages', 'kozseg'], ['total', 'orszag']];
const REGIO_EN = { budapest: 'budapest', pest: 'pest', 'central transdanubia': 'kozep_dunantul', 'western transdanubia': 'nyugat_dunantul', 'southern transdanubia': 'del_dunantul', 'northern hungary': 'eszak_magyarorszag', 'northern great plain': 'eszak_alfold', 'southern great plain': 'del_alfold' };
const REGIO_TIPUS = { capital: 'fovaros', 'county seats': 'megyeszekhely', towns: 'varos', villages: 'kozseg', together: 'egyutt' };
const cellaSzoveg = (c) => c.replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

/** A lak0025 táblából: { evek, hasznalt: {tipus: [..]}, uj: {...} }, vagy null, ha a szerkezet nem a várt. */
export function kshLakasar(html) {
  const sorok = [...String(html).matchAll(/<tr[\s\S]*?<\/tr>/gi)].map((m) => [...m[0].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((c) => cellaSzoveg(c[1])));
  const fej = sorok.find((s) => s.filter((c) => /^(19|20)\d\d$/.test(c)).length >= 3);
  if (!fej) return null;
  const evek = fej.filter((c) => /^(19|20)\d\d$/.test(c)).map(Number);
  const ki = { evek, hasznalt: {}, uj: {} };
  let resz = null, regio = '';
  for (const s of sorok) {
    const sor = s.join(' ');
    if (/second-hand/i.test(sor) && s.filter(Boolean).length <= 2) { resz = 'hasznalt'; continue; }
    if (/new dwellings/i.test(sor) && s.filter(Boolean).length <= 2) { resz = 'uj'; continue; }
    const i = s.findIndex((c) => REGIO_TIPUS[c.toLowerCase()] || c.toLowerCase() === 'total');
    if (i < 0) continue;
    if (i > 0 && s[i - 1]) regio = s[i - 1];
    if (!resz) continue;
    const ertekek = s.slice(i + 1).map((c) => (c === '..' || c === '' ? null : Number(c.replace(/[,\s]/g, ''))));
    if (ertekek.length !== evek.length || ertekek.some((x) => x !== null && !Number.isFinite(x))) return null;
    const t = s[i].toLowerCase();
    if (/^country$/i.test(regio)) { const k = TIPUS_EN.find(([en]) => en === t)?.[1]; if (k) ki[resz][k] = ertekek; }
    else if (resz === 'hasznalt' && REGIO_EN[regio.toLowerCase()] && REGIO_TIPUS[t]) ((ki.hasznaltRegio ??= {})[REGIO_EN[regio.toLowerCase()]] ??= {})[REGIO_TIPUS[t]] = ertekek;
  }
  for (const r of ['hasznalt', 'uj']) if (TIPUS_EN.some(([, k]) => !ki[r][k])) return null;
  // A régiós sorok csak akkor kellenek, ha mind a nyolc régió megvan, hiánytalanul
  const rg = ki.hasznaltRegio;
  if (!rg || Object.values(REGIO_EN).some((k) => !rg[k]) || Object.values(rg).some((x) => Object.values(x).some((sor) => sor.some((v) => v == null || v <= 0)))) delete ki.hasznaltRegio;
  return ki;
}

/** A régi és az új táblázat összevetése: a régi évek legfeljebb 15%-kal módosulhatnak, az új év az előzőhöz képest −30% és +60% között. */
export function lakasarHiheto(regi, uj) {
  if (!uj || !regi.evek.every((e) => uj.evek.includes(e))) return 'hiányzik egy korábbi év';
  for (const r of ['hasznalt', 'uj']) for (const [t, sor] of Object.entries(uj[r])) {
    if (r === 'hasznalt' && sor.some((x) => x == null || x <= 0)) return `hiányzó érték: használt, ${t}`;
    for (const [i, e] of uj.evek.entries()) {
      const j = regi.evek.indexOf(e), x = sor[i];
      if (x == null) continue;
      if (j >= 0 && regi[r][t][j] != null && Math.abs(x / regi[r][t][j] - 1) > 0.15) return `${e}, ${t}: ${regi[r][t][j]} helyett ${x}`;
      const elozo = sor[i - 1];
      if (j < 0 && elozo != null && (x / elozo < 0.7 || x / elozo > 1.6)) return `${e}, ${t}: ${elozo} után ${x}`;
    }
  }
  return null;
}

/** Hihetőség: tartományon belül, és a régihez képest legfeljebb ugras százalékponttal tér el (ha van régi). */
export function hiheto(uj, regi, { min, max, ugras }) {
  if (!Number.isFinite(uj) || uj < min || uj > max) return false;
  return regi == null || Math.abs(uj - regi) <= ugras;
}

/** Bináris letöltés (xlsx). 404 esetén null. */
async function binLetolt(url, ido = 60000) {
  const r = await fetch(url, { signal: AbortSignal.timeout(ido), headers: { 'user-agent': 'Mozilla/5.0 (Ingatlanmerleg frissito)' } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}
async function letolt(url, ido = 30000) {
  const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (onallo-frissito; +https://github.com/czakopeti/lakaskoltseg)', 'accept-language': 'hu,en' }, redirect: 'follow', signal: AbortSignal.timeout(ido) });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
}

/**
 * Futtatás. Visszaad: { ma, atirt: [{mi, regi, uj, forras}], gond: [{nev, url, ok}] }.
 * leto: tesztben cserélhető letöltő (url → html | null, ha nincs ilyen oldal).
 */
export async function futtat({ leto = letolt, binLeto = binLetolt, ma = maBudapest() } = {}) {
  const j = { ma, atirt: [], gond: [] };
  const naplo = olvas('data/valtozasok.json');

  // 1. Az előző évi átlagos infláció (a KSH január közepén közli). Január 8-tól nézzük, amíg meg nem jelenik.
  const inf = olvas('data/inflacio.json');
  const elozo = String(Number(ma.slice(0, 4)) - 1);
  if (!inf.evek[elozo] && ma.slice(5) >= '01-08') {
    const url = kshUrl(elozo);
    try {
      const html = await leto(url);
      if (html != null) {
        const p = kshEvesInflacio(html, elozo);
        const regi = inf.evek[String(Number(elozo) - 1)]?.szazalek;
        if (p == null) j.gond.push({ nev: `KSH: a ${elozo}. évi átlagos infláció`, url, ok: 'Az oldal megvan, de nem találtam rajta az éves átlagot (vagy két helyen mást ír).' });
        else if (!hiheto(p, regi, { min: -5, max: 40, ugras: 12 })) j.gond.push({ nev: `KSH: a ${elozo}. évi átlagos infláció`, url, ok: `Valószínűtlen érték: ${hu(p)}% (előző év: ${hu(regi)}%). Nem írtam át.` });
        else {
          inf.evek[elozo] = { szazalek: p, forras: { nev: `KSH: Fogyasztói árak, ${elozo}. december`, url, kelt: ma } };
          j.atirt.push({ mi: `A ${elozo}. évi átlagos infláció (KSH)`, regi: null, uj: p, url });
        }
      } // 404: még nem jelent meg, a figyelő január 15-től szól
    } catch (e) { j.gond.push({ nev: `KSH: a ${elozo}. évi átlagos infláció`, url, ok: String(e.message || e) }); }
  }
  if (inf.evek[elozo]) inf.ellenorizve = ma;
  ir('data/inflacio.json', inf);

  // 2. A Prémium Magyar Állampapír kamata (a bérlés vagy vétel kockázatmentes hozama).
  const sz = olvas('data/szabalyok.json');
  const t = sz.temak.find((x) => x.id === 'berles_vetel')?.tetelek.find((x) => x.kulcs === 'allampapir');
  if (t) {
    const url = t.forras.url;
    try {
      const html = await leto(url);
      const k = html == null ? null : pmapKamat(html);
      const regi = t.ertek.szazalek;
      if (k == null) j.gond.push({ nev: 'Államkincstár: a Prémium Magyar Állampapír kamata', url, ok: 'Nem találtam a „KAMAT: x%” sort az oldalon. Lehet, hogy átszervezték.' });
      else if (!hiheto(k, regi, { min: 0, max: 30, ugras: 8 })) j.gond.push({ nev: 'Államkincstár: a Prémium Magyar Állampapír kamata', url, ok: `Valószínűtlen érték: ${hu(k)}% (eddig: ${hu(regi)}%). Nem írtam át.` });
      else {
        if (k !== regi) {
          t.ertek.szazalek = k;
          t.forras.kelt = ma;
          j.atirt.push({ mi: 'A Prémium Magyar Állampapír kamata (Államkincstár)', regi, uj: k, url });
        }
        t.ellenorizve = ma;
      }
    } catch (e) { j.gond.push({ nev: 'Államkincstár: a Prémium Magyar Állampapír kamata', url, ok: String(e.message || e) }); }
    ir('data/szabalyok.json', sz);
  }

  // 3. A lakások átlagos négyzetméterára településtípusonként (KSH STADAT, évente egyszer bővül)
  const la = olvas('data/lakasar.json');
  try {
    const html = await leto(la.letoltes);
    const uj = html == null ? null : kshLakasar(html);
    const gond = uj ? lakasarHiheto(la, uj) : 'nem találtam a várt táblázatot (az országos sorokat településtípusonként)';
    if (gond) j.gond.push({ nev: 'KSH: a lakások átlagos négyzetméterára', url: la.forras.url, ok: `${gond}. Nem írtam át.` });
    else {
      const ujEv = uj.evek[uj.evek.length - 1], regiEv = la.evek[la.evek.length - 1];
      if (!uj.hasznaltRegio) j.gond.push({ nev: 'KSH: a lakások átlagos négyzetméterára régiónként', url: la.forras.url, ok: 'A régiós sorokat nem találtam hiánytalanul. Az országos adatot átírtam, a régiósat nem.' });
      const valtozott = JSON.stringify([uj.evek, uj.hasznalt, uj.uj, uj.hasznaltRegio || la.hasznaltRegio]) !== JSON.stringify([la.evek, la.hasznalt, la.uj, la.hasznaltRegio]);
      if (valtozott) {
        if (ujEv > regiEv) j.atirt.push({ mi: `A lakások ${ujEv}. évi átlagos négyzetméterára, Budapest, használt (KSH, ezer Ft/m²)`, regi: la.hasznalt.fovaros[la.evek.length - 1], uj: uj.hasznalt.fovaros[uj.evek.length - 1], url: la.forras.url });
        else {
          // Ugyanaz az év, módosított adat: az első módosított sort írjuk a naplóba (országos, aztán régiós)
          const sorok = [...Object.entries(uj.hasznalt).map(([t, x]) => [`országos, ${t}`, x, la.hasznalt[t]]), ...Object.entries(uj.hasznaltRegio || {}).flatMap(([r, o]) => Object.entries(o).map(([t, x]) => [`${r}, ${t}`, x, la.hasznaltRegio?.[r]?.[t]]))];
          const elso = sorok.find(([, x, r]) => JSON.stringify(x) !== JSON.stringify(r));
          const i = elso && elso[2] ? elso[1].findIndex((v, k) => v !== elso[2][k]) : -1;
          j.atirt.push(i >= 0
            ? { mi: `A KSH módosította a lakások négyzetméterárát (${uj.evek[i]}, ${elso[0].replace(/_/g, '-')}, használt, ezer Ft/m²${sorok.filter(([, x, r]) => JSON.stringify(x) !== JSON.stringify(r)).length > 1 ? ', és más sorokat is' : ''})`, regi: elso[2][i], uj: elso[1][i], url: la.forras.url }
            : { mi: 'A lakások négyzetméterára régiónként (KSH, használt lakások, új adatsor)', regi: null, uj: null, url: la.forras.url });
        }
        Object.assign(la, { evek: uj.evek, hasznalt: uj.hasznalt, uj: uj.uj }, uj.hasznaltRegio ? { hasznaltRegio: uj.hasznaltRegio } : {});
        la.forras.kelt = ma;
      }
      la.ellenorizve = ma;
      ir('data/lakasar.json', la);
    }
  } catch (e) { j.gond.push({ nev: 'KSH: a lakások átlagos négyzetméterára', url: la.forras.url, ok: String(e.message || e) }); }

  // 4. Valódi eladási árak településenként és utcánként (KSH Ingatlanadattár, évente egyszer bővül)
  const iaNev = 'KSH Ingatlanadattár: eladási árak településenként';
  try {
    const regi = existsSync(join(GYOKER, 'data/ingatlanadattar.json')) ? olvas('data/ingatlanadattar.json') : null;
    const [adat, lista] = [await leto(IA.adat, 180000), await leto(IA.nevek, 60000)];
    if (adat == null || lista == null) j.gond.push({ nev: iaNev, url: IA.oldal, ok: 'Az adatfájl vagy a településlista nem érhető el a megszokott címen.' });
    else {
      const uj = tomorit(JSON.parse(adat.replace(/^\uFEFF/, '')), nevlista(lista));
      const gond = iaHiheto(regi, uj);
      if (gond) j.gond.push({ nev: iaNev, url: IA.oldal, ok: `${gond[0].toUpperCase()}${gond.slice(1)}. Nem írtam át.` });
      else {
        const { utcak, ...fo } = uj;
        const valtozott = !regi || JSON.stringify([fo.evek, fo.megyek, fo.egysegek]) !== JSON.stringify([regi.evek, regi.megyek, regi.egysegek]);
        if (valtozott) {
          const ujEv = fo.evek.at(-1);
          j.atirt.push(regi && regi.evek.at(-1) === ujEv
            ? { mi: `A KSH módosította az Ingatlanadattár ${ujEv}. évi adatait (Budapest, ezer Ft/m²)`, regi: regi.megyek['01'].s.o.at(-1), uj: fo.megyek['01'].s.o.at(-1), url: IA.oldal }
            : { mi: `Megjelentek az Ingatlanadattár ${ujEv}. évi adatai (Budapest, ezer Ft/m²)`, regi: regi ? regi.megyek['01'].s.o.at(-1) : null, uj: fo.megyek['01'].s.o.at(-1), url: IA.oldal });
          ir('data/ingatlanadattar.json', { forras: { nev: 'KSH Ingatlanadattár (a NAV illetékadatai alapján)', url: IA.oldal, letoltes: IA.adat, kelt: ma }, ellenorizve: ma, ...fo });
          utcakIr(utcak);
        } else if (regi) { regi.ellenorizve = ma; ir('data/ingatlanadattar.json', regi); }
      }
    }
  } catch (e) { j.gond.push({ nev: iaNev, url: IA.oldal, ok: String(e.message || e) }); }

  // 5. A KSH negyedéves lakáspiaci árindexe (használt lakások, tiszta árváltozás): a mai ár becsléséhez
  const aiNev = 'KSH: negyedéves lakáspiaci árindex';
  try {
    const regi = existsSync(join(GYOKER, 'data/arindex.json')) ? olvas('data/arindex.json') : null;
    const szoveg = await leto(ARINDEX_URL);
    const uj = szoveg == null ? null : arindex(szoveg);
    const utolso = uj?.negyedevek.at(-1);
    const gond = !uj ? 'nem találtam a „YYYY = 100” blokkot a használt lakások tiszta árindexével'
      : uj.negyedevek.length < 8 ? `csak ${uj.negyedevek.length} negyedév van benne`
      : !(utolso[1] > 20 && utolso[1] < 300) ? `valószínűtlen utolsó érték: ${utolso[1]}`
      : regi && regi.negyedevek.at(-1)[0] > utolso[0] ? `az utolsó negyedév ${utolso[0]}, korábban ${regi.negyedevek.at(-1)[0]} volt` : null;
    if (gond) j.gond.push({ nev: aiNev, url: ARINDEX_OLDAL, ok: `${gond[0].toUpperCase()}${gond.slice(1)}. Nem írtam át.` });
    else {
      if (!regi || JSON.stringify([uj.bazis, uj.negyedevek]) !== JSON.stringify([regi.bazis, regi.negyedevek])) {
        if (!regi || regi.negyedevek.at(-1)[0] !== utolso[0]) j.atirt.push({ mi: `A KSH negyedéves lakásárindexe, ${utolso[0].slice(0, 4)}. ${['I', 'II', 'III', 'IV'][Number(utolso[0].slice(5)) - 1]}. negyedév (használt lakások, ${uj.bazis} = 100)`, regi: null, uj: utolso[1], url: ARINDEX_OLDAL });
      }
      ir('data/arindex.json', { leiras: 'KSH STADAT 18.2.1.8: a használt lakások tiszta árindexe negyedévenként (a megadott év átlaga = 100). A mai ár becsléséhez.', forras: { nev: 'KSH STADAT 18.2.1.8. Lakáspiaci árindex negyedévenként', url: ARINDEX_OLDAL, letoltes: ARINDEX_URL, kelt: regi && JSON.stringify(regi.negyedevek) === JSON.stringify(uj.negyedevek) ? regi.forras.kelt : ma }, ellenorizve: ma, bazis: uj.bazis, negyedevek: uj.negyedevek });
    }
  } catch (e) { j.gond.push({ nev: aiNev, url: ARINDEX_OLDAL, ok: String(e.message || e) }); }

  // 6. Nettó átlagkereset lakóhely szerint, településenként (KSH TIMEA): a megfizethetőségi mutatóhoz
  const kNev = 'KSH TIMEA: nettó átlagkereset településenként';
  try {
    const regi = existsSync(join(GYOKER, 'data/kereset.json')) ? olvas('data/kereset.json') : null;
    const [t, m, mu] = [await leto(KERESET.telep, 180000), await leto(KERESET.megye, 60000), await leto(KERESET.mutato, 60000)];
    if (t == null || m == null) j.gond.push({ nev: kNev, url: KERESET.oldal, ok: 'A TIMEA lekérdezése nem válaszolt a megszokott címen.' });
    else {
      const uj = keresetFeldolgoz(JSON.parse(t), JSON.parse(m), mu ? JSON.parse(mu) : null);
      const gond = keresetHiheto(regi, uj);
      if (gond) j.gond.push({ nev: kNev, url: KERESET.oldal, ok: `${gond[0].toUpperCase()}${gond.slice(1)}. Nem írtam át.` });
      else {
        const valt = !regi || JSON.stringify([uj.evek, uj.telep, uj.megye]) !== JSON.stringify([regi.evek, regi.telep, regi.megye]);
        if (valt && (!regi || regi.evek.at(-1) !== uj.evek.at(-1))) j.atirt.push({ mi: `Nettó átlagkereset lakóhely szerint, ${uj.evek.at(-1)} (KSH TIMEA, Budapest, Ft/hó)`, regi: regi ? regi.megye.Budapest?.at(-1) ?? null : null, uj: uj.megye.Budapest?.at(-1) ?? null, url: KERESET.oldal });
        ir('data/kereset.json', { leiras: 'A teljes munkaidőben alkalmazásban állók nettó átlagkeresete a munkavállalók lakcíme szerint (KSH, TYWN006), Ft/fő/hó. A településkulcs a KSH-törzsszám első négy jegye. Az utolsó év a megnevezés szerint lehet félévi, előzetes adat.', forras: { nev: 'KSH TIMEA: a teljes munkaidőben alkalmazásban állók nettó átlagkeresete lakcím szerint', url: KERESET.oldal, kelt: valt ? ma : regi.forras.kelt }, ellenorizve: ma, megnevezes: uj.megnevezes, evek: uj.evek, megye: uj.megye, telep: uj.telep });
      }
    }
  } catch (e) { j.gond.push({ nev: kNev, url: KERESET.oldal, ok: String(e.message || e) }); }

  // 7. Lakásár és háztartási jövedelem aránya (Eurostat tipsho60): évente frissül
  const ajNev = 'Eurostat: lakásár és jövedelem aránya';
  try {
    const regi = existsSync(join(GYOKER, 'data/arjovedelem.json')) ? olvas('data/arjovedelem.json') : null;
    const szoveg = await leto(ARJOV.url, 60000);
    const uj = szoveg == null ? null : arJovFeldolgoz(JSON.parse(szoveg));
    const gond = !uj ? 'az Eurostat nem válaszolt' : arJovHiheto(regi, uj);
    if (gond) j.gond.push({ nev: ajNev, url: ARJOV.oldal, ok: `${gond[0].toUpperCase()}${gond.slice(1)}. Nem írtam át.` });
    else {
      const valt = !regi || JSON.stringify([uj.evek, uj.lt, uj.ib, uj.becsult]) !== JSON.stringify([regi.evek, regi.lt, regi.ib, regi.becsult]);
      if (valt && (!regi || regi.evek.at(-1) !== uj.evek.at(-1) || regi.lt.at(-1) !== uj.lt.at(-1))) j.atirt.push({ mi: `Lakásár és jövedelem aránya, ${uj.evek.at(-1)} (Eurostat, hosszú távú átlag = 100)`, regi: regi ? regi.lt.at(-1) : null, uj: uj.lt.at(-1), url: ARJOV.oldal });
      ir('data/arjovedelem.json', { leiras: regi?.leiras || 'Eurostat tipsho60: lakásár és háztartási jövedelem aránya, Magyarország.', forras: { nev: ARJOV.nev, url: ARJOV.oldal, letoltes: ARJOV.url, kelt: valt ? (uj.frissitve || ma) : regi.forras.kelt }, ellenorizve: ma, frissitve: uj.frissitve, evek: uj.evek, lt: uj.lt, bazisEv: uj.bazisEv, ib: uj.ib, becsult: uj.becsult });
    }
  } catch (e) { j.gond.push({ nev: ajNev, url: ARJOV.oldal, ok: String(e.message || e) }); }

  // 8. KSH Helységnévtár (a becslő a települések neveit és irányítószámait innen ismeri): évente egy új kiadás.
  // Január 15-től próbáljuk az aktuális évit, amíg meg nem jelenik; utána egész évben nem kell.
  const hNev = 'KSH Helységnévtár';
  const hEv = Number(ma.slice(0, 4));
  const hRegi = existsSync(join(GYOKER, 'data/hnt.json')) ? olvas('data/hnt.json') : null;
  if ((!hRegi || hRegi.ev < hEv) && ma.slice(5) >= '01-15' && binLeto) {
    try {
      const buf = await binLeto(HNT.url(hEv));
      if (buf) {
        const uj = hntFeldolgoz(xlsxLap(buf, 1), xlsxLap(buf, 2));
        const gond = hntHiheto(hRegi, uj);
        if (gond) j.gond.push({ nev: hNev, url: HNT.url(hEv), ok: `${gond[0].toUpperCase()}${gond.slice(1)}. Nem írtam át.` });
        else {
          ir('data/hnt.json', { ...(hRegi || {}), forras: { nev: `KSH Helységnévtár, ${hEv}. január 1.`, url: HNT.oldal, letoltes: HNT.url(hEv), kelt: ma }, ev: hEv, ellenorizve: ma, telepulesek: uj });
          j.atirt.push({ mi: `KSH Helységnévtár, ${hEv}. január 1. (települések száma)`, regi: hRegi ? Object.keys(hRegi.telepulesek).length : null, uj: Object.keys(uj).length, url: HNT.oldal });
        }
      } // 404: még nem jelent meg
    } catch (e) { j.gond.push({ nev: hNev, url: HNT.url(hEv), ok: String(e.message || e) }); }
  }

  // 9. KSH-monitor: járási bruttó átlagkereset lakóhely szerint (negyedévente frissül, az ár/jövedelem oldal járási táblája használja)
  const jkNev = 'KSH-monitor, járási keresetek';
  try {
    const js = await leto(KSHMON.url);
    const uj = jarasKeresetFeldolgoz(js);
    const gond = jarasKeresetHiheto(uj);
    if (gond) j.gond.push({ nev: jkNev, url: KSHMON.oldal, ok: `${gond[0].toUpperCase()}${gond.slice(1)}. A régi adat marad.` });
    else {
      const regi = existsSync(join(GYOKER, 'data/jaras_kereset.json')) ? olvas('data/jaras_kereset.json') : null;
      // A frissítés dátuma az oldalon, a járási térkép alatt
      let kelt = ma;
      try { const html = await leto(KSHMON.oldal); const m = /keresetek-6[\s\S]*?Frissítve:\s*<span>\s*(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})/.exec(html); if (m) kelt = `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`; } catch { /* marad a mai */ }
      const valtozott = !regi || regi.idoszak !== uj.idoszak || JSON.stringify(regi.ertek) !== JSON.stringify(uj.ertek);
      ir('data/jaras_kereset.json', { ...(regi || {}), forras: { ...(regi?.forras || {}), nev: KSHMON.nev, url: KSHMON.oldal, kelt: valtozott ? kelt : regi.forras.kelt }, ellenorizve: ma, idoszak: uj.idoszak, ertek: uj.ertek });
      if (valtozott) j.atirt.push({ mi: `Járási bruttó átlagkereset, ${uj.idoszak} (Budakeszi járás, ezer Ft)`, regi: regi?.ertek?.['Budakeszi járás'] ?? null, uj: uj.ertek['Budakeszi járás'] ?? null, url: KSHMON.oldal });
    }
  } catch (e) { j.gond.push({ nev: jkNev, url: KSHMON.oldal, ok: String(e.message || e) }); }

  // 10. KSH–ingatlan.com lakbérindex: a legutóbbi havi kiadvány Excel-melléklete (a bérleti díj kalkulátorhoz)
  const lbNev = 'KSH–ingatlan.com lakbérindex';
  if (binLeto) {
    const lbRegi = existsSync(join(GYOKER, 'data/lakber.json')) ? olvas('data/lakber.json') : null;
    try {
      let talalt = null;
      for (const [ev, ho] of keresendoHonapok(ma)) {
        const h = `${ev}-${String(ho).padStart(2, '0')}`;
        if (lbRegi && lbRegi.honap >= h) break; // ennél frissebb már megvan
        const buf = await binLeto(LAKBER.url(ev, ho));
        if (buf && buf.length > 1000 && buf[0] === 0x50 && buf[1] === 0x4b) { talalt = { ev, ho, h, buf }; break; }
      }
      if (talalt) {
        const x = lakberFeldolgoz(talalt.buf);
        const gond = lakberHiheto(x);
        if (gond) j.gond.push({ nev: lbNev, url: LAKBER.oldal(talalt.ev, talalt.ho), ok: `${gond[0].toUpperCase()}${gond.slice(1)}. A régi adat marad.` });
        else {
          const tol = `${Number(talalt.h.slice(0, 4)) - 4}`;
          const vag = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => k >= tol));
          ir('data/lakber.json', { ...(lbRegi || {}), forras: { nev: LAKBER.nev, url: LAKBER.oldal(talalt.ev, talalt.ho), letoltes: LAKBER.url(talalt.ev, talalt.ho), kelt: ma }, ellenorizve: ma, honap: talalt.h, index: vag(x.index), bpIndex: vag(x.bpIndex), lakber: vag(x.lakber), meret: vag(x.meret) });
          j.atirt.push({ mi: `Lakbérindex, ${talalt.h} (országos, 2021 = 100)`, regi: lbRegi ? lbRegi.index?.[lbRegi.honap]?.orszagos?.toFixed(1) : null, uj: x.index[talalt.h]?.orszagos?.toFixed(1) ?? null, url: LAKBER.oldal(talalt.ev, talalt.ho) });
        }
      }
    } catch (e) { j.gond.push({ nev: lbNev, url: 'https://www.ksh.hu/s/en/experimental-statistics/publications/', ok: String(e.message || e) }); }
  }

  // 11. Fajlagos lakásépítési költség (évente) és lakásépítési költségindex (negyedévente), a házépítési kalkulátorhoz
  const ekNev = 'KSH lakásépítési költség';
  if (binLeto) {
    try {
      const [kb, ib] = [await binLeto(EPKOLT.url), await binLeto(EPINDEX.url)];
      const k = kb && epKoltsegFeldolgoz(latin2(kb)), ix = ib && epIndexFeldolgoz(latin2(ib));
      const gond = epKoltsegHiheto(k, ix);
      if (gond) j.gond.push({ nev: ekNev, url: EPKOLT.oldal, ok: `${gond[0].toUpperCase()}${gond.slice(1)}. A régi adat marad.` });
      else {
        const regi = existsSync(join(GYOKER, 'data/epitesi_koltseg.json')) ? olvas('data/epitesi_koltseg.json') : null;
        const evek = k.evek.slice(-8), n = k.evek.length - evek.length;
        const tipusok = Object.fromEntries(Object.entries(k.tipusok).map(([t, o]) => [t, Object.fromEntries(Object.entries(o).map(([nev, v]) => [nev, v.slice(n)]))]));
        const valtK = !regi || JSON.stringify(regi.tipusok) !== JSON.stringify(tipusok), valtI = !regi || JSON.stringify(regi.index) !== JSON.stringify(ix);
        ir('data/epitesi_koltseg.json', { ...(regi || {}), forras: { nev: EPKOLT.nev, url: EPKOLT.oldal, letoltes: EPKOLT.url, kelt: valtK ? ma : regi.forras.kelt }, indexForras: { nev: EPINDEX.nev, url: EPINDEX.oldal, letoltes: EPINDEX.url, kelt: valtI ? ma : regi.indexForras.kelt }, ellenorizve: ma, evek, tipusok, index: ix });
        if (valtK) j.atirt.push({ mi: `Fajlagos lakásépítési költség, új családi ház, országos, ${evek.at(-1)} (ezer Ft/m²)`, regi: regi?.tipusok?.csaladi?.['Ország összesen']?.at(-1) ?? null, uj: tipusok.csaladi['Ország összesen']?.at(-1) ?? null, url: EPKOLT.oldal });
        if (valtI && regi) j.atirt.push({ mi: 'Lakásépítési költségindex, legutóbbi negyedév', regi: regi.index?.negyedevek?.at(-1)?.slice(0, 3).join(' ') ?? null, uj: ix.negyedevek.at(-1).slice(0, 3).join(' '), url: EPINDEX.oldal });
      }
    } catch (e) { j.gond.push({ nev: ekNev, url: EPKOLT.oldal, ok: String(e.message || e) }); }
  }

  for (const a of j.atirt) naplo.bejegyzesek.unshift({ datum: ma, mi: a.mi, regi: a.regi, uj: a.uj, forras: a.url, gepi: true });
  if (j.atirt.length) ir('data/valtozasok.json', naplo);
  return j;
}

/** Utcák vármegyénként: soronként egy település, hogy a git-különbség olvasható maradjon. */
function utcakIr(utcak) {
  mkdirSync(join(GYOKER, 'data/utcak'), { recursive: true });
  for (const [m, tel] of Object.entries(utcak)) {
    writeFileSync(join(GYOKER, `data/utcak/${m}.json`), `{\n${Object.entries(tel).map(([k, l]) => `${JSON.stringify(k)}: ${JSON.stringify(l)}`).join(',\n')}\n}\n`);
  }
}

/** A jegy szövege (csak a gondok; az átírások a commitban és a naplóban látszanak). */
export function jegySzoveg(j) {
  if (!j.gond.length) return '';
  return `## Az önálló frissítő nem tudott frissíteni\n\nA régi érték maradt. Nézd meg a forrást, és ha kell, írd át kézzel.\n\n${j.gond.map((g) => `- [${g.nev}](${g.url})\n  Ok: ${g.ok}`).join('\n')}\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const j = await futtat();
  console.error(`Önálló frissítők: átírva ${j.atirt.length}, gond ${j.gond.length}`);
  for (const a of j.atirt) console.error(`  ${a.mi}: ${a.regi ?? '–'} → ${a.uj}`);
  process.stdout.write(jegySzoveg(j));
}
