// Oturum kurucu: ders, tekrar, ünite sınavı ve serbest alıştırma. Hepsi bir soru listesi döndürür.
import * as A from "./alistirma.js";
import { guc, hatirlama } from "./tekrar.js";

/** Derse kadarki dersler. Kelime paketleri atlanabildiği için ünitenin dersi onları sayma: hiç görülmemiş kelime sorulmasın. */
const oncekiler = (K, id) => K.sira.slice(0, K.sira.indexOf(id) + 1).filter(x => K.paket.has(id) || !K.paket.has(x));
/** Derse kadar (dahil) öğretilen kelimeler ve cümleler. */
export function kapsam(K, id) {
  const D = oncekiler(K, id).map(x => K.d[x]);
  return { kelime: D.flatMap(d => d.yeni).map(x => K.k[x]), cumle: D.flatMap(d => d.c).map(x => K.c[x]) };
}
const ogrenilen = (K, biten) => {
  zamanKur(K, K.sira.filter(x => biten[x]));
  const D = K.sira.filter(x => biten[x]).map(x => K.d[x]);
  return { kelime: D.flatMap(d => d.yeni).map(x => K.k[x]), cumle: D.flatMap(d => d.c).map(x => K.c[x]), nokta: [...new Set(D.flatMap(d => d.n))], vurgu: D.flatMap(d => d.vurgu || []), soru: D.flatMap(d => d.soru || []) };
};
const zamanKur = (K, dersler) => {
  K.zaman = new Set(dersler.flatMap(d => K.d[d].n).map(n => K.n[n]).filter(n => n && n.zaman).map(n => `${n.sinif}.${n.zaman}`));
  K.ogretilen = new Set(dersler.flatMap(d => K.d[d].yeni));
};
const uniteKelime = (K, no) => Object.values(K.k).filter(w => w.u <= no && !w.oz && (Number.isInteger(w.u) || !Number.isInteger(no)));

const kelYaz = (K, w, r, havuz) => w.tn ? A.kelimeSec(K, w, "yt", r, havuz) : A.kelimeYaz(K, w);
/** Verilen cümlelerden bir çözümleme sorusu; noktalar verilirse önce onları ölçen. Zamir ve sıfat, özne–nesneden önce gelir. */
function bulSoru(K, S, r, noktalar) {
  const L = S.filter(c => c.u >= 5).flatMap(c => A.cozumle(K, c)), on = noktalar ? L.filter(s => s.og.some(a => noktalar.includes(a.slice(2)))) : [], M = on.length ? on : L;
  if (!M.length) return null;
  const T = [...new Set(M.map(s => s.tur))], az = T.filter(t => t === "zamir" || t === "sifat" || t === "anafiil"), t = az.length && r() < .6 ? r.sec(az) : r.sec(T);
  return r.sec(M.filter(s => s.tur === t));
}
/** Yalnız tanınması istenen zaman geçiyor mu (futurum perfectum: laudāverō, laudātus erit)? De bello Gallico'da çekimli fiillerin binde ikisi. */
const seyrek = (K, c) => c.p.some(p => p[2].startsWith("futp.") || p[2].startsWith("fut.") && K.k[p[1]].s === "sum" && c.p.some(q => q[2].startsWith("epp.")));
function cumleSoru(K, c, tur, r, L, o, noktalar) {
  if ((tur === "ty" || tur === "yaz") && c.p.some(p => K.k[p[1]].tn)) tur = "yt";      // yalnız tanınacak kelime Latinceye çevirtilmez
  if (tur !== "bul" && tur !== "dinle" && seyrek(K, c)) tur = "yt";
  if (tur === "bul") { const b = bulSoru(K, [c], r); if (b) return b; tur = "yt"; }
  if (tur === "dinle" && !o.ses) tur = "yt";
  if (tur === "ty" && o.klavye) tur = "yaz";
  if (tur === "bosluk") { const b = A.bosluk(K, c, r, noktalar); if (b) return b; tur = "ty"; }
  if (tur === "yaz") return A.cumleYaz(K, c, "ty");
  if (tur === "dinle") return { ...A.cumleDiz(K, c, "ty", r, L), yon: "dinle" };
  return A.cumleDiz(K, c, tur, r, L);
}
function noktaSoru(K, nid, ws, r, tur, sahis) {
  const n = K.n[nid], uy = A.noktaKelime(K, n, ws);
  if (!uy.length) return null;
  if (n.tani) tur = "yt";                                        // tablo doldurma ve yazdırma yok, Latincesini görüp tanımak yeter
  if (n.sinif === "quī" && tur !== "tablo") { const s = A.ilgiSor(K, n, r); if (s) return s; }
  if (n.tur === "sifat") {
    const ik = uy.filter(w => w.il);                             // meus, tuus: Türkçesi ismin ekini de değiştirir, cümlede ve tabloda sorulur
    return tur === "tablo" || !ik.length ? A.sifatTablo(K, n, r.sec(uy), r) : A.uyumSor(K, n, r.sec(ik), r, tur);
  }
  const w = r.sec(uy), e = r.sec(A.noktaEtiket(K, n, w, sahis));
  if (tur === "tablo" && n.sinif === "zamir") tur = "yt";
  if (tur === "tablo") return A.cekim(K, n, w, r, sahis);
  if (tur === "yaz") return A.bicimYaz(K, n, w, e);
  return A.bicimSec(K, n, w, e, tur, r);
}

/** o: {no: kaçıncı kez (0 ilk), r, ses, klavye} */
export function dersKur(K, id, o) {
  const d = K.d[id], r = o.r, q = [];
  if ((d.soru || d.vurgu) && !d.c.length) {
    const S = r.al(d.soru || [], d.vurgu ? 4 : 10).map(s => A.hazirSoru(s, r)), V = r.al(d.vurgu || [], S.length ? 10 : 12).map(A.vurguSor);
    if (!V.length) return S;
    return [...S.splice(0, 1), ...V.slice(0, 4), ...S.splice(0, 1), ...V.slice(4, 8), ...S, ...V.slice(8)];
  }
  zamanKur(K, oncekiler(K, id));
  const { kelime, cumle } = kapsam(K, id), yeni = d.yeni.map(x => K.k[x]);
  const havuz = uniteKelime(K, d.u), ilk = !o.no, S = d.c.map(x => K.c[x]);
  if (ilk) for (let i = 0; i < yeni.length; i += 2) {
    const [a, b] = [yeni[i], yeni[i + 1]], orn = w => S.find(c => c.p.some(p => p[1] === w.id));
    q.push(A.tanit(K, a, orn(a))); if (b) q.push(A.tanit(K, b, orn(b)));
    q.push(A.kelimeSec(K, a, "yt", r, havuz)); if (b) q.push(A.kelimeSec(K, b, "ty", r, havuz));
  } else for (const w of r.al(yeni, 3)) q.push(A.kelimeSec(K, w, r() < .5 ? "yt" : "ty", r, havuz));
  // gramer ve cümleler iç içe, kolaydan zora. Hedef okumak: Latinceden Türkçeye olan sorular çoğunlukta. Dinleyip dizme yalnız serbest alıştırmada
  const nk = r.karistir(d.n), nok = i => nk.length ? nk[i % nk.length] : null, G = (i, tur) => { const n = nok(i); const s = n && noktaSoru(K, n, kelime, r, tur, d.sahis); if (s) q.push(s); };
  const sec = ilk ? S.slice(0, 7) : r.al(S, 6), T = ilk ? ["yt", "bosluk", "ty", "yt", "bosluk", "yt", "yaz"] : ["yt", "bosluk", "yaz", "yt", "ty", "yt"];
  const HS = r.karistir(d.soru || []);
  if (K.paket.has(id)) return paketDers(K, d, { q, S, yeni, havuz, cumle, ilk, r, o });
  G(0, "tablo");
  sec.forEach((c, i) => {
    q.push(cumleSoru(K, c, T[i], r, cumle, o, d.n));
    if (i === 2 || i === 4) { const b = bulSoru(K, S.filter(x => x !== c), r, d.n); if (b && !q.some(s => s.t === "bul" && s.c === b.c && s.f === b.f)) q.push(b); }
    if (i === 1) G(1, "yt"); if (i === 3) G(2, "ty"); if (i === sec.length - 1) G(3, "yaz");
    if (d.soru && (i === 1 || i === 4)) q.push(A.hazirSoru(HS[i === 1 ? 0 : 1 % HS.length], r));      // cümleli derste hazır soru: suus mu eius mu
  });
  return q;
}

/** Kelime paketi: gramer sorusu yok. Yeni kelime önce tanınır, cümlede görülür, sonra Türkçesinden bulunur, en sonda yazılır. */
function paketDers(K, d, { q, S, yeni, havuz, cumle, ilk, r, o }) {
  const sec = ilk ? S.slice(0, 7) : r.al(S, 6), T = ["yt", "yt", "bosluk", "ty", "yt", "bosluk", "yaz"], A1 = r.karistir(yeni), A2 = r.karistir(yeni);
  sec.forEach((c, i) => {
    q.push(cumleSoru(K, c, T[i], r, cumle, o));
    if (i % 2 && A1.length) q.push(A.kelimeSec(K, A1.pop(), "ty", r, havuz));
    if (i > 2 && A2.length > 1) q.push(kelYaz(K, A2.pop(), r, havuz));
  });
  return q;
}

/** Vadesi gelen öğeler. Bir cümle birkaç kelimeyi birden sorabildiği için önce en çok öğe taşıyan cümle seçilir. */
export function tekrarKur(K, og, biten, bugun, o) {
  const r = o.r, en = o.en || 15, H = ogrenilen(K, biten), var_ = a => a.startsWith("w:") ? K.k[a.slice(2)] : K.n[a.slice(2)];
  const L = Object.entries(og).filter(([a, k]) => k.v <= bugun && var_(a)).sort((a, b) => hatirlama(bugun - a[1].t, a[1].s) - hatirlama(bugun - b[1].t, b[1].s));
  if (o.kolay) L.reverse();                                      // aradan sonra: en iyi hatırlananlardan, yalnız tanıma sorusu
  return ogelerden(K, H, L, r, en, o);
}
function ogelerden(K, H, L, r, en, o) {
  const q = [], bekler = new Map(L), kul = new Set(), havuz = Object.values(K.k).filter(w => !w.oz);
  for (const [a, k] of L) {
    if (q.length >= en) break;
    if (!bekler.has(a)) continue;
    const g = o.kolay ? 1 : guc(k), id = a.slice(2);
    let s = null;
    if (a[0] === "g") {
      const n = K.n[id];
      if (n.tur === "vurgu") s = H.vurgu.length ? A.vurguSor(r.sec(H.vurgu)) : null;
      else if (!n.tur) { const S = H.soru.filter(x => x.n === id); s = S.length ? A.hazirSoru(r.sec(S), r) : null; }
      else if (!o.kolay && n.tur !== "fiil" && r() < .35 && (s = bulSoru(K, H.cumle, r, [id])) && s.og.includes(a)) { /* çözümleme */ }
      else s = noktaSoru(K, id, H.kelime, r, g <= 1 ? r.sec(["yt", "tablo"]) : g === 2 ? r.sec(["ty", "yt", "tablo"]) : "yaz");
    } else {
      const w = K.k[id];
      const S = H.cumle.filter(c => !kul.has(c.id) && c.p.some(p => p[1] === id)).map(c => [c, A.cumleOg(K, c).filter(x => bekler.has(x)).length + r() * .9]).sort((x, y) => y[1] - x[1]);
      if (S.length && (S[0][1] >= 2 || r() < .5)) {
        const c = S[0][0]; kul.add(c.id);
        s = cumleSoru(K, c, g <= 1 ? r.sec(["yt", "yt", "bosluk"]) : g === 2 ? r.sec(["ty", "yt", "bosluk"]) : r.sec(["yaz", "ty", "yt"]), r, H.cumle, o);
        if (!s.og.includes(a)) s = A.kelimeSec(K, w, "yt", r, havuz);
      } else s = g <= 1 ? A.kelimeSec(K, w, "yt", r, havuz) : g === 2 ? A.kelimeSec(K, w, "ty", r, havuz) : kelYaz(K, w, r, havuz);
    }
    if (s) { q.push(s); s.og.forEach(x => bekler.delete(x)); }
    bekler.delete(a);
  }
  return q;
}

/** Serbest alıştırma: vade beklemez. tur: "zayif" | "cekim" | "dinle" | "kelime" */
export function serbestKur(K, og, biten, tur, o) {
  const r = o.r, H = ogrenilen(K, biten), havuz = Object.values(K.k).filter(w => !w.oz);
  if (tur === "cekim") {
    const N = H.nokta.filter(n => K.n[n] && K.n[n].tur && K.n[n].tur !== "vurgu");
    if (!N.length) return [];
    return Array.from({ length: 12 }, (_, i) => noktaSoru(K, r.sec(N), H.kelime, r, ["tablo", "yt", "ty", "yaz"][i % 4])).filter(Boolean);
  }
  if (tur === "dinle") return r.al(H.cumle, 10).map(c => cumleSoru(K, c, "dinle", r, H.cumle, { ...o, ses: true }));
  if (tur === "kelime") return r.al(H.kelime, 14).map((w, i) => i % 3 === 2 ? kelYaz(K, w, r, havuz) : A.kelimeSec(K, w, i % 3 ? "ty" : "yt", r, havuz));
  const L = Object.entries(og).filter(([a, k]) => k.l > 0 || k.s < 3).filter(([a]) => K.k[a.slice(2)] || K.n[a.slice(2)]).sort((a, b) => b[1].l - a[1].l || a[1].s - b[1].s).slice(0, 15);
  return ogelerden(K, H, L, r, 12, o);
}

/** Yanlış yapılmış ve henüz oturmamış öğe. */
export const yanlisMi = k => !!k && ((k.l > 0 && k.s < 14) || k.s < 1.29);
/** Kendi eklediği kelimeler. */
export function kendiKur(K, o) {
  const r = o.r, W = Object.values(K.k).filter(w => w.kendi), havuz = Object.values(K.k).filter(w => !w.oz);
  return r.al(W, 15).map((w, i) => i % 3 === 2 ? A.kelimeYaz(K, w) : A.kelimeSec(K, w, i % 3 ? "ty" : "yt", r, havuz));
}
/** Seçilen ünitelerden karışık sorular. secim: {u: [ünite no], yanlis, n} */
export function konuKur(K, og, biten, secim, o) {
  const r = o.r, H = ogrenilen(K, biten), havuz = H.kelime.length >= 5 ? H.kelime : Object.values(K.k).filter(w => !w.oz), uy = a => !secim.yanlis || yanlisMi(og[a]);
  const D = K.sira.filter(x => biten[x]).map(x => K.d[x]).filter(d => secim.u.includes(d.u)), S = D.flatMap(d => d.soru || []), V = D.flatMap(d => d.vurgu || []);
  const N = r.karistir([...new Set([...D.flatMap(d => d.n), ...S.map(s => s.n), ...(V.length ? ["vurgu"] : [])])].filter(n => K.n[n] && secim.u.includes(K.n[n].u) && uy("g:" + n)));      // dersler önceki ünitelerin konusunu da tekrar eder, onlar sayılmaz
  const W = r.karistir(D.flatMap(d => d.yeni).filter(x => uy("w:" + x)).map(x => K.k[x])), C = r.karistir(D.flatMap(d => d.c).map(x => K.c[x]).filter(c => A.cumleOg(K, c).some(uy)));
  const nokta = i => {
    const id = N[i % N.length], n = K.n[id];
    if (n.tur === "vurgu") return V.length ? A.vurguSor(r.sec(V)) : null;
    if (!n.tur) { const x = S.filter(s => s.n === id); return x.length ? A.hazirSoru(r.sec(x), r) : null; }
    return noktaSoru(K, id, H.kelime, r, ["yt", "tablo", "ty", "yaz"][(i + Math.floor(i / N.length)) % 4]);
  };
  const T = ["yt", "bosluk", "ty", "bul", "yaz"], cumle = i => cumleSoru(K, C[i % C.length], T[(i + Math.floor(i / C.length)) % T.length], r, H.cumle, o);
  const kel = i => { const w = W[i % W.length], t = (i + Math.floor(i / W.length)) % 3; return t === 2 ? kelYaz(K, w, r, havuz) : A.kelimeSec(K, w, t ? "ty" : "yt", r, havuz); };
  const tur = [[N, nokta], [C, cumle], [N, nokta], [C, cumle], [W, kel]].filter(([L]) => L.length), say = new Map(), gor = new Set(), q = [];
  for (let i = 0; tur.length && q.length < secim.n && i < secim.n * 8; i++) {
    const f = tur[i % tur.length][1], j = say.get(f) || 0, s = f(j); say.set(f, j + 1);
    if (!s || !s.og.some(uy)) continue;                              // boşluk sorusu cümledeki başka kelimeyi sorabilir
    const k = [s.t, s.tur, s.yon, s.k, s.o, s.e, s.n, s.c, s.s, s.m].join("|"); if (gor.has(k)) continue;       // aynı soru iki kez gelmesin
    gor.add(k); q.push(s);
  }
  return q;
}

/** Ünite sınavı: ipucu ve anında sonuç yok, sonunda değerlendirilir. */
export function sinavKur(K, no, o) {
  const u = K.u[no], r = o.r, D = u.ders.map(d => K.d[d.id]), S = D.flatMap(d => d.soru || []), V = D.flatMap(d => d.vurgu || []);
  if (S.length && !D.some(d => d.c.length)) return r.karistir([...r.al(S, 10).map(s => A.hazirSoru(s, r)), ...r.al(V, 5).map(A.vurguSor)]);
  const son = u.ders[u.ders.length - 1].id;
  zamanKur(K, oncekiler(K, son));
  const { kelime, cumle } = kapsam(K, son), yeni = D.flatMap(d => d.yeni).map(x => K.k[x]), havuz = uniteKelime(K, no);
  const kendi = D.flatMap(d => d.c).map(x => K.c[x]), N = u.nokta.filter(n => n.tur).map(n => n.id), q = [];
  if (K.paket.has(son)) {                                       // paketin sınavı: on kelimenin hepsi ve beş cümle
    r.karistir(yeni).forEach((w, i) => q.push(i % 3 === 2 ? kelYaz(K, w, r, havuz) : A.kelimeSec(K, w, i % 3 ? "ty" : "yt", r, havuz)));
    r.al(kendi, 5).forEach((c, i) => q.push(cumleSoru(K, c, ["yt", "bosluk", "ty", "yt", "bosluk"][i], r, cumle, { ...o, ses: false })));
    return r.karistir(q.filter(Boolean));
  }
  r.al(yeni, 4).forEach((w, i) => q.push(A.kelimeSec(K, w, i % 2 ? "ty" : "yt", r, havuz)));
  for (let i = 0; i < 6; i++) q.push(noktaSoru(K, N[i % N.length], kelime, r, ["yt", "ty", "yaz"][i % 3]));
  const C = r.al(kendi, 8);
  ["bosluk", "bosluk", "ty", "ty", "yt", "yt", "yaz", "yaz"].forEach((t, i) => C[i] && q.push(cumleSoru(K, C[i], t, r, cumle, { ...o, ses: false }, N)));
  if (no >= 5) for (let i = 0; i < 2; i++) { const b = bulSoru(K, kendi, r, i ? null : N); if (b && !q.some(s => s && s.t === "bul" && s.c === b.c)) q.push(b); }
  r.al(S, 2).forEach(s => q.push(A.hazirSoru(s, r)));
  return r.karistir(q.filter(Boolean));
}
