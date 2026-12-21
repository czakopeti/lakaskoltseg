// Az elszámolás (eredmény) HTML-je. Ugyanezt használja az építő (a HTML-ben már benne van a szám)
// és a böngésző (élő számolás), így a kettő nem térhet el.
import * as S from './szamitas.js?v=23cf8984';

const nf = new Intl.NumberFormat('hu-HU', { useGrouping: 'always' });
export const fmt = (n) => nf.format(Math.round(n));
export const tized = (n, j = 1) => new Intl.NumberFormat('hu-HU', { maximumFractionDigits: j }).format(n);
// A lakásár-térkép és a településoldalak közös színskálája: tíz fokozat a villamossárgától a tintabarnáig
export const AR_SZINEK = ['#FFF6CF', '#FFEB99', '#FFDC4F', '#FFC61A', '#F4A60B', '#DC8406', '#B86208', '#8C450E', '#5E2D10', '#33190A'];
export const AR_HATAR = { ar: [150, 250, 350, 450, 550, 700, 850, 1000, 1250], valt: [25, 50, 75, 100, 125, 150, 200, 250, 300], evek: [2, 3, 4, 5, 6, 7, 8, 10, 12] };
export const arOsztaly = (v, h = AR_HATAR.ar) => { let i = 0; while (i < h.length && v >= h[i]) i++; return i; };
export const ftx = (n) => `${fmt(n)}&nbsp;Ft`;

const ROMAI = ['I.', 'II.', 'III.', 'IV.', 'V.', 'VI.', 'VII.', 'VIII.', 'IX.', 'X.', 'XI.', 'XII.'];
export function datumHu(iso) {
  if (!iso) return '';
  const [e, h, n] = iso.slice(0, 10).split('-').map(Number);
  return `${e}. ${S.HONAPOK[h - 1]} ${n}.`;
}
/** „2026. október 19-én” */
export function datumNapon(iso) {
  const [e, h, n] = iso.slice(0, 10).split('-').map(Number);
  return `${e}. ${S.HONAPOK[h - 1]} ${n}-${S.napRag(n)}`;
}
/** „2026. november 30-ig” */
export const datumIg = (iso) => datumHu(iso).replace(/\.$/, '-ig');
export function datumRomai(iso) {
  const [, h, n] = iso.slice(0, 10).split('-').map(Number);
  return `${ROMAI[h - 1]} ${n}.`;
}
/** Évszám utáni rag hangrendje: 2026-tól, 2027-től, 2028-ban, 2029-ben. */
export function hatso(ev) {
  const d = ev % 10;
  if (d === 0) return [0, 2, 3, 6, 8].includes(Math.floor(ev / 10) % 10);
  return [3, 6, 8].includes(d);
}
export const rag = (ev, h, e) => `${ev}-${hatso(ev) ? h : e}`;
/** 2026-os, 2027-es, 2028-as, 2035-ös */
export function os(ev) {
  const d = ev % 10, t = Math.floor(ev / 10) % 10;
  const r = d === 0 ? ({ 1: 'es', 2: 'as', 3: 'as', 4: 'es', 5: 'es', 6: 'as', 7: 'es', 8: 'as', 9: 'es', 0: 'as' })[t] : ({ 1: 'es', 2: 'es', 3: 'as', 4: 'es', 5: 'ös', 6: 'os', 7: 'es', 8: 'as', 9: 'es' })[d];
  return `${ev}-${r}`;
}
/** januárban … novemberben */
/** Évszám a -ban/-ben raggal: 2024-ben, 2026-ban, 2030-ban. */
export function evBan(y) {
  const d = y % 10, t = Math.floor(y / 10) % 10;
  const MELY = [3, 6, 8], MELY_TIZ = [2, 3, 6, 8]; // három, hat, nyolc; húsz, harminc, hatvan, nyolcvan
  const mely = d ? MELY.includes(d) : t ? MELY_TIZ.includes(t) : y % 1000 !== 0; // száz: -ban, ezer: -ben
  return `${y}-${mely ? 'ban' : 'ben'}`;
}
export function honapBan(h) { const n = S.HONAPOK[h - 1]; return n + (/(szeptember|október|november|december)$/.test(n) ? 'ben' : 'ban'); }
export function honapHu(ev, honap) { return `${ev}. ${S.HONAPOK[honap - 1]}`; }

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Kerekített kiírás becsült eredményhez: „kb. 12,9 millió”, „kb. 863 000”. */
export function kozelitoen(n) {
  const a = Math.abs(n);
  if (a >= 1e6) return `kb. ${tized(Math.round(n / 1e5) / 10, 1)} millió`;
  if (a >= 1e4) return `kb. ${fmt(Math.round(n / 1e3) * 1e3)}`;
  return `kb. ${fmt(n)}`;
}
/** A végösszeg. kozelito: ha az eredményben becslés is van, kerekítve írjuk ki, a forintra pontos szám a bontásban marad. */
export function vegosszeg(mi, ertek, megj, { kozelito = false } = {}) {
  return `<div class="vegosszeg"><span class="mi">${mi}</span><span class="mennyi" data-osszeg="${Math.round(ertek)}"${kozelito ? ' data-kozelito' : ''}><span class="ertek">${kozelito ? kozelitoen(ertek) : fmt(ertek)}</span><span class="ft">Ft</span></span>${kozelito ? `<p class="megj pontos">Forintra pontosan ${fmt(ertek)} Ft, de becsült tételek is vannak benne, ezért kerekítve mutatjuk.</p>` : ''}${megj ? `<p class="megj">${megj}</p>` : ''}</div>`;
}
/* Minden tétel mellett látszik, honnan jön: hivatalos (jogszabály, NAV), saját (te adtad meg) vagy becslés (a mi feltevésünk). */
const JEL = {
  hivatalos: ['hivatalos', 'Jogszabályban rögzített mérték vagy a NAV közzétett adata'],
  sajat: ['saját', 'Ezt te adtad meg'],
  becsles: ['becslés', 'A mi feltevésünk. A Források oldalon látod, honnan számoljuk'],
};
// A források oldalának címe: élesben /forrasok/, előnézetben relatív. A böngésző a lábléc linkjéből állítja be.
let forrasokUrl = '/forrasok/';
export function forrasokHelye(u) { if (u) forrasokUrl = u; }
/** f: hivatalos | sajat | becsles. A hivatalos a konkrét forrásra, a becslés a magyarázatra visz. */
export function jel(f, href = '') {
  if (!f || !JEL[f]) return '';
  const cel = f === 'hivatalos' ? (href || forrasokUrl) : f === 'becsles' ? `${forrasokUrl}#becslesek` : '';
  if (!cel) return `<span class="jel jel-${f}" title="${JEL[f][1]}">${JEL[f][0]}</span>`;
  const kulso = /^https?:/.test(cel) && !cel.startsWith(globalThis.location?.origin || '#');
  return `<a class="jel jel-${f}" href="${esc(cel)}" title="${JEL[f][1]}"${kulso ? ' target="_blank" rel="noopener"' : ''}>${JEL[f][0]}</a>`;
}
/** Jelmagyarázat a panel aljára, csak a ténylegesen használt jelölésekkel. */
export function jelekkel(html) {
  const van = Object.keys(JEL).filter((f) => html.includes(`jel-${f}"`));
  if (!van.length) return html;
  const szo = { hivatalos: 'jogszabály vagy NAV-tájékoztató szerinti tétel, a jelölésre kattintva a forrást látod', sajat: 'te adtad meg', becsles: `a mi feltevésünk, a valóság ettől eltérhet. <a href="${forrasokUrl}#becslesek">Mi alapján becsüljük?</a>` };
  const minta = { hivatalos: '<span class="jel jel-hivatalos">hivatalos</span>', sajat: '<span class="jel jel-sajat">saját</span>', becsles: '<span class="jel jel-becsles">becslés</span>' };
  return `${html}<p class="jelmagyarazat">${van.map((f) => `${minta[f]} ${szo[f]}`).join('<br>')}</p>`;
}
export function tetel(nev, ertek, { cls = '', al = '', href = '', forras = '', forrasUrl = '' } = {}) {
  const n = href ? `<a href="${href}">${nev}</a>` : nev;
  return `<li class="${cls}"><span>${n}${forras ? ` ${jel(forras, forrasUrl)}` : ''}${al ? `<span class="al">${al}</span>` : ''}</span><span class="ossz-ertek">${ertek}</span></li>`;
}
/** A táblázat tbody-sorainak első cellája sorfejléc (th scope=row), hogy a felolvasó minden számhoz kimondja, mi az. */
export const sorfejek = (html) => html.replace(/(<tr[^>]*>)<td>(.*?)<\/td>/g, '$1<th scope="row">$2</th>');
export const megjegyzes = (s, cls = '') => `<p class="megjegyzes ${cls}">${s}</p>`;
/**
 * Levezetés: a számítás lépései a látogató számaival és a jogszabályhellyel. lepesek: [mi, képlet, jogszabályhely] (a hamis elemek kimaradnak).
 * Valódi sorrend, ezért számozott lista.
 */
export function levezetes(lepesek) {
  const l = lepesek.filter(Boolean);
  if (!l.length) return '';
  return `<details class="levezetes"><summary>Hogyan számoltuk, lépésről lépésre</summary><ol>${l.map(([mi, kepl, par]) => `<li><span class="lv-mi">${mi}</span><span class="lv-kepl">${kepl}</span>${par ? `<span class="lv-par">${par}</span>` : ''}</li>`).join('')}</ol></details>`;
}
const F = (n) => `${fmt(n)}&nbsp;Ft`;
const SZ = (n, j = 2) => `${tized(n, j)}%`;
export const hibaPanel = (uz) => `<p class="hiba" role="alert">${esc(uz)}</p>`;

/* ---------- Üres állapot ---------- */
export function uresPanel(mi) {
  return `<div class="ures"><p class="ures-cim">Itt lesz az elszámolás.</p><p>${mi}</p><ul class="tetelek ures-sorok" aria-hidden="true"><li><span></span><span></span></li><li><span></span><span></span></li><li><span></span><span></span></li></ul></div>`;
}
/** Felirat a minta-eredmény fölött: világos, hogy nem a látogató adata. */
export const mintaJelzes = (leiras, kerd = 'Írd be a saját adataidat, és a minta helyett azokkal számolunk.') => `<p class="minta-jelzes"><strong>Minta:</strong> ${esc(leiras)}. ${esc(kerd)}</p>`;
// „Add meg…”, „Válaszd ki…”: hiányzó adat. Minden más üzenet (tartomány, ellentmondás) a beírt adat ellenőrzését kéri.
export const hianyPanel = (uz) => `<div class="ures"><p class="ures-cim">${/^([^.]*: )?(add meg|válaszd|válassz|írd be|töltsd ki|hiányzik)/i.test(uz) ? 'Még egy adat hiányzik.' : 'Ellenőrizd a beírt adatot.'}</p><p>${esc(uz)}</p></div>`;

export function nevelo(nev) {
  const t = String(nev).trim().toLowerCase();
  return /^([aáeéiíoóöőuúüű]|5|1(?!\d)|1\d{3}(?!\d)|1\d{6}(?!\d))/.test(t) ? 'az' : 'a';
}
const nevvel = (nev, nagy = false) => { const n = nevelo(nev); return `${nagy ? n[0].toUpperCase() + n.slice(1) : n} ${esc(nev)}`; };


/* ---------- Következő lépés ---------- */
/** lepesek: S.kovetkezoLepesek eredménye; utak: kalkulátorkulcs → cím (a lap #utak adatából). */
export function kovetkezoBlokk(lepesek, utak) {
  const l = (lepesek || []).filter((x) => utak?.[x.cel]);
  if (!l.length) return '';
  return `<div class="kovetkezo"><p class="kovetkezo-cim">Következő lépés</p><ul>${l.map((x) => `<li><a href="${esc(utak[x.cel] + S.kovetkezoQuery(x.q))}" data-kovetkezo>${esc(x.cim)}</a><span>${esc(x.szoveg)}</span></li>`).join('')}</ul></div>`;
}

/* ---------- Ingatlaneladás szja-ja ---------- */
export function eladasPanel(adat, r) {
  if (r.hiba) return hianyPanel(r.hiba);
  const f = (kulcs) => S.szabaly(adat, `szja_eladas.${kulcs}`).forras.url;
  const megj = r.hanyad === 0
    ? `${rag(r.szerzesEv, 'ban', 'ben')} szerezted, ${rag(r.eladasEv, 'ban', 'ben')} adod el. A szerzést követő ötödik évtől az eladásból nem keletkezik adóköteles jövedelem.`
    : r.veszteseg ? 'A költségeid elérik az eladási árat, ezért nincs jövedelem, és adó sincs.'
      : `A számított összeg ${r.hanyad}%-a a jövedelem, ennek ${r.kulcs}%-a az adó.`;
  let h = vegosszeg('Fizetendő személyi jövedelemadó', r.ado, megj);
  h += '<ul class="tetelek">';
  h += tetel('Eladási ár', ftx(r.ar), { forras: 'sajat' });
  if (r.ismeretlen) {
    h += tetel(`A szerzési érték nem állapítható meg: az ár ${r.ismSzazalek}%-a számít`, ftx(r.szamitott), { forras: 'hivatalos', forrasUrl: f('ismeretlen_szerzes'), al: 'ilyenkor más költség nem vonható le' });
  } else {
    h += tetel('Szerzési érték', `−${ftx(r.tetelek.szerzesiErtek)}`, { cls: 'levonas', forras: 'sajat' });
    if (r.tetelek.szerzesKoltseg) h += tetel('A szerzés költségei', `−${ftx(r.tetelek.szerzesKoltseg)}`, { cls: 'levonas', forras: 'sajat', al: 'illeték, ügyvédi díj' });
    if (r.tetelek.beruhazas) h += tetel('Értéknövelő beruházás', `−${ftx(r.tetelek.beruhazas)}`, { cls: 'levonas', forras: 'sajat', al: 'időkorlát és összeghatár nélkül' });
    if (r.allagBeirt) h += tetel(`Állagmegóvás az utolsó ${r.allagHonap} hónapban`, r.allagJar ? `−${ftx(r.allagBeirt)}` : '0&nbsp;Ft', { cls: r.allagJar ? 'levonas' : '', forras: 'hivatalos', forrasUrl: f('allagmegovas'), al: r.allagJar ? `meghaladja az eladási ár 5%-át (${ftx(r.allagHatar)})` : `nem vonható le: ${ftx(r.allagBeirt)} nem haladja meg az eladási ár 5%-át, ${ftx(r.allagHatar)}-ot` });
    if (r.tetelek.eladasKoltseg) h += tetel('Az eladás költségei', `−${ftx(r.tetelek.eladasKoltseg)}`, { cls: 'levonas', forras: 'sajat', al: 'közvetítő, hirdetés' });
    h += tetel('Számított összeg', ftx(r.szamitott), { al: r.levagva ? 'A költség legfeljebb az eladási árig számolható el.' : '' });
  }
  h += tetel(`Ebből jövedelem: ${r.hanyad}%`, ftx(r.jovedelem), { forras: 'hivatalos', forrasUrl: f('jovedelem_hanyad'), al: r.evek === 0 ? 'a szerzés évében adod el' : `a szerzést követő ${r.evek}. évben adod el` });
  h += tetel(`Személyi jövedelemadó: ${r.kulcs}%`, ftx(r.ado), { cls: 'vegso', forras: 'hivatalos', forrasUrl: f('ado_mertek') });
  h += '</ul>';
  h += `<ul class="tetelek masodik">${tetel('Az eladásból megmarad', ftx(r.megmarad), { cls: 'vegso', al: `az ár, mínusz az eladás költségei és az adó; a hitel visszafizetése nélkül` })}</ul>`;
  // Lépcső: évről évre kisebb rész adóköteles. Az oszlop magassága a százalék, a kiemelt az eladás éve.
  h += `<p class="panel-cim" id="lepcso-cim">Hogyan csökken az adóköteles rész?</p><ol class="lepcso" aria-labelledby="lepcso-cim">${r.skala.map((x, i) => `<li class="${x.most ? 'most' : ''}" style="--p:${x.szazalek};--i:${i}"><span class="lp-szazalek">${x.szazalek}%</span><span class="lp-oszlop"></span><span class="lp-ev">${x.ev}${x.szazalek === 0 ? '<small>és később</small>' : ''}</span>${x.most ? '<span class="sr">, ebben az évben adod el</span>' : ''}</li>`).join('')}</ol>`;
  h += levezetes([
    r.ismeretlen ? ['Számított összeg', `${F(r.ar)} × ${r.ismSzazalek}% = ${F(r.szamitott)}, mert a szerzési érték nem állapítható meg`, 'Szja tv. 62. § (3)']
      : ['Számított összeg', `${F(r.ar)} − ${F(r.osszKoltseg)} = ${F(r.szamitott)}${r.levagva ? ' (a költség legfeljebb az eladási árig vonható le)' : ''}`, 'Szja tv. 62. § (1)'],
    !r.ismeretlen && r.allagBeirt > 0 && ['Állagmegóvás', `${F(r.allagBeirt)} ${r.allagJar ? '>' : '≤'} ${F(r.ar)} × 5% = ${F(r.allagHatar)}, ezért ${r.allagJar ? 'levonható' : 'nem vonható le'}`, 'Szja tv. 3. § 32. pont'],
    ['Eltelt évek', `${r.eladasEv} − ${r.szerzesEv} = ${r.evek} év, ezért a számított összeg ${r.hanyad}%-a jövedelem`, 'Szja tv. 62. § (4)'],
    ['Jövedelem', `${F(r.szamitott)} × ${r.hanyad}% = ${F(r.jovedelem)}`, ''],
    ['Adó', `${F(r.jovedelem)} × ${r.kulcs}% = ${F(r.ado)}`, 'Szja tv. 8. § (1)'],
  ]);
  h = jelekkel(h);
  if (r.ado > 0) {
    h += megjegyzes(`Az adót az eladást követő évben, ${datumIg(r.bevallas)} kell bevallani és befizetni.${r.reszletben ? ` Ekkora összeget kérelemre ${r.reszletben} havi részletben is megfizethetsz, pótlék nélkül.` : ''}`);
    if (r.jovoreAdo < r.ado) h += megjegyzes(r.jovoreAdo === 0 ? `Ha ${rag(r.eladasEv + 1, 'ban', 'ben')} adnád el, már nem kellene adót fizetned.` : `Ha ${rag(r.eladasEv + 1, 'ban', 'ben')} adnád el, az adó ${ftx(r.jovoreAdo)} lenne, vagyis ${fmt(r.ado - r.jovoreAdo)} forinttal kevesebb. ${r.mentesEv}. január 1-jétől adómentes.`);
    h += `<button class="szoveg-gomb naptar-gomb" type="button" data-naptar="${r.bevallas}" data-naptar-cim="Ingatlaneladás szja-ja: bevallás és befizetés" data-naptar-leiras="A ${r.eladasEv}. évi eladás adója: ${fmt(r.ado)} Ft. Az éves szja-bevallásban kell szerepeltetni.">A határidőt a naptáramba teszem</button>`;
  }
  h += megjegyzes('Szochót és egészségügyi hozzájárulást nem kell fizetned, ha nem vállalkozásszerűen adod el. A kalkulátor nem foglalkozik a termőföldből átminősített telekkel, a vállalkozói tevékenységgel, a házassági vagyonközösség megszüntetésével és a többi különleges adómentességgel.', 'halk');
  return h;
}

/* ---------- Vagyonszerzési illeték ---------- */
export function illetekPanel(adat, r) {
  if (r.hiba) return hianyPanel(r.hiba);
  const f = (k) => S.szabaly(adat, `illetek.${k}`).forras.url;
  const kedv = r.legjobb.kulcs !== 'altalanos';
  let h = vegosszeg('Fizetendő vagyonszerzési illeték', r.ado, kedv ? `${r.legjobb.nev}: ${r.legjobb.miert}. Kedvezmény nélkül ${ftx(r.altalanos)} lenne.` : `A forgalmi érték ${S.szabaly(adat, 'illetek.altalanos_mertek').ertek.szazalek}%-a. Kedvezmény nem jár a megadott adatokkal.`);
  h += '<ul class="tetelek">';
  h += tetel('Vételár', ftx(r.ertek), { forras: 'sajat', al: 'Az illeték alapja a NAV által megállapított forgalmi érték. Ha ez eltér a vételártól, az illeték is eltér.' });
  if (r.hanyad < 100) h += tetel(`A rád eső rész: ${tized(r.hanyad, 2)}%`, ftx(r.resz), { forras: 'sajat' });
  if (r.haszonelvezet) h += tetel(`Haszonélvezet, ${r.haszonelvezet.kor} éves haszonélvezővel`, `−${ftx(r.haszonelvezet.jog)}`, { cls: 'levonas', forras: 'hivatalos', forrasUrl: S.szabaly(adat, 'haszonelvezet.vetel').forras.url, al: 'a vevő a haszonélvezettel csökkentett érték után fizet' });
  h += tetel('Általános mérték', ftx(r.altalanos), { forras: 'hivatalos', forrasUrl: f('altalanos_mertek') });
  if (kedv) h += tetel(r.legjobb.nev, `−${ftx(r.megtakaritas)}`, { cls: 'levonas', forras: 'hivatalos', forrasUrl: f(r.legjobb.kulcs) });
  h += tetel('Fizetendő illeték', ftx(r.ado), { cls: 'vegso' });
  h += '</ul>';
  if (r.lehetosegek.length > 1) {
    h += `<p class="panel-cim">Melyik kedvezmény jár?</p><ul class="tetelek lehetosegek">${r.lehetosegek.map((x) => `<li class="${x === r.legjobb ? 'kiemelt-sor' : ''}${x.jar ? '' : ' nem-jar'}"><span>${x.nev}<span class="al">${x.miert}</span></span><span class="ossz-ertek">${x.jar ? ftx(x.ado) : 'nem jár'}</span></li>`).join('')}</ul>`;
    const csx = r.lehetosegek.find((x) => x.kulcs === 'cserepotlo');
    if (csx) { const c = S.szabaly(adat, 'illetek.cserepotlo').ertek; h += megjegyzes(`A cserét pótló vételnél 2026-tól kettős a határidő: ha az új lakás a drágább, a vétel előtt ${c.elotte_ev} éven belüli eladás is beszámít, ha az olcsóbb, a mentességhez ${c.mentes_elotte_ev} éven belül kellett eladni. A szaksajtó szerint ez szerkesztési hiba lehet, a törvény betűjével számolunk.`, csx.vitas ? 'figyelem' : ''); }
    h += megjegyzes('Ha több kedvezmény is jár, a neked legkedvezőbbel számolunk. A kedvezményt a NAV-nál kell kérni, általában az adásvételi szerződés benyújtásakor, a B400-as adatlapon.');
  }
  h += levezetes([
    r.hanyad < 100 && ['A rád eső rész', `${F(r.ertek)} × ${SZ(r.hanyad)} = ${F(r.resz)}`, 'Itv. 19. § (1)'],
    r.haszonelvezet && ['Haszonélvezet levonva', `${F(r.resz)} − ${F(r.haszonelvezet.jog)} (${F(r.haszonelvezet.egy)} × ${r.haszonelvezet.szorzo}) = ${F(r.alap)}`, 'Itv. 72. §'],
    ['Általános illeték', `${F(r.alap)} × ${S.szabaly(adat, 'illetek.altalanos_mertek').ertek.szazalek}% = ${F(r.altalanos)}`, 'Itv. 19. § (1)'],
    ...r.lehetosegek.filter((x) => x.kulcs !== 'altalanos').map((x) => [x.nev, x.jar ? (x.kulcs === 'cserepotlo' ? `(${F(r.alap)} − ${F(x.eladott)}) × 4% = ${F(x.ado)}` : x.kulcs === 'elso_lakas_35' ? `${F(r.altalanos)} × 50% = ${F(x.ado)}` : x.kulcs === 'uj_lakas' && x.ado ? `${F(r.altalanos)} − a 15 millió forintra eső illeték = ${F(x.ado)}` : `${F(x.ado)}: ${x.miert}`) : `nem jár: ${x.miert}`, { cserepotlo: 'Itv. 21. §', elso_lakas_35: 'Itv. 26. § (6)', uj_lakas: 'Itv. 26. § (1) f)', csok_plusz: 'Itv. 26. § (1)', egyenesagi: 'Itv. 26. § (1)', telek: 'Itv. 26. § (1) a)' }[x.kulcs] || '']),
    ['A legkedvezőbb', `${r.legjobb.nev}: ${F(r.ado)}`, ''],
  ]);
  h = jelekkel(h);
  if (r.ado > 0) h += megjegyzes(`Az illetéket a NAV határozata alapján fizeted, a kézbesítéstől számított ${r.hatarido_nap} napon belül, általában néhány hónappal a vétel után.${r.reszletben ? ` Első lakásnál kérelemre ${r.reszletben} havi részletben, pótlék nélkül is fizetheted.` : ''}`);
  h += forgalmiBlokk(adat, r.forgalmi);
  return h;
}

/** A vételár négyzetméterára a KSH szerinti környékbeli átlaghoz képest, és ha jóval kisebb, figyelmeztetés a NAV értékmegállapítására. */
export function forgalmiBlokk(adat, f) {
  if (!f) return '';
  if (f.hiany) return megjegyzes(f.hiany, 'halk');
  const it = S.szabaly(adat, 'illetek.forgalmi_ertek'), ea = S.szabaly(adat, 'illetek.ertekadat');
  let h = `<p class="panel-cim">Elfogadja a NAV a vételárat?</p><ul class="tetelek">`;
  h += tetel('A vételár négyzetméterenként', `${fmt(f.m2)} Ft/m²`, { forras: 'sajat' });
  if (f.helyi) {
    const ia = adat.arakForras;
    // Elöl a mai becslés (ehhez hasonlítunk), alatta a valódi eladási átlag, amiből indul
    if (f.becsles) h += tetel(`Mai átlagár (becslés, ${f.becsEv}): ${esc(f.nev)}${f.tipNev ? `, ${f.tipNev}` : ''}`, `${fmt(f.atlag)} Ft/m²`, { forras: 'becsles', forrasUrl: adat.lakasar?.forras?.url, al: `a ${f.ev}-es valódi eladási átlagból, a KSH árindexeivel mára hozva` });
    h += tetel(`Valódi eladások átlaga: ${esc(f.nev)}${f.tipNev ? `, ${f.tipNev}` : ''}, ${f.ev}`, `${fmt(f.alapAtlag)} Ft/m²`, { forras: 'hivatalos', forrasUrl: ia?.url, al: f.oldal ? `<a href="${esc((adat.oldalAlap || '/') + f.oldal)}">Utcánként is megnézheted</a>` : '' });
    h += tetel('A te lakásod ehhez képest', `${fmt(Math.round(f.arany))}%`, { cls: 'vegso' });
  } else h += tetel(`A KSH szerint ${f.uj ? 'az új' : 'a használt'} lakások átlaga ${f.hol}, ${f.ev}`, `${fmt(f.atlag)} Ft/m²`, { al: `a te lakásod ennek ${fmt(Math.round(f.arany))}%-a` });
  h += '</ul>';
  if (f.alacsony) h += megjegyzes(`A vételár négyzetméterára ${f.helyi ? 'a településen eladott lakások átlagának' : 'a környékbeli átlag'} ${fmt(Math.round(f.arany))}%-a. Az illeték alapja a forgalmi érték. Ha a NAV szerint az nagyobb a vételárnál, helyszíni szemle és hasonló eladások alapján maga állapítja meg, és a magasabb érték után kéri az illetéket (<a href="${esc(it.forras.url)}" rel="noopener" target="_blank">${esc(it.jogszabaly)}</a>). Ha a lakás állapota vagy fekvése miatt olcsóbb, őrizd meg, ami ezt mutatja, például fényképet, értékbecslést, a hibák listáját. A NAV-tól a hasonló ingatlanok értékadatait díj ellenében előre is lekérheted (<a href="${esc(ea.forras.url)}" rel="noopener" target="_blank">${esc(ea.jogszabaly)}</a>).`, 'figyelem');
  else h += megjegyzes(f.helyi ? `Ez a település átlaga, az utcák és a lakások állapota között nagy a különbség. A NAV a hasonló, közeli eladásokkal veti össze a vételárat, és ha szerinte a forgalmi érték eltér, maga állapítja meg. A kalkulátor akkor jelez, ha a négyzetméterár a helyi átlag ${f.kuszob}%-ánál kisebb.` : `A KSH átlaga településtípusra vonatkozik, egy kerületen vagy településen belül is nagy a szórás. A NAV a hasonló, közeli eladásokkal veti össze a vételárat, és ha szerinte a forgalmi érték eltér, maga állapítja meg. A kalkulátor akkor jelez, ha a négyzetméterár a környékbeli átlag ${f.kuszob}%-ánál kisebb.`, 'halk');
  return h;
}

/* ---------- Wekerle Plusz ---------- */
const JEL_OK = { true: ['ok', 'teljesül'], false: ['nem', 'nem teljesül'], null: ['nincs', 'add meg'] };
export function wekerlePanel(adat, r) {
  if (r.hiba) return hianyPanel(r.hiba);
  const src = S.szabaly(adat, 'wekerle_plusz.kamat').forras.url;
  const allapot = r.jogosult === true ? 'A megadott adatok alapján megfelelsz a rendelet feltételeinek. A hitelt a bank bírálja el: a jövedelmed, a hiteltörténeted és a lakás értékbecslése is számít.' : r.jogosult === false ? `${r.nemOk.length === 1 ? 'Egy feltétel' : `${r.nemOk.length} feltétel`} nem teljesül: ${r.nemOk.map((x) => x.nev.toLowerCase()).join(', ')}.` : `Még ${r.hianyzik.length === 1 ? 'egy adat' : `${r.hianyzik.length} adat`} hiányzik a döntéshez: ${r.hianyzik.map((x) => x.nev.toLowerCase()).join(', ')}.`;
  let h = vegosszeg('Havi törlesztő', r.havi, `${fmt(r.hitel)} Ft hitel ${r.ev} évre, ${tized(r.kamat, 1)}% fix kamattal. ${allapot}`);
  h += `<p class="panel-cim">A feltételek, a rendelet szerint</p><ul class="feltetelek">${r.feltetelek.map((x) => `<li class="f-${JEL_OK[x.ok][0]}"><span class="f-jel" aria-hidden="true"></span><span><b>${x.nev}</b> <span class="sr">${JEL_OK[x.ok][1]}</span><span class="al">${x.szoveg} <a href="${src}" target="_blank" rel="noopener">${x.par}</a></span></span></li>`).join('')}</ul>`;
  h += '<ul class="tetelek">';
  h += tetel('Vételár', ftx(r.ar), { forras: 'sajat' });
  h += tetel('Önerő', `−${ftx(r.onero)}`, { cls: 'levonas', forras: r.oneroFeltetelezett ? 'becsles' : 'sajat', al: r.oneroFeltetelezett ? 'A legkisebb önerővel számoltunk, add meg a sajátodat.' : '' });
  h += tetel('Hitelösszeg', ftx(r.hitel));
  h += tetel(`Kamat: ${tized(r.kamat, 1)}%`, `${ftx(r.kamatOssz)}`, { forras: 'hivatalos', forrasUrl: src, al: `${r.ev} év alatt, összesen ${ftx(r.osszesen)}-ot fizetsz vissza` });
  h += tetel(`Ugyanez ${tized(r.piaciKamat, 1)}% kamattal`, `${ftx(r.piaciHavi)}/hó`, { forras: r.piaciSajat ? 'sajat' : 'becsles', forrasUrl: S.szabaly(adat, 'wekerle_plusz.piaci_kamat').forras.url, al: 'támogatás nélküli piaci hitelnél' });
  h += tetel('Ennyit ér a támogatás', ftx(r.megtakaritas), { cls: 'vegso', al: `${r.ev} év alatt` });
  h += '</ul>';
  h += levezetes([
    ['Hitelösszeg', r.oneroFeltetelezett ? `${F(r.ar)} − ${F(r.onero)} (a legkisebb, 10% önerő) = ${F(r.hitel)}` : (r.ar - r.onero > r.hitel ? `${F(r.ar)} − ${F(r.onero)} = ${F(r.ar - r.onero)}, de legfeljebb ${F(r.hitel)}` : `${F(r.ar)} − ${F(r.onero)} = ${F(r.hitel)}`), '31. § (1), 35. §'],
    ['Havi kamatláb', `${tized(r.kamat, 1)}% ÷ 12 = ${tized(r.kamat / 12, 4)}%`, '32. §'],
    ['Havi törlesztő', `${F(r.hitel)} × r ÷ (1 − (1 + r)<sup>−${r.ev * 12}</sup>) = ${F(r.havi)}`, ''],
    ['Visszafizetendő', `${F(r.havi)} × ${r.ev * 12} hónap = ${F(r.osszesen)}`, ''],
    ['A támogatás értéke', `(${F(r.piaciHavi)} − ${F(r.havi)}) × ${r.ev * 12} = ${F(r.megtakaritas)}`, ''],
  ]);
  h = jelekkel(h);
  h += megjegyzes(`A vételár mellé illetéket is fizetsz, mert a Wekerle Plusz nem ad mentességet, és az illeték a hitelbe sem számítható bele. Kedvezmény nélkül ez ${ftx(r.illetek)}.`);
  h += megjegyzes(`${r.bentlakas} évig a lakásban kell laknod, ezalatt nem adhatod ki, és elidegenítési és terhelési tilalom van rajta.`);
  return h;
}

/* ---------- CSOK Plusz ---------- */
export function csokPanel(adat, r) {
  if (r.hiba) return hianyPanel(r.hiba);
  const src = S.szabaly(adat, 'csok_plusz.osszeg').forras.url;
  const allapot = r.jogosult === true ? 'A megadott adatok alapján megfeleltek a rendelet feltételeinek. A hitelt a bank bírálja el: a jövedelmetek, a hiteltörténetetek és a lakás értékbecslése is számít.' : r.jogosult === false ? `${r.nemOk.length === 1 ? 'Egy feltétel' : `${r.nemOk.length} feltétel`} nem teljesül: ${r.nemOk.map((x) => x.nev.toLowerCase()).join(', ')}.` : `Még ${r.hianyzik.length === 1 ? 'egy adat' : `${r.hianyzik.length} adat`} hiányzik a döntéshez: ${r.hianyzik.map((x) => x.nev.toLowerCase()).join(', ')}.`;
  let h = vegosszeg('Havi törlesztő', r.havi, `${fmt(r.hitel)} Ft hitel ${r.ev} évre, ${tized(r.kamat, 0)}% kamattal. Az első ${r.turelmiHonap} hónapban csak a kamatot fizetitek, havi ${fmt(r.turelmiHavi)} Ft-ot. ${allapot}`);
  h += `<p class="panel-cim">A feltételek, a rendelet szerint</p><ul class="feltetelek">${r.feltetelek.map((x) => `<li class="f-${JEL_OK[x.ok][0]}"><span class="f-jel" aria-hidden="true"></span><span><b>${x.nev}</b> <span class="sr">${JEL_OK[x.ok][1]}</span><span class="al">${x.szoveg} <a href="${src}" target="_blank" rel="noopener">${x.par}</a></span></span></li>`).join('')}</ul>`;
  h += '<ul class="tetelek">';
  h += tetel('Legnagyobb hitelösszeg', ftx(r.maxHitel), { forras: 'hivatalos', forrasUrl: src, al: `${r.gyerekek} meglévő és ${r.vallalt} vállalt gyerekkel` });
  h += tetel('Hitelösszeg', ftx(r.hitel), r.kertMegadva ? { forras: 'sajat' } : { al: r.ar !== null && r.hitel < r.maxHitel ? 'legfeljebb a vételár' : 'a legtöbb, ami jár' });
  h += tetel(`Kamat: ${tized(r.kamat, 0)}%`, ftx(r.kamatOssz), { forras: 'hivatalos', forrasUrl: src, al: `${r.ev} év alatt, összesen ${ftx(r.osszesen)}-ot fizettek vissza` });
  h += tetel(`Ugyanez ${tized(r.piaciKamat, 1)}% kamattal`, `${ftx(r.piaciHavi)}/hó`, { forras: r.piaciSajat ? 'sajat' : 'becsles', forrasUrl: S.szabaly(adat, 'wekerle_plusz.piaci_kamat').forras.url, al: 'támogatás nélküli piaci hitelnél' });
  h += tetel('Ennyit ér a kamattámogatás', ftx(r.megtakaritas), { al: `${r.ev} év alatt` });
  if (r.elengedes > 0) h += tetel(`Tartozáscsökkentés ${r.elengedesDb} gyerek után`, `−${ftx(r.elengedes)}`, { cls: 'levonas', forras: 'hivatalos', forrasUrl: src, al: 'ha a vállalt gyerekek megszületnek' });
  if (r.illetekMegtakaritas) h += tetel('Illeték, amit nem kell kifizetni', ftx(r.illetekMegtakaritas), { forras: 'hivatalos', forrasUrl: S.szabaly(adat, 'illetek.csok_plusz').forras.url, al: 'a CSOK Plusszal vett lakás illetékmentes' });
  h += tetel('Az állam támogatása összesen', ftx(r.megtakaritas + r.elengedes + (r.illetekMegtakaritas || 0)), { cls: 'vegso' });
  h += '</ul>';
  const hatralevo = r.ev * 12 - r.turelmiHonap;
  h += levezetes([
    ['Legnagyobb összeg', `${r.gyerekek} + ${r.vallalt} = ${r.gyerekek + r.vallalt} gyerek → ${F(r.maxHitel)}`, '11. § (1)'],
    ['Az első év', `${F(r.hitel)} × ${tized(r.kamat, 0)}% ÷ 12 = ${F(r.turelmiHavi)} havonta, csak kamat`, '12. § (2)'],
    ['Havi törlesztő utána', `${F(r.hitel)} × r ÷ (1 − (1 + r)<sup>−${hatralevo}</sup>) = ${F(r.havi)}, ahol r = ${tized(r.kamat, 0)}% ÷ 12`, '32. § (2)'],
    ['Visszafizetendő', `${F(r.turelmiHavi)} × ${r.turelmiHonap} + ${F(r.havi)} × ${hatralevo} = ${F(r.osszesen)}`, ''],
    ['A kamattámogatás értéke', `${F(r.piaciHavi)} × ${r.ev * 12} − ${F(r.osszesen)} = ${F(r.megtakaritas)}`, ''],
    ...(r.elengedes > 0 ? [['Tartozáscsökkentés', `${r.elengedesDb} × ${F(10000000)} = ${F(r.elengedes)}`, '46. § (1)']] : []),
  ]);
  h = jelekkel(h);
  h += megjegyzes(`A ${r.vallalt === 1 ? 'vállalt gyereknek' : `${r.vallalt} vállalt gyereknek`} ${r.hatarido} éven belül kell megszületnie, vásárlásnál a szerződéskötéstől számítva. Ha nem születik meg, a rá jutó hitelrész után vissza kell fizetni a kapott kamattámogatást, büntetőkamattal.`);
  h += megjegyzes(`A kérelem után elsőként születő gyerek után legfeljebb ${r.szunet} évig szüneteltethetitek a törlesztést, a második és minden további gyerek után pedig 10 millió forinttal csökken a tartozás. Ez akkor is jár, ha több gyerek születik, mint amennyit vállaltatok.`);
  return h;
}

/* ---------- Felújítás és továbbeladás ---------- */
export function flipPanel(adat, r) {
  if (r.hiba) return hianyPanel(r.hiba);
  const u = (k) => S.szabaly(adat, k).forras.url;
  const nyer = r.netto >= 0;
  let h = vegosszeg(nyer ? 'Ami a végén marad' : 'Ennyit veszítesz', Math.abs(r.netto), `${r.honap} hónap alatt, minden költség és az szja után.${r.megterules != null ? ` A beletett ${fmt(r.sajat)} Ft saját pénz ${tized(r.megterules, 1)}%-a${r.eves != null && r.honap < 12 ? `, egy évre vetítve ${tized(r.eves, 1)}%` : ''}.` : ''}`);
  h += `<div class="ket-modszer"><div class="modszer"><p class="m-cim">Legalább ennyiért add el</p><p class="m-nagy">${tized(r.nulla / 1e6, 1)} millió Ft</p><p class="m-al">ennél olcsóbban veszteséges</p></div><div class="modszer nyero nincs-cimke"><p class="m-cim">Szja</p><p class="m-nagy">${fmt(r.szja)} Ft</p><p class="m-al">${r.szjaHanyad === 100 ? 'a nyereség teljes egészében adóköteles' : `a nyereség ${r.szjaHanyad}%-a adóköteles`}</p></div></div>`;
  h += '<ul class="tetelek">';
  h += tetel('Eladási ár', ftx(r.elad), { forras: 'sajat' });
  h += tetel('Vételár', `−${ftx(r.ar)}`, { cls: 'levonas', forras: 'sajat' });
  h += tetel('Illeték', `−${ftx(r.illetek)}`, { cls: 'levonas', forras: 'hivatalos', forrasUrl: u('illetek.altalanos_mertek'), al: 'a vételár 4%-a, kedvezmény nélkül' });
  h += tetel('Ügyvéd és földhivatal', `−${ftx(r.ugyvedi + r.foldhivatal)}`, { cls: 'levonas', forras: 'becsles', forrasUrl: u('vetel_koltsegek.ugyvedi') });
  if (r.hitelDij) h += tetel('A hitel díjai', `−${ftx(r.hitelDij)}`, { cls: 'levonas', forras: 'becsles', forrasUrl: u('vetel_koltsegek.kozjegyzo'), al: 'értékbecslés, közjegyző, folyósítás, jelzálog' });
  if (r.felujitas) h += tetel('Felújítás', `−${ftx(r.felujitas)}`, { cls: 'levonas', forras: 'sajat', al: r.szamlas ? 'számlával, az szja-ból levonható' : 'számla nélkül, az szja-ból nem vonható le' });
  if (r.tartas) h += tetel(`Rezsi és közös költség, ${r.honap} hónap`, `−${ftx(r.tartas)}`, { cls: 'levonas', forras: 'sajat' });
  if (r.kamat) h += tetel(`Kamat, ${tized(r.kamatSz, 1)}%`, `−${ftx(r.kamat)}`, { cls: 'levonas', forras: r.kamatSajat ? 'sajat' : 'becsles', forrasUrl: r.kamatSajat ? undefined : u('wekerle_plusz.piaci_kamat'), al: `${fmt(r.hitel)} Ft hitel ${r.honap} hónapig` });
  if (r.kozvetito) h += tetel(`Közvetítő, ${tized(r.kozvetitoSz, 1)}%`, `−${ftx(r.kozvetito)}`, { cls: 'levonas', forras: 'sajat' });
  if (r.egyeb) h += tetel('Egyéb költség', `−${ftx(r.egyeb)}`, { cls: 'levonas', forras: 'sajat' });
  h += tetel('Szja', `−${ftx(r.szja)}`, { cls: 'levonas', forras: 'hivatalos', forrasUrl: u('szja_eladas.ado_mertek'), al: r.evek === 0 ? 'legfeljebb egy éven belül eladva' : `${r.evek} év után eladva` });
  h += tetel(nyer ? 'Marad' : 'Veszteség', `${nyer ? '' : '−'}${ftx(Math.abs(r.netto))}`, { cls: 'vegso' });
  h += '</ul>';
  h += `<p class="panel-cim">Ha később adod el ugyanennyiért</p><div class="tabla-tarto"><table class="tabla kicsi-tabla"><thead><tr><th scope="col">Eladás</th><th scope="col">Adóköteles rész</th><th scope="col">Szja</th></tr></thead><tbody>${r.evenkent.map((x) => `<tr${x.ev === Math.min(r.evek, r.evenkent.length - 1) ? ' class="kiemelt-sor"' : ''}><th scope="row">${x.ev === 0 ? 'a vétel évében' : x.ev === 1 ? 'a következő évben' : x.ev === r.evenkent.length - 1 ? `az ${x.ev}. évtől` : `a ${x.ev}. évben`}</th><td>${x.szazalek}%</td><td>${fmt(x.ado)} Ft</td></tr>`).join('')}</tbody></table></div>`;
  h += levezetes([
    ['Az szja alapja', `${F(r.elad)} − ${F(r.kozvetito)} − ${F(r.ar)} − ${F(r.szerzesKoltseg)}${r.szamlas && r.felujitas ? ` − ${F(r.felujitas)}` : ''} = ${F(r.szjaAlap)}`, 'Szja tv. 62. § (1)–(2)'],
    ['Szja', `${F(r.szjaAlap)} × ${r.szjaHanyad}% × 15% = ${F(r.szja)}`, 'Szja tv. 62. § (4)'],
    ['Nem vonható le', `rezsi, kamat, hitel díjai, egyéb: ${F(r.nemLevonhato)}`, ''],
    ['Marad', `${F(r.elad)} − minden költség − ${F(r.szja)} = ${F(r.netto)}`, ''],
  ]);
  h = jelekkel(h);
  h += megjegyzes('Az szja-ból csak a számlával igazolt felújítás vonható le. A festés, javítás és burkolatcsere (állagmegóvás) csak akkor, ha az eladás előtti 24 hónapban készült, és együtt meghaladja az eladási ár 5%-át. A rezsi, a kamat és a hitel díjai nem csökkentik az adót.');
  h += megjegyzes('Ha rendszeresen veszel, felújítasz és eladsz lakásokat, a NAV ezt üzletszerű tevékenységnek tekintheti, és akkor más adózás vonatkozhat rád. Ilyenkor kérdezd meg a könyvelődet. A kamatot egyszerűsítve számoljuk: a futamidő elején a törlesztő nagy része kamat.');
  return h;
}

/* ---------- Lakáskiadás adója ---------- */
export function kiadasPanel(adat, r) {
  if (r.hiba) return hianyPanel(r.hiba);
  const src = (k) => S.szabaly(adat, `berbeadas.${k}`).forras.url;
  const nev = { koltseghanyad: `${r.kh}% költséghányaddal`, teteles: 'tételes költségelszámolással' };
  let h = vegosszeg(`Éves személyi jövedelemadó, ${nev[r.jobb]}`, r.ado, r.kulonbseg ? `Ez ${ftx(r.kulonbseg)}-tal kevesebb, mint a másik módszerrel. Havonta átlagosan ${ftx(r.haviAdo)} az adó.` : 'A két módszer ugyanannyi adót ad.');
  h += '<ul class="tetelek">';
  h += tetel(`Bérleti díj: ${r.honap} hónap`, ftx(r.havi * r.honap), { forras: 'sajat' });
  if (r.bevetel > r.havi * r.honap) h += tetel('Egyéb bevétel', ftx(r.bevetel - r.havi * r.honap), { forras: 'sajat', al: 'például megtérített közös költség, átalány rezsi' });
  if (r.berelt) h += tetel('Bérleti díj, amit máshol fizetsz', `−${ftx(r.berelt)}`, { cls: 'levonas', forras: 'hivatalos', forrasUrl: src('berelt_lakas') });
  h += '</ul>';
  h += `<div class="ket-modszer">${['koltseghanyad', 'teteles'].map((m) => { const x = m === 'teteles' ? r.B : r.A; return `<div class="modszer${r.jobb === m ? ' nyero' : ''}"><p class="m-cim">${m === 'teteles' ? 'Tételes elszámolás' : `${r.kh}% költséghányad`} ${jel('hivatalos', src(m))}</p><p class="m-al">${m === 'teteles' ? `${ftx(r.koltseg)} igazolt költség levonva` : `${ftx(r.alap * r.kh / 100)} költségnek számít, számla nélkül`}</p><p class="m-sor"><span>Jövedelem</span><span>${ftx(x.jovedelem)}</span></p><p class="m-sor m-ado"><span>Adó, ${r.kulcs}%</span><span>${ftx(x.ado)}</span></p></div>`; }).join('')}</div>`;
  // A döntési pont: méretvonal, rajta a te költséged
  const max = Math.max(r.dontesiPont * 2, r.koltseg * 1.15, 1);
  const pos = (v) => Math.min(100, (v / max) * 100);
  h += `<p class="panel-cim">Mikor jobb a tételes elszámolás?</p><div class="dontes" style="--d:${pos(r.dontesiPont)}%;--k:${pos(r.koltseg)}%"><div class="d-sav"><span class="d-bal">10% jobb</span><span class="d-jobb">tételes jobb</span></div><span class="d-pont" aria-hidden="true"></span><span class="d-te" aria-hidden="true"></span></div><p class="d-felirat">Évi <b>${ftx(r.dontesiPont)}</b> igazolt költség felett a tételes elszámolás az olcsóbb. ${r.koltseg ? `A te költséged ${ftx(r.koltseg)}.` : 'Költséget nem adtál meg.'}</p>`;
  h += levezetes([
    ['Bevétel', `${F(r.havi)} × ${r.honap}${r.bevetel > r.havi * r.honap ? ` + ${F(r.bevetel - r.havi * r.honap)}` : ''} = ${F(r.bevetel)}`, 'Szja tv. 16. §'],
    r.berelt && ['Máshol fizetett bérleti díj levonva', `${F(r.bevetel)} − ${F(r.berelt)} = ${F(r.alap)}`, 'Szja tv. 17. §'],
    ['10% költséghányaddal', `${F(r.alap)} × 90% = ${F(r.A.jovedelem)}, adó ${F(r.A.jovedelem)} × ${r.kulcs}% = ${F(r.A.ado)}`, 'Szja tv. 17. § (2)'],
    ['Tételes elszámolással', `${F(r.alap)} − ${F(r.koltseg)} = ${F(r.B.jovedelem)}, adó ${F(r.B.jovedelem)} × ${r.kulcs}% = ${F(r.B.ado)}`, 'Szja tv. 3. melléklet'],
    ['Döntési pont', `${F(r.alap)} × ${r.kh}% = ${F(r.dontesiPont)}; ennél nagyobb költségnél a tételes az olcsóbb`, ''],
  ]);
  h = jelekkel(h);
  if (r.ado > 0) {
    const negyed = Math.round(r.ado / 4);
    h += megjegyzes(`${r.honap === 12 ? `Negyedévente kb. ${ftx(negyed)} adóelőleget fizetsz` : 'Negyedévente adóelőleget fizetsz az abban a negyedévben kapott bérleti díj után'}, a negyedévet követő hónap 12-ig: ${r.elolegek.map((e) => datumHu(e.nap).replace(/^\d{4}\. /, '').replace(/\.$/, '')).join(', ')}. Az éves bevallás határideje ${datumHu(r.bevallas)}`);
    const lista = [...r.elolegek.map((e) => ({ nap: e.nap, cim: `Lakáskiadás: ${e.negyedev}. negyedévi adóelőleg`, leiras: `A ${r.ev}. ${e.negyedev}. negyedévi bérleti díj adóelőlege${r.honap === 12 ? `, nagyjából ${fmt(negyed)} Ft` : ''}.` })), { nap: r.bevallas, cim: 'Szja-bevallás: a lakáskiadás jövedelme', leiras: `A ${r.ev}. évi bérbeadás jövedelme önálló tevékenységként.` }];
    h += `<button class="szoveg-gomb naptar-gomb" type="button" data-naptar-lista="${esc(JSON.stringify(lista))}">A határidőket a naptáramba teszem</button>`;
  }
  return h;
}

/* ---------- Lakásváltás ---------- */
/**
 * Vízesés-ábra: hová megy a pénz. lepesek: [{ nev, ft (előjeles), tipus: 'be' | 'ki' | 'resz' | 'veg' }]
 * A 'resz' és a 'veg' sáv nulláról indul (részösszeg, végeredmény), a többi a futó összegtől lép.
 */
/**
 * Vízesés-ábra függőleges oszlopokkal. lepesek: { nev, ft, tipus }, ahol
 * 'osszeg': nulláról induló oszlop (az ft a szintje; reszek: [{ nev, ft }] egymásra rakva),
 * 'fel' / 'le': az előző szinttől felfelé vagy lefelé lépő, lebegő oszlop; kiemelt: sárga.
 * A szintek szaggatott vonallal kötődnek össze, így végig követhető, honnan hová jut a pénz.
 */
export function vizeses(lepesek) {
  let szint = 0;
  const osz = lepesek.map((l) => {
    if (l.tipus === 'osszeg') { szint = l.ft; return { ...l, a: 0, b: l.ft }; }
    const a = szint; szint += l.tipus === 'le' ? -Math.abs(l.ft) : Math.abs(l.ft); return { ...l, a, b: szint };
  });
  const max = Math.max(...osz.flatMap((o) => [o.a, o.b])) || 1;
  const W = 600, bal = 8, jobb = 8, fent = 30, cimH = 46, H = 300, n = osz.length;
  const lep = (W - bal - jobb) / n, sz = Math.min(54, lep * 0.62);
  const y = (v) => fent + (1 - v / max) * (H - fent - cimH);
  const xk = (i) => bal + lep * i + lep / 2;
  const mill = (v) => `${tized(v / 1e6, Math.abs(v) >= 1e8 ? 0 : 1)} M`;
  const sorok = (t) => { const sz2 = t.split(' '); if (t.length <= 11 || sz2.length < 2) return [t]; const f = Math.ceil(sz2.length / 2); return [sz2.slice(0, f).join(' '), sz2.slice(f).join(' ')]; };
  const g = osz.map((o, i) => {
    const x0 = xk(i) - sz / 2, ytop = y(Math.max(o.a, o.b)), h = Math.max(2, Math.abs(y(o.a) - y(o.b)));
    let test;
    if (o.tipus === 'osszeg' && o.reszek?.length) {
      let alj = 0;
      test = o.reszek.map((r, j) => { const y1 = y(alj + r.ft), hh = Math.max(1.5, y(alj) - y1); alj += r.ft; return `<rect class="vz-resz${j}" x="${x0.toFixed(1)}" y="${y1.toFixed(1)}" width="${sz.toFixed(1)}" height="${hh.toFixed(1)}"><title>${esc(r.nev)}: ${mill(r.ft)}</title></rect>`; }).join('');
    } else test = `<rect x="${x0.toFixed(1)}" y="${ytop.toFixed(1)}" width="${sz.toFixed(1)}" height="${h.toFixed(1)}" rx="3"><title>${esc(o.nev)}: ${mill(Math.abs(o.ft))}</title></rect>`;
    const elojel = o.tipus === 'le' ? '−' : o.tipus === 'fel' ? '+' : '';
    const ertekY = o.tipus === 'le' ? y(o.b) + 16 : ytop - 8;
    const lenn = o.tipus === 'le' && y(o.b) + 16 > H - cimH - 2;
    const kov = osz[i + 1];
    const osszekoto = kov ? `<line class="vz-osszekoto" x1="${(x0 + sz).toFixed(1)}" x2="${(xk(i + 1) - sz / 2).toFixed(1)}" y1="${y(o.b).toFixed(1)}" y2="${y(o.b).toFixed(1)}"/>` : '';
    return `<g class="vz-${o.tipus}${o.kiemelt ? ' vz-kiemelt' : ''}">${test}<text class="vz-ertek" x="${xk(i).toFixed(1)}" y="${(lenn ? ytop - 8 : ertekY).toFixed(1)}" text-anchor="middle">${elojel}${mill(Math.abs(o.ft))}</text>${osszekoto}<text class="vz-cim" x="${xk(i).toFixed(1)}" y="${H - cimH + 18}" text-anchor="middle">${sorok(o.nev).map((t, j) => `<tspan x="${xk(i).toFixed(1)}" dy="${j ? 15 : 0}">${esc(t)}</tspan>`).join('')}</text></g>`;
  }).join('');
  return `<figure class="vizeses"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Vízesés-ábra: honnan jön és hová megy a pénz"><line class="vz-nulla" x1="${bal}" x2="${W - jobb}" y1="${y(0)}" y2="${y(0)}"/>${g}</svg><figcaption>Honnan jön és hová megy a pénz, millió forintban</figcaption></figure>`;
}

export function lakasvaltasPanel(adat, r) {
  if (r.hiba) return hianyPanel(r.hiba);
  const nincsHiany = r.hiany <= 0;
  let h = vegosszeg(nincsHiany ? 'Ennyi marad a váltás után' : 'Ennyi hitel kell még a váltáshoz', Math.abs(r.hiany), nincsHiany ? 'Az eladásból és a megtakarításodból kifizeted az új lakást és minden költségét.' : 'Az eladásból kapott pénz és a megtakarításod után ennyi hiányzik az új lakás árához és költségeihez.');
  {
    const koltseg = r.kell;
    h += vizeses([
      { nev: 'Eladási ár', ft: r.elado, tipus: 'osszeg' },
      ...(r.kozvetito ? [{ nev: 'Közvetítő', ft: r.kozvetito, tipus: 'le' }] : []),
      ...(r.tartozas ? [{ nev: 'Régi hitel', ft: r.tartozas, tipus: 'le' }] : []),
      ...(r.szja.ado ? [{ nev: 'Szja', ft: r.szja.ado, tipus: 'le' }] : []),
      { nev: 'Kézhez kapod', ft: r.kapsz, tipus: 'osszeg' },
      ...(r.megtakaritas ? [{ nev: 'Megtakarításod', ft: r.megtakaritas, tipus: 'fel' }] : []),
      ...(r.hiany > 0 ? [{ nev: 'Hitel kell', ft: r.hiany, tipus: 'fel', kiemelt: true }] : r.hiany < 0 ? [{ nev: 'Marad neked', ft: -r.hiany, tipus: 'le', kiemelt: true }] : []),
      { nev: 'Új lakás és költségei', ft: koltseg, tipus: 'osszeg', reszek: [{ nev: 'Új lakás', ft: r.vetel }, ...(r.illetek.ado ? [{ nev: 'Illeték', ft: r.illetek.ado }] : []), ...(r.vetelKoltseg ? [{ nev: 'Ügyvéd, egyéb', ft: r.vetelKoltseg }] : [])] },
    ]);
  }
  h += `<div class="valtas"><div class="v-oldal"><p class="m-cim">Eladás</p><ul class="tetelek">`;
  h += tetel('Eladási ár', ftx(r.elado), { forras: 'sajat' });
  if (r.kozvetito) h += tetel('Ingatlanközvetítő', `−${ftx(r.kozvetito)}`, { cls: 'levonas', forras: 'sajat' });
  if (r.tartozas) h += tetel('A régi hitel végtörlesztése', `−${ftx(r.tartozas)}`, { cls: 'levonas', forras: 'sajat' });
  h += tetel('Személyi jövedelemadó', r.szja.ado ? `−${ftx(r.szja.ado)}` : (r.szjaHianyzik ? '?' : ftx(0)), { cls: 'levonas', forras: r.szjaHianyzik ? '' : 'hivatalos', forrasUrl: S.szabaly(adat, 'szja_eladas.jovedelem_hanyad').forras.url, al: r.szjaHianyzik ? 'Add meg a szerzés évét és értékét, és kiszámoljuk.' : r.szja.hanyad ? `a számított összeg ${r.szja.hanyad}%-a után` : 'a szerzést követő 5. évtől nincs' });
  h += tetel('Ennyit kapsz kézhez', ftx(r.kapsz), { cls: 'vegso' });
  h += `</ul></div><div class="v-oldal"><p class="m-cim">Vétel</p><ul class="tetelek">`;
  h += tetel('Vételár', ftx(r.vetel), { forras: 'sajat' });
  h += tetel('Illeték, cserét pótló vétellel', `+${ftx(r.illetek.ado)}`, { forras: 'hivatalos', forrasUrl: S.szabaly(adat, 'illetek.cserepotlo').forras.url, al: r.illetekMegtakaritas ? `kedvezmény nélkül ${ftx(r.illetekNelkul)} lenne` : '' });
  if (r.vetelKoltseg) h += tetel('Ügyvéd, értékbecslés, egyéb', `+${ftx(r.vetelKoltseg)}`, { forras: 'sajat' });
  h += tetel('Ennyi kell az új lakáshoz', ftx(r.kell), { cls: 'vegso' });
  h += '</ul></div></div>';
  if (r.megtakaritas) h += `<ul class="tetelek"><li class="levonas"><span>Megtakarításod ${jel('sajat')}</span><span class="ossz-ertek">−${ftx(r.megtakaritas)}</span></li></ul>`;
  h += levezetes([
    ['Kézhez kapod', `${F(r.elado)} − ${F(r.kozvetito)} − ${F(r.tartozas)} − ${F(r.szja.ado)} = ${F(r.kapsz)}`, ''],
    ['Illeték, cserét pótló vétellel', `max(0; ${F(r.vetel)} − ${F(r.elado)}) × 4% = ${F(r.illetek.ado)}`, 'Itv. 21. §'],
    ['Az új lakáshoz kell', `${F(r.vetel)} + ${F(r.illetek.ado)} + ${F(r.vetelKoltseg)} = ${F(r.kell)}`, ''],
    ['Különbség', `${F(r.kell)} − ${F(r.kapsz)} − ${F(r.megtakaritas)} = ${F(r.hiany)}`, ''],
  ]);
  h = jelekkel(h);
  if (r.illetekMegtakaritas) h += megjegyzes(`A cserét pótló vétel ${ftx(r.illetekMegtakaritas)} illetéket spórol: csak a két lakás értékének különbözete után fizetsz.`);
  h += megjegyzes(r.sorrend === 'elobb_vesz' ? `Ha előbb veszel, a régi lakást a vétel után ${r.utanaEv} éven belül el kell adnod, hogy a kedvezmény járjon. Addig a két lakás árát egyszerre kell előteremtened, ehhez gyakran áthidaló hitel kell.` : `Ha előbb adod el, az új lakást az eladás után ${r.elotteEv} éven belül kell megvenned, hogy a kedvezmény járjon.`);
  return h;
}

/* ---------- Mennyi hitelt kaphatsz ---------- */
const PER = { rovid: '5 évnél rövidebb', kozep: '5–10 éves', hosszu: 'legalább 10 éves vagy végig fix' };
export function hitelkepessegPanel(adat, r) {
  if (r.hiba) return hianyPanel(r.hiba);
  const src = (k) => S.szabaly(adat, `hitel.${k}`).forras.url;
  let h = vegosszeg('Ennyi lakáshitelt kaphatsz legfeljebb', r.max, `${r.ev} évre, ${tized(r.kamat, 1)}% kamattal, havi ${ftx(r.havi)} törlesztővel. ${r.kot === 'hfm' ? 'Most a lakás értéke szab határt.' : 'Most a jövedelmed szab határt.'}`);
  h += '<ul class="tetelek">';
  h += tetel('Havi nettó jövedelem', ftx(r.jov), { forras: 'sajat' });
  h += tetel(`A törlesztő legfeljebb ${r.jtm}%`, ftx(Math.round(r.jov * r.jtm / 100)), { forras: 'hivatalos', forrasUrl: src('jtm'), al: `${r.felette ? `${fmt(r.kuszob)} Ft felett` : `${fmt(r.kuszob)} Ft alatt`}, ${PER[r.per]} kamatperiódussal` });
  if (r.meglevo) h += tetel('Meglévő törlesztők', `−${ftx(r.meglevo)}`, { cls: 'levonas', forras: 'sajat' });
  h += tetel('Ennyi lehet az új hitel törlesztője', ftx(r.maxTorleszto));
  h += '</ul>';
  h += `<p class="panel-cim">A két korlát</p><ul class="tetelek lehetosegek"><li class="${r.kot === 'jtm' ? 'kiemelt-sor' : ''}"><span>A jövedelmed szerint (JTM) ${jel('hivatalos', src('jtm'))}<span class="al">${ftx(r.maxTorleszto)} törlesztő ${r.ev} évre, ${tized(r.kamat, 1)}% kamattal${r.kamatSajat ? '' : ` ${jel('becsles')}`}</span></span><span class="ossz-ertek">${ftx(r.jtmHitel)}</span></li>`;
  h += `<li class="${r.kot === 'hfm' ? 'kiemelt-sor' : ''}${r.hfmHitel === null ? ' nem-jar' : ''}"><span>Az ingatlan értéke szerint (HFM) ${jel('hivatalos', src('hfm'))}<span class="al">${r.hfmHitel === null ? 'Add meg az ingatlan értékét.' : `${nevelo(r.ertek)} ${ftx(r.ertek)} érték ${r.hfm}%-a`}</span></span><span class="ossz-ertek">${r.hfmHitel === null ? '?' : ftx(r.hfmHitel)}</span></li></ul>`;
  h += `<p class="panel-cim">Ugyanebből a jövedelemből Wekerle Plusszal</p><ul class="tetelek">${r.wekerle.map((w) => tetel(`${tized(w.kamat, 0)}% kamattal ${w.kamat < 4 ? '(új lakás)' : '(használt lakás)'}`, ftx(w.hitel), { forras: 'hivatalos', forrasUrl: S.szabaly(adat, 'wekerle_plusz.kamat').forras.url, al: 'a kamat végig fix, ezért a leghosszabb kamatperiódus korlátja érvényes; legfeljebb 50 millió forint' })).join('')}</ul>`;
  h += levezetes([
    ['Legnagyobb törlesztő', `${F(r.jov)} × ${r.jtm}% − ${F(r.meglevo)} = ${F(r.maxTorleszto)}`, '32/2014. MNB rendelet'],
    ['A jövedelem szerinti hitel', `${F(r.maxTorleszto)} × (1 − (1 + r)<sup>−${r.ev * 12}</sup>) ÷ r, r = ${tized(r.kamat, 2)}% ÷ 12: ${F(r.jtmHitel)}`, ''],
    r.hfmHitel !== null && ['Az ingatlan szerinti hitel', `${F(r.ertek)} × ${r.hfm}% = ${F(r.hfmHitel)}`, '32/2014. MNB rendelet'],
    ['A kisebbik', F(r.max), ''],
  ]);
  h = jelekkel(h);
  if (r.onero !== null) h += megjegyzes(`${nevelo(r.ertek) === 'az' ? 'Az' : 'A'} ${ftx(r.ertek)} értékű lakáshoz ${ftx(r.onero)} önerő kell, és erre jön még az illeték, amit a hitelbe nem lehet beleszámítani.`);
  h += megjegyzes('Ez a jogszabály szerinti felső határ. A bank ennél szigorúbban is dönthet, és a jövedelmet az igazolások szerint számolja.');
  return h;
}

/* ---------- Öröklés és ajándékozás ---------- */
const ROKON = { egyenesagi: 'egyenes ági rokon', hazastars: 'házastárs', testver: 'testvér', egyeb: '' };
export function ingyenesPanel(adat, r) {
  if (r.hiba) return hianyPanel(r.hiba);
  const src = (k) => S.szabaly(adat, `ingyenes.${k}`).forras.url;
  const mi = r.jogcim === 'ajandek' ? 'ajándékozási' : 'öröklési';
  let h = vegosszeg(`Fizetendő ${mi} illeték`, r.ado, r.mentes ? `Illetékmentes, mert ${ROKON[r.rokonsag]} ${r.jogcim === 'ajandek' ? 'ajándékoz' : 'után örökölsz'}. Mentesség nélkül ${ftx(r.adoMentesNelkul)} lenne.` : `A tiszta érték ${r.kulcs}%-a.`);
  h += '<ul class="tetelek">';
  h += tetel('Forgalmi érték', ftx(r.ertek), { forras: 'sajat', al: 'Az illetéket a NAV által megállapított érték után szabják ki.' });
  if (r.hanyad < 100) h += tetel(`A rád eső rész: ${tized(r.hanyad, 2)}%`, ftx(r.resz), { forras: 'sajat' });
  if (r.terhek) h += tetel('Terhek, például ráterhelt hitel', `−${ftx(r.terhek)}`, { cls: 'levonas', forras: 'sajat' });
  if (r.haszonelvezet) h += tetel(`Haszonélvezet, ${r.haszonelvezet.kor} éves haszonélvezővel`, `−${ftx(r.haszonelvezet.jog)}`, { cls: 'levonas', forras: 'hivatalos', forrasUrl: S.szabaly(adat, 'haszonelvezet.szorzo').forras.url, al: `az egyévi érték ${r.haszonelvezet.szorzo}-szorosa` });
  h += tetel('Tiszta érték', ftx(r.tiszta), { forras: 'hivatalos', forrasUrl: src('tiszta_ertek') });
  h += tetel(r.mentes ? 'Illetékmentes' : `Illeték: ${r.kulcs}%`, ftx(r.ado), { cls: 'vegso', forras: 'hivatalos', forrasUrl: r.mentes ? src('mentes') : src('mertek') });
  h += '</ul>';
  h += levezetes([
    r.hanyad < 100 && ['A rád eső rész', `${F(r.ertek)} × ${SZ(r.hanyad)} = ${F(r.resz)}`, ''],
    ['Tiszta érték', `${F(r.resz)} − ${F(r.terhek)}${r.haszonelvezet ? ` − ${F(r.haszonelvezet.jog)}` : ''} = ${F(r.tiszta)}`, 'Itv. 7. §'],
    ['Illeték', r.mentes ? `mentes, ezért 0 Ft (mentesség nélkül ${F(r.tiszta)} × ${r.kulcs}% = ${F(r.adoMentesNelkul)})` : `${F(r.tiszta)} × ${r.kulcs}% = ${F(r.ado)}`, r.mentes ? 'Itv. 16. §, 17. §' : 'Itv. 12. §'],
  ]);
  h = jelekkel(h);
  if (r.rokonsag === 'egyeb') h += megjegyzes('Az élettárs, a sógor, az unokatestvér, a nagynéni és a nagybácsi nem mentes.');
  h += megjegyzes(r.jogcim === 'ajandek' ? 'Az ajándékozási szerződést ügyvéd vagy közjegyző ellenjegyzi, és a földhivatalba benyújtva jut el a NAV-hoz. Az illetéket a NAV határozata alapján fizeted.' : 'Az öröklési illetéket a hagyatéki eljárás után, a NAV határozata alapján fizeted. Ha később eladod a lakást, a szerzés napja az örökhagyó halálának napja.');
  return h;
}

/* ---------- Haszonélvezet ---------- */
export function haszonelvezetPanel(adat, r) {
  if (r.hiba) return hianyPanel(r.hiba);
  const src = (k) => S.szabaly(adat, `haszonelvezet.${k}`).forras.url;
  let h = vegosszeg('A haszonélvezet értéke', r.jog, `A lakás értékének ${tized(r.szazalek, 0)}%-a. A haszonélvezettel terhelt tulajdon értéke ${ftx(r.csupasz)}.`);
  // A lakás értéke két részre: haszonélvezet és csupasz tulajdon
  h += `<div class="osztas" style="--p:${Math.min(100, r.szazalek).toFixed(1)}%" role="img" aria-label="A lakás értékéből ${tized(r.szazalek, 0)}% a haszonélvezet"><span class="o-he"><b>haszonélvezet</b>${tized(r.szazalek, 0)}%</span><span class="o-cs"><b>tulajdon</b>${tized(100 - r.szazalek, 0)}%</span></div><p class="osztas-jel" aria-hidden="true"><span class="j-he">haszonélvezet <b>${tized(r.szazalek, 0)}%</b></span><span>tulajdon <b>${tized(100 - r.szazalek, 0)}%</b></span></p>`;
  h += '<ul class="tetelek">';
  h += tetel('Forgalmi érték', ftx(r.ertek), { forras: 'sajat' });
  h += tetel('Egyévi érték: a huszada', ftx(r.egy), { forras: 'hivatalos', forrasUrl: src('egyevi') });
  h += tetel(`Szorzó: ${r.szorzo}`, `× ${r.szorzo}`, { forras: 'hivatalos', forrasUrl: src(r.tipus === 'holtig' ? 'szorzo' : 'hatarozott'), al: r.tipus === 'holtig' ? `holtig tartó, ${r.kor} éves haszonélvező` : r.tipus === 'hatarozott' ? 'határozott időre, a kikötött évekkel' : 'határozatlan időre' });
  h += tetel('A haszonélvezet értéke', ftx(r.jog), { cls: 'vegso' });
  h += '</ul>';
  if (r.tipus === 'holtig') h += `<p class="panel-cim">Az életkor szerinti szorzók</p><ol class="lepcso szorzok">${r.savok.map(([a, c, x], i) => `<li class="${x === r.szorzo ? 'most' : ''}" style="--p:${x * 10};--i:${i}"><span class="lp-szazalek">${x}×</span><span class="lp-oszlop"></span><span class="lp-ev">${a === 0 ? '25 alatt' : c > 150 ? '65 felett' : `${a}–${c}`}</span></li>`).join('')}</ol>`;
  h += `<p class="panel-cim">Mennyi illetéket kell fizetni, ha…</p><ul class="tetelek lehetosegek">${r.esetek.map((e) => `<li><span>${e.nev}<span class="al">${e.al}</span></span><span class="ossz-ertek">${ftx(e.ado)}</span></li>`).join('')}</ul>`;
  h += levezetes([
    ['Egyévi érték', `${F(r.ertek)} ÷ 20 = ${F(r.egy)}`, 'Itv. 72. § (1)'],
    ['A haszonélvezet értéke', `${F(r.egy)} × ${r.szorzo} = ${F(r.jog)}`, r.tipus === 'holtig' ? 'Itv. 72. § (4)' : 'Itv. 72. § (2)–(3)'],
    ['A tulajdon értéke', `${F(r.ertek)} − ${F(r.jog)} = ${F(r.csupasz)}`, ''],
  ]);
  h = jelekkel(h);
  h += megjegyzes('A kalkulátor az illetékhez használt törvényi értéket számolja. Egy haszonélvezettel terhelt lakás piaci ára ennél lényegesen alacsonyabb is lehet.');
  return h;
}

/* ---------- Előtörlesztés ---------- */
export function elotorlesztesPanel(adat, r) {
  if (r.hiba) return hianyPanel(r.hiba);
  const nyero = r.jobb === 'futamido' ? r.futamido : r.torleszto;
  let h = vegosszeg('Ennyi kamatot spórolsz, a díjat már levonva', nyero.netto, r.jobb === 'futamido' ? `Ha a törlesztő marad, és a futamidő ${r.futamido.rovidul} hónappal rövidül.` : 'Ha a futamidő marad, és a törlesztő csökken.');
  h += '<ul class="tetelek">';
  h += tetel('Fennálló tartozás', ftx(r.toke), { forras: 'sajat' });
  h += tetel(`Mostani törlesztő, ${r.n} hónapig`, ftx(r.havi), { al: `${tized(r.kamat, 2)}% kamattal, a hátralévő kamat ${ftx(r.alapKamat)}` });
  h += tetel('Előtörlesztés', `−${ftx(r.osszeg)}`, { cls: 'levonas', forras: 'sajat' });
  h += tetel(`Előtörlesztési díj: ${tized(r.dijSz, 2)}%`, ftx(r.dij), { forras: r.dijSajat ? 'sajat' : 'hivatalos', forrasUrl: S.szabaly(adat, 'elotorlesztes.mfl_dij').forras.url, al: r.dijSajat ? '' : 'a Minősített Fogyasztóbarát Lakáshitelek felső határa; ha a te bankod mást kér, írd át' });
  h += '</ul>';
  const ev = (m) => `${Math.floor(m / 12)} év${m % 12 ? ` ${m % 12} hónap` : ''}`;
  h += `<div class="ket-modszer"><div class="modszer${r.jobb === 'futamido' ? ' nyero' : ''}"><p class="m-cim">Rövidebb futamidő</p><p class="m-al">A törlesztő marad ${ftx(r.havi)}, ${ev(r.futamido.honap)} alatt fizeted vissza.</p><p class="m-sor"><span>Kamatmegtakarítás</span><span>${ftx(r.futamido.megtakaritas)}</span></p><p class="m-sor m-ado"><span>A díj után</span><span>${ftx(r.futamido.netto)}</span></p></div><div class="modszer${r.jobb === 'torleszto' ? ' nyero' : ''}"><p class="m-cim">Kisebb törlesztő</p><p class="m-al">${ftx(r.torleszto.havi)} havonta, ${ftx(r.torleszto.csokken)}-tal kevesebb.</p><p class="m-sor"><span>Kamatmegtakarítás</span><span>${ftx(r.torleszto.megtakaritas)}</span></p><p class="m-sor m-ado"><span>A díj után</span><span>${ftx(r.torleszto.netto)}</span></p></div></div>`;
  h += levezetes([
    ['Mostani törlesztő', `${F(r.toke)} × r ÷ (1 − (1 + r)<sup>−${r.n}</sup>), r = ${tized(r.kamat, 2)}% ÷ 12: ${F(r.havi)}`, ''],
    ['Hátralévő kamat most', `${F(r.havi)} × ${r.n} − ${F(r.toke)} = ${F(r.alapKamat)}`, ''],
    ['Új tartozás', `${F(r.toke)} − ${F(r.osszeg)} = ${F(r.toke - r.osszeg)}`, ''],
    ['Rövidebb futamidővel', `ugyanazzal a törlesztővel ${r.futamido.honap} hónap, a kamat ${F(r.futamido.megtakaritas)}-tal kevesebb`, ''],
    ['Kisebb törlesztővel', `${r.n} hónapra ${F(r.torleszto.havi)}, a kamat ${F(r.torleszto.megtakaritas)}-tal kevesebb`, ''],
    ['Díj', `${F(r.osszeg)} × ${tized(r.dijSz, 2)}% = ${F(r.dij)}`, ''],
  ]);
  h = jelekkel(h);
  h += megjegyzes('A rövidebb futamidő mindig több kamatot spórol. A kisebb törlesztő akkor jó választás, ha a havi terhet akarod csökkenteni. Kamatperiódus fordulóján az előtörlesztés gyakran díjmentes.');
  return h;
}

/* ---------- Mennyiért adhatom ki a lakásom? ---------- */
export function berletPanel(adat, r) {
  if (r.hiba) return hianyPanel(r.hiba);
  const B = adat.berlet, cs = r.cs, src = B.forras?.url;
  let h = vegosszeg(`Kb. ennyiért adhatod ki, havonta (${r.cimke})`, r.havi, `${r.nev}, ${fmt(r.m2)} m², a környék átlagos hirdetési ára alapján. Egy jó állapotú, bútorozott lakás többet, egy felújítandó kevesebbet kérhet.`);
  h += '<ul class="tetelek">';
  h += tetel(`Átlagos kínálati lakbér: ${esc(cs.nev)}, ${r.felev}`, `${ftx(cs.lakber)}/hó`, { forras: 'hivatalos', forrasUrl: src, al: `egy átlagosan ${cs.meret} m²-es kiadó lakásra; a lakbérindex szerint ${r.cimke} hónapban ez ${fmt(cs.ftm2)} Ft/m²` });
  h += tetel(`Igazítás ${esc(r.nev)} lakásáraihoz`, `× ${tized(r.tenyezo, 2)}`, { forras: 'becsles', al: `itt ma kb. ${fmt(r.ar * 1000)} Ft/m² egy lakás, a környék átlaga ${fmt(cs.refAr * 1000)} Ft/m²; a lakbér ennél lassabban követi az árat` });
  h += tetel('Négyzetméterenként, havonta', `${fmt(r.ftm2)} Ft/m²`, {});
  h += tetel(`A te lakásod: ${fmt(r.m2)} m²`, ftx(r.havi), { cls: 'vegso' });
  h += '</ul>';
  h += `<p class="panel-cim">Megéri kiadni?</p><ul class="tetelek">`;
  h += tetel('A lakás becsült mai értéke', ftx(Math.round(r.ertek / 100000) * 100000), { forras: 'becsles', al: `${fmt(r.ar * 1000)} Ft/m², a valódi eladási árakból és az azóta mért áremelkedésből` });
  h += tetel('Bruttó hozam (éves lakbér ÷ érték)', `${tized(r.hozam, 1)}%`, { al: 'adó, közös költség, felújítás és üresen álló hónapok előtt' });
  h += '</ul>';
  const valt = r.bp?.valt ?? cs.valt;
  if (valt != null) h += megjegyzes(`A lakbérek változása egy év alatt, ${esc(r.bp ? r.bp.nev : cs.nev)}: ${valt >= 0 ? '+' : ''}${tized(valt, 1)}%.`, 'halk');
  h += levezetes([
    ['Csoportátlag', `${fmt(cs.lakber)} Ft ÷ ${cs.meret} m² × ${tized(cs.indexSzorzo, 3)} (lakbérindex ${r.felev} → ${r.cimke}) = ${fmt(cs.ftm2)} Ft/m²`, 'KSH–ingatlan.com lakbérindex'],
    ['Igazítás', `(${fmt(r.ar)} ÷ ${fmt(cs.refAr)})^${tized(r.beta, 1)} = ${tized(r.tenyezo, 3)}`, 'mai becsült négyzetméterár, Ingatlanmérleg'],
    ['Havi lakbér', `${fmt(r.ftm2)} Ft/m² × ${fmt(r.m2)} m² ≈ ${fmt(r.havi)} Ft`, ''],
  ]);
  h = jelekkel(h);
  h += megjegyzes('Ez hirdetési (kínálati) ár: a szerződéses lakbér általában valamivel alacsonyabb. A KSH településenként nem közöl lakbért, csak régiónként és a megyei jogú városokra, ezért a település szerinti értéket a mai lakásárakból igazítjuk. Az állapot, a bútorozottság, az emelet és a parkolás sokat számít.', 'halk');
  return h;
}

/* ---------- Mennyibe kerül házat építeni? ---------- */
export function hazepitesPanel(adat, r) {
  if (r.hiba) return hianyPanel(r.hiba);
  const E = adat.epk;
  const hol = r.orszagosHelyett ? 'országosan' : r.megye === 'Budapest' ? 'Budapesten' : `${esc(r.megye)} megyében`;
  let h = vegosszeg(`Kb. ennyibe kerül ma az építkezés (${r.negyedev})`, r.osszes, `${fmt(r.m2)} m², ${r.bov ? 'meglévő ház bővítése' : 'új családi ház'}, ${esc(r.megye)}${r.megye === 'Budapest' ? '' : ' megye'}. Telek, közművek, tervezés és engedély nélkül.`);
  h += '<ul class="tetelek">';
  h += tetel(`${r.bov ? 'Egy négyzetméter bővítés' : 'Egy négyzetméter új családi ház'} átlagosan ennyibe került ${hol} ${evBan(r.alapEv)}`, `${fmt(r.alapM2)} Ft/m²`, { forras: 'hivatalos', forrasUrl: E.forras?.url, al: r.orszagosHelyett ? `${esc(r.megye)} megyében túl kevés ilyen építkezés volt, ezért az országos átlaggal számolunk` : r.elozo != null ? `${r.alapEv - 1}-hez képest ${r.elozo >= 0 ? '+' : ''}${tized(r.elozo, 1)}%` : '' });
  h += tetel(`Ennyivel drágult azóta az építkezés (${r.negyedev})`, `${r.szorzo >= 1 ? '+' : ''}${tized((r.szorzo - 1) * 100, 1)}%`, { forras: 'hivatalos', forrasUrl: E.indexForras?.url, al: `a KSH lakásépítési költségindexe szerint: a munkadíjak ${r.munkaeroValt >= 0 ? '+' : ''}${tized(r.munkaeroValt, 1)}%, az anyagok ${r.anyagValt >= 0 ? '+' : ''}${tized(r.anyagValt, 1)}% a ${E.ev}. évi átlaghoz képest` });
  h += tetel('Ma négyzetméterenként', `${fmt(r.maM2)} Ft/m²`, {});
  h += tetel(`${fmt(r.m2)} m²`, ftx(r.osszes), { cls: 'vegso' });
  h += '</ul>';
  if (!r.orszagosHelyett) h += megjegyzes(`Összevetésül: országosan egy négyzetméter új családi ház ${evBan(E.ev)} átlagosan ${fmt(r.orszagosM2)} Ft volt.`, 'halk');
  h += levezetes([
    ['Alap', `${fmt(r.alapM2)} Ft/m² (${r.alapEv}, KSH fajlagos lakásépítési költség)`, 'KSH STADAT 18.1.2.7.'],
    ['Drágulás azóta', `× ${tized(r.szorzo, 3)} = ${fmt(r.maM2)} Ft/m²`, 'KSH STADAT 18.2.1.7., lakásépítési költségindex'],
    ['Összesen', `${fmt(r.maM2)} × ${fmt(r.m2)} m² ≈ ${fmt(r.osszes)} Ft`, ''],
  ]);
  h = jelekkel(h);
  h += megjegyzes('A KSH az építtetők által a használatbavételkor bejelentett költségekből számol, megyei átlagot. A valódi ár a ház minőségétől, a technológiától és attól függ, mennyit csinálsz meg magad. Ez nem árajánlat, de jó kiindulópont, hogy reális-e egy ajánlat.', 'halk');
  return h;
}

/* ---------- Wekerle Plusz lakástakarék ---------- */
export function lakastakarekPanel(adat, r) {
  if (r.hiba) return hianyPanel(r.hiba);
  const src = S.szabaly(adat, 'lakastakarek.tamogatas').forras.url, t = r.t;
  const M_ = (n) => tized(Math.round(n / 1e5) / 10, 1);
  let h = vegosszeg(`Ennyi lesz a számládon ${r.evek} év múlva`, r.osszesen, `Ha legalább 5 évig gyűjtesz, és lakáscélra költöd. Ebből ${ftx(r.tamogatas)} az állami támogatás.`);
  h += '<ul class="tetelek">';
  h += tetel(`Befizetéseid: ${ftx(r.havi)} havonta, ${r.evek} évig`, ftx(r.befizetes), { forras: 'sajat' });
  h += tetel(`Állami támogatás`, `+${ftx(r.tamogatas)}`, { forras: 'hivatalos', forrasUrl: src, al: `az első ${t.elso_evek} évben ${t.elso_szazalek}%, évente legfeljebb ${ftx(t.elso_max_ft)}${r.evek > t.elso_evek ? `, utána ${t.kesobb_szazalek}%, legfeljebb ${ftx(t.kesobb_max_ft)}` : ''}` });
  h += tetel(`Kamat, legalább ${tized(r.kamatSz, 0)}%`, `+${ftx(r.kamat)}`, { forras: 'hivatalos', forrasUrl: src, al: r.felett ? `a havi ${ftx(r.plafonHavi)} fölötti befizetés kamatával nem számoltunk` : 'a befizetéseidre és a jóváírt támogatásra' });
  h += tetel('Összesen', ftx(r.osszesen), { cls: 'vegso' });
  h += '</ul>';
  if (r.felett) h += megjegyzes(`Havi ${ftx(r.plafonHavi)} fölött nem jár több támogatás, és a garantált ${tized(r.kamatSz, 0)}% sem. A fölötte befizetett ${ftx(r.felett)}-ra a pénztár hirdetményi, változó kamatát kapod, ezzel nem számoltunk.`);
  if (!r.felett && r.tamogatas < r.maxTam) h += megjegyzes(`A teljes támogatás ${r.evek} év alatt ${ftx(r.maxTam)} lenne, ehhez havi ${ftx(r.plafonHavi)} befizetés kell.`, 'halk');
  if (r.levagva) h += megjegyzes(`${r.evek} évvel számoltunk: a javaslat indokolása legfeljebb 10 éves programról szól, és a 3%-os kamat is csak az első 10 évre garantált.`, 'halk');
  const max = Math.max(...r.sorok.map((x) => x.egyenleg));
  h += `<p class="panel-cim">Az egyenleged évről évre, millió forint</p><ol class="lepcso" style="grid-template-columns:repeat(${r.sorok.length}, minmax(0, 1fr))">${r.sorok.map((x, i) => `<li class="${i === r.sorok.length - 1 ? 'most' : ''}" style="--p:${(x.egyenleg / max * 100).toFixed(0)};--i:${i}" title="${x.ev}. év végén ${fmt(x.egyenleg)} Ft, ebből állami támogatás ebben az évben ${fmt(x.tamogatas)} Ft"><span class="lp-szazalek">${M_(x.egyenleg)}</span><span class="lp-oszlop"></span><span class="lp-ev">${x.ev}. év</span></li>`).join('')}</ol>`;
  const nyer = r.kulonbseg >= 0;
  h += `<p class="panel-cim">Összevetés állampapírral</p><ul class="tetelek">`;
  h += tetel(`Ugyanez Prémium Magyar Állampapírban, ${tized(r.pmap.szazalek, 1)}%-kal`, ftx(r.pmap.osszesen), { forras: 'becsles', forrasUrl: S.szabaly(adat, 'berles_vetel.allampapir').forras.url, al: 'a mostani kamattal végig; a valódi kamat minden évben az inflációval változik, és bármikor, bármire felveheted' });
  h += tetel(nyer ? 'A lakástakarékkal többed lesz' : 'Az állampapírral többed lesz', ftx(Math.abs(r.kulonbseg)), { cls: 'vegso' });
  h += '</ul>';
  h += megjegyzes(`A lakástakarék ${r.evek} év alatt annyit hoz, mint egy évi kb. ${tized(r.egyenerteku, 1)}%-os megtakarítás.`);
  h += levezetes([
    ['Befizetés', `${F(r.havi)} × 12 × ${r.evek} = ${F(r.befizetes)}`, ''],
    ['Állami támogatás', r.sorok.map((x) => `${x.ev}. év: ${F(x.tamogatas)}`).join(', ') + ` = ${F(r.tamogatas)}`, 'Ltp. 22. § (1a), T/1114. 7. §'],
    ['Kamat', `évi ${tized(r.kamatSz, 0)}%, havonta gyűlik, évente íródik jóvá; az állami támogatás az év végén íródik jóvá, és onnantól kamatozik: ${F(r.kamat)}`, 'Ltp. 7. § (3a), T/1114. 2. §'],
    ['Összesen', `${F(r.befizetes)} + ${F(r.tamogatas)} + ${F(r.kamat)} = ${F(r.osszesen)}`, ''],
    ['Állampapírban', `ugyanezek a befizetések évi ${tized(r.pmap.szazalek, 1)}%-kal: ${F(r.pmap.osszesen)}`, ''],
  ]);
  h = jelekkel(h);
  h += megjegyzes('A szabályokat az Országgyűlés 2026. december 16-án fogadta el (T/1114.), a kihirdetés még hátravan. 2027. január 1-jétől indul. A pénztárak díjait (szerződéskötési díj, számlavezetés) még nem ismerjük, ezek csökkentik az összeget. Ha 5 év előtt veszed fel a pénzt, vagy nem lakáscélra költöd, a támogatás és a 3%-os kamat elvész.', 'halk');
  return h;
}

/* ---------- Bérleti díj emelése ---------- */
export function emelesPanel(adat, r) {
  if (r.hiba) return hianyPanel(r.hiba);
  let h = vegosszeg('Az új havi bérleti díj', r.uj, r.sajat ? `${tized(r.p, 1)}%-os emeléssel.` : `A ${r.ev}. évi átlagos inflációval, ${tized(r.p, 1)}%-kal emelve.`);
  h += '<ul class="tetelek">';
  h += tetel('Mostani díj', ftx(r.dij), { forras: 'sajat' });
  h += tetel(r.sajat ? `Emelés: ${tized(r.p, 1)}%` : `KSH, ${r.ev}. évi átlag: ${tized(r.p, 1)}%`, `+${ftx(r.havi)}`, { forras: r.sajat ? 'sajat' : 'hivatalos', forrasUrl: r.forras?.url });
  h += tetel('Új díj', ftx(r.uj), { cls: 'vegso', al: `évente ${ftx(r.evi)}-tal több` });
  h += '</ul>';
  h += `<p class="panel-cim">Az éves átlagos infláció (KSH)</p><ol class="lepcso inflacio" style="grid-template-columns:repeat(${r.evek.length}, minmax(0, 1fr))">${r.evek.map((x, i) => `<li class="${!r.sajat && x.ev === r.ev ? 'most' : ''}" style="--p:${Math.min(100, x.szazalek / 18 * 100).toFixed(0)};--i:${i}"><span class="lp-szazalek">${tized(x.szazalek, 1)}%</span><span class="lp-oszlop"></span><span class="lp-ev">${x.ev}</span></li>`).join('')}</ol>`;
  h += levezetes([['Új díj', `${F(r.dij)} × (1 + ${tized(r.p, 1)}%) = ${F(r.uj)}`, r.sajat ? '' : `KSH, ${r.ev}. évi átlag`]]);
  h = jelekkel(h);
  h += megjegyzes('A bérleti díjat csak akkor emelheted, ha a szerződés megengedi, és úgy, ahogy ott áll. A leggyakoribb kikötés az előző évi átlagos infláció, ezt a KSH minden januárban közli.');
  return h;
}

/* ---------- Megéri kiadásra venni? ---------- */
export function hozamPanel(adat, r) {
  if (r.hiba) return hianyPanel(r.hiba);
  let h = vegosszeg('Nettó éves hozam, adó után', r.netto, `A teljes befektetés ${tized(r.nettoHozam, 2)}%-a évente${r.megterules ? `, nagyjából ${tized(r.megterules, 0)} év alatt térül meg` : ''}. Az értéknövekedés nincs benne.`);
  h += `<div class="ket-modszer"><div class="modszer"><p class="m-cim">Bruttó hozam</p><p class="m-nagy">${tized(r.brutto, 2)}%</p><p class="m-al">a bérleti díj a befektetéshez képest</p></div><div class="modszer nyero nincs-cimke"><p class="m-cim">Nettó hozam</p><p class="m-nagy">${tized(r.nettoHozam, 2)}%</p><p class="m-al">költségek és adó után</p></div></div>`;
  h += '<ul class="tetelek">';
  h += tetel('Vételár', ftx(r.ar), { forras: 'sajat' });
  h += tetel('Illeték', `+${ftx(r.illetek)}`, { forras: 'hivatalos', forrasUrl: S.szabaly(adat, 'illetek.altalanos_mertek').forras.url, al: 'kedvezmény nélkül' });
  if (r.egyeb) h += tetel('Egyéb vételi költség', `+${ftx(r.egyeb)}`, { forras: 'sajat' });
  if (r.felujitas) h += tetel('Felújítás, berendezés', `+${ftx(r.felujitas)}`, { forras: 'sajat' });
  h += tetel('A teljes befektetés', ftx(r.beruhazas), { cls: 'vegso' });
  h += '</ul><ul class="tetelek masodik">';
  h += tetel(`Bérleti díj: ${r.honap} hónap`, ftx(r.bevetel), { forras: 'sajat' });
  if (r.koltseg) h += tetel('Költségek', `−${ftx(r.koltseg)}`, { cls: 'levonas', forras: 'sajat' });
  h += tetel(`Adó, ${r.adoModszer === 'teteles' ? 'tételes elszámolással' : '10% költséghányaddal'}`, `−${ftx(r.ado)}`, { cls: 'levonas', forras: 'hivatalos', forrasUrl: S.szabaly(adat, 'berbeadas.ado_mertek').forras.url });
  h += tetel('Nettó évente', ftx(r.netto), { cls: 'vegso' });
  h += '</ul>';
  h += levezetes([
    ['A befektetés', `${F(r.ar)} + ${F(r.illetek)} + ${F(r.egyeb)} + ${F(r.felujitas)} = ${F(r.beruhazas)}`, ''],
    ['Bruttó hozam', `${F(r.bevetel)} ÷ ${F(r.beruhazas)} = ${tized(r.brutto, 2)}%`, ''],
    ['Nettó évente', `${F(r.bevetel)} − ${F(r.koltseg)} − ${F(r.ado)} = ${F(r.netto)}`, 'Szja tv. 16–17. §'],
    ['Nettó hozam', `${F(r.netto)} ÷ ${F(r.beruhazas)} = ${tized(r.nettoHozam, 2)}%`, ''],
    r.megterules && ['Megtérülés', `${F(r.beruhazas)} ÷ ${F(r.netto)} = ${tized(r.megterules, 1)} év`, ''],
  ]);
  if (r.hitel) {
    const x = r.hitel;
    h += `<p class="panel-cim">Hitellel: mit hoz az önerőd?</p>`;
    h += `<div class="ket-modszer"><div class="modszer${x.penzaram >= 0 ? ' nyero nincs-cimke' : ''}"><p class="m-cim">Pénz a zsebedben</p><p class="m-nagy">${x.keszpenzHozam === null ? '–' : `${tized(x.keszpenzHozam, 1)}%`}</p><p class="m-al">évi ${x.penzaram >= 0 ? '' : 'mínusz '}${ftx(Math.abs(x.penzaram))} a törlesztő után</p></div><div class="modszer${x.oneroHozam >= 0 ? ' nyero nincs-cimke' : ''}"><p class="m-cim">A tőketörlesztéssel együtt</p><p class="m-nagy">${x.oneroHozam === null ? '–' : `${tized(x.oneroHozam, 1)}%`}</p><p class="m-al">a kamat költség, a tőke a vagyonod marad</p></div></div>`;
    h += '<ul class="tetelek">';
    h += tetel('Hitel', ftx(x.hitel), { forras: 'sajat' });
    h += tetel(`Kamat: ${tized(x.kamat, 2)}%, ${x.ev} év`, `${ftx(x.havi)}/hó`, { forras: x.kamatSajat ? 'sajat' : 'becsles', al: x.kamatSajat ? '' : 'összehasonlító piaci kamat, írd be a saját ajánlatodat' });
    h += tetel('Önerő', ftx(x.onero), { al: 'a teljes befektetés, mínusz a hitel' });
    h += tetel('Első évi kamat', `−${ftx(x.elsoKamat)}`, { cls: 'levonas' });
    h += tetel('Első évi tőketörlesztés', ftx(x.elsoToke), { al: 'ezzel nő a lakásban lévő saját részed' });
    h += '</ul>';
    if (x.hfmFelett) h += megjegyzes(`A bank a lakás forgalmi értékének legfeljebb ${x.hfm}%-át adja hitelre, vagyis ${ftx(r.ar * x.hfm / 100)}-ot.`, 'figyelem');
    if (x.penzaram < 0) h += megjegyzes(`A bérleti díj nem fedezi a törlesztőt. Évente ${ftx(-x.penzaram)}-ot, havonta kb. ${ftx(-x.penzaram / 12)}-ot a saját pénzedből kell hozzátenned.`);
  }
  const ap = r.allampapir;
  h += `<p class="panel-cim">És ha állampapírba tennéd?</p>`;
  h += '<ul class="tetelek">';
  h += tetel(`${r.hitel ? 'Az önerőd' : 'A teljes befektetés'} Prémium Magyar Állampapírban, ${tized(ap.szazalek, 2)}%`, `${ftx(ap.kamat)}/év`, { forras: ap.sajat ? 'sajat' : 'hivatalos', forrasUrl: S.szabaly(adat, 'berles_vetel.allampapir').forras.url, al: 'kamatadómentes, kockázat és bérlő nélkül' });
  h += tetel(r.hitel ? 'A lakás, a kamat után' : 'A lakás, adó után', `${ftx(ap.lakas)}/év`, { al: 'az értéknövekedés nélkül' });
  h += tetel(ap.kulonbseg >= 0 ? 'A lakás többet hoz' : 'Az állampapír többet hoz', `${ftx(Math.abs(ap.kulonbseg))}/év`, { cls: 'vegso' });
  h += '</ul>';
  const kell = ap.alap > 0 ? (ap.kamat - ap.lakas) / r.beruhazas * 100 : null;
  if (ap.kulonbseg < 0 && kell !== null) h += megjegyzes(`A lakás akkor éri utol az állampapírt, ha az értéke évente legalább ${tized(kell, 1)}%-kal nő. Ezt a bérleti díj nem fedezi, a lakásárak alakulásán múlik.`);
  h += levezetes([
    r.hitel && ['Törlesztő', `${F(r.hitel.hitel)}, ${tized(r.hitel.kamat, 2)}%, ${r.hitel.ev * 12} hónap: ${F(r.hitel.havi)} havonta, ${F(r.hitel.eves)} évente`, ''],
    r.hitel && ['Pénz a zsebedben', `${F(r.netto)} − ${F(r.hitel.eves)} = ${F(r.hitel.penzaram)}; ÷ ${F(r.hitel.onero)} = ${tized(r.hitel.keszpenzHozam, 2)}%`, ''],
    r.hitel && ['A tőketörlesztéssel együtt', `(${F(r.netto)} − ${F(r.hitel.elsoKamat)}) ÷ ${F(r.hitel.onero)} = ${tized(r.hitel.oneroHozam, 2)}%`, ''],
    ['Állampapír', `${F(ap.alap)} × ${tized(ap.szazalek, 2)}% = ${F(ap.kamat)}`, ''],
  ]).replace('<details class="levezetes"><summary>Hogyan számoltuk, lépésről lépésre</summary>', '<details class="levezetes"><summary>A hitel és az állampapír, lépésről lépésre</summary>');
  h = jelekkel(h);
  h += megjegyzes('Az üres hónapok, a bérlőcsere és a nagyobb javítások gyakran többe kerülnek, mint elsőre gondolnád. Számolj legalább egy üres hónappal évente.');
  return h;
}

/* ---------- Lakásvásárlás induló költsége ---------- */
const BECSLES_KULCS = ['ugyvedi', 'ertekbecsles', 'folyositas'];
export function induloPanel(adat, r) {
  if (r.hiba) return hianyPanel(r.hiba);
  const fu = (k) => S.szabaly(adat, k).forras.url;
  const megj = r.hiany === null
    ? `Ebből ${ftx(r.onero)} az önerő, ${ftx(r.vetelarFelett)} pedig a vételáron felüli költség.`
    : r.hiany > 0 ? `A megtakarításod mellé még ${ftx(r.hiany)} kell. A teljes összegből ${ftx(r.vetelarFelett)} a vételáron felüli költség.`
      : `A megtakarításod fedezi, és ${ftx(-r.hiany)} marad is. A teljes összegből ${ftx(r.vetelarFelett)} a vételáron felüli költség.`;
  let h = vegosszeg('Ennyi saját pénz kell a vételhez', r.osszes, megj, { kozelito: r.becsult });
  if (r.hfmFelett) h += megjegyzes(`A bank ${r.bankAlacsonyabb ? `az általa megállapított ${ftx(r.bankErtek)} forgalmi érték` : 'a lakás forgalmi értékének'} legfeljebb ${r.hfmSz}%-át adhatja hitelre, ez ${ftx(r.hfmMax)}. Ehhez legalább ${ftx(r.ar - r.hfmMax)} önerő kell.`, 'figyelem');
  else if (r.bankAlacsonyabb) h += megjegyzes(`A bank ${ftx(r.bankErtek)} forgalmi értékkel számol. Ennek ${r.hfmSz}%-áig, ${ftx(r.hfmMax)}-ig adhat hitelt, a beírt hitel ebbe belefér.`);
  h += '<ul class="tetelek">';
  h += tetel('Vételár', ftx(r.ar), { forras: 'sajat' });
  if (r.hitel) h += tetel(r.tam ? 'Hitel (Wekerle Plusz)' : 'Hitel', `−${ftx(r.hitel)}`, { cls: 'levonas', forras: 'sajat' });
  h += tetel(`Önerő: a vételár ${tized(r.oneroSzazalek, 0)}%-a`, ftx(r.onero), { cls: 'vegso' });
  h += '</ul><ul class="tetelek masodik">';
  const ill = r.illetek;
  h += tetel(ill.legjobb.kulcs === 'altalanos' ? 'Illeték, 4%' : `Illeték: ${ill.legjobb.nev}`, ftx(ill.ado), { forras: 'hivatalos', forrasUrl: fu(`illetek.${ill.legjobb.kulcs === 'altalanos' ? 'altalanos_mertek' : ill.legjobb.kulcs}`), al: ill.legjobb.kulcs === 'altalanos' ? '' : `kedvezmény nélkül ${ftx(ill.altalanos)} lenne` });
  for (const t of r.tetelek) h += tetel(t.nev, ftx(t.ft), { forras: t.sajat ? 'sajat' : BECSLES_KULCS.includes(t.kulcs) ? 'becsles' : 'hivatalos', forrasUrl: fu(t.forras), al: t.kulcs === 'ugyvedi' && !t.sajat ? `a vételár ${tized(r.ugyvedSz, 1)}%-a${r.uj ? ', új lakásnál gyakran a vételárban van' : ''}` : t.kulcs === 'kozjegyzo' && !t.sajat ? `a díjszabás szerinti munkadíj${r.tam ? ', támogatott hitelnél 15%' : ''}` : t.kulcs === 'folyositas' && !t.sajat ? (r.tam ? 'támogatott hitelnél a banki díjak felső határa' : 'a felső határ; sok bank elengedi') : '' });
  if (r.egyeb) h += tetel('Költözés, felújítás, berendezés', ftx(r.egyeb), { forras: 'sajat' });
  h += tetel('A vételáron felül', ftx(r.vetelarFelett), { cls: 'vegso' });
  h += '</ul>';
  // Időrend: mikor melyik összeg kell. Valódi sorrend, ezért számozott.
  h += `<p class="panel-cim" id="idorend-cim">Mikor mennyi kell?</p><ol class="idorend" aria-labelledby="idorend-cim">${r.lepesek.map((l, i) => `<li style="--i:${i};--p:${Math.max(2, l.ft / r.osszes * 100).toFixed(1)}%"><span class="ir-mikor">${l.nev}</span><span class="ir-ossz">${ftx(l.ft)}</span><span class="ir-sav" aria-hidden="true"></span><span class="ir-mi">${l.mi}</span></li>`).join('')}</ol>`;
  if (r.hitel) h += megjegyzes(`A foglalót és az ügyvédi díjat a hitel folyósítása előtt, saját pénzből fizeted. Ha a foglaló nagyobb a szokásos ${tized(r.foglaloSzazalek, 0)}%-nál, ennyivel több kell az aláíráskor.`);
  if (r.megtakaritas !== null) h += `<ul class="tetelek masodik">${tetel('Megtakarításod', ftx(r.megtakaritas), { forras: 'sajat' })}${tetel(r.hiany > 0 ? 'Hiányzik' : 'Marad', ftx(Math.abs(r.hiany)), { cls: 'vegso' })}</ul>`;
  h += levezetes([
    ['Önerő', `${F(r.ar)} − ${F(r.hitel)} = ${F(r.onero)}`, ''],
    ['Illeték', ill.legjobb.kulcs === 'altalanos' ? `${F(r.ar)} × 4% = ${F(ill.ado)}` : `${ill.legjobb.nev}: ${F(ill.ado)}`, 'Itv. 19. §'],
    ...r.tetelek.map((t) => [t.nev, t.sajat ? `${F(t.ft)}, amit beírtál` : t.kulcs === 'ugyvedi' ? `${F(r.ar)} × ${tized(r.ugyvedSz, 1)}% = ${F(t.ft)}` : F(t.ft), '']),
    ['Összesen', `${F(r.onero)} + ${F(ill.ado)} + ${F(r.mellek)}${r.egyeb ? ` + ${F(r.egyeb)}` : ''} = ${F(r.osszes)}`, ''],
  ]);
  h = jelekkel(h);
  h += megjegyzes('Nem számoltunk a lakásbiztosítással (a bank előírja), a bankszámla díjával és az ingatlanközvetítővel, ha azt a vevő fizeti. A banki akciók miatt a hitel díjai gyakran kisebbek. Ha tudod a pontos összeget, írd be.', 'halk');
  return h;
}

/* ---------- Bérlés vagy vétel ---------- */
export function berlesVetelPanel(adat, r) {
  if (r.hiba) return hianyPanel(r.hiba);
  const a = r.alap;
  const vesz = r.nyero === 'vetel';
  let h = vegosszeg(vesz ? `Ennyivel több vagyonod lesz ${r.evek} év múlva, ha megveszed` : `Ennyivel több vagyonod lesz ${r.evek} év múlva, ha bérelsz`, Math.abs(a.kulonbseg),
    `Alapeset: ${r.arNo === r.berNo ? `a lakásár és a bérleti díj évente ${tized(r.arNo, 1)}%-kal nő` : `a lakásár évente ${tized(r.arNo, 1)}%-kal, a bérleti díj ${tized(r.berNo, 1)}%-kal nő`}, a bérlő a megmaradó pénzét ${tized(r.hozam, 1)}%-on fekteti be. ${a.fordul ? `A ${a.fordul}. évtől a vétel jár jobban.` : `${r.evek} év alatt a vétel nem hozza be a bérlést.`}`, { kozelito: true });
  const [bo, , de] = r.forgatokonyvek;
  const elo = (x) => `${x.kulonbseg >= 0 ? 'a vétel' : 'a bérlés'} ${kozelitoen(Math.abs(x.kulonbseg))} Ft-tal jobb`;
  const T = r.trend && !r.arSajat ? r.trend : null;
  h += megjegyzes(`Ez feltevés, nem előrejelzés. A lakásárak alakulását senki sem tudja, ${T ? 'a múltbeli átlag' : 'az infláció'} csak kiindulópont. Ha a lakásárak évente ${tized(bo.arNo, 1)}%-kal nőnek, ${elo(bo)}; ha ${tized(de.arNo, 1)}%-kal, ${elo(de)}. Írd át a feltevéseket, és nézd meg, hogyan változik.`, 'figyelem');
  if (T) h += megjegyzes(`A lakásár alapesete a KSH adatából jön. A használt lakások átlagos négyzetméterára ${T.hol} ${T.tol} és ${T.ig} között évente átlagosan ${tized(T.hosszu, 1)}%-kal nőtt. Az utolsó tíz évben ${tized(T.tiz, 1)}%-kal, de abban csak a fellendülés van benne, ezért nem azzal számolunk.`);
  h += `<div class="ket-modszer"><div class="modszer vagyon${vesz ? ' nyero' : ''}"><p class="m-cim">Ha megveszed</p><p class="m-nagy">${fmt(a.vetel / 1e6)}<small> millió Ft</small></p><p class="m-al">a lakás ${fmt(a.ertek / 1e6)} millió, mínusz ${fmt(a.tartozas / 1e6)} millió tartozás${r.eladod ? `, ${fmt(a.levonas / 1e6)} millió eladási költség` : ''}, plusz a befektetés. Mai pénzben ${tized(a.vetelMa / 1e6, 1)} millió.</p></div><div class="modszer vagyon${vesz ? '' : ' nyero'}"><p class="m-cim">Ha bérelsz</p><p class="m-nagy">${fmt(a.berles / 1e6)}<small> millió Ft</small></p><p class="m-al">a kezdő pénz és a havi különbség befektetve. Mai pénzben ${tized(a.berlesMa / 1e6, 1)} millió.</p></div></div>`;
  const V = r.valodi;
  h += `<p class="panel-cim">Mennyibe kerül valójában havonta a saját lakás?</p><ul class="tetelek">`;
  h += tetel('A hitel kamata', `${ftx(V.kamat)}/hó`, { al: 'az első évben; a tőketörlesztés nem költség, az a lakásban marad' });
  if (V.kozos) h += tetel('Közös költség és biztosítás', `${ftx(V.kozos)}/hó`, { forras: 'sajat' });
  h += tetel(`Karbantartás, évi ${tized(r.karbSz, 1)}%`, `${ftx(V.karbantartas)}/hó`, { forras: 'becsles' });
  h += tetel('A lekötött saját pénz elmaradt hozama', `${ftx(V.elmaradt)}/hó`, { forras: 'becsles', al: `${fmt(r.kezdo)} Ft × ${tized(r.hozam, 1)}% ÷ 12: ennyit hozna, ha nem a lakásban lenne` });
  h += tetel('Ami nem tér vissza', `${ftx(V.osszes)}/hó`, { cls: 'vegso' });
  h += `</ul><ul class="tetelek masodik">${tetel(`Ha a lakás évi ${tized(r.arNo, 1)}%-kal drágul`, `−${ftx(V.ertekNo)}/hó`, { cls: 'levonas', forras: 'becsles' })}${tetel('A saját lakás valódi költsége', `${ftx(V.netto)}/hó`, { cls: 'vegso' })}${tetel('Összevetésül a bérleti díj', `${ftx(r.berlet)}/hó`, { forras: 'sajat' })}</ul>`;
  h += megjegyzes(V.netto < r.berlet ? `Az első évben a saját lakás havonta ${ftx(r.berlet - V.netto)}-tal kevesebbe kerül, mint a bérlés.` : `Az első évben a saját lakás havonta ${ftx(V.netto - r.berlet)}-tal többe kerül, mint a bérlés. Hosszabb távon a bérleti díj emelkedése és a hitel csökkenő kamata fordíthat ezen.`);
  // Évről évre: a két vagyon az alapesetben
  const max = Math.max(...a.evente.map((x) => Math.max(x.vetel, x.berles)), 1);
  h += `<p class="panel-cim" id="parok-cim">Évről évre, alapesetben</p><ol class="parok" aria-labelledby="parok-cim">${a.evente.map((x, i) => `<li style="--v:${(Math.max(0, x.vetel) / max * 100).toFixed(1)}%;--b:${(Math.max(0, x.berles) / max * 100).toFixed(1)}%;--i:${i}"><span class="pr-v" aria-hidden="true"></span><span class="pr-b" aria-hidden="true"></span><span class="pr-ev" aria-hidden="true">${x.ev}.</span><span class="sr">${x.ev}. év: vétel ${fmt(x.vetel)} Ft, bérlés ${fmt(x.berles)} Ft</span></li>`).join('')}</ol><p class="parok-jel" aria-hidden="true"><span class="j-v">vétel</span><span class="j-b">bérlés</span></p>`;
  h += `<p class="panel-cim">Három forgatókönyv a lakásárakra</p><div class="tabla-tarto"><table class="tabla"><thead><tr><th scope="col"></th><th scope="col">Lakásár/év</th><th scope="col">Vétel</th><th scope="col">Bérlés</th><th scope="col">Mikortól?</th></tr></thead><tbody>${r.forgatokonyvek.map((f) => `<tr${f.kulcs === 'alap' ? ' class="kiemelt-sor"' : ''}><th scope="row">${f.nev}</th><td>${tized(f.arNo, 1)}%</td><td>${fmt(f.vetel / 1e6)} M</td><td>${fmt(f.berles / 1e6)} M</td><td>${f.fordul ? `${f.fordul}. évtől` : 'soha'}</td></tr>`).join('')}</tbody></table></div><p class="kicsi halk">A „Mikortól?” oszlop azt mutatja, hányadik évtől hagy a vétel több vagyont, mint a bérlés.</p>`;
  h += '<ul class="tetelek">';
  h += tetel('Kezdő pénz a vételhez', ftx(r.kezdo), { al: `önerő ${fmt(r.onero)} Ft, illeték és mellékköltségek; ennyit fektet be a bérlő` });
  if (r.hitel) h += tetel(`Hitel: ${fmt(r.hitel)} Ft, ${tized(r.kamat, 2)}%, ${r.futamido} év`, `${ftx(r.havi)}/hó`, { forras: r.kamatSajat ? 'sajat' : 'becsles' });
  h += tetel('Vétel: havi kiadás az első évben', `${ftx(r.elsoHaviVetel)}/hó`, { al: `törlesztő${r.kozos ? ', közös költség' : ''} és karbantartás (évi ${tized(r.karbSz, 1)}%)` });
  h += tetel('Bérlés: havi díj az első évben', `${ftx(r.berlet)}/hó`, { forras: 'sajat' });
  h += tetel('Lakásár és bérleti díj változása', `${tized(r.arNo, 1)}% / ${tized(r.berNo, 1)}%`, { forras: r.arSajat ? 'sajat' : 'becsles', al: T ? `a lakásár ${T.hol} a KSH ${T.tol}–${T.ig}. évi átlaga, a bérleti díj a KSH ${r.infEv}. évi átlagos inflációja` : `alapesetben a KSH ${r.infEv}. évi átlagos inflációja` });
  h += tetel('A befektetés hozama', `${tized(r.hozam, 1)}%`, { forras: 'becsles', al: 'a Prémium Magyar Állampapír kamata, kamatadómentes' });
  h += '</ul>';
  h += levezetes([
    ['Kezdő pénz', `${F(r.onero)} önerő + ${F(r.kezdo - r.onero)} illeték és mellékköltség = ${F(r.kezdo)}`, ''],
    ['Havonta', 'a vevő törlesztőt, közös költséget és karbantartást fizet, a bérlő bérleti díjat; ami az egyiknél kevesebb, az befektetésbe kerül', ''],
    ['Évente', `a lakás értéke ${tized(r.arNo, 1)}%-kal, a bérleti díj és a közös költség ${tized(r.berNo, 1)}%-kal nő, a befektetés ${tized(r.hozam, 1)}%-ot hoz`, ''],
    ['Vétel vagyona', `${F(a.ertek)} − ${F(a.tartozas)} tartozás + befektetés = ${F(a.vetel)}`, ''],
    ['Bérlés vagyona', `befektetés = ${F(a.berles)}`, ''],
  ]);
  h = jelekkel(h);
  if (r.hfmFelett) h += megjegyzes(`Ekkora önerővel a bank nem ad hitelt: legfeljebb a forgalmi érték ${r.hfmSz}%-át adhatja.`, 'figyelem');
  h += megjegyzes(`${r.eladod ? `A végén eladással számolunk: ${tized(r.kozvSz, 1)}% közvetítői díj, és öt éven belül az eladás adója. ` : 'Az eladás költségével nem számoltunk. Ha a végén eladnád, kapcsold be a feltevéseknél. '}Nem számoltunk a bérlő kauciójával, és azzal, hogy a bérlő tényleg befekteti-e a különbséget. A rezsit mindkét esetben te fizeted, ezért nincs benne. Ha Wekerle Plusz hitelt kapsz, írd be a 3 vagy 5%-os kamatot.`, 'halk');
  return h;
}

/* ---------- Rövid vagy hosszú távú kiadás ---------- */
export function rovidtavPanel(adat, r) {
  if (r.hiba) return hianyPanel(r.hiba);
  const fu = (k) => S.szabaly(adat, `rovid_tav.${k}`).forras.url;
  const R = r.rovid, H = r.hosszu, rov = r.nyero === 'rovid';
  let h = vegosszeg(rov ? 'Rövid távú kiadással ennyivel több marad évente' : 'Hosszú távú kiadással ennyivel több marad évente', Math.abs(r.kulonbseg),
    `Havi ${tized(r.ejszaka, 1)} foglalt éjszakával (${tized(r.kihasznaltsag, 0)}% kihasználtság). ${r.fordul === null ? 'Teljes kihasználtsággal sem éri utol a hosszú távú kiadást.' : `Havi ${fmt(Math.ceil(r.fordul))} foglalt éjszakától hoz többet a rövid távú kiadás.`}`, { kozelito: !r.platformSajat });
  if (r.budapest) h += megjegyzes(`Budapesten ${datumIg(r.moratoriumIg)} új rövid távú szálláshelyet nem lehet nyilvántartásba venni, a VI. kerületben pedig tilos. Ha most kezdenéd, előbb kérdezd meg a kerületi önkormányzatot.`, 'figyelem');
  h += `<div class="ket-modszer"><div class="modszer hoz${rov ? ' nyero' : ''}"><p class="m-cim">Rövid távon</p><p class="m-nagy">${fmt(R.netto)}<small> Ft</small></p><p class="m-al">évente, adó után; havonta ${ftx(R.netto / 12)}</p></div><div class="modszer hoz${rov ? '' : ' nyero'}"><p class="m-cim">Hosszú távon</p><p class="m-nagy">${fmt(H.netto)}<small> Ft</small></p><p class="m-al">évente, adó után; havonta ${ftx(H.netto / 12)}</p></div></div>`;
  h += '<p class="panel-cim">Rövid távon</p><ul class="tetelek">';
  h += tetel(`Szállásdíj: ${fmt(r.ejAr)} Ft × ${tized(r.ejszaka, 1)} éj × 12`, ftx(R.brutto), { forras: 'sajat' });
  if (R.afaKoteles) h += tetel(`Áfa, ${tized(R.afaSzazalek, 0)}%`, `−${ftx(R.afa)}`, { cls: 'levonas', forras: 'hivatalos', forrasUrl: fu('afa_mentesseg'), al: `az éves bevétel eléri az alanyi mentesség ${fmt(R.afaHatar / 1e6)} millió forintos határát` });
  h += tetel(`Platform jutaléka, ${tized(r.platform, 1)}%`, `−${ftx(R.platform)}`, { cls: 'levonas', forras: r.platformSajat ? 'sajat' : 'becsles', forrasUrl: fu('platform') });
  if (R.takaritas) h += tetel(`Takarítás, ${fmt(R.foglalas)} foglalás`, `−${ftx(R.takaritas)}`, { cls: 'levonas', forras: 'sajat', al: `átlagosan ${tized(r.tartozkodas, 1)} éjszakás foglalásokkal` });
  h += tetel('Turizmusfejlesztési hozzájárulás, 4%', `−${ftx(R.tfh)}`, { cls: 'levonas', forras: 'hivatalos', forrasUrl: fu('tfh') });
  if (R.rezsi) h += tetel('Rezsi és internet', `−${ftx(R.rezsi)}`, { cls: 'levonas', forras: 'sajat', al: 'hosszú távon ezt a bérlő fizeti' });
  if (r.kozosEv) h += tetel('Közös költség, biztosítás, adó', `−${ftx(r.kozosEv)}`, { cls: 'levonas', forras: 'sajat' });
  if (r.egyebEv) h += tetel('Egyéb: kopás, javítás, felszerelés', `−${ftx(r.egyebEv)}`, { cls: 'levonas', forras: 'sajat' });
  h += tetel(R.legjobb.nev, `−${ftx(R.ado)}`, { cls: 'levonas', forras: 'hivatalos', forrasUrl: fu(R.legjobb.kulcs === 'atalany' ? 'atalany' : 'onallo') });
  h += tetel('Marad évente', ftx(R.netto), { cls: 'vegso' });
  h += '</ul>';
  h += `<p class="panel-cim">Melyik adózás a legjobb?</p><ul class="tetelek lehetosegek">${R.modok.map((m) => `<li class="${m === R.legjobb ? 'kiemelt-sor' : ''}${m.jar ? '' : ' nem-jar'}"><span>${m.nev}<span class="al">${m.miert}</span></span><span class="ossz-ertek">${m.jar ? ftx(m.ado) : 'nem jár'}</span></li>`).join('')}</ul>`;
  h += '<p class="panel-cim">Hosszú távon</p><ul class="tetelek">';
  h += tetel(`Bérleti díj: ${fmt(H.havi)} Ft × ${H.honap} hónap`, ftx(H.bevetel), { forras: 'sajat' });
  if (H.koltseg) h += tetel('Közös költség és egyéb', `−${ftx(H.koltseg)}`, { cls: 'levonas', forras: 'sajat' });
  h += tetel(`Szja, ${H.modszer === 'teteles' ? 'tételes elszámolással' : '10% költséghányaddal'}`, `−${ftx(H.ado)}`, { cls: 'levonas', forras: 'hivatalos', forrasUrl: S.szabaly(adat, 'berbeadas.ado_mertek').forras.url, al: 'ingatlan-bérbeadásnál szocho nincs' });
  h += tetel('Marad évente', ftx(H.netto), { cls: 'vegso' });
  h += '</ul>';
  h += levezetes([
    ['Szállásdíj', `${F(r.ejAr)} × ${tized(r.ejszaka, 1)} × 12 = ${F(R.brutto)}${R.afaKoteles ? `, ebből áfa ${F(R.afa)}` : ', alanyi áfamentesen'}`, R.afaKoteles ? 'Áfa tv. 3. sz. melléklet' : 'Áfa tv. 188. §'],
    ['Költségek', `${F(R.platform)} jutalék + ${F(R.takaritas)} takarítás + ${F(R.tfh)} TFH + ${F(R.rezsi)} rezsi + ${F(r.kozosEv + r.egyebEv)} egyéb = ${F(R.koltseg)}`, ''],
    ...R.modok.filter((m) => m.jar).map((m) => [m.nev, m.kulcs === 'atalany' ? `${r.szobak} × ${F(m.ado / r.szobak)} = ${F(m.ado)}` : `${F(m.jovedelem)} × 28% = ${F(m.ado)}`, m.kulcs === 'atalany' ? 'Szja tv. 57/A. §' : 'Szja tv. 17. §; Szocho tv.']),
    ['Rövid távon marad', `${F(R.bevetel)} − ${F(R.koltseg)} − ${F(R.ado)} = ${F(R.netto)}`, ''],
    ['Hosszú távon marad', `${F(H.bevetel)} − ${F(H.koltseg)} − ${F(H.ado)} = ${F(H.netto)}`, 'Szja tv. 16–17. §'],
    r.fordul !== null && ['Fordulópont', `havi ${tized(r.fordul, 1)} foglalt éjszakánál egyezik a két összeg`, ''],
  ]);
  h = jelekkel(h);
  h += megjegyzes('Az idegenforgalmi adót a vendégtől szeded be, ezért nincs benne. Nem számoltunk a platform jutaléka utáni áfával, a berendezés beszerzésével és a szocho éves felső határával. A rövid távú kiadás szezonális, nyáron több, télen kevesebb a foglalás, ezért az éves átlagot írd be.', 'halk');
  return h;
}

/* ---------- A kalkulátorok közös leírása: ugyanez fut az építéskor (minta) és a böngészőben ---------- */
const sz = (v) => (v === '' || v == null ? NaN : Number(String(v).replace(/[\s  ]/g, '').replace(',', '.')));
const ures = (e, mezok) => mezok.every((k) => e[k] === '' || e[k] == null || e[k] === false);
export const KALKULATOROK = {
  eladas: {
    kulcs: ['eladasiAr', 'szerzesiErtek', 'szerzesEv', 'ismeretlen'],
    minta: (ev) => ({ adat: { eladasiAr: '60000000', szerzesiErtek: '50000000', szerzesKoltseg: '2000000', szerzesEv: String(ev - 2), eladasEv: String(ev) }, leiras: `egy ${ev - 2}-ben 50 millió forintért vett és ${rag(ev, 'ban', 'ben')} 60 millió forintért eladott lakás, 2 millió forint illetékkel és ügyvédi díjjal` }),
    panel: (adat, e) => eladasPanel(adat, S.eladasSzja(adat, { eladasEv: e.eladasEv === '' || e.eladasEv == null ? adat.ev : sz(e.eladasEv), szerzesEv: sz(e.szerzesEv), eladasiAr: sz(e.eladasiAr), szerzesiErtek: e.szerzesiErtek === '' || e.szerzesiErtek == null ? '' : sz(e.szerzesiErtek), szerzesKoltseg: sz(e.szerzesKoltseg), beruhazas: sz(e.beruhazas), allagmegovas: sz(e.allagmegovas), eladasKoltseg: sz(e.eladasKoltseg), ismeretlen: e.ismeretlen === true })),
  },
  illetek: {
    kulcs: ['ertek'],
    minta: () => ({ adat: { ertek: '68000000', eladottErtek: '52000000', eladasMikor: 'elotte' }, leiras: 'egy 68 millió forintos lakás, miközben az előző lakásodat két éve 52 millióért adtad el' }),
    panel: (adat, e) => illetekPanel(adat, S.illetek(adat, { telepules: e.telepules || '', ingTipus: e.ingTipus || '', ertek: sz(e.ertek), hanyad: e.hanyad === '' || e.hanyad == null ? 100 : sz(e.hanyad), ujVallalkozotol: e.kitol === 'vallalkozo', rokon: e.kitol === 'rokon', csok: e.csok === true, telek: e.telek === true, haszonelvezoKor: e.haszonelvezoKor, elso: e.elso === true, fiatal35: e.fiatal35 === true, eladottErtek: sz(e.eladottErtek), eladasMikor: e.eladasMikor || 'elotte', terulet: sz(e.terulet), megye: e.megye || '', telepTipus: e.telepTipus || '' })),
  },
  wekerle: {
    kulcs: ['vetelar', 'eletkor', 'onero', 'alapterulet'],
    minta: () => ({ adat: { vetelar: '62000000', alapterulet: '54', onero: '12000000', eletkor: '31', tulajdon: 'nincs', ingatlan: 'lakas', allapot: 'hasznalt' }, leiras: 'egy 31 éves vevő, 62 millió forintos, 54 négyzetméteres használt lakás, 12 millió forint önerővel' }),
    panel: (adat, e) => wekerlePanel(adat, S.wekerle(adat, { vetelar: sz(e.vetelar), alapterulet: e.alapterulet, onero: e.onero, eletkor: e.eletkor, eletkor2: e.kozos === true ? e.eletkor2 : '', tulajdon: e.tulajdon || '', ingatlan: e.ingatlan || 'lakas', allapot: e.allapot || 'hasznalt', futamido: e.futamido, piaciKamat: e.piaciKamat === '' || e.piaciKamat == null ? '' : sz(e.piaciKamat), ujVallalkozotol: e.allapot === 'uj' })),
  },
  csok: {
    kulcs: ['gyerekek', 'vallalt', 'vetelar', 'csokHitel'],
    minta: () => ({ adat: { gyerekek: '1', vallalt: '1', felesegKor: '32', kozosLakas: 'nincs', ingatlan: 'lakas', vetelar: '58000000' }, leiras: 'egy egygyermekes házaspár, amely még egy gyereket vállal, és 58 millió forintos lakást vesz, az első közös lakását' }),
    panel: (adat, e) => csokPanel(adat, S.csokPlusz(adat, { gyerekek: e.gyerekek, vallalt: e.vallalt, felesegKor: e.felesegKor, varandos: e.varandos === true, kozosLakas: e.kozosLakas || '', ingatlan: e.ingatlan || 'lakas', vetelar: e.vetelar === '' || e.vetelar == null ? '' : sz(e.vetelar), csokHitel: e.csokHitel === '' || e.csokHitel == null ? '' : sz(e.csokHitel), futamido: e.futamido, piaciKamat: e.piaciKamat === '' || e.piaciKamat == null ? '' : sz(e.piaciKamat) })),
  },
  kiadas: {
    kulcs: ['havi'],
    minta: (ev) => ({ adat: { havi: '260000', honap: '12', koltseg: '420000', ev: String(ev) }, leiras: 'havi 260 000 forintért egész évben kiadott lakás, évi 420 000 forint számlával igazolt költséggel' }),
    panel: (adat, e) => kiadasPanel(adat, S.berbeadas(adat, { havi: sz(e.havi), honap: e.honap, egyeb: sz(e.egyeb), koltseg: sz(e.koltseg), ertekcsokkenes: sz(e.ertekcsokkenes), berelt: sz(e.berelt), ev: adat.ev })),
  },
  hitelkepesseg: {
    kulcs: ['jovedelem'],
    minta: () => ({ adat: { jovedelem: '650000', meglevo: '0', periodus: 'hosszu', kamat: '6,5', futamido: '25', ertek: '55000000' }, leiras: 'havi 650 000 forint nettó háztartási jövedelem, más hitel nélkül, végig fix kamatú hitel 25 évre, egy 55 millió forintos lakáshoz' }),
    panel: (adat, e) => hitelkepessegPanel(adat, S.hitelkepesseg(adat, { jovedelem: sz(e.jovedelem), meglevo: sz(e.meglevo), periodus: e.periodus, zold: e.zold === true, kamat: e.kamat === '' || e.kamat == null ? '' : sz(e.kamat), futamido: e.futamido, ertek: sz(e.ertek), elsoLakas: e.elsoLakas === true })),
  },
  ingyenes: {
    kulcs: ['ertek'],
    minta: () => ({ adat: { jogcim: 'orokles', vagyon: 'lakas', ertek: '40000000', rokonsag: 'egyeb' }, leiras: 'egy 40 millió forintos lakás, amelyet a nagynénédtől örökölsz' }),
    panel: (adat, e) => ingyenesPanel(adat, S.ingyenesIlletek(adat, { jogcim: e.jogcim || 'orokles', vagyon: e.vagyon || 'lakas', ertek: sz(e.ertek), hanyad: e.hanyad === '' || e.hanyad == null ? 100 : sz(e.hanyad), terhek: sz(e.terhek), haszonelvezoKor: e.haszonelvezoKor, rokonsag: e.rokonsag || 'egyeb' })),
  },
  haszonelvezet: {
    kulcs: ['ertek'],
    minta: () => ({ adat: { ertek: '50000000', tipus: 'holtig', kor: '68' }, leiras: 'egy 50 millió forintos lakás, holtig tartó haszonélvezettel, 68 éves haszonélvezővel' }),
    panel: (adat, e) => haszonelvezetPanel(adat, S.haszonelvezet(adat, { ertek: sz(e.ertek), tipus: e.tipus || 'holtig', kor: e.kor, evek: e.evek, rokon: e.rokon === true })),
  },
  elotorlesztes: {
    kulcs: ['toke', 'osszeg'],
    minta: () => ({ adat: { toke: '20000000', kamat: '6', ev: '20', osszeg: '3000000' }, leiras: '20 millió forint tartozás 6% kamattal, még 20 év, és 3 millió forint előtörlesztés' }),
    panel: (adat, e) => elotorlesztesPanel(adat, S.elotorlesztes(adat, { toke: sz(e.toke), kamat: e.kamat === '' || e.kamat == null ? '' : sz(e.kamat), honap: sz(e.ev) * 12, osszeg: sz(e.osszeg), dij: e.dij === '' || e.dij == null ? '' : sz(e.dij) })),
  },
  berlet: {
    kulcs: ['telepules', 'm2'],
    minta: () => ({ adat: { telepules: 'Debrecen', m2: '55' }, leiras: 'egy 55 m²-es debreceni lakás' }),
    panel: (adat, e) => berletPanel(adat, S.berletBecsles(adat, { telepules: e.telepules, m2: sz(e.m2) })),
  },
  hazepites: {
    kulcs: ['megye', 'm2'],
    minta: () => ({ adat: { megye: 'pest', m2: '110', tipus: 'csaladi' }, leiras: 'egy 110 m²-es új családi ház Pest megyében' }),
    panel: (adat, e) => hazepitesPanel(adat, S.hazepites(adat, { megye: e.megye, m2: sz(e.m2), tipus: e.tipus || 'csaladi' })),
  },
  lakastakarek: {
    kulcs: ['havi', 'evek'],
    minta: () => ({ adat: { havi: '50000', evek: '10' }, leiras: 'havi 50 000 forint befizetés 10 évig' }),
    panel: (adat, e) => lakastakarekPanel(adat, S.lakastakarek(adat, { havi: sz(e.havi), evek: e.evek === '' || e.evek == null ? '' : sz(e.evek) })),
  },
  emeles: {
    kulcs: ['dij'],
    minta: () => ({ adat: { dij: '240000' }, leiras: 'havi 240 000 forintos bérleti díj' }),
    panel: (adat, e) => emelesPanel(adat, S.berletiEmeles(adat, { dij: sz(e.dij), ev: e.ev, sajat: e.sajat === '' || e.sajat == null ? '' : sz(e.sajat) })),
  },
  hozam: {
    kulcs: ['vetelar', 'havi'],
    minta: () => ({ adat: { vetelar: '48000000', egyeb: '600000', felujitas: '2500000', havi: '230000', honap: '11', koltseg: '450000' }, leiras: 'egy 48 millió forintos lakás 2,5 millió forintos felújítással, havi 230 000 forintért kiadva, évi 11 hónapra' }),
    panel: (adat, e) => hozamPanel(adat, S.hozam(adat, { vetelar: sz(e.vetelar), egyeb: sz(e.egyeb), felujitas: sz(e.felujitas), havi: sz(e.havi), honap: e.honap, koltseg: sz(e.koltseg), ev: adat.ev, hitel: sz(e.hitel), kamat: e.kamat === '' || e.kamat == null ? '' : sz(e.kamat), futamido: e.futamido, allampapir: e.allampapir === '' || e.allampapir == null ? '' : sz(e.allampapir) })),
  },
  flip: {
    kulcs: ['vetelar', 'eladasiAr'],
    minta: () => ({ adat: { vetelar: '40000000', felujitas: '6000000', szamlas: true, eladasiAr: '56000000', honap: '8', rezsi: '40000', kozvetito: '3' }, leiras: 'egy 40 millió forintos lakás 6 millió forintos, számlás felújítással, 8 hónap múlva 56 millió forintért eladva, 3% közvetítői díjjal' }),
    panel: (adat, e) => { const o = (k) => (e[k] === '' || e[k] == null ? '' : sz(e[k])); return flipPanel(adat, S.flip(adat, { vetelar: sz(e.vetelar), felujitas: sz(e.felujitas), szamlas: e.szamlas !== false, eladasiAr: sz(e.eladasiAr), honap: e.honap, rezsi: sz(e.rezsi), hitel: sz(e.hitel), kamat: o('kamat'), kozvetito: o('kozvetito'), egyeb: sz(e.egyeb) })); },
  },
  rovidtav: {
    kulcs: ['ejAr', 'ejszaka', 'hosszuHavi'],
    minta: () => ({ adat: { ejAr: '32000', ejszaka: '20', tartozkodas: '3', takaritas: '8000', rezsi: '35000', kozosEv: '360000', szobak: '1', telepules: 'budapest', hosszuHavi: '260000' }, leiras: 'egy budapesti egyszobás lakás 32 000 forintért éjszakánként, havi 20 foglalt éjszakával, vagy hosszú távra havi 260 000 forintért' }),
    panel: (adat, e) => { const o = (k) => (e[k] === '' || e[k] == null ? '' : sz(e[k])); return rovidtavPanel(adat, S.rovidTav(adat, { ejAr: sz(e.ejAr), ejszaka: sz(e.ejszaka), tartozkodas: o('tartozkodas'), platform: o('platform'), takaritas: sz(e.takaritas), rezsi: sz(e.rezsi), kozosEv: sz(e.kozosEv), egyebEv: sz(e.egyebEv), szobak: o('szobak'), telepules: e.telepules || 'budapest', tobbLakas: e.tobbLakas === true, hosszuHavi: sz(e.hosszuHavi), hosszuHonap: o('hosszuHonap') })); },
  },
  indulo: {
    kulcs: ['vetelar'],
    minta: () => ({ adat: { vetelar: '50000000', hitel: '40000000', kitol: 'magan', megtakaritas: '12000000' }, leiras: 'egy 50 millió forintos használt lakás 40 millió forint piaci hitellel, 12 millió forint megtakarítással' }),
    panel: (adat, e) => induloPanel(adat, S.indulo(adat, { vetelar: sz(e.vetelar), hitel: sz(e.hitel), tamogatott: e.tamogatott === true, megtakaritas: e.megtakaritas === '' || e.megtakaritas == null ? '' : sz(e.megtakaritas), kitol: e.kitol || 'magan', elso: e.elso === true, fiatal35: e.fiatal35 === true, csok: e.csok === true, ugyvedi: e.ugyvedi === '' || e.ugyvedi == null ? '' : sz(e.ugyvedi), ertekbecsles: e.ertekbecsles === '' || e.ertekbecsles == null ? '' : sz(e.ertekbecsles), kozjegyzo: e.kozjegyzo === '' || e.kozjegyzo == null ? '' : sz(e.kozjegyzo), folyositas: e.folyositas === '' || e.folyositas == null ? '' : sz(e.folyositas), egyeb: sz(e.egyeb), foglaloSzazalek: e.foglalo === '' || e.foglalo == null ? '' : sz(e.foglalo), bankErtek: e.bankErtek === '' || e.bankErtek == null ? '' : sz(e.bankErtek) })),
  },
  berlesvetel: {
    kulcs: ['vetelar', 'berlet'],
    minta: () => ({ adat: { vetelar: '50000000', onero: '10000000', berlet: '220000', kozos: '25000', evek: '10' }, leiras: 'egy 50 millió forintos lakás 10 millió forint önerővel, vagy egy hasonló lakás bérlése havi 220 000 forintért, 10 évre' }),
    panel: (adat, e) => { const o = (k) => (e[k] === '' || e[k] == null ? '' : sz(e[k])); return berlesVetelPanel(adat, S.berlesVetel(adat, { vetelar: sz(e.vetelar), onero: o('onero'), berlet: sz(e.berlet), kozos: sz(e.kozos), evek: o('evek'), kamat: o('kamat'), futamido: o('futamido'), arNo: o('arNo'), berNo: o('berNo'), hozam: o('hozam'), karbantartas: o('karbantartas'), eladod: e.eladod === true, kozvetito: o('kozvetito'), telepules: e.telepules || '' })); },
    // A „Hol van a lakás?” választás után a lakásár mezőjében a KSH szerinti alapeset látszik
    helyorzo: (adat, e, form) => { const m = form.querySelector('#arNo'); if (!m) return; const t = e.telepules ? S.lakasarTrend(adat, e.telepules) : null; const inf = adat.inflacio?.evek || {}; const u = Object.keys(inf).sort().pop(); m.placeholder = tized(t ? Math.round(t.hosszu * 10) / 10 : u ? inf[u].szazalek : 0, 1); },
  },
  lakasvaltas: {
    kulcs: ['eladasiAr', 'vetelar'],
    minta: (ev) => ({ adat: { eladasiAr: '60000000', szerzesEv: String(ev - 7), szerzesiErtek: '35000000', kozvetito: '1800000', hitelTartozas: '8000000', vetelar: '85000000', vetelKoltseg: '900000', megtakaritas: '5000000', sorrend: 'elobb_elad' }, leiras: `egy ${ev - 7}-ben 35 millióért vett lakás eladása 60 millióért, 8 millió forint hiteltartozással, és egy 85 milliós lakás vétele 5 millió forint megtakarítással` }),
    panel: (adat, e) => lakasvaltasPanel(adat, S.lakasvaltas(adat, { eladasiAr: sz(e.eladasiAr), szerzesEv: e.szerzesEv, szerzesiErtek: e.szerzesiErtek === '' || e.szerzesiErtek == null ? '' : sz(e.szerzesiErtek), koltsegek: sz(e.koltsegek), kozvetito: sz(e.kozvetito), hitelTartozas: sz(e.hitelTartozas), vetelar: sz(e.vetelar), vetelKoltseg: sz(e.vetelKoltseg), megtakaritas: sz(e.megtakaritas), eladasEv: adat.ev, sorrend: e.sorrend })),
  },
};
/** A kalkulátor eredménye. Üres űrlapnál címkézett minta: { html, minta }. */
export function kalkHtml(tipus, adat, e = {}) {
  const k = KALKULATOROK[tipus];
  if (!k) return { html: uresPanel('Töltsd ki az űrlapot.'), minta: false };
  if (!ures(e, k.kulcs)) return { html: k.panel(adat, e), minta: false };
  const m = k.minta(adat.ev);
  const be = { ...e };
  for (const [kk, v] of Object.entries(m.adat)) if (be[kk] === '' || be[kk] == null || be[kk] === false) be[kk] = v;
  return { html: mintaJelzes(m.leiras, 'Írd be a saját adataidat, és a minta helyett azokkal számolunk.') + k.panel(adat, be), minta: true };
}

/* ---------- Névtelen mérés ---------- */
// Csak darabszámok oldalanként és havonta (lásd functions/api/meres.js). Se süti, se azonosító, se a beírt adatok.
// Oldalbetöltésenként egy esemény egyszer; a modul közös, így az app, a térkép és a becslő sem számol kétszer.
const elkuldve = new Set();
/** Elküldtük-e már ezt az eseményt ezen az oldalbetöltésen (például: kezdett-e beírni valamit, mielőtt eredményig jutott). */
export const meresVolt = (esemeny) => elkuldve.has(esemeny);
/**
 * Honnan érkezett a látogató erre az oldalra (csak kívülről jövő érkezést számolunk, az oldalon belüli kattintást nem).
 * Csak a forrás fajtáját küldjük el (például chatgpt vagy google), a hivatkozó címet nem.
 */
export function erkezesForras(referrer, utm, sajatHost) {
  let host = '';
  try { host = referrer ? new URL(referrer).hostname : ''; } catch { /* */ }
  if (host && host === sajatHost && !utm) return null;
  const s = `${utm || ''} ${host}`.toLowerCase();
  if (/chatgpt|openai/.test(s)) return 'chatgpt';
  if (/perplexity/.test(s)) return 'perplexity';
  if (/claude\.ai|anthropic/.test(s)) return 'claude';
  if (/gemini/.test(s)) return 'gemini';
  if (/copilot/.test(s)) return 'copilot';
  if (/(^|\.)google\./.test(s) || /\bgoogle\b/.test(s)) return 'google';
  if (/bing\.com|\bbing\b|duckduckgo/.test(s)) return 'bing';
  if (/facebook|instagram|messenger|fb\.com|\bfb\b/.test(s)) return 'facebook';
  return host || utm ? 'mas' : 'kozvetlen';
}
/** Robot-e a böngésző: önmagát robotnak valló (keresők, AI-robotok, mérőeszközök) vagy automatizált (webdriver). */
const ROBOT_UA = /bot\b|bot\/|crawl|spider|slurp|headless|lighthouse|pagespeed|facebookexternalhit|preview|mediapartners|google-inspectiontool|ahrefs|semrush|yandex|petal|bytespider|gptbot|chatgpt-user|oai-searchbot|claude|perplexity|python|curl|wget|httpclient/i;
export const robotE = (ua, webdriver) => !!webdriver || ROBOT_UA.test(ua || '');
export function erkezes() {
  if (typeof location === 'undefined' || typeof document === 'undefined') return;
  const f = erkezesForras(document.referrer, new URLSearchParams(location.search).get('utm_source'), location.hostname);
  // A robotokat külön számoljuk, hogy ne keveredjenek az emberekkel
  if (f) meres(typeof navigator !== 'undefined' && robotE(navigator.userAgent, navigator.webdriver) ? 'erk_robot' : `erk_${f}`);
}

/** A forrás fajtájának durva csoportja a kezdés és az eredmény összevetéséhez: ai, kereso, egyeb, vagy belso (az oldalon belülről jött). */
export function forrasCsoport(f) {
  if (f == null) return 'belso';
  if (['chatgpt', 'perplexity', 'claude', 'gemini', 'copilot'].includes(f)) return 'ai';
  if (['google', 'bing'].includes(f)) return 'kereso';
  return 'egyeb';
}
export function meres(esemeny) {
  if (typeof location === 'undefined' || elkuldve.has(esemeny) || location.protocol !== 'https:') return;
  // A robotoktól csak az érkezést számoljuk; ha kitöltenek vagy kattintanak valamit, az nem emberi használat
  if (esemeny !== 'erk_robot' && typeof navigator !== 'undefined' && robotE(navigator.userAgent, navigator.webdriver)) return;
  elkuldve.add(esemeny);
  const kuld = (e) => { try { fetch('/api/meres', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ut: location.pathname, esemeny: e }) }).catch(() => {}); } catch { /* */ } };
  kuld(esemeny);
  // A kezdést és az eredményt a látogató forrásának csoportjával is számoljuk (sütit nem használunk, a böngészőben semmit nem tárolunk:
  // a forrás a hivatkozó oldalból jön, ezért csak azon az oldalon ismert, ahová érkezett; ha továbbkattint, „belso”)
  if (esemeny === 'indit' || esemeny === 'kesz') kuld(`${esemeny}_${forrasCsoport(erkezesForras(document.referrer, new URLSearchParams(location.search).get('utm_source'), location.hostname))}`);
}
