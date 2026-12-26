// Alıştırma üreteci: içerikteki kelime, cümle ve çekim tablolarından soru kurar. Ekran bilmez; her soru düz bir nesnedir.
// Ortak alanlar: t (tür), og (hangi öğeleri ölçüyor: "w:canto", "g:f1-praes"). Şıklar kurulurken karışır, d doğru şıkkın sırasıdır.
import { hecele, vurgu } from "./latince.js";
import { DILLER, KISILER } from "./diller.js";
import { sade } from "./metin.js";

export const duz = b => b.replace(/\|/g, "");
const sikSayi = 5;

// ---------- sözlük yardımcıları ----------
export function bicim(K, w, e) {
  const [a, b] = e.split(".");
  if (a === "epp") return w.pp && w.pp[b];                        // captus est: ortaç özneye uyar, sıfat gibi
  if (w.t === "f") return w.f[a] && w.f[a][KISILER.indexOf(b)];
  if (w.t === "i" || w.t === "s") return w.f[b] && w.f[b][DILLER[K.kod].haller.indexOf(a)];
  return w.l;
}
export function anlam(K, w, e) {
  const [a, b] = (e || "").split(".");
  if (w.tr && w.t === "f" && w.tr[a]) return w.tr[a][KISILER.indexOf(b)];
  if (w.tr && w.t === "i" && w.tr[b]) return w.tr[b][DILLER[K.kod].haller.indexOf(a)];
  return w.a[0];
}
/** Kelime sorusunda görünen biçim: fiilde mastar (Türkçesi de mastar), ötekilerde sözlük biçimi. */
export const gorunen = w => w.t === "f" && w.k ? w.k.split(", ")[1] : w.l;
/** İşaret zamiri: is, hic, ille. Yanında isim varsa sıfattır, isimden önce söylenir. */
export const isaretMi = w => w.s === "is" || w.s === "hic" || w.s === "ille";
/** İlgi zamiri quī, quae, quod: cinsi ve sayısı öndeki isimden, hâli kendi cümleciğinden. */
export const ilgiMi = w => w.s === "quī";
const yalin = s => s.replace(/\s*\(.*?\)/g, "").toLocaleLowerCase("tr");
const cinsUyar = (n, w) => !n.cins || n.cins.includes(w.c);
/** Biçimin gramer noktası: hangi ünitede öğretildi? */
export function noktaBul(K, w, e) {
  let [a] = (e || "").split("."); if (a === "epp") a = "eperf";
  const n = K.nokta.find(n => (n.sinif === w.s || n.sinif === "hep") && (w.t === "f" ? n.tur === "fiil" && n.zaman === a : w.t === "s" ? n.tur === "sifat" && n.hal.includes(a) : w.t === "i" && n.tur === "isim" && n.hal.includes(a) && cinsUyar(n, w)));
  return n ? n.id : null;
}
/** Türkçesi ayırt etmeyen iki biçim: “idik” erāmus da olur fuimus da (habeō'da da öyle). Biri sorulurken öbürü yanlış şık olamaz, yazılırsa da doğrudur. */
export function esdeger(w, e) {
  const [z, s] = e.split("."), o = { impf: "perf", perf: "impf" }[z];
  return o && (w.s === "sum" || w.id === "habeo") && w.f[o] ? `${o}.${s}` : null;
}
const kelOg = w => w.oz ? [] : ["w:" + w.id];
export function cumleOg(K, c) {
  const o = new Set();
  for (const [, w, e] of c.p) { kelOg(K.k[w]).forEach(x => o.add(x)); const n = noktaBul(K, K.k[w], e); if (n) o.add("g:" + n); }
  return [...o];
}
function siklar(r, dogru, aday) {
  const gor = new Set([dogru]), y = [];
  for (const a of aday) { if (y.length === sikSayi - 1) break; if (!gor.has(a)) { gor.add(a); y.push(a); } }
  const x = r.karistir([dogru, ...y]);
  return { x, d: x.indexOf(dogru) };
}

// ---------- kelime ----------
export const tanit = (K, w, c) => ({ t: "tanit", k: w.id, c: c && c.id, og: [] });

export function kelimeSec(K, w, yon, r, havuz) {
  if (w.tn) yon = "yt";                                          // yalnız tanınacak kelime
  const ayri = havuz.filter(o => o.id !== w.id && !o.oz && !o.a.some(a => w.a.map(yalin).includes(yalin(a))));
  const once = r.karistir(ayri.filter(o => o.t === w.t)), sonra = r.karistir(ayri.filter(o => o.t !== w.t)), L = [...once, ...sonra];
  const m = yon === "yt" ? o => o.a[0] : gorunen;
  return { t: "sec", tur: "kelime", yon, k: w.id, soru: yon === "yt" ? gorunen(w) : w.a[0], ...siklar(r, m(w), L.map(m)), og: kelOg(w) };
}
export const kelimeYaz = (K, w) => ({ t: "yaz", tur: "kelime", k: w.id, soru: w.a.join(", "), cevap: gorunen(w), kabul: [w.l, gorunen(w)], og: kelOg(w) });

// ---------- cümle ----------
const ozelMi = (K, m) => Object.values(K.k).some(w => w.oz && (m === w.l || m.startsWith(w.a[0])));
const kucukBas = (K, m, dil) => ozelMi(K, m) ? m : dil === "tr" ? m[0].toLocaleLowerCase("tr") + m.slice(1) : m[0].toLowerCase() + m.slice(1);
export const trParca = s => s.replace(/[.,;:!?…“”"]/g, "").split(/\s+/).filter(Boolean);

export function cumleDiz(K, c, yon, r, cumleler) {
  const og = cumleOg(K, c);
  if (yon === "yt") {
    const bek = trParca(c.tr[0]).map(m => kucukBas(K, m, "tr")), var_ = new Set(c.tr.flatMap(trParca).map(m => sade(m, "tr")));
    const cel = [];
    for (const o of r.karistir(cumleler.filter(x => x.id !== c.id))) for (const m of r.karistir(trParca(o.tr[0]))) {
      const s = sade(m, "tr"); if (!var_.has(s) && cel.length < Math.max(2, 5 - Math.floor(bek.length / 2))) { var_.add(s); cel.push(kucukBas(K, m, "tr")); }
    }
    return { t: "diz", yon, c: c.id, tas: r.karistir([...bek, ...cel]), og };
  }
  // hedef dile: çeldiriciler önce aynı kelimelerin başka biçimleri (ek farkını sorar), sonra başka kelimeler
  const bek = c.p.map(p => kucukBas(K, p[0])), var_ = new Set(bek.map(m => sade(m, K.kod))), cel = [];
  const ekle = m => { const s = sade(m, K.kod); if (m && !var_.has(s)) { var_.add(s); cel.push(m); return true; } return false; };
  for (const [, w, e] of r.karistir(c.p)) if (cel.length < 2 && "fis".includes(K.k[w].t)) r.karistir(yakinBicim(K, K.k[w], e)).some(ekle);
  for (const o of r.karistir(cumleler)) { if (cel.length >= (bek.length < 3 ? 4 : 3)) break; ekle(kucukBas(K, r.sec(o.p)[0])); }
  return { t: "diz", yon, c: c.id, tas: r.karistir([...bek, ...cel]), og };
}
export const cumleYaz = (K, c, yon) => ({ t: "yaz", tur: "cumle", yon, c: c.id, og: cumleOg(K, c) });

/** Şimdiye kadar öğretilen zamanlar (oturum kurulurken K.zaman'a "2.praes" diye yazılır): şıklarda hiç görülmemiş zaman çıkmasın. */
const zamanlar = (K, w) => Object.keys(w.f).filter(z => !K.zaman || K.zaman.has(`${w.s}.${z}`) || K.zaman.has(`hep.${z}`));
/** Şahıs zamirlerinin karıştırılabilecek biçimleri: [biçim, anlam, etiket]. Önce aynı zamirin öbür hâlleri ve öbür zamirlerin aynı hâli. */
function zamirler(K, w, e) {
  const h = e.split(".")[0], D = DILLER[K.kod].haller;
  const L = Object.values(K.k).filter(z => z.s === "zamir" && (!K.ogretilen || K.ogretilen.has(z.id))).flatMap(z => Object.keys(z.f).flatMap(s => z.f[s].map((b, i) => [b, z.tr[s][i], D[i], z.id])));
  const ok = L.filter(x => x[0] && x[2] !== "gen"), yakin = x => x[3] === w.id || x[2] === h;
  return [...ok.filter(yakin), ...ok.filter(x => !yakin(x))];
}
/** Aynı kelimenin karıştırılabilecek biçimleri: fiilde aynı zamanın öbür şahısları ve aynı şahsın öbür zamanları, isimde öbür hâller. */
export function yakinBicim(K, w, e) {
  const [a, b] = e.split("."), bu = duz(bicim(K, w, e)), D = DILLER[K.kod];
  if (w.s === "zamir") return [...new Set(zamirler(K, w, e).map(x => x[0]))].filter(x => x !== bu);
  if (a === "epp") return [...new Set([...Object.values(w.pp), ...(w.f.perf ? [w.f.perf[2], w.f.perf[5]] : [])].map(duz))].filter(x => x !== bu);
  const L = w.t === "f" ? [...KISILER.map(s => `${a}.${s}`), ...zamanlar(K, w).map(z => `${z}.${b}`)]
    : Object.keys(w.f).flatMap(s => D.haller.filter(h => h !== "voc").map(h => `${h}.${s}`));
  return [...new Set(L.map(x => duz(bicim(K, w, x) || "")))].filter(x => x && x !== bu && x.includes(" ") === bu.includes(" "));      // tek boşluğa “captus est” sığmaz
}
/** Cümlede bir kelimenin yeri boş; şıklar aynı kelimenin biçimleri. Bir şey sorulamıyorsa null. */
export function bosluk(K, c, r, noktalar) {
  if (c.p.length < 2) return null;
  const uy = c.p.map((p, i) => [p, i]).filter(([p]) => "fis".includes(K.k[p[1]].t) && !K.k[p[1]].oz && p[2] && yakinBicim(K, K.k[p[1]], p[2]).length >= 4);
  if (!uy.length) return null;
  const on = noktalar ? uy.filter(([p]) => noktalar.includes(noktaBul(K, K.k[p[1]], p[2]))) : [];
  const [p, i] = r.sec(on.length ? on : uy), w = K.k[p[1]], n = noktaBul(K, w, p[2]);
  const olur = new Set((c.ya || []).filter(([j]) => j === i).map(([, b]) => b.toLowerCase()));      // Türkçesi aynı olan öbür biçim (eram / fuī) şık olmaz
  return { t: "sec", tur: "bosluk", c: c.id, i, k: w.id, e: p[2], ...siklar(r, duz(bicim(K, w, p[2])), r.karistir(yakinBicim(K, w, p[2])).filter(x => !olur.has(x.toLowerCase()))), og: n ? ["g:" + n] : kelOg(w) };
}

/** İlgi zamiri tek başına sorulmaz: quī'nin biçimini cümlesi belirler. Öğrenilmiş cümlelerden biri, zamirin yeri boş. */
export function ilgiSor(K, n, r) {
  const S = Object.values(K.c).filter(c => c.u === n.u && c.p.some(p => ilgiMi(K.k[p[1]]) && noktaBul(K, K.k[p[1]], p[2]) === n.id) && c.p.every(p => K.k[p[1]].oz || K.ogretilen.has(p[1])));
  return S.length ? bosluk(K, r.sec(S), r, [n.id]) : null;
}

// ---------- cümle çözümleme ----------
/** Cümlede doğru kelimeye dokun. tur: ozne | nesne | sifat (hangi ismi anlatıyor) | zamir (kimin yerini tutuyor) | anafiil (quī'nin cümlesinin dışındaki asıl fiil). f: sorulan kelime, i: doğru cevaplar. */
export function cozumle(K, c) {
  const P = c.p, n = P.length, cl = c.c || P.map(() => 0), w = i => K.k[P[i][1]], L = [];
  if (n < 3) return L;
  const edatli = i => { let j = i - 1; while (j >= 0 && w(j).t === "s" && !ilgiMi(w(j))) j--; return j >= 0 && w(j).t === "e"; };
  const katan = i => [i, ...(c.s || []).filter(([, h, y]) => h === i && !y).map(x => x[0])];       // “bona puella”: sıfatına dokunmak da olur
  const ekle = (tur, f, i) => { const m = tur === "ozne" || tur === "nesne" ? i : f, k = w(m), g = noktaBul(K, k, P[m][2]); L.push({ t: "bul", tur, c: c.id, f, i: katan(i).filter(x => x !== f), og: g ? ["g:" + g] : kelOg(k) }); };
  const ort = P.some(p => p[2].startsWith("epp."));                                               // captus est: fiil ortaçtır, sum sayılmaz
  for (const no of new Set(cl)) {
    if (no < 0) continue;
    const ix = P.map((_, i) => i).filter(i => cl[i] === no), F = ix.filter(i => w(i).t === "f" && !(ort && w(i).s === "sum" && ix.some(j => P[j][2].startsWith("epp.")))), is = i => w(i).t === "i" || ilgiMi(w(i)) || isaretMi(w(i)) && !(c.s || []).some(x => x[0] === i);
    if (!F.length || F.some(i => w(i).s === "sum") || ix.length < 2) continue;
    const N = ix.filter(i => is(i) && P[i][2].startsWith("nom")), A = ix.filter(i => is(i) && P[i][2].startsWith("acc") && !edatli(i));
    if (N.length === 1) ekle("ozne", F[0], N[0]);
    if (A.length === 1 && F.length === 1) ekle("nesne", F[0], A[0]);
  }
  for (const [t, bas, h, cn] of c.k || []) if (t === "r") {                                         // quī'li cümlede asıl yargı: araya giren küçük cümleyi atlayıp ana fiili bulmak
    const q = P.findIndex((p, i) => cl[i] === cn && ilgiMi(w(i))), ana = cl[h], F = P.map((_, i) => i).filter(i => cl[i] === ana && (w(i).t === "f" || P[i][2].startsWith("epp.")));
    const g = noktaBul(K, w(q), P[q][2]); if (F.length && F.filter(i => !P[i][2].startsWith("epp.")).length === 1) L.push({ t: "bul", tur: "anafiil", c: c.id, f: q, i: F, og: g ? ["g:" + g] : kelOg(w(q)) });
  }
  const isim = P.filter((p, i) => w(i).t === "i").length;
  for (const [a, h, y] of c.s || []) if (h >= 0 && !y && isim > 1) ekle("sifat", a, h);
  for (const [a, h] of c.z || []) if (w(h).t === "i" && (isim > 1 || n > 3)) ekle("zamir", a, h);
  return L.filter(s => n - 1 > s.i.length);                                                       // seçilecek yanlış kelime kalmıyorsa soru değildir
}

// ---------- çekim ----------
// yalnız çoğulu olan isimler (arma) çekim sorusuna girmez
export const noktaKelime = (K, n, ws) => n.tur === "sifat" ? ws.filter(w => w.t === "s" && !w.tn && w.s === n.sinif) : ws.filter(w => !w.oz && !w.tn && (w.s === n.sinif || n.sinif === "hep") && w.t === (n.tur === "fiil" ? "f" : "i") && (w.t === "f" ? w.f[n.zaman] : cinsUyar(n, w) && (w.s === "zamir" ? noktaEtiket(K, n, w).length : w.f.s && w.f.p)));
export function noktaEtiket(K, n, w, sahis) {
  if (n.tur === "fiil") return (n.zaman[0] === "e" && w.e3 ? ["3s", "3p"] : sahis || KISILER).map(s => `${n.zaman}.${s}`);      // scrībitur: mektup yazılır, ben yazılmam
  return ["s", "p"].flatMap(s => n.hal.map(h => `${h}.${s}`)).filter(e => bicim(K, w, e));
}
/** Çekim tablosu: birkaç göz boş, taşlardan doldurulur. */
export function cekim(K, n, w, r, sahis) {
  const D = DILLER[K.kod];
  const goz = n.tur === "fiil" ? KISILER.map(s => `${n.zaman}.${s}`)
    : ["s", "p"].flatMap(s => D.halSira.filter(h => h !== "voc" || n.hal.includes("voc")).map(h => `${h}.${s}`));
  const uy = goz.filter(e => noktaEtiket(K, n, w, sahis).includes(e));
  const bos = r.al(uy, Math.min(uy.length, 3)).sort((a, b) => goz.indexOf(a) - goz.indexOf(b));
  const dogru = bos.map(e => duz(bicim(K, w, e)));
  const cel = r.karistir(yakinBicim(K, w, bos[0])).filter(x => !dogru.includes(x)).slice(0, 2);
  return { t: "cekim", k: w.id, n: n.id, goz, bos, tas: r.karistir([...dogru, ...cel]), og: ["g:" + n.id] };
}
/** Biçim ↔ anlam, şıklı. yon yt: "cantābāmus" ne demek · ty: "şarkı söylüyorduk" nasıl denir */
export function bicimSec(K, n, w, e, yon, r) {
  const b = duz(bicim(K, w, e)), a = anlam(K, w, e);
  if (w.s === "zamir") {
    const Z = zamirler(K, w, e), ayni = new Set(Z.filter(x => x[0] === b).map(x => x[1])), y = r.karistir(Z.slice(0, 7)).concat(Z.slice(7));
    return { t: "sec", tur: "bicim", yon, k: w.id, e, soru: yon === "yt" ? b : a, ...(yon === "yt" ? siklar(r, a, y.map(x => x[1]).filter(m => !ayni.has(m))) : siklar(r, b, y.map(x => x[0]))), og: ["g:" + n.id] };
  }
  const tum = w.t === "f" ? zamanlar(K, w).flatMap(z => KISILER.map(s => `${z}.${s}`)).filter(x => x !== esdeger(w, e)) : ["s", "p"].flatMap(s => DILLER[K.kod].haller.filter(h => h !== "voc").map(h => `${h}.${s}`));
  const [z, s] = e.split("."), yakin = tum.filter(x => x !== e && (x.startsWith(z + ".") || x.endsWith("." + s))), uzak = tum.filter(x => x !== e && !yakin.includes(x));
  // aynı yazılan biçimler (puellae) çift anlamlıdır: anlam sorarken öbür doğru karşılıklar şık olmasın
  const cakisan = new Set(tum.filter(x => duz(bicim(K, w, x)) === b).map(x => anlam(K, w, x)));
  const L = [...r.karistir(yakin), ...r.karistir(uzak)];
  const x = yon === "yt" ? siklar(r, a, L.map(x => anlam(K, w, x)).filter(m => !cakisan.has(m))) : siklar(r, b, L.map(x => duz(bicim(K, w, x))));
  return { t: "sec", tur: "bicim", yon, k: w.id, e, soru: yon === "yt" ? b : a, ...x, og: ["g:" + n.id] };
}
export const bicimYaz = (K, n, w, e) => ({ t: "yaz", tur: "bicim", k: w.id, e, soru: anlam(K, w, e), cevap: duz(bicim(K, w, e)), kabul: [e, esdeger(w, e)].filter(Boolean).map(x => duz(bicim(K, w, x))).flatMap(b => b.includes(" ") ? ["m", "f", "n"].map(c => duz(w.pp[e.split(".")[1][1] + c]) + b.slice(b.indexOf(" "))) : [b]), og: ["g:" + n.id] });

// ---------- sıfat ----------
export const CINS = { m: "eril", f: "dişil", n: "nötr" };
/** Sıfat tablosu: tek hâlde üç cins, tekil ve çoğul. */
export function sifatTablo(K, n, w, r) {
  const h = r.sec(n.hal), goz = ["m", "f", "n"].flatMap(c => ["s", "p"].map(s => `${h}.${s}${c}`)).filter(e => !w.sy || e.includes(".p")), bos = r.al(goz, 3).sort((a, b) => goz.indexOf(a) - goz.indexOf(b)), dogru = bos.map(e => duz(bicim(K, w, e)));
  const yak = goz.map(e => duz(bicim(K, w, e))), cel = [...new Set([...r.karistir(yak), ...r.karistir(yakinBicim(K, w, bos[0]))])].filter(x => !dogru.includes(x)).slice(0, 2);
  return { t: "cekim", k: w.id, n: n.id, goz, bos, tas: r.karistir([...dogru, ...cel]), og: ["g:" + n.id] };
}
/** İsimle sıfatın Türkçesi: “uzun mızrağı”, “birçok kölenin” (sy: Türkçede isim tekil kalır) */
const ikili = (K, w, o, h, s) => `${w.a[0]} ${o.tr[w.sy ? "s" : s][DILLER[K.kod].haller.indexOf(h)]}`;
/** Sıfatı isme uydurma. yt: “poētae bonī” ne demek · ty: “iyi şairin”, poētae ___ · yaz: aynısı yazarak. İsimler sıfatın kendi listesinden (il), saçma çift çıkmasın. */
export function uyumSor(K, n, w, r, tur) {
  const uy = (w.il || []).map(x => K.k[x]).filter(o => o && (!K.ogretilen || K.ogretilen.has(o.id)) && o.f.s && o.f.p);
  if (!uy.length) return null;
  const o = r.sec(uy), h = r.sec(n.hal), s = w.sy ? "p" : r.sec(["s", "p"]), e = `${h}.${s}${o.c}`;
  const H = DILLER[K.kod].haller.filter(x => x !== "voc"), tum = ["s", "p"].filter(x => !w.sy || x === "p").flatMap(x => H.map(y => [y, x])), is = (y, x) => duz(bicim(K, o, `${y}.${x}`)), sf = (y, x) => duz(bicim(K, w, `${y}.${x}${o.c}`));
  const ad = is(h, s), b = sf(h, s), tr = ikili(K, w, o, h, s), ortak = { k: w.id, o: o.id, e, og: ["g:" + n.id] }, once = !!w.sy || isaretMi(w), cift = (x, y) => once ? `${y} ${x}` : `${x} ${y}`;
  const okur = tum.filter(([y, x]) => is(y, x) === ad);                                  // poētae: şairin, şaire, şairler
  if (tur === "yaz") return { t: "yaz", tur: "uyum", ...ortak, soru: tr, ad, once, cevap: b, kabul: [b] };
  if (tur === "yt") {
    const ayni = new Set(okur.filter(([y, x]) => sf(y, x) === b).map(([y, x]) => ikili(K, w, o, y, x)));
    const L = [...r.karistir(okur), ...r.karistir(tum)].map(([y, x]) => ikili(K, w, o, y, x)).concat(r.karistir(uy).map(z => ikili(K, w, z, h, s))).filter(m => !ayni.has(m));      // sondakiler yedek: multīs fābulīs'in kendi biçimleri beş şıkka yetmez
    return { t: "sec", tur: "uyum", yon: "yt", ...ortak, soru: cift(ad, b), ...siklar(r, tr, L) };
  }
  const olur = new Set(okur.map(([y, x]) => sf(y, x)));
  const yakin = Object.keys(w.f).map(x => duz(bicim(K, w, `${h}.${x}`))), L = [...r.karistir(yakin), ...r.karistir(yakinBicim(K, w, e))].filter(x => !olur.has(x));
  return { t: "sec", tur: "uyum", yon: "ty", ...ortak, soru: tr, ad, once, ...siklar(r, b, L) };
}

// ---------- hazır sorular, vurgu ----------
export function hazirSoru(s, r) {
  const x = r.karistir(s.x.map((m, i) => [m, i]));
  return { t: "sec", tur: "hazir", s: s.id, soru: s.s, x: x.map(a => a[0]), d: x.findIndex(a => a[1] === 0), a: s.a, og: s.n ? ["g:" + s.n] : [] };
}
export function vurguSor(v) {
  const m = v.k, h = hecele(m.toLowerCase());
  let i = 0; const parca = h.map(x => { const p = m.slice(i, i + x.m.length); i += x.m.length; return p; });
  return { t: "vurgu", m, h: parca, d: vurgu(m), a: v.a, og: ["g:vurgu"] };
}
