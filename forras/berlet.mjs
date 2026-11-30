// Bérleti díj és házépítési költség: az oldalakba ágyazott, előre kiszámolt adatok (építéskor fut).
import * as S from './js/szamitas.mjs';
import { REGIO_NEV, BP_KERULET_CSOPORT, BP_CSOPORT_NEV } from '../frissito/lakber.mjs';

/**
 * Mennyire követi a lakbér a lakásárat egy régión belül: lakbér ∝ ár^0,6. Az 1 azt jelentené, hogy mindenhol ugyanakkora a bruttó hozam;
 * a valóságban az olcsóbb helyeken magasabb. A 0,6-ot a hirdetési adatokkal vetettük össze: a II. és a XXIII. kerület átlagos lakbére
 * között kb. 2,1-szeres a különbség (ingatlan.com, 2024 ősz), a négyzetméterárak aránya kb. 2,3, a kiadó lakások mérete kb. 1,3-szoros.
 */
export const BERLET_BETA = 0.6;
const ROMAI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI', 'XXII', 'XXIII'];
const HONAP = ['január', 'február', 'március', 'április', 'május', 'június', 'július', 'augusztus', 'szeptember', 'október', 'november', 'december'];
export const honapCimke = (h) => `${h.slice(0, 4)}. ${HONAP[Number(h.slice(5, 7)) - 1]}`;
const megyeRegio = (nev) => S.MEGYEK.find(([, n]) => n === String(nev || '').replace(/ (?:vár)?megye$/, ''))?.[2] || null;

/** A félév hónapjai: '2026-I.' → ['2026-01', … '2026-06'] */
const felevHonapok = (fe) => { const ev = fe.slice(0, 4), masodik = fe.endsWith('II.'); return Array.from({ length: 6 }, (_, i) => `${ev}-${String(i + 1 + (masodik ? 6 : 0)).padStart(2, '0')}`); };
const atlag = (xs) => { const v = xs.filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };

/**
 * { cimke, honap, felev, forras, beta, csoportok: { kulcs: { nev, lakber, meret, ftm2, valt } }, telep: { név: [Ft/m² havonta, mai ár ezer Ft/m², csoportkulcs, kerületcsoport] } }
 * Csoport: budapest, vagy régió + ':mjv' (megyei jogú városok) / ':egyeb'. A település értéke a csoport átlaga a település mai árához igazítva.
 */
export function berletAdat(adat) {
  const lb = adat.lakber, a = adat.arak;
  if (!lb || !a) return null;
  const ho = lb.honap, fe = Object.keys(lb.lakber).sort().at(-1), hok = felevHonapok(fe);
  const elozoEv = `${Number(ho.slice(0, 4)) - 1}${ho.slice(4)}`;
  const csoportok = {};
  const csoport = (rg, mjv) => {
    const kulcs = rg === 'budapest' ? 'budapest' : `${rg}:${mjv ? 'mjv' : 'egyeb'}`;
    if (csoportok[kulcs]) return kulcs;
    const i = rg === 'budapest' ? 0 : mjv ? 1 : 0;
    const L = lb.lakber[fe][rg][i] ?? lb.lakber[fe][rg][0], m = lb.meret[fe][rg][i] ?? lb.meret[fe][rg][0];
    const iFe = atlag(hok.map((h) => lb.index[h]?.[rg])), iMa = lb.index[ho]?.[rg], iElozo = lb.index[elozoEv]?.[rg];
    const szorzo = iFe && iMa ? iMa / iFe : 1;
    csoportok[kulcs] = {
      nev: rg === 'budapest' ? 'Budapest' : `${REGIO_NEV[rg]}, ${mjv ? 'megyei jogú városok' : 'régió'}`,
      lakber: Math.round(L * 1000), meret: Math.round(m), ftm2: Math.round(((L * 1000) / m) * szorzo), indexSzorzo: Math.round(szorzo * 1000) / 1000,
      valt: iElozo && iMa ? Math.round((iMa / iElozo - 1) * 1000) / 10 : null,
    };
    return kulcs;
  };
  // A települések mai becsült ára és a csoportjuk
  const sorok = [];
  for (const [kod, u] of Object.entries(a.egysegek)) {
    const rg = u.m === '01' ? 'budapest' : megyeRegio(a.megyek[u.m]?.n);
    if (!rg || !lb.lakber[fe]?.[rg]) continue;
    const be = S.arBecsles(adat, u, 'o', { visszaEv: 2 });
    if (!be) continue;
    const mjv = rg !== 'budapest' && /megyei jogú/.test(adat.hnt?.[kod]?.[4] || '');
    const db = u.s.od?.[be.alapIx] || 1;
    const bpCs = u.m === '01' ? BP_KERULET_CSOPORT[/^Budapest ([IVX]+)\. kerület$/.exec(u.n)?.[1]] || null : null;
    sorok.push({ nev: u.n, rg, mjv, ar: be.ar, db, kulcs: csoport(rg, mjv), bpCs });
  }
  // Viszonyítási ár: Budapesten a kerületek, a megyei jogú városoknál a régió megyei jogú városai, egyébként a régió összes települése
  // (a KSH „régió összesen” lakbére is a régió egészére szól), az adásvételek számával súlyozva
  const ref = {};
  for (const s of sorok) {
    const kulcsok = s.rg === 'budapest' ? ['budapest'] : [`${s.rg}:egyeb`, ...(s.mjv ? [`${s.rg}:mjv`] : [])];
    for (const k of kulcsok) { const r = (ref[k] ??= { o: 0, d: 0 }); r.o += s.ar * s.db; r.d += s.db; }
  }
  const telep = {};
  for (const s of sorok) {
    const r = ref[s.kulcs];
    const tenyezo = r?.d ? (s.ar / (r.o / r.d)) ** BERLET_BETA : 1;
    telep[s.nev] = [Math.round(csoportok[s.kulcs].ftm2 * tenyezo), Math.round(s.ar), s.kulcs, s.bpCs];
  }
  for (const [k, r] of Object.entries(ref)) if (csoportok[k]) csoportok[k].refAr = Math.round(r.o / r.d);
  const bpValt = Object.fromEntries(Object.keys(BP_CSOPORT_NEV).map((c) => {
    const ma = lb.bpIndex?.[ho]?.[c], el = lb.bpIndex?.[elozoEv]?.[c];
    return [c, { nev: BP_CSOPORT_NEV[c], valt: ma && el ? Math.round((ma / el - 1) * 1000) / 10 : null }];
  }));
  return { cimke: honapCimke(ho), honap: ho, felev: `${fe.slice(0, 4)}. ${fe.endsWith('II.') ? 'második' : 'első'} félév`, forras: lb.forras, beta: BERLET_BETA, csoportok, bpValt, telep };
}

/**
 * Házépítés: megyénként az új családi házak fajlagos költsége a legutóbbi évben (ezer Ft/m²), és a lakásépítési
 * költségindex szorzója a legutóbbi negyedévre. { ev, negyedev, szorzo, megyek: { kód: [név, ezer Ft/m² (ev), régió?] }, orszagos, munkaero, anyag, forras, indexForras }
 */
export function epKoltsegAdat(adat) {
  const e = adat.epKoltseg;
  if (!e) return null;
  const i = e.evek.length - 1, ev = e.evek[i], ix = e.index;
  const evNegyedek = ix.negyedevek.filter((q) => q[0] === ev);
  const utolso = ix.negyedevek.at(-1);
  const alap = atlag(evNegyedek.map((q) => q[2])) || 100;
  const szorzo = utolso[2] / alap;
  const megyek = {};
  for (const [kod, n] of S.MEGYEK) {
    const kulcs = kod === 'budapest' ? 'Budapest' : n;
    const sor = e.tipusok.csaladi[kulcs] || e.tipusok.csaladi[`${n} megye`] || e.tipusok.csaladi[`${n} vármegye`];
    const tobb = e.tipusok.tobblakasos?.[kulcs], bov = e.tipusok.bovites?.[kulcs];
    // Ha a legutóbbi évben nincs adat (kevés építkezés), az előző év, a költségindexszel ugyanarra a negyedévre hozva
    let v = sor?.[i], evV = ev;
    if (v == null && sor?.[i - 1] != null) { v = sor[i - 1]; evV = ev - 1; }
    megyek[kod] = { nev: n, csaladi: v ?? null, csaladiEv: evV, tobblakasos: tobb?.[i] ?? null, bovites: bov?.[i] ?? null, elozo: sor?.[i - 1] ?? null };
  }
  const orsz = e.tipusok.csaladi['Ország összesen'];
  const elozoEvSzorzo = (() => { const q = ix.negyedevek.filter((x) => x[0] === ev - 1); const a0 = atlag(q.map((x) => x[2])); return a0 ? alap / a0 : null; })();
  return {
    ev, negyedev: `${utolso[0]}. ${utolso[1]} negyedév`, szorzo: Math.round(szorzo * 1000) / 1000, elozoEvSzorzo: elozoEvSzorzo && Math.round(elozoEvSzorzo * 1000) / 1000,
    munkaeroValt: Math.round(((utolso[3] / (atlag(evNegyedek.map((q) => q[3])) || 100)) - 1) * 1000) / 10,
    anyagValt: Math.round(((utolso[4] / (atlag(evNegyedek.map((q) => q[4])) || 100)) - 1) * 1000) / 10,
    orszagos: { csaladi: orsz?.[i] ?? null, elozo: orsz?.[i - 1] ?? null, tobblakasos: e.tipusok.tobblakasos?.['Ország összesen']?.[i] ?? null },
    megyek, forras: e.forras, indexForras: e.indexForras,
  };
}
