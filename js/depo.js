// Kayıt: profil bu cihazda IndexedDB'de (yoksa localStorage, o da yoksa bellekte) durur. Aynı adreste MedLock da var:
// yalnız "dil" veritabanına ve "dil." ile başlayan anahtarlara dokunulur.
import { bosProfil, dilBolumu, birlestir } from "./cekirdek/profil.js";
import { gunNo, isle } from "./cekirdek/tekrar.js";
import { sinavda, gunToplam } from "./cekirdek/puan.js";

let db = null, yol = "bellek";
const bellek = {};
const ist = r => new Promise((t, h) => { r.onsuccess = () => t(r.result); r.onerror = () => h(r.error); });
async function ac() {
  try {
    db = await new Promise((t, h) => { const r = indexedDB.open("dil", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => t(r.result); r.onerror = () => h(r.error); setTimeout(h, 4000); });
    yol = "idb";
  } catch (e) { try { localStorage.setItem("dil.sina", "1"); localStorage.removeItem("dil.sina"); yol = "ls"; } catch (x) { yol = "bellek"; } }
}
export async function oku(k) {
  try { if (yol === "idb") return await ist(db.transaction("kv").objectStore("kv").get(k)); if (yol === "ls") return JSON.parse(localStorage.getItem("dil." + k)) ?? undefined; } catch (e) { /* aşağıya düş */ }
  return bellek[k];
}
export async function yaz(k, v) {
  bellek[k] = v;
  try { if (yol === "idb") await ist(db.transaction("kv", "readwrite").objectStore("kv").put(v, k)); else if (yol === "ls") localStorage.setItem("dil." + k, JSON.stringify(v)); return true; } catch (e) { return false; }
}

export let P = bosProfil();
export let CIHAZ = "c0";
const dinleyen = new Set();
/** Kalıcı bir değişiklikten sonra çağrılır (senkron bunu dinler). */
export const degisince = f => dinleyen.add(f);

// Profil tek kayıttır ("p"). Aynı cihazda iki sekme açık olabilir: yazmadan önce ötekinin yazdığı birleştirilir.
// Sayfa kapanırken IndexedDB yazısı yetişmeyebilir: localStorage'a eşzamanlı bir kopya bırakılır (dil.son), açılışta birleşir.
const SEKME = Math.random().toString(36).slice(2);
let zam = 0, degisim = 0, yazilan = 0, damga = "";
const yedekKoy = v => { try { v === null ? localStorage.removeItem("dil.son") : localStorage.setItem("dil.son", JSON.stringify(v)); } catch (e) { /* izin yok ya da yer yok */ } };
async function depodanAl(k) {                          // başka sekme yazdıysa içeri al; değiştiyse true
  const d = k ? await ist(k.get("pz")) : await oku("pz"); if (!d || d === damga) return false;
  const q = k ? await ist(k.get("p")) : await oku("p"); damga = d;
  if (!q) return false;
  const y = birlestir(P, q), f = JSON.stringify(y) !== JSON.stringify(P); P = y; return f;
}
async function profilYaz() {
  const n = degisim;
  try {
    if (yol === "idb") { const k = db.transaction("kv", "readwrite").objectStore("kv"); await depodanAl(k); damga = `${SEKME}:${n}`; k.put(damga, "pz"); await ist(k.put(P, "p")); }
    else { await yaz("p", P); if (yol === "bellek") return; }
    yazilan = n; if (n === degisim) yedekKoy(null);
  } catch (e) { /* kopya dil.son'da kalır */ }
}
export function kaydet(hemen) {
  degisim++; clearTimeout(zam);
  dinleyen.forEach(f => f());
  if (hemen) return profilYaz();
  zam = setTimeout(profilYaz, 300);
}
const kapaniyor = () => { if (degisim === yazilan) return; yedekKoy(P); clearTimeout(zam); profilYaz(); };
/** Sekmeye dönünce: başka sekmede çalışıldıysa onu al. */
export const tazele = () => yol === "idb" ? depodanAl().catch(() => false) : Promise.resolve(false);

export async function basla() {
  await ac();
  CIHAZ = await oku("cihaz") || "c" + Math.random().toString(36).slice(2, 8);
  await yaz("cihaz", CIHAZ);
  const p = await oku("p"); damga = await oku("pz") || "";
  if (p) P = { ...bosProfil(), ...p };
  try { const s = JSON.parse(localStorage.getItem("dil.son")); if (s) { P = birlestir(P, { ...bosProfil(), ...s }); await kaydet(true); } } catch (e) { /* yok */ }
  const yr = await oku("yarim"); if (yr && Date.now() - yr.at < 3 * 864e5) YARIM = yr;
  addEventListener("pagehide", kapaniyor);
  document.addEventListener("visibilitychange", () => { if (document.hidden) kapaniyor(); });
}
/** Başka bir kopyayla birleştir. Değişen bir şey olduysa true. */
export function icineAl(q) { const y = birlestir(P, q), d = JSON.stringify(y) !== JSON.stringify(P); if (d) { P = y; degisim++; profilYaz(); } return d; }

/** Yarım kalan ders ya da sınav {id, h: ünitenin özeti, at, kalan, O: oturumun durumu}. Yalnız bu cihazda, üç gün; senkrona girmez. */
export let YARIM = null;
export const yarimKoy = y => { YARIM = y; return yaz("yarim", y); };

// ---------- alanlar ----------
const VARSAYILAN = { dil: "la", dakika: 30, sesli: true, titresim: true, klavye: false, sinavlar: [], birak: [], morsSes: true, morsHiz: "yavas" };
export const ayar = k => P.ayar[k] ? P.ayar[k].v : VARSAYILAN[k];
export function ayarla(k, v) { P.ayar[k] = { v, at: Date.now() }; kaydet(); }
export const D = kod => dilBolumu(P, kod || ayar("dil"));
export const bugun = () => gunNo();
export const vadesiGelen = kod => { const b = bugun(); return Object.values(D(kod).og).filter(k => k.v <= b).length; };
/** Öğe notları: {"w:canto": 3, "g:f1-praes": 1} */
export function ogeIsle(notlar, kod) { const o = D(kod).og, b = bugun(); for (const [a, n] of Object.entries(notlar)) o[a] = isle(o[a], b, n); kaydet(); }
/** ilk: yardımsız ilk okuyuşun yüzdesi (i, ia) bir kez yazılır, sonraki çözüşler değiştirmez. */
export function dersBitti(id, basari, ilk, kod) { const d = D(kod).ders, e = d[id]; d[id] = { n: (e ? e.n : 0) + 1, b: Math.max(e ? e.b : 0, basari), ...(e && e.ia ? { i: e.i, ia: e.ia } : ilk && !e ? { i: basari, ia: Date.now() } : {}), at: Date.now() }; kaydet(true); }
/** Uzun metinde kalınan yer: bölüm ve cümle. */
export function yerKoy(id, b, c, m = 0) { const o = D().oku, e = o[id] || {}, m2 = Math.max(e.m || 0, m); if (e.b === b && e.c === c && (e.m || 0) === m2) return; o[id] = { b, c, ...(m2 ? { m: m2 } : {}), at: Date.now() }; kaydet(); }
/** Birkaç gün ara verilmiş mi? Birikenlerin sayısı ve bozulan seri o gün öne çıkmaz, kısa ve kolay bir tekrarla dönülür. */
export const ARA = 3;
export function donus() {
  const b = bugun(); if (gunToplam(P, b).x > 0 || sinavda(P, b) || !vadesiGelen()) return false;
  const son = Math.max(0, ...Object.keys(P.gun).map(Number).filter(g => g < b && gunToplam(P, g).x > 0));
  return son > 0 && b - son > ARA;
}
/** Sayı bu kadar birikince yazılmaz: iş bir günde bitmez, sayı yalnız ürkütür. */
export const YIGIN = 45;
/** Soru sorulmayan ekranda (not, okuma) geçen süre günün dakikasına yazılır: dokunma ya da kaydırma arası en çok 90 sn. Dönen işlev sayacı kapatır. */
export function sureTut() {
  let son = Date.now(), s = 0;
  const vur = () => { const n = Date.now(); s += Math.min(90, (n - son) / 1000); son = n; }, yazS = () => { vur(); if (s >= 5) { gunEkle({ s: Math.round(s) }); s = 0; } };
  const gor = () => { if (document.hidden) yazS(); else son = Date.now(); }, O = { capture: true, passive: true }, olay = ["pointerdown", "scroll", "keydown"];
  olay.forEach(o => document.addEventListener(o, vur, O)); document.addEventListener("visibilitychange", gor);
  return () => { olay.forEach(o => document.removeEventListener(o, vur, O)); document.removeEventListener("visibilitychange", gor); if (!document.hidden) yazS(); };
}
export function gunEkle(s) { const g = ((P.gun[bugun()] ||= {})[CIHAZ] ||= { x: 0, s: 0, d: 0, y: 0, o: 0 }); for (const k in s) g[k] = Math.round(((g[k] || 0) + s[k]) * 10) / 10; kaydet(); }
/** Var olan bildirimi değiştirir (sınav yorumu ikinci dokunuşta düzelir). */
export function raporDuzelt(id, r) { P.rap[id] = { ...P.rap[id], ...r, at: Date.now() }; kaydet(); }
export function raporla(r) { const id = Date.now().toString(36) + CIHAZ; P.rap[id] = { ...r, at: Date.now() }; kaydet(); return id; }
export function sifirla(kod) { const d = D(kod); d.sifir = Date.now(); d.og = {}; d.ders = {}; d.oku = {}; for (const [id] of kendiler(kod)) d.og["w:" + id] = yeniKel(d.sifir + 1); kaydet(true); }

// kendi kelimeleri: kurs kelimeleriyle aynı tekrar listesinde, kimlikleri "kendi-…"
const yeniKel = at => ({ ...isle(null, bugun(), 2, at), v: bugun() });                    // eklendiği gün bir kez sorulur
export const kendiler = kod => Object.entries(D(kod).kel).filter(([, k]) => !k.sil);
export function kelKoy(id, { l, a, n = "" }) {
  const d = D(), e = id && d.kel[id], at = Date.now(); id ||= "kendi-" + at.toString(36) + Math.random().toString(36).slice(2, 5);
  d.kel[id] = { l, a, n, ilk: (e && e.ilk) || at, at }; d.og["w:" + id] ||= yeniKel(at); kaydet(true); return id;
}
export function kelSil(id) { const d = D(); d.kel[id] = { sil: 1, at: Date.now(), ilk: d.kel[id].ilk }; delete d.og["w:" + id]; kaydet(true); }
/** Kursun kelime dizinine koyar: soru üreteci onları da kelime sayar (yalnız kelime sorusu; cümlede ve çekimde geçmezler). */
export function kendiKoy(K) {
  for (const id in K.k) if (K.k[id].kendi) delete K.k[id];
  const bol = s => s.split(",").map(x => x.trim()).filter(Boolean);
  for (const [id, k] of kendiler(K.kod)) K.k[id] = { id, kendi: 1, t: "x", u: 1e9, l: bol(k.l)[0] || k.l, a: bol(k.a) };
}
export const yedek = () => JSON.stringify({ tur: "dil-yedek", v: 1, at: Date.now(), p: P });
export function yedekAl(metin) { const o = JSON.parse(metin); if (o.tur !== "dil-yedek" || !o.p) throw new Error("Bu dosya bu uygulamanın yedeği değil."); icineAl({ ...bosProfil(), ...o.p }); kaydet(true); }
