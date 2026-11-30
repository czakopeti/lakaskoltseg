// Az adatfájlok betöltése és összefésülése egy objektumba (az építő, a frissítők és a tesztek közös belépője).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

export const GYOKER = join(dirname(fileURLToPath(import.meta.url)), '..');

export function olvas(rel) { return JSON.parse(readFileSync(join(GYOKER, rel), 'utf8')); }
export function ir(rel, obj) {
  // Számlisták egy sorban, hogy a git-különbség olvasható maradjon
  const s = JSON.stringify(obj, null, 2).replace(/\[\s*((?:-?[\d.]+|null)(?:,\s*(?:-?[\d.]+|null))*)\s*\]/g, (m, b) => `[${b.split(/,\s*/).join(', ')}]`);
  writeFileSync(join(GYOKER, rel), s + '\n');
}

/**
 * 2026. október 1-jétől a hivatalos név ismét megye (Alaptörvény 17. módosítása, 2026. évi XLIX. törvény). A forrásadatokban
 * (NAV, KSH, HNT) még a régi „vármegye” szerepelhet, ezért betöltéskor mindenhol átírjuk; a kulcsokban is.
 */
export function megyeNev(x) {
  // A közterületnevek (Vármegye utca, Vármegyeháza utca) maradnak
  if (typeof x === 'string') return x.replace(/vármegy(?!eház)/g, 'megy');
  if (Array.isArray(x)) return x.map(megyeNev);
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [megyeNev(k), megyeNev(v)]));
  return x;
}

export function betoltAdat() {
  return megyeNev({
    szabalyok: olvas('data/szabalyok.json'),
    inflacio: olvas('data/inflacio.json'),
    allapot: olvas('data/allapot.json'),
    valtozasok: olvas('data/valtozasok.json'),
    lakasar: olvas('data/lakasar.json'),
    arak: olvas('data/ingatlanadattar.json'),
    arindex: olvas('data/arindex.json'),
    kereset: olvas('data/kereset.json'),
    arjov: olvas('data/arjovedelem.json'),
    jarasKereset: existsSync(join(GYOKER, 'data/jaras_kereset.json')) ? olvas('data/jaras_kereset.json') : null,
    hnt: existsSync(join(GYOKER, 'data/hnt.json')) ? olvas('data/hnt.json').telepulesek : null,
    lakber: existsSync(join(GYOKER, 'data/lakber.json')) ? olvas('data/lakber.json') : null,
    epKoltseg: existsSync(join(GYOKER, 'data/epitesi_koltseg.json')) ? olvas('data/epitesi_koltseg.json') : null,
  });
}

/** A mai nap Budapesten, YYYY-MM-DD; az EPIT_DATUM környezeti változóval felülírható (teszthez). */
export function maBudapest() {
  if (process.env.EPIT_DATUM) return process.env.EPIT_DATUM;
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Budapest' }).format(new Date());
}
