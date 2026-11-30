// KSH STADAT: fajlagos lakásépítési költség vármegyénként (18.1.2.7, lak0023, évente) és
// a lakásépítési, munkaerő- és anyagköltség indexe negyedévenként (18.2.1.7, lak0035). ISO-8859-2, pontosvessző.
export const EPKOLT = {
  nev: 'KSH STADAT 18.1.2.7. Fajlagos lakásépítési költség megye és régió szerint',
  url: 'https://www.ksh.hu/stadat_files/lak/hu/lak0023.csv',
  oldal: 'https://www.ksh.hu/stadat_files/lak/hu/lak0023.html',
};
export const EPINDEX = {
  nev: 'KSH STADAT 18.2.1.7. A lakásépítési, munkaerő- és anyagköltség indexe negyedévenként',
  url: 'https://www.ksh.hu/stadat_files/lak/hu/lak0035.csv',
  oldal: 'https://www.ksh.hu/stadat_files/lak/hu/lak0035.html',
};
const BLOKK = [[/^Új családi ház/i, 'csaladi'], [/^Új többszintes/i, 'tobblakasos'], [/^Meglévő épületek bővítés/i, 'bovites'], [/^Együtt/i, 'egyutt']];
const szam = (s) => { const t = String(s ?? '').trim().replace(/\s/g, '').replace(',', '.'); return t === '' || t === '..' || t === '–' ? null : Number(t); };
export const latin2 = (buf) => new TextDecoder('iso-8859-2').decode(buf);

/** lak0023: { evek: [..], tipusok: { csaladi: { 'Budapest': [..], 'Pest': [..], ..., 'Ország összesen': [..] }, ... } } (ezer Ft/m²). */
export function epKoltsegFeldolgoz(szoveg) {
  const sorok = String(szoveg).split(/\r?\n/).map((s) => s.split(';'));
  const fej = sorok.find((s) => s[0] === 'Területi egység neve');
  if (!fej) return null;
  // Ugyanaz az év kétszer is szerepelhet (módszertani váltás): az utolsó oszlopot vesszük
  const evOszlop = new Map();
  fej.forEach((c, i) => { if (/^\d{4}$/.test(c.trim())) evOszlop.set(Number(c), i); });
  const evek = [...evOszlop.keys()].sort((a, b) => a - b);
  const ki = { evek, tipusok: {} };
  let blokk = null;
  for (const s of sorok) {
    const b = BLOKK.find(([re]) => re.test(s[0] || ''));
    if (b && !s[1]) { blokk = b[1]; ki.tipusok[blokk] = {}; continue; }
    if (!blokk || !s[0] || !/megye|főváros|ország/.test(s[1] || '')) continue;
    ki.tipusok[blokk][s[0].trim()] = evek.map((e) => szam(s[evOszlop.get(e)]));
  }
  return ki;
}
/** lak0035: { bazis: 'A 2025. év átlaga = 100,0%', negyedevek: [[év, 'I.', építési, munkaerő, anyag], ...] } (üres negyedévek nélkül). */
export function epIndexFeldolgoz(szoveg) {
  const sorok = String(szoveg).split(/\r?\n/).map((s) => s.split(';'));
  const bazis = sorok.find((s) => /=\s*100/.test(s[0] || ''))?.[0]?.trim();
  if (!bazis) return null;
  const negyedevek = [];
  let ev = null;
  for (const s of sorok) {
    if (/^\d{4}/.test(s[0] || '')) ev = Number(s[0].slice(0, 4));
    if (!ev || !/^I{1,3}V?\.$|^IV\.$/.test((s[1] || '').trim())) continue;
    const v = [szam(s[2]), szam(s[3]), szam(s[4])];
    if (v[0] != null) negyedevek.push([ev, s[1].trim(), ...v]);
  }
  return { bazis, bazisEv: Number(/(\d{4})/.exec(bazis)?.[1]) || null, negyedevek };
}
/** null, ha hihető. */
export function epKoltsegHiheto(k, ix) {
  if (!k?.tipusok?.csaladi) return 'nincs benne a családi házas blokk';
  const ev = k.evek.length - 1;
  const megyek = Object.entries(k.tipusok.csaladi).filter(([n]) => !/régió|Ország|Magyarország/.test(n));
  if (megyek.length < 18) return `csak ${megyek.length} vármegye van benne`;
  const utolso = megyek.map(([, v]) => v[ev]).filter((x) => x != null);
  if (utolso.length < 15) return 'a legutóbbi évben túl sok vármegye hiányzik';
  if (utolso.some((x) => x < 150 || x > 3000)) return 'irreális négyzetméterár van benne';
  if (!ix?.negyedevek?.length || !ix.bazisEv) return 'nem olvasható a költségindex';
  return null;
}
