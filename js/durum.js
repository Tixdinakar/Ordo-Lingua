// Uygulamanın o anki kursu ve yol üzerindeki adımlar.
import { D, ayar } from "./depo.js";
import { roma } from "./yardim.js";
import { metinler } from "./kurs.js";

export const G = { K: null, diller: [] };
export const bitti = id => !!D().ders[id];
/** Bir ünitenin adımları: önce not, dersler, varsa okuma, sonda sınav. */
export function adimlar(u) {
  if (!u.id) return [];
  return [
    !u.pk && { id: u.id + "-n", tur: "not", ad: "Önce not", alt: "Kural ve tablolar", simge: "not", cta: "Notu oku" },
    ...u.ders.map(d => ({ id: d.id, tur: "ders", ad: d.ad, alt: d.alt, simge: "oyna", cta: "Derse başla" })),
    ...metinler(u).map(m => ({ id: m.id, tur: "metin", kapali: m.kapali, ad: `${m.sinav ? "Okuma sınavı" : m.kapali ? "Hikâye" : "Okuma"}: ${m.ad}`, alt: m.sinav ? "Hiç görmediğin bir metin, yardımsız" : m.kapali ? m.alt + ", yardımsız" : m.alt, simge: "kitap", cta: "Oku" })),
    { id: u.id + "-s", tur: "sinav", ad: u.pk ? "Kelime sınavı" : "Ünite sınavı", alt: "Yüzde 80 ile geçilir", simge: "sinav", cta: "Sınava gir" },
  ].filter(Boolean).map(a => ({ ...a, u }));
}
/** Yardımsız okunan metinlerde ilk okuyuşun başarısı: [{m, u, i yüzde}] ve soru sayısına göre ortalaması. */
export function okumaBasari() {
  const d = D().ders, L = G.K.acik.flatMap(u => metinler(u).filter(m => m.kapali && d[m.id] && d[m.id].ia).map(m => ({ m, u, i: d[m.id].i }))), n = L.reduce((a, x) => a + x.m.ns, 0);
  return { L, oran: n ? Math.round(L.reduce((a, x) => a + x.i * x.m.ns, 0) / n) : 0 };
}
export const uniteBitti = u => bitti(u.id + "-s");
/** "Sonraya bırak" denen kelime paketleri: yol onları atlar, üniteler bitince geri döner. */
export const birakildi = u => !!u.pk && !uniteBitti(u) && ayar("birak").includes(u.id);
export const gecildi = u => uniteBitti(u) || birakildi(u);
export function siradaki() {
  const L = G.K.acik.filter(u => !uniteBitti(u));
  for (const u of [...L.filter(u => !birakildi(u)), ...L.filter(birakildi)]) { const a = adimlar(u).find(a => !bitti(a.id)); if (a) return a; }
  return null;
}
export const adimBul = id => { for (const u of G.K.acik) for (const a of adimlar(u)) if (a.id === id) return a; return null; };
export const sonraki = id => { const L = G.K.acik.flatMap(adimlar), i = L.findIndex(a => a.id === id); return L.slice(i + 1).find(a => !bitti(a.id) && !gecildi(a.u)) || null; };
/** Tekrar ve serbest alıştırma için bitmiş dersler (atlanan ünitelerinki de). */
export function bitenDersler() {
  const o = {};
  for (const u of G.K.acik) for (const d of u.ders) if (bitti(d.id) || uniteBitti(u)) o[d.id] = 1;
  return o;
}
export const oncekiDurak = u => { const L = G.K.unite.filter(x => !x.pk), i = L.indexOf(u); return i > 0 ? L[i - 1].durak : G.K.bolum[0].bas; };
/** Listelerde: "V. Birinci çekim isimler" · "Kelimeler: Evde" */
export const uniteAd = u => u.pk ? `Kelimeler: ${u.ad}` : `${roma(u.no)}. ${u.ad}`;
/** Bir kelimenin, metnin yeri: "V. ünite" · "V. ünitenin kelime paketi" */
export const uniteYer = no => `${roma(Math.floor(no))}. ${Number.isInteger(no) ? "ünite" : "ünitenin kelime paketi"}`;
