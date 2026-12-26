// Cevap denetimi. Harf büyüklüğü, noktalama ve uzunluk işareti sayılmaz; ek hatası her zaman hatadır.
const BIRLESIK = /[\u0300-\u036f]/g;
const ORTAK = { "æ": "ae", "œ": "oe", "’": "'", "‘": "'", "ʼ": "'" };
const DIL = {
  la: s => s.toLowerCase().normalize("NFD").replace(BIRLESIK, "").replace(/j/g, "i").replace(/v/g, "u"),
  ru: s => s.toLowerCase().normalize("NFC").replace(/\u0301/g, "").replace(/ё/g, "е"),
  it: s => s.toLowerCase().normalize("NFD").replace(BIRLESIK, ""),
  en: s => s.toLowerCase().normalize("NFC"),
  tr: s => s.toLocaleLowerCase("tr").normalize("NFC").replace(/â/g, "a").replace(/î/g, "i").replace(/û/g, "u").replace(/'/g, ""),
};
export const sade = (s, dil) => (DIL[dil] || DIL.en)(s.replace(/[æœ’‘ʼ]/g, c => ORTAK[c]));
export const kelimeler = (s, dil) => sade(s, dil).split(/[^\p{L}\p{M}\p{N}']+/u).filter(x => x && x !== "'");

/** Bir harflik fark (ekleme, silme, değiştirme, komşu yer değiştirme) mi? */
export function birHarf(a, b) {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  const [u, k] = a.length > b.length ? [a, b] : [b, a];
  return u.slice(i + 1) === k.slice(i);
}
/** Yazım kayması sayılır mı: uzun kelimenin gövdesinde bir harf. Ekler (son üç harf) ve başka bir gerçek biçim kayma sayılmaz. */
export const kayma = (yazilan, beklenen, bilinen) =>
  beklenen.length >= 5 && birHarf(yazilan, beklenen) && yazilan.slice(-3) === beklenen.slice(-3) && !(bilinen && bilinen.has(yazilan));

/** Sıfat ismin önünde de arkasında da durabilir; ikisi bir öbektir, edat ve “et” öbeğin hangi ucuna gelirse gelsin olur. */
function obekler(n, k) {
  const o = Array.from({ length: n }, (_, i) => new Set([i])), kat = (a, b) => { const s = new Set([...o[a], ...o[b]]); s.forEach(i => o[i] = s); };
  for (const [t, a, b] of k) if (t === "s") kat(a, b);
  for (const [t, a, b, d] of k) if (t === "e" && o[a] === o[d]) kat(a, b);            // via longa et angusta
  return o;
}
/** Serbest sırada kural denetimi. yer[i]: beklenen i. kelimenin cevaptaki yeri. */
export function siraUygun(yer, c, k) {
  const n = yer.length;
  const ilgi = (k || []).filter(x => x[0] === "r"), ic = new Set(ilgi.map(x => x[3]));                        // quī cümleciği: ana cümlenin içine girer
  if (c) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (!ic.has(c[i]) && !ic.has(c[j]) && c[i] >= 0 && c[i] < c[j] && yer[i] > yer[j]) return false;      // -1: seslenme, yeri serbest
  const ob = obekler(n, k || []), yan = (x, y) => [...x].some(i => [...y].some(j => Math.abs(yer[i] - yer[j]) === 1)), tek = i => new Set([i]);
  for (const s of new Set(ob)) if (s.size > 1) { const L = [...s].map(i => yer[i]); if (Math.max(...L) - Math.min(...L) !== s.size - 1) return false; }
  for (const [, bas, h, no, serbest] of ilgi) {               // bölünmez, quī başta, isminin hemen arkasında; başka isimle karışmayacaksa cümlenin sonunda da olur
    const L = yer.filter((_, i) => c[i] === no), a = Math.min(...L), son = Math.max(...L);
    if (son - a !== L.length - 1 || yer[bas] !== a || yer[h] > a) return false;
    if (![...ob[h]].some(i => yer[i] === a - 1) && !(k.some(x => x[0] === "y" && (x[1] === h || x[2] === h) && yer[x[1] === h ? x[2] : x[1]] === a - 1)) && !(serbest && !yer.some((y, i) => y > son && c[i] === c[h]))) return false;
  }
  for (const [t, a, b, d] of k || []) {
    if (t === "b" && ![...ob[a + 1]].some(j => yer[j] === yer[a] + 1)) return false;
    if (t === "y" && !yan(ob[a], ob[b])) return false;
    if (t === "e") { const ic = ob[a] === ob[d]; if (!yan(ic ? tek(a) : ob[a], tek(b)) || !yan(ic ? tek(d) : ob[d], tek(b))) return false; }
    if (t === "i" && c) for (let j = 0; j < n; j++) if (j !== a && c[j] === c[a] && yer[j] < yer[a]) return false;
  }
  return true;
}
function yerlestir(bek, cev, uyar) {
  // aynı kelime iki kez geçebilir: kurallara uyan bir eşleme var mı?
  const aday = bek.map(b => cev.map((x, i) => x === b ? i : -1).filter(i => i >= 0));
  const yer = [], dolu = new Set(), dene = i => {
    if (i === bek.length) return uyar(yer);
    for (const p of aday[i]) if (!dolu.has(p)) { yer[i] = p; dolu.add(p); if (dene(i + 1)) return true; dolu.delete(p); }
    return false;
  };
  return dene(0) ? yer : null;
}

/** Hedef dilde yazılan ya da dizilen cümle. Türkçesi ayırt etmeyen biçimler de (ya: eram / fuī) doğrudur; baska o biçimi söyler. */
export function denetleHedef(cevap, cumle, dil, o = {}) {
  const r = tekDenetim(cevap, cumle, dil, o);
  if (!r.dogru) for (const [i, b, e] of cumle.ya || []) {
    const q = tekDenetim(cevap, { ...cumle, p: cumle.p.map((x, j) => j === i ? [b, x[1], e, x[3]] : x) }, dil, o);
    if (q.dogru) return { ...q, baska: b };
  }
  return r;
}
/** serbest: Latince ve Rusça gibi sırası serbest dil. bilinen: gerçek biçimler (sade). */
function tekDenetim(cevap, cumle, dil, { serbest = false, bilinen = null, yazili = false } = {}) {
  const bek = cumle.p.map(p => sade(p[0], dil));
  let cev = Array.isArray(cevap) ? cevap.map(x => sade(x, dil)) : kelimeler(cevap, dil);
  if (dil === "la" && bek.includes("cum")) cev = cev.flatMap(x => /^qu(o|a|ibus)cum$/.test(x) ? ["cum", x.slice(0, -3)] : [x]);      // quōcum = cum quō
  const kaymalar = [];
  if (yazili) cev = cev.map(x => {
    if (bek.includes(x)) return x;
    const b = bek.find(y => !cev.includes(y) && kayma(x, y, bilinen));
    if (b) { kaymalar.push(cumle.p[bek.indexOf(b)][0]); return b; }
    return x;
  });
  const ayni = bek.length === cev.length && [...bek].sort().join(" ") === [...cev].sort().join(" ");
  if (ayni) {
    const duz = bek.every((b, i) => b === cev[i]);
    if (duz || (serbest && yerlestir(bek, cev, y => siraUygun(y, cumle.c, cumle.k)))) return { dogru: true, baskaSira: !duz, kaymalar, eksik: [] };
    return { dogru: false, sira: true, kaymalar: [], eksik: [] };
  }
  // hangi beklenen kelimeler tutmadı?
  const kalan = [...cev], eksik = [];
  bek.forEach((b, i) => { const j = kalan.indexOf(b); if (j >= 0) kalan.splice(j, 1); else eksik.push(i); });
  return { dogru: false, eksik, fazla: kalan, kaymalar: [] };
}
/** Türkçe karşılık: yazılan çevirilerden biri mi? Sonuç hangi çeviriyle eşleştiğini de söyler. */
export function denetleTurkce(cevap, tr) {
  const c = (Array.isArray(cevap) ? cevap.join(" ") : cevap), a = kelimeler(c, "tr").join(" ");
  const i = tr.findIndex(t => kelimeler(t, "tr").join(" ") === a), kume = x => x.split(" ").sort().join(" ");
  return { dogru: i >= 0, tr: i, sira: i < 0 && tr.some(t => kume(kelimeler(t, "tr").join(" ")) === kume(a)) };   // sira: kelimeler tamam, dizilişi başka
}
/** Tek biçim (çekim alıştırması). */
export function denetleBicim(cevap, bicim, dil, bilinen) {
  const a = sade(cevap.trim(), dil), b = sade(bicim, dil);
  if (a === b) return { dogru: true, kaymalar: [] };
  return kayma(a, b, bilinen) ? { dogru: true, kaymalar: [bicim] } : { dogru: false, kaymalar: [] };
}
