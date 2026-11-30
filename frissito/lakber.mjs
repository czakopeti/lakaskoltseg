// KSH–ingatlan.com lakbérindex (kísérleti statisztika, havonta): átlagos kínálati lakbér félévente régiónként
// (külön a megyei jogú városokra) és havi lakbérindex régiónként és Budapest kerületcsoportjaira.
// A havi kiadvány Excel-melléklete szabályos címen érhető el, a legutóbbi hónapot visszafelé keresve találjuk meg.
import { xlsxLap } from './hnt.mjs';

const HONAP_EN = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const HONAP_ROVID = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
export const LAKBER = {
  nev: 'KSH–ingatlan.com lakbérindex (kísérleti statisztika)',
  oldal: (ev, ho) => `https://www.ksh.hu/s/en/experimental-statistics/publications/hcsoingatlancom-rent-index-${HONAP_EN[ho - 1]}-${ev}/`,
  url: (ev, ho) => `${LAKBER.oldal(ev, ho)}table-attachment.xlsx`,
};
// A régiók a táblában ebben a sorrendben vannak (az indexlapon a „National” után, a szint- és méretlapon Budapest után)
export const REGIOK = ['budapest', 'pest', 'kozep_dunantul', 'nyugat_dunantul', 'del_dunantul', 'eszak_magyarorszag', 'eszak_alfold', 'del_alfold'];
export const REGIO_NEV = { budapest: 'Budapest', pest: 'Pest', kozep_dunantul: 'Közép-Dunántúl', nyugat_dunantul: 'Nyugat-Dunántúl', del_dunantul: 'Dél-Dunántúl', eszak_magyarorszag: 'Észak-Magyarország', eszak_alfold: 'Észak-Alföld', del_alfold: 'Dél-Alföld' };
export const BP_CSOPORTOK = ['budai_hegyvideki', 'budai_egyeb', 'pesti_belso', 'pesti_atmeneti', 'pesti_kulso'];
// KSH-módszertan: Budai hegyvidéki: I, II, XII; budai egyéb: III, XI, XXII; pesti belső: V–IX; átmeneti és külső: a többi
export const BP_KERULET_CSOPORT = { I: 'budai_hegyvideki', II: 'budai_hegyvideki', XII: 'budai_hegyvideki', III: 'budai_egyeb', XI: 'budai_egyeb', XXII: 'budai_egyeb', V: 'pesti_belso', VI: 'pesti_belso', VII: 'pesti_belso', VIII: 'pesti_belso', IX: 'pesti_belso', IV: 'pesti_atmeneti', X: 'pesti_atmeneti', XIII: 'pesti_atmeneti', XIV: 'pesti_atmeneti', XIX: 'pesti_atmeneti', XX: 'pesti_atmeneti', XV: 'pesti_kulso', XVI: 'pesti_kulso', XVII: 'pesti_kulso', XVIII: 'pesti_kulso', XXI: 'pesti_kulso', XXIII: 'pesti_kulso' };
export const BP_CSOPORT_NEV = { budai_hegyvideki: 'budai hegyvidéki kerületek (I., II., XII.)', budai_egyeb: 'egyéb budai kerületek (III., XI., XXII.)', pesti_belso: 'pesti belső kerületek (V.–IX.)', pesti_atmeneti: 'pesti átmeneti kerületek', pesti_kulso: 'pesti külső kerületek' };

const szam = (x) => (x === '' || x == null || Number.isNaN(Number(x)) ? null : Number(x));

/** Egy indexlap első (2021 = 100) blokkja: { 'ÉÉÉÉ-HH': [értékek oszloponként] }. */
function indexBlokk(lap, oszlopok) {
  const ki = {};
  let ev = null, bent = false;
  for (const r of lap) {
    const elso = String(r[0] ?? '');
    if (/=\s*100/.test(elso)) { if (bent) break; bent = /^\d{4}\s*=\s*100/.test(elso); continue; }
    if (!bent) continue;
    if (/^\d{4}/.test(elso)) ev = Number(elso.slice(0, 4));
    const ho = HONAP_ROVID[String(r[1] ?? '').trim()];
    if (!ev || !ho) continue;
    ki[`${ev}-${String(ho).padStart(2, '0')}`] = oszlopok.map((i) => szam(r[i]));
  }
  return ki;
}
/** Félévi lap (szint vagy méret): { 'ÉÉÉÉ-I.': { budapest: [össz], pest: [össz, mjv], ... } } */
function felevLap(lap) {
  const ki = {};
  let ev = null;
  for (const r of lap) {
    if (/^\d{4}$/.test(String(r[0] ?? '').trim())) ev = Number(r[0]);
    const f = String(r[1] ?? '').trim();
    if (!ev || !/^I{1,2}\.$/.test(f)) continue;
    const sor = { budapest: [szam(r[2])] };
    REGIOK.slice(1).forEach((rg, i) => { sor[rg] = [szam(r[3 + i * 2]), szam(r[4 + i * 2])]; });
    if (sor.budapest[0] != null) ki[`${ev}-${f}`] = sor;
  }
  return ki;
}

/** A munkafüzetből: { index, bpIndex, lakber, meret } (ezer Ft, m², 2021 = 100). */
export function lakberFeldolgoz(buf) {
  const l1 = xlsxLap(buf, 2), l2 = xlsxLap(buf, 3), l3 = xlsxLap(buf, 4), l4 = xlsxLap(buf, 5);
  if (!l1 || !l2 || !l3 || !l4) return null;
  // Indexlap: 0 év, 1 hó, 2 országos, 3 Budapest … 10 Dél-Alföld
  const idx = indexBlokk(l1, [2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const bp = indexBlokk(l2, [3, 4, 5, 6, 7]);
  const index = Object.fromEntries(Object.entries(idx).map(([h, v]) => [h, { orszagos: v[0], ...Object.fromEntries(REGIOK.map((rg, i) => [rg, v[i + 1]])) }]));
  const bpIndex = Object.fromEntries(Object.entries(bp).map(([h, v]) => [h, Object.fromEntries(BP_CSOPORTOK.map((c, i) => [c, v[i]]))]));
  return { index, bpIndex, lakber: felevLap(l3), meret: felevLap(l4) };
}

/** null, ha hihető: van friss havi index, minden régióra félévi lakbér, értelmes tartományban. */
export function lakberHiheto(x) {
  if (!x) return 'nem olvasható a tábla';
  const ho = Object.keys(x.index).sort().at(-1), fe = Object.keys(x.lakber).sort().at(-1);
  if (!ho || Object.keys(x.index).length < 60) return 'kevés havi index van benne';
  if (!fe) return 'nincs benne átlagos lakbér';
  const sor = x.lakber[fe];
  for (const rg of REGIOK) {
    const v = sor[rg]?.[0];
    if (!(v > 40 && v < 1500)) return `furcsa az átlagos lakbér (${REGIO_NEV[rg]}: ${v} ezer Ft)`;
  }
  if (!(x.meret[fe]?.budapest?.[0] > 25 && x.meret[fe].budapest[0] < 150)) return 'furcsa a kiadó lakások átlagos mérete';
  return null;
}

/** A keresendő hónapok a mai naptól visszafelé (a KSH a hónap utáni hónapban, kb. 10-én közli). */
export function keresendoHonapok(ma, db = 4) {
  let ev = Number(ma.slice(0, 4)), ho = Number(ma.slice(5, 7));
  const ki = [];
  for (let i = 0; i < db; i++) { ho--; if (ho === 0) { ho = 12; ev--; } ki.push([ev, ho]); }
  return ki;
}
