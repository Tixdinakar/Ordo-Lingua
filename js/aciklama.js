// Cevaptan sonraki kısa açıklamalar: ne doğruydu, neden. HTML döndürür.
import { esc, ekli } from "./yardim.js";
import { bicim, anlam, duz, gorunen, isaretMi, ilgiMi, CINS } from "./cekirdek/alistirma.js";
import { DILLER, KISI, zamanAd, halAd } from "./cekirdek/diller.js";
import { hecele, vurgu, okunus } from "./cekirdek/latince.js";
import { bulunma } from "./cekirdek/turkce.js";

const y = (K, h) => `<i lang="${K.kod}">${h}</i>`;
const SAYI = { s: "tekil", p: "çoğul" }, sayi = (w, b) => w.s === "zamir" ? "" : w.t === "s" ? `${SAYI[b[0]]} ${CINS[b[1]]}` : SAYI[b], KISIYI = { "1s": "“ben”i", "2s": "“sen”i", "3s": "“o”yu", "1p": "“biz”i", "2p": "“siz”i", "3p": "“onlar”ı" };
/** i. kelimenin önündeki edat; aradaki sıfatlar atlanır: in magnā silvā */
const edat = (K, c, i) => { let j = i - 1; while (j >= 0 && K.k[c.p[j][1]].t === "s" && !ilgiMi(K.k[c.p[j][1]])) j--; return j >= 0 && K.k[c.p[j][1]].t === "e" ? c.p[j][1] : ""; };
/** Cümledeki i. kelimenin orada ne dediği. Edat hâli tek anlama indirir: in silvā "ormanda", cum fīliā "kızıyla"; tek başına "ormanla / ormandan". */
export function anlamC(K, c, i) {
  const [, id, e, , yerinde] = c.p[i], w = K.k[id], once = edat(K, c, i), a = yerinde || (e ? anlam(K, w, e) : w.a[0]);
  if (yerinde || K.kod !== "la" || !e || !e.startsWith("abl") || w.t !== "i") return a;
  return once === "in" ? bulunma(w.tr[e.split(".")[1]][0]) : once === "cum" ? a.split(" / ")[0] : a;
}
/** "cantā·bā·mus: imperfectum, biz. bā zamanı, mus kişiyi gösterir." an: cümledeki anlamı biliniyorsa */
export function bicimAcik(K, w, e, an) {
  const [a, b] = e.split("."), s = bicim(K, w, e), p = s.split("|");
  if (a === "epp") return `${y(K, ekli(s))}: ${y(K, esc(w.l))} fiilinin ortacı, ${SAYI[b[0]]} ${CINS[b[1]]}. Özneye sıfat gibi uyar, ${y(K, "sum")} ile birlikte edilgen bitmiş zamanı kurar.`;
  if (w.t === "f" && s.includes(" ")) return `${y(K, esc(s))}: ${zamanAd(K.kod, a)[0]}. Ortaç özneye uyar, kişiyi ve zamanı ${y(K, esc(s.split(" ")[1]))} söyler.`;
  if (w.t === "f") {
    const z = zamanAd(K.kod, a);
    const ek = p.length === 3 ? ` ${y(K, `<u>-${esc(p[1])}-</u>`)} zamanı, ${y(K, `<b>-${esc(p[2])}</b>`)} ${KISIYI[b]} gösterir.` : p.length === 2 ? ` ${y(K, `<b>-${esc(p[1])}</b>`)} “${KISI[b]}” eki.` : "";
    return `${y(K, ekli(s))}: ${z[0]} (${z[1]}).${ek}`;
  }
  if (w.t === "i") { const h = halAd(K.kod, a), n = sayi(w, b); return `${y(K, ekli(s))}: ${h[0]}${n && ", " + n} (${h[1]}).${an === "" ? "" : ` “${esc(an || anlam(K, w, e))}”`}`; }
  if (w.t === "s") return `${y(K, ekli(s))}: ${halAd(K.kod, a)[0]}, ${sayi(w, b)}.`;
  return `${y(K, esc(w.l))}: ${esc(w.a[0])}`;
}
/** "poētae bonī": sıfat neden böyle? İsim cinsini kendi söyler, son harfi değil. */
export function uyumAcik(K, w, o, e) {
  const [a, b] = e.split("."), ad = duz(bicim(K, o, `${a}.${b[0]}`)), sf = bicim(K, w, e), kaf = o.s === "1" && o.c === "m" || o.s === "2" && o.c === "f";
  return `${y(K, esc(ad))} ${y(K, ekli(sf))}: ${halAd(K.kod, a)[0]}, ${SAYI[b[0]]}. ${y(K, esc(o.l))} ${CINS[o.c]}${kaf ? " (son harfine bakma)" : ""}, sıfatı da ${CINS[o.c]}.`;
}
/** Cümledeki i. kelimenin biçimi. Fiil nesnesini Türkçedekinden başka hâlle istiyorsa bunu da söyler: silvam timet, “ormandan”. */
export function yerindeAcik(K, c, i) {
  const [, id, e, , yerinde] = c.p[i], w = K.k[id], bag = (c.s || []).find(x => x[0] === i);
  if (w.t === "s" && bag && bag[1] >= 0) {
    const [m, oid, oe] = c.p[bag[1]], o = K.k[oid], sc = e.split(".")[1];
    return `${bicimAcik(K, w, e)} ${oe.split(".")[1] === sc[0] ? `${y(K, esc(m))} ${CINS[o.c]}; sıfat onun cinsini, sayısını ve hâlini alır.` : "Özne iki kişi, biri erkek: sıfat eril çoğul olur."}`;
  }
  if (ilgiMi(w)) {
    const z = (c.z || []).find(x => x[0] === i), h = z && c.p[z[1]], ed = edat(K, c, i), f = c.p.find((p, j) => c.c[j] === c.c[i] && K.k[p[1]].t === "f"), a = e.split(".")[0];
    const is_ = ed ? `${y(K, esc(ed === "ab" ? "ā" : ed))} bu hâli ister` : a === "nom" ? `${y(K, esc(f[0]))} fiilinin öznesi` : a === "acc" ? `${y(K, esc(f[0]))} fiilinin nesnesi` : a === "gen" ? "“onun” demek" : a === "dat" ? "“ona” demek" : "“onunla” demek";
    return `${bicimAcik(K, w, e)} ${h ? `Cinsi ve sayısı ${y(K, esc(K.k[h[1]].oz ? h[0] : h[0][0].toLowerCase() + h[0].slice(1)))} kelimesinden gelir; h` : "H"}âli kendi cümlesinden: ${is_}.`;
  }
  if (isaretMi(w)) {
    const z = (c.z || []).find(x => x[0] === i);
    return `${bicimAcik(K, w, e)} “${esc(yerinde || w.a[0])}”${z ? `; ${y(K, esc(c.p[z[1]][0]))} yerine, ${CINS[e.slice(-1)]}` : ""}.`;
  }
  const f = yerinde && e.startsWith("acc") && c.p.map(p => K.k[p[1]]).find(x => x.yh);
  return f ? `${bicimAcik(K, w, e, "")} ${y(K, esc(f.l))} nesnesini bu hâlle ister, Türkçede “${esc(yerinde)}” deriz.` : bicimAcik(K, w, e, anlamC(K, c, i));
}
export const kelimeAcik = (K, w) => `${y(K, esc(gorunen(w)))}: ${esc(w.a.join(", "))}`;
export const cumleY = (K, c, eksik = []) => y(K, c.p.map((p, i) => (eksik.includes(i) ? `<b>${esc(p[0])}</b>` : esc(p[0])) + esc(p[3])).join(" "));
/** Yanlış kelimeler için neden: aynı kelimenin başka biçimi yazıldıysa ek açıklanır, yoksa anlamı söylenir. */
export function nedenler(K, c, eksik, bicimHatasi) {
  return eksik.slice(0, 2).map(i => { const [, id, e] = c.p[i], w = K.k[id]; return `<p>${bicimHatasi.has(i) && e ? yerindeAcik(K, c, i) : `${y(K, esc(c.p[i][0]))}: ${esc(anlamC(K, c, i))}`}</p>`; }).join("");
}
export function vurguAcik(m) {
  const h = hecele(m), n = h.length, v = vurgu(m), s = h[n - 2];
  const g = okunus(m).map(([x, a]) => a ? `<b>${esc(x)}</b>` : esc(x)).join("·");
  if (n <= 2) return `${g}. İki heceli kelimede vurgu ilk hecededir.`;
  const uzun = s.p.find(x => x.u);
  return v === n - 2 ? `${g}. Sondan ikinci hece uzun (${uzun.s.length > 1 ? "çift sesli" : uzun.z ? "ünlüsü uzun" : "ünsüzle kapanıyor"}), vurgu onda kalır.` : `${g}. Sondan ikinci hece kısa, vurgu bir geri gider.`;
}
/** Sözlük ve tanıtım kartındaki okunuş satırı. */
export const okunusSatir = (K, m) => K.kod === "la" ? m.split(/\s+/).map(k => okunus(k).map(([x, a], i, L) => a && L.length > 1 ? `<b>${esc(x)}</b>` : esc(x)).join("·")).join(" ") : "";
/** Cümlenin i. kelimesine dokununca çıkan kısa karşılık. */
export function ipucu(K, c, i) {
  const [m, id, e] = c.p[i], w = K.k[id];
  if (!e || w.oz) return `${y(K, esc(m))}: ${esc(w.a.join(", "))}`;
  const [a, b] = e.split("."), D = DILLER[K.kod];
  return `${y(K, esc(m))}: ${esc(anlamC(K, c, i))}. <span class="soluk">${y(K, esc(w.t === "f" ? gorunen(w) : w.l))}, ${w.t === "f" ? D.zaman[a][0] : `${D.hal[a][0]} ${sayi(w, b)}`.trim()}</span>`;
}
export { duz };
