// Mors kodu: tablo, zamanlama, dersler ve soru kurucu. Saf işlevler: ses, ekran ve kayıt bilmez.
// Harf, rakam ve işaretler ITU-R M.1677-1. Ç Ğ Ö Ş Ü orada yok: ek harfler, son derslerde ayrı öğretilir.
import { gunNo } from "./tekrar.js";

export const KOD = {
  A: ".-", B: "-...", C: "-.-.", D: "-..", E: ".", F: "..-.", G: "--.", H: "....", I: "..", J: ".---", K: "-.-", L: ".-..", M: "--",
  N: "-.", O: "---", P: ".--.", Q: "--.-", R: ".-.", S: "...", T: "-", U: "..-", V: "...-", W: ".--", X: "-..-", Y: "-.--", Z: "--..",
  1: ".----", 2: "..---", 3: "...--", 4: "....-", 5: ".....", 6: "-....", 7: "--...", 8: "---..", 9: "----.", 0: "-----",
  ".": ".-.-.-", ",": "--..--", "?": "..--..", "/": "-..-.", "-": "-....-",
  Ç: "-.-..", Ğ: "--.-.", Ö: "---.", Ş: ".--..", Ü: "..--",
  // arasız gönderilen işaretler; kimlikleri küçük harfle
  sos: "...---...", basla: "-.-.-", bekle: ".-...", anlasildi: "...-.", bitti: ".-.-.", kapat: "...-.-", hata: "........",
};
/** Arasız işaretlerin anlamı ve telsizcilerin yazdığı adı. */
export const ISARET = {
  sos: ["İmdat", "SOS"], basla: ["Mesaj başlıyor", "KA"], bekle: ["Bekle", "AS"], anlasildi: ["Anlaşıldı", "SN"],
  bitti: ["Mesaj bitti", "AR"], kapat: ["Görüşme bitti", "SK"], hata: ["Yanlış gönderdim", "sekiz nokta"],
};
const ADI = { ".": "nokta", ",": "virgül", "?": "soru işareti", "/": "eğik çizgi", "-": "kısa çizgi" };
export const gorunen = h => ISARET[h] ? ISARET[h][0] : h;
export const altAd = h => ISARET[h] ? ISARET[h][1] : ADI[h] || (h === "I" ? "ı ve i aynı" : "");
/** Türkçe büyük harfe çevirir; İ ile I tek koddur. */
export const harfler = s => [...String(s).toLocaleUpperCase("tr").replace(/İ/g, "I")].filter(h => KOD[h]);
const COZ = Object.fromEntries(Object.entries(KOD).map(([h, k]) => [k, h]));
/** Sekiz noktayı sayarak basmak gerekmez: yedi ve fazlası hata işaretidir. */
export const coz = kod => COZ[kod] || (/^\.{7,}$/.test(kod) ? "hata" : null);

/** Zamanlama (ms). Harfin kendi hızı hep aynı (dakikada 18 kelime), yalnız harf ve kelime araları açılır: harf ses olarak tanınsın, sayılmasın. */
export const BIRIM = 1200 / 18;
export const HIZ = { yavas: 3.5, orta: 2, tam: 1 };
/** [[başlangıç, süre], …] ve toplam: ses ve ışık bundan sürülür. dizi: harflerin listesi, null = kelime arası */
export function cizelge(dizi, hiz = "yavas", birim = BIRIM) {
  const c = HIZ[hiz] || 1, vur = []; let t = 0;
  dizi.forEach((h, i) => {
    if (h === null) { t += 4 * birim * c; return; }                                 // 3 + 4 = 7
    if (i) t += 3 * birim * c;
    [...KOD[h]].forEach((x, j) => { if (j) t += birim; const s = (x === "-" ? 3 : 1) * birim; vur.push([t, s]); t += s; });
  });
  return { vur, sure: t };
}
export const metinDizi = s => String(s).trim().split(/\s+/).map(harfler).filter(w => w.length).flatMap((w, i) => i ? [null, ...w] : w);

export const DERSLER = [
  { id: "mo01", h: ["E", "T", "A", "N"], w: "et at ana anne tane nane ten ata net anten tente" },
  { id: "mo02", h: ["I", "M", "S", "O"], w: "saat simit masa isim son tamam sanat nisan semt temas insan mesai asit atom tost" },
  { id: "mo03", h: ["R", "K", "D", "L"], w: "kara kedi kalem elma adres dakika merak liman radar asker doktor karar sokak orman kale sıra ders kemik damar" },
  { id: "mo04", h: ["U", "Y", "B", "G"], w: "uyku bulut gemi yol uydu beyin burun kuyu yılan tugay bayrak gitar bilgi yangın bilek" },
  { id: "mo05", h: ["Z", "V", "H", "P"], w: "hava deniz telsiz kitap harita zaman haber pusula kalp vapur sabah hazır yıldız pilot vatan" },
  { id: "mo06", h: ["C", "F", "J"], w: "gece cevap fener jandarma telgraf harf cadde fırtına acele sayfa jilet proje telefon" },
  { id: "mo07", h: ["Q", "W", "X"], w: "watt web text west fax box", not: "Türkçede yoklar ama yabancı kelimelerde ve telsiz çağrı adlarında geçerler." },
  { id: "mo08", h: ["Ç", "Ğ", "Ö", "Ş", "Ü"], w: "güneş yağmur şişe göz çağrı köprü düğüm çöl dağ bugün göğüs köpek ışık söz gümüş", not: "Bu beş harf uluslararası Mors standardında yok. Buradaki kodlar Türkçe için en yaygın olanlar ama başka tablolarda farklısını görebilirsin. Karşındaki bilmiyorsa C, G, O, S, U gönderilir." },
  { id: "mo09", h: ["1", "2", "3", "4", "5"], w: "112 23 41 53 1234 352 45 214 155 531", not: "Her rakam beş işaret. Birden beşe kadar noktalar artar, gerisi çizgidir." },
  { id: "mo10", h: ["6", "7", "8", "9", "0"], w: "1908 1923 2026 1071 1881 60 90 708 365 1968", not: "Altıdan sonra tersine döner: başta çizgiler artar, gerisi noktadır." },
  { id: "mo11", h: [".", ",", "?", "/", "-"], w: "saat? tamam. nerede? 3,5 1/2 evet. 7-8 neden? hazır. 10,4 9/10" },
  { id: "mo12", h: ["sos", "basla", "bekle", "anlasildi", "bitti", "kapat", "hata"], w: "", not: "Bunlar tek harf gibi, arasız gönderilir." },
];
export const dersAd = d => d.id === "mo12" ? "Telsiz işaretleri" : d.h.join(" ");
export const TUM = DERSLER.flatMap(d => d.h);
const kel = d => d.w ? d.w.split(" ") : [];

/** Karıştırılmaya en yakın olanlar önce: aynı uzunluk, ters çevrilmiş ya da tek işareti farklı kod. */
export function yakinlik(a, b) {
  const x = KOD[a], y = KOD[b]; let p = Math.abs(x.length - y.length) * 1.5;
  if ([...x].reverse().join("") === y || [...x].map(c => c === "." ? "-" : ".").join("") === y) p -= 1;
  for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) p++;
  return p;
}
export function siklar(h, havuz, r, n = 5) {
  const isr = !!ISARET[h], S = havuz.filter(x => x !== h && !!ISARET[x] === isr).map(x => [yakinlik(h, x) + r() * 2, x]).sort((a, b) => a[0] - b[0]).slice(0, n - 1).map(x => x[1]);
  return r.karistir([h, ...S]);
}
/** Yalnız verilen harflerle yazılabilen kelimeler. */
export const kelimeler = havuz => { const S = new Set(havuz); return DERSLER.flatMap(kel).filter(w => harfler(w).every(h => S.has(h))); };
const buyuk = w => w.toLocaleUpperCase("tr");

/** Ders: tanıt → duy → gönder iç içe, sonra kelimeler. bilinen: önceki derslerin harfleri */
export function dersKur(d, bilinen, r) {
  const Q = [], eski = bilinen.filter(h => !d.h.includes(h)), hav = [...d.h, ...eski], gor = [];
  const duy = h => ({ t: "duy", h, x: siklar(h, [...new Set([...gor, ...eski])], r) }), yap = h => ({ t: "bas", h });
  for (let i = 0; i < d.h.length; i += 2) {
    const c = d.h.slice(i, i + 2);
    for (const h of c) { gor.push(h); Q.push({ t: "tanit", h }); }
    for (const h of r.karistir(c)) Q.push(duy(h));
    for (const h of r.karistir(c)) Q.push(yap(h));
  }
  for (const h of r.karistir(d.h)) Q.push(duy(h));
  if (eski.length) for (const h of r.al(eski, 2)) Q.push(r() < .5 ? duy(h) : yap(h));
  const W = r.karistir(kelimeler(hav).filter(w => harfler(w).some(h => d.h.includes(h))));
  W.slice(0, 3).forEach(w => Q.push({ t: "yaz", w: buyuk(w), tus: tuslar(w, hav, r) }));
  W.slice(3).sort((a, b) => harfler(a).length - harfler(b).length).slice(0, 2).forEach(w => Q.push({ t: "bas", w: buyuk(w) }));
  if (!W.length) for (const h of r.al(d.h, 4)) Q.push(yap(h));
  return Q;
}
/** Yazma tuşları: kelimenin harfleri + karıştırılabilecekler, alfabe sırasıyla (yerleri ipucu olmasın). */
export function tuslar(w, havuz, r) {
  const G = [...new Set(harfler(w))], hav = havuz.filter(h => !ISARET[h]), ek = r.al(hav.filter(h => !G.includes(h)), Math.max(4, 12 - G.length));
  return [...G, ...ek].sort((a, b) => a.localeCompare(b, "tr"));
}
/** Tekrar: vadesi gelenler, hiç yoksa en zayıflar. Zor olan duymaktır: hepsi dinletilir, birkaçı ayrıca gönderilir. */
export function tekrarKur(og, r, { gun = gunNo(), n = 12 } = {}) {
  const T = Object.entries(og).filter(([a]) => a.startsWith("m:") && KOD[a.slice(2)]).map(([a, k]) => [a.slice(2), k]), hav = T.map(x => x[0]);
  const v = T.filter(([, k]) => k.v <= gun).sort((a, b) => a[1].v - b[1].v || a[1].s - b[1].s);
  let L = (v.length ? v : [...T].sort((a, b) => a[1].s - b[1].s)).slice(0, n).map(x => x[0]);
  const Q = r.karistir(L).map(h => ({ t: "duy", h, x: siklar(h, hav, r) }));
  L.slice(0, 5).forEach((h, i) => Q.splice(Math.min(Q.length, 3 * i + 3), 0, { t: "bas", h }));
  const W = r.al(kelimeler(hav), v.length ? 2 : 4); W.forEach((w, i) => Q.push(i % 2 ? { t: "bas", w: buyuk(w) } : { t: "yaz", w: buyuk(w), tus: tuslar(w, hav, r) }));
  return Q;
}
/** Yazılan ile gönderilenin karşılaştırması: hangi harfler kaçmış */
export function kacan(istenen, yazilan) {
  const a = harfler(istenen), b = harfler(yazilan);
  const T = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));            // en uzun ortak sıra: atlanan harf sonrakileri kaydırmasın
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) T[i][j] = a[i] === b[j] ? 1 + T[i + 1][j + 1] : Math.max(T[i + 1][j], T[i][j + 1]);
  const o = []; let i = 0, j = 0;
  while (i < a.length) { if (j < b.length && a[i] === b[j]) { i++; j++; } else if (j < b.length && T[i][j + 1] > T[i + 1][j]) j++; else o.push(a[i++]); }
  return o;
}
