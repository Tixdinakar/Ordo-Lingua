// Uçtan uca deneme: uygulamayı gerçek tarayıcıda baştan sona kullanır.
//   PW=<playwright/index.js> CHROME=<chrome> node arac/dene.mjs [foto klasörü] [senaryo adı]
// Ders çözer (doğru ve yanlış), sınava girer, metin okur, tekrar yapar, geri tuşuna basar, interneti keser,
// iki cihazı (taklit gist ile) eşitler, bütün ekranları dört boyutta ve koyu temada ölçer. Sonda "sorun yok" yazmalı.
import http from "node:http";
import { readFileSync, existsSync, statSync, mkdirSync } from "node:fs";
import { join, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const pw = (await import(process.env.PW || "playwright")).default;

const KOK = join(dirname(fileURLToPath(import.meta.url)), ".."), FOTO = process.argv[2], TEK = process.argv[3];
if (FOTO) mkdirSync(FOTO, { recursive: true });
const TUR = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2", ".png": "image/png", ".webmanifest": "application/manifest+json" };
let swIstek = 0, yeniSurum = "";                                // true: sw.js başka sürüm gibi sunulur
const sunucu = http.createServer((q, y) => {
  let p = decodeURIComponent(new URL(q.url, "http://x").pathname); if (p.endsWith("/")) p += "index.html";
  const f = join(KOK, p);
  if (!f.startsWith(KOK) || !existsSync(f) || statSync(f).isDirectory()) { y.writeHead(404); return y.end(); }
  y.writeHead(200, { "content-type": TUR[extname(f)] || "application/octet-stream" });
  if (p === "/sw.js") swIstek++;
  y.end(yeniSurum && p === "/sw.js" ? readFileSync(f, "utf8").replace('SURUM = "', 'SURUM = "' + yeniSurum) : readFileSync(f));
});
await new Promise(r => sunucu.listen(0, "127.0.0.1", r));
const URL_ = `http://127.0.0.1:${sunucu.address().port}/`;
const tarayici = await pw.chromium.launch({ executablePath: process.env.CHROME || undefined });

const sorun = [];
let ad = "";
const bekle = (k, m) => { if (k) return true; sorun.push(`${ad}: ${m}`); console.log("  ✗", m); return false; };
async function cihaz({ en = 412, boy = 915, tema = "light", sw = false, ek = {} } = {}) {
  const c = await tarayici.newContext({ viewport: { width: en, height: boy }, deviceScaleFactor: 2, colorScheme: tema, hasTouch: en < 1000, isMobile: en < 1000, locale: "tr-TR", timezoneId: "Europe/Istanbul", serviceWorkers: sw ? "allow" : "block", ...ek });
  const p = await c.newPage();
  p.on("pageerror", e => bekle(false, "hata: " + e.message + " " + (e.stack || "").split("\n")[1]));
  p.on("console", m => { if (m.type() === "error" && !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(m.text())) bekle(false, "konsol: " + m.text()); });
  await p.addInitScript(() => { window.__titre = []; navigator.vibrate = d => { window.__titre.push(d); return true; }; });
  return { c, p, ac: async () => { await p.goto(URL_); await p.waitForSelector("#sekme button"); await p.waitForTimeout(250); } };
}
const foto = async (p, n) => { if (FOTO) await p.screenshot({ path: join(FOTO, n + ".png") }); };
const metin = p => p.evaluate(() => document.querySelector("#ekran").innerText);
const profil = p => p.evaluate(async () => { const d = await import("./js/depo.js"); return JSON.parse(JSON.stringify(d.P)); });
const gitEkran = (p, e, v) => p.evaluate(async ([e, v]) => { (await import("./js/yon.js")).git(e, v); }, [e, v]);
/** Yapılmış gibi göster: verilen dersler bitmiş, kelimeleri gunOnce gün önce öğrenilmiş. */
const doldur = (p, kac, gunOnce = 4) => p.evaluate(async ([kac, gunOnce]) => {
  const { G } = await import("./js/durum.js"), { D, P, CIHAZ, bugun, kaydet } = await import("./js/depo.js"), { isle } = await import("./js/cekirdek/tekrar.js"), { uniteYukle } = await import("./js/kurs.js");
  await Promise.all(G.K.acik.map(u => uniteYukle(G.K, u.no)));
  const L = G.K.acik.flatMap(u => [...(u.pk ? [] : [u.id + "-n"]), ...u.ders.map(d => d.id), ...[u.metin, u.hikaye, u.okuma].filter(Boolean).map(m => m.id), u.id + "-s"]).slice(0, kac), b = bugun();
  for (const id of L) { D().ders[id] = { n: 1, b: 90, at: Date.now() }; const d = G.K.d[id]; if (d) for (const a of [...d.yeni.map(x => "w:" + x), ...d.n.map(x => "g:" + x)]) if (!D().og[a]) D().og[a] = isle(null, b - gunOnce, 3); }
  for (const i of [1, 2, 3, 5]) (P.gun[b - i] ||= {})[CIHAZ] = { x: 25, s: 600, d: 20, y: 3, o: 2 };
  await kaydet(true); const Y = await import("./js/yon.js"); Y.git("ayarlar"); await new Promise(r => setTimeout(r, 60)); Y.geri(); await new Promise(r => setTimeout(r, 200));
}, [kac, gunOnce]);

/** Ekrandaki soruyu çözer. dogru=false ise bilerek yanlış cevaplar. Sonuç şeridi varsa altında "Devam"a basar. */
async function cevapla(p, s, dogru, sinav, sonra) {
  const bas = i => p.click(i);
  if (s.t === "tanit") { await bas("[data-is]"); return; }
  if (s.t === "sec") await bas(`.sik[data-i="${dogru ? s.d : (s.d + 1) % s.x.length}"]`);
  else if (s.t === "vurgu") await bas(`.hec button[data-i="${dogru ? s.d : (s.d + 1) % s.h.length}"]`);
  else if (s.t === "bul") await bas(`.bulc [data-b="${dogru ? s.i[0] : await p.evaluate(s => [...document.querySelectorAll(".bulc [data-b]")].map(b => +b.dataset.b).find(i => !s.i.includes(i)), s)}"]`);
  else if (s.t === "diz") {
    const hedef = await p.evaluate(s => { const c = DIL.G.K.c[s.c]; return s.yon === "yt" ? c.tr[0].replace(/[.,;:!?“”"]/g, "").split(/\s+/).filter(Boolean) : c.p.map(p => p[0]); }, s);
    const n = x => x.normalize("NFC").toLocaleLowerCase(s.yon === "yt" ? "tr" : "en"), kul = new Set(), L = dogru ? hedef : hedef.slice(0, -1);
    for (const h of L) { const i = s.tas.findIndex((x, i) => !kul.has(i) && n(x) === n(h)); if (i < 0) { bekle(false, `taşlarda "${h}" yok: ${s.tas}`); break; } kul.add(i); await bas(`.taslar .tk[data-i="${i}"]`); }
    if (!dogru) { const i = s.tas.findIndex((x, i) => !kul.has(i) && !hedef.some(h => n(h) === n(x))); await bas(`.taslar .tk[data-i="${i}"]`); }
  } else if (s.t === "yaz") {
    const c = s.cevap || await p.evaluate(s => DIL.G.K.c[s.c].y, s);
    await p.fill("#cevap", dogru ? c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase() : "xyz");
    if (!sinav) {                                     // klavyenin "bitti" tuşu yalnız cevabı denetler, sonuç şeridini atlamaz
      await p.press("#cevap", "Enter"); await p.waitForTimeout(80); bekle(await p.$(".dalt.iyi,.dalt.kotu"), "bitti tuşu cevabı göndermedi ya da şeridi atladı");
    }
  } else if (s.t === "cekim") {
    const D = await p.evaluate(async s => { const { bicim, duz } = await import("./js/cekirdek/alistirma.js"); return s.bos.map(e => duz(bicim(DIL.G.K, DIL.G.K.k[s.k], e))); }, s), kul = new Set();
    for (const [n, d] of (dogru ? D : [...D].reverse()).entries()) { const i = s.tas.findIndex((x, i) => !kul.has(i) && x === d); kul.add(i); await bas(`[data-e="${s.bos[n]}"]`); await bas(`.taslar .tk[data-i="${i}"]`); }
  }
  if (sinav || ["diz", "cekim"].includes(s.t)) await bas("[data-is]");
  if (sinav) return;
  await p.waitForSelector(".dalt.iyi,.dalt.kotu");
  const iyi = await p.$(".dalt.iyi") !== null;
  bekle(iyi === dogru || (s.t === "cekim" && !dogru), `${s.t}/${s.tur || s.yon || ""} ${dogru ? "doğru cevap yanlış sayıldı" : "yanlış cevap doğru sayıldı"}: ${JSON.stringify(s).slice(0, 200)}`);
  if (sonra) await sonra(s, iyi);
  await bas("[data-is]");
}
const tur = s => [s.t, s.tur, s.yon].filter(Boolean).join("-");
/** Açık oturumu sonuna kadar çözer. yanlis(i, s): bu soruya yanlış cevap ver. */
/** Okuyucuda metnin sonuna kadar gider ve ana düğmeye basar (soruya geç, sonraki bölüm, bitir). */
async function oku(p) { await p.waitForSelector("[data-dev]"); if (await p.isVisible("[data-hep]")) await p.click("[data-hep]"); await p.click("[data-dev]"); }
async function oturum(p, { yanlis = () => false, sinav = false, her, sonra } = {}) {
  await p.waitForSelector(".soru,.sonuc");
  const gorulen = [];
  for (let i = 0; i < 80; i++) {
    const s = await p.evaluate(() => document.querySelector(".sonuc") ? null : DIL.soru); if (!s) break;
    const y = s.t !== "tanit" && yanlis(gorulen.length, s); if (her) await her(s, gorulen.length); gorulen.push(tur(s));
    await cevapla(p, s, !y, sinav, sonra);
  }
  await p.waitForSelector(".sonuc", { timeout: 4000 }).catch(() => bekle(false, "oturum bitmedi"));
  return gorulen;
}

/** Taşan, kırpılan, küçük kalan bir şey var mı? */
async function olc(p, nerede) {
  const L = await p.evaluate(() => {
    const o = [], W = innerWidth, gorunur = e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width && r.height && c.visibility !== "hidden"; };
    if (document.documentElement.scrollWidth > W || document.querySelector("#ekran").scrollWidth > document.querySelector("#ekran").clientWidth + 1) o.push("yana kayıyor");
    for (const e of document.querySelectorAll("#uyg *,.pen *")) {
      if (e.closest("svg,.kay,.hap,.mozaik") || !gorunur(e)) continue;
      const r = e.getBoundingClientRect(), c = getComputedStyle(e), m = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
      if (r.right > W + 1 || r.left < -1) o.push(`ekran dışı: ${e.tagName}.${e.className} ${e.textContent.slice(0, 30)}`);
      if (m && parseFloat(c.fontSize) < 13) o.push(`küçük yazı ${c.fontSize}: ${e.textContent.slice(0, 30)}`);
      if (m && e.scrollWidth > e.clientWidth + 2 && c.overflowX === "hidden" && c.textOverflow !== "ellipsis") o.push(`kırpık: ${e.textContent.slice(0, 30)}`);
      if (/^(BUTTON|INPUT|SELECT|A)$/.test(e.tagName) && e.type !== "file" && !e.closest("label,p,.metin,.oc") && (r.height < 32 || r.width < 32)) o.push(`küçük düğme ${Math.round(r.width)}×${Math.round(r.height)}: ${e.outerHTML.slice(0, 60)}`);
    }
    return [...new Set(o)].slice(0, 6);
  });
  for (const x of L) bekle(false, `${nerede}: ${x}`);
}

const SENARYO = {
  async "kelime paketleri"() {
    const { c, p, ac } = await cihaz(); await ac();
    const n = await p.evaluate(() => DIL.G.K.acik.filter(u => u.no <= 5).reduce((a, u) => a + (u.pk ? 0 : 1) + u.ders.length + [u.metin, u.hikaye, u.okuma].filter(Boolean).length + 1, 0));
    await doldur(p, n); await p.waitForTimeout(150);
    let m = await metin(p); bekle(/Kelimeler: Evde/.test(m) && /10 yeni kelime/.test(m), "V'ten sonra paket gelmedi: " + m.slice(0, 200)); await olc(p, "paket yolda"); await foto(p, "p1-paket-yolda");
    // sonraya bırak: sıra ikinci pakete, onu da bırakınca VI. üniteye geçer; geri alınca döner
    await p.click("[data-birak]"); await p.waitForTimeout(150); bekle(/Kelimeler: Gece/.test((await metin(p)).slice(0, 200)), "bırakınca sıradaki pakete geçmedi");
    await p.click("[data-birak]"); await p.waitForTimeout(150); bekle(/İkinci çekim fiiller/.test((await metin(p)).slice(0, 200)), "bırakınca üniteye geçmedi"); await foto(p, "p2-birakildi");
    if (await p.$("[data-gecmis][aria-expanded=false]")) await p.click("[data-gecmis][aria-expanded=false]"); await p.waitForTimeout(100);
    await p.click('[data-kat="5.01"]'); await p.waitForTimeout(150); await foto(p, "p3-acik-paket"); await p.click('[data-birak="la05k1"]'); await p.waitForTimeout(150);
    bekle(/Mutfak ve sofra/.test((await metin(p)).slice(0, 200)), "geri alınca pakete dönmedi: " + (await metin(p)).slice(0, 160));
    await p.click("[data-basla]"); await p.waitForSelector(".soru"); bekle(!(await p.$("[data-not]")), "pakette not düğmesi var");
    await oturum(p, { yanlis: i => i === 6 }); await foto(p, "p4-ders-bitti"); await p.click("[data-son]"); await p.waitForSelector(".soru"); await oturum(p);
    await p.click("[data-son]"); await p.waitForSelector(".oc"); await olc(p, "paket hikâyesi"); await foto(p, "p5-hikaye"); await oku(p); await p.waitForSelector(".soru"); await oturum(p); await p.click("[data-son]"); await p.waitForSelector(".soru");
    await oturum(p, { sinav: true }); m = await metin(p); bekle(/Bu kelimeler sende/.test(m), "paket sınavı sonucu yok: " + m.slice(0, 120)); await foto(p, "p6-sinav"); await p.click("[data-yol]"); await p.waitForTimeout(900); await foto(p, "p7-yol");
    bekle((await profil(p)).dil.la.ders["la05k1-s"], "paket sınavı kaydedilmedi");
    await gitEkran(p, "ders", { tur: "ders", id: "la06-1", no: 6, tohum: "u" }); await p.waitForSelector(".soru");
    bekle(await p.evaluate(() => !JSON.stringify(DIL.soru).includes("culina")), "ünite dersinde paket kelimesi"); await c.close();
  },
  async "ilk ünite"() {
    const { c, p, ac } = await cihaz(); await ac();
    bekle((await metin(p)).includes("Harfler ve okunuş"), "yol açılmadı");
    await foto(p, "01-ilk-acilis");
    await p.click("[data-basla]"); await p.waitForSelector(".nots h1"); await foto(p, "02-not");
    await p.click("[data-son]"); await p.waitForSelector(".soru");
    await oturum(p, { her: (s, i) => i ? 0 : foto(p, "03-ilk-soru"), yanlis: i => i === 1 });
    bekle(/Ders bitti/.test(await metin(p)), "ders sonucu yok"); await foto(p, "04-sonuc");
    let P = await profil(p); bekle(P.dil.la.ders["la01-1"], "ders kaydedilmedi"); bekle(Object.keys(P.dil.la.og).length > 0, "öğe kaydı yok");
    await p.click("[data-yol]"); await p.waitForTimeout(80); await foto(p, "05-tas-oturuyor-1"); await p.waitForTimeout(200); await foto(p, "05-tas-oturuyor-2"); await p.waitForTimeout(700); await foto(p, "06-yol");
    for (const d of ["la01-2", "la01-3"]) { await p.click("[data-basla]"); await oturum(p); await p.click("[data-yol]"); await p.waitForTimeout(300); P = await profil(p); bekle(P.dil.la.ders[d], d + " kaydedilmedi"); }
    bekle(/sınavı/.test(await metin(p)), "sıra sınava gelmedi");
    await p.click("[data-basla]"); await oturum(p, { sinav: true, yanlis: i => i < 5, her: (s, i) => i ? 0 : foto(p, "07-sinav") });
    bekle(/Bu sefer olmadı/.test(await metin(p)), "kalması gereken sınav geçti"); await foto(p, "08-sinav-kaldi");
    await p.click("[data-yine]"); await p.waitForSelector(".soru"); await oturum(p, { sinav: true, yanlis: i => i === 2 });
    bekle(/Ar[īi]cia, 16\. mil/.test(await metin(p)), "sınav sonucu yok"); await foto(p, "09-sinav-gecti");
    await p.click("[data-yol]"); await p.waitForTimeout(1100); await foto(p, "10-yol-ii");
    bekle(/Şimdiki zaman|II\. /.test(await metin(p)), "ikinci ünite açılmadı");
    const x = Object.values((await profil(p)).gun).at(-1); bekle(Object.values(x)[0].x >= 50, "puan toplanmadı: " + JSON.stringify(x));
    await c.close();
  },
  async "bütün dersler"() {
    const { c, p, ac } = await cihaz(); await ac(); const T = {};
    const L = await p.evaluate(() => DIL.G.K.acik.flatMap(u => [...u.ders.map(d => [d.id, u.no, "ders"]), [u.id + "-s", u.no, "sinav"]]));
    for (const [id, no, t] of L) {
      ad = "bütün dersler " + id; await gitEkran(p, "ders", { tur: t, id, no, tohum: id });
      for (const x of await oturum(p, { sinav: t === "sinav", yanlis: t === "ders" ? i => i % 7 === 3 : undefined })) T[x] = (T[x] || 0) + 1;
      bekle(t !== "sinav" || /\. mil|Bu kelimeler sende/.test(await metin(p)), "hatasız sınav geçilmedi");
      await p.click("[data-yol]"); await p.waitForTimeout(60);
    }
    console.log("  soru türleri:", JSON.stringify(T)); bekle(/Hazır üniteler bitti/.test(await metin(p)), "kurs bitti ekranı yok"); await foto(p, "11-hazir-uniteler-bitti");
    await c.close();
  },
  async "yanlışlar ve şerit"() {
    const { c, p, ac } = await cihaz(); await ac(); await doldur(p, 25);
    await gitEkran(p, "ders", { tur: "ders", id: "la05-3", no: 5, tohum: "y" });
    const gor = {}; let say = 0, sayilan = false;
    const L = await oturum(p, { yanlis: (i, s) => { const t = tur(s); return (gor[t] = (gor[t] || 0) + 1) === 1; }, sonra: async (s, iyi) => {
      if (!iyi) { await p.waitForTimeout(230); await foto(p, "20-yanlis-" + tur(s)); await olc(p, "şerit " + tur(s)); }
      const b = await p.$("[data-say]"); bekle(!b || s.yon === "yt", "Latince yazılan cevapta “Benimki de doğru” çıktı");      // dili bilmeyen bunu bilemez
      if (b && !sayilan) { await b.click(); sayilan = true; bekle(/Doğru sayıldı/.test(await metin(p)), "benimki de doğru çalışmadı"); }
      if (!say++) { await p.click("[data-bildir]"); await p.waitForSelector(".ortu.ac"); await foto(p, "21-hata-bildir"); bekle(!/Latince cümlede/.test(await p.innerText(".ortu")), "kullanıcıya Latince hatası soruluyor"); await p.click("[data-n='2']"); await p.waitForTimeout(350); }
    } });
    bekle(L.length > 18, "yanlışlar yeniden sorulmadı: " + L.length); bekle(/Bir daha bak/.test(await metin(p)), "yanlış listesi yok");
    await p.waitForTimeout(200); await foto(p, "22-yanlisli-sonuc"); await olc(p, "yanlışlı sonuç");
    const P = await profil(p); bekle(Object.values(P.rap).length === 2, "bildirimler kaydolmadı: " + Object.values(P.rap).length); await c.close();
  },
  async "okuma"() {
    const { c, p, ac } = await cihaz(); await ac(); await doldur(p, 26);
    await p.click("[data-s=okuma]"); await p.waitForTimeout(80); await foto(p, "30-okuma"); await p.click("[data-m]"); await p.waitForSelector(".oc");
    bekle(await p.locator(".oc:visible").count() === 1, "metin tek cümleyle başlamadı"); await p.click(".oc.sim [data-p] >> nth=2"); await p.waitForTimeout(80); await foto(p, "31-metin-kelime"); bekle(/silva|orman/.test(await p.innerText(".kkart")), "kelime karşılığı çıkmadı"); bekle(!/:/.test(await p.innerText(".kkart")), "karşılık temiz değil: " + await p.innerText(".kkart"));
    await olc(p, "metin"); await p.click("[data-k]"); await p.waitForSelector(".ortu.ac .kel"); await p.waitForTimeout(250); await p.goBack(); await p.waitForTimeout(300); bekle(!(await p.$(".ortu")), "geri tuşu pencereyi kapatmadı"); bekle(await p.$(".okk"), "geri tuşu metinden de çıkardı");
    await p.click("[data-tr]"); bekle(await p.isVisible(".oc.sim .tr"), "Türkçesi açılmadı"); await foto(p, "32-metin-turkce"); await p.click("[data-dev]"); bekle(await p.locator(".oc:visible").count() === 2 && await p.getAttribute(".oc.sim", "data-i") === "1", "Devam ikinci cümleyi açmadı"); await oku(p); await oturum(p, { yanlis: i => i === 0 });
    const m = await metin(p); bekle(/Okuma bitti/.test(m) && /Aeneis/.test(m), "okuma sonucu yok: " + m.slice(0, 80)); await foto(p, "33-okuma-sonuc");
    await p.click("[data-yol]"); await p.waitForTimeout(150); bekle(/Okudukların/.test(await metin(p)) && await p.$(".miz .mad.tam"), "okuma listesine dönmedi"); await c.close();
  },
  async "hikâye"() {
    const { c, p, ac } = await cihaz(); await ac(); await gitEkran(p, "metin", { id: "la05-h", no: 5 }); await p.waitForSelector(".oc");
    bekle(!(await p.$(".oc [data-p]")) && !(await p.$("[data-tr]")) && !(await p.$(".oc .tr")), "yardımsız hikâyede açıklama açık"); bekle(/Bu metni kendin oku/.test(await metin(p)), "açıklama yok"); await foto(p, "34-hikaye-kapali"); await olc(p, "hikâye kapalı");
    await oku(p); await p.waitForSelector(".soru"); await foto(p, "35-hikaye-soru"); await olc(p, "hikâye sorusu"); await p.click("[data-met]"); await p.waitForSelector(".ortu.ac .okp"); await p.waitForTimeout(250); await foto(p, "36-metne-bak"); bekle(!/Kadınlar/.test(await p.innerText(".ortu .okp")), "metne bakınca çeviri görünüyor"); await p.goBack(); await p.waitForTimeout(300);
    await oturum(p, { yanlis: i => i === 0 }); let m = await metin(p); bekle(/yardımsız okudun/.test(m) && /75/.test(m), "ilk okuyuş sonucu yok: " + m.slice(0, 200)); await foto(p, "37-hikaye-sonuc"); await olc(p, "hikâye sonuç");
    let k = (await profil(p)).dil.la.ders["la05-h"]; bekle(k.i === 75 && k.ia, "ilk okuyuş kaydı: " + JSON.stringify(k));
    await p.click("[data-aciklama]"); await p.waitForSelector(".oc [data-p]"); await p.click(".oc [data-p] >> nth=0"); await p.waitForTimeout(80); bekle(await p.$(".kkart .g"), "açılan hikâyede karşılık yok"); await oku(p); await oturum(p);
    k = (await profil(p)).dil.la.ders["la05-h"]; bekle(k.i === 75 && k.n === 2 && k.b === 100, "ikinci çözüş ilk okuyuşu değiştirdi: " + JSON.stringify(k));
    await gitEkran(p, "metin", { id: "la06-h", no: 6 }); await p.waitForSelector(".oc"); await p.click("[data-ac]"); await p.waitForSelector(".oc [data-p]"); await oku(p); await oturum(p); bekle(!(await profil(p)).dil.la.ders["la06-h"].ia, "açıklamalı okuma ölçüye girdi");
    await gitEkran(p, "metin", { id: "la10-o", no: 10 }); await p.waitForSelector(".oc"); await foto(p, "38-okuma-sinavi"); await oku(p); await oturum(p, { yanlis: i => i < 2 }); bekle(/Okuma sınavı bitti/.test(await metin(p)), "okuma sınavı sonucu yok"); await p.click("[data-yol]"); await p.waitForTimeout(100);
    await p.click("#sekme [data-s=ben]").catch(() => gitEkran(p, "ben")); await p.waitForTimeout(150); m = await metin(p); bekle(/Okuduğunu anlama/.test(m) && /üçüncü metinden sonra/.test(m) && /%\d+/.test(m), "ilerlemede okuma başarısı yok: " + m.slice(0, 600)); await foto(p, "39-okuma-basarisi"); await olc(p, "okuma başarısı");
    await p.click("[data-m]"); await p.waitForSelector(".oc"); await c.close();
  },
  async "çözümleme"() {
    for (const [en, boy, tema] of [[360, 740, "light"], [800, 1280, "dark"]]) {
      const { c, p, ac } = await cihaz({ en, boy, tema }); await ac(); await doldur(p, 200); const e = `c-${en}-`;
      const S = await p.evaluate(async () => { const A = await import("./js/cekirdek/alistirma.js"), K = DIL.G.K, L = Object.values(K.c).filter(c => c.u >= 10).flatMap(c => A.cozumle(K, c)); return ["ozne", "nesne", "sifat", "zamir", "anafiil"].map(t => L.filter(s => s.tur === t).at(-1)); });
      await gitEkran(p, "ders", { tur: "serbest", sorular: S }); await oturum(p, { yanlis: i => i === 3, sonra: async (s, iyi) => { await p.waitForTimeout(200); await foto(p, e + s.tur); await olc(p, "çözümleme " + s.tur); } });
      await foto(p, e + "sonuc"); await olc(p, "çözümleme sonuç"); await c.close();
    }
  },
  async "edilgen"() {
    for (const [en, boy, tema] of [[360, 740, "light"], [800, 1280, "dark"]]) {
      const { c, p, ac } = await cihaz({ en, boy, tema }); await ac(); await doldur(p, 400); const e = `e-${en}-`;
      const S = await p.evaluate(async () => {
        const A = await import("./js/cekirdek/alistirma.js"), { rasgele } = await import("./js/cekirdek/rasgele.js"), K = DIL.G.K, r = rasgele("e"), k = K.k.amo, C = Object.values(K.c).find(c => c.y.startsWith("Hostēs ā cōpiīs"));
        const n = K.n["e1-praes"], hazir = Object.values(K.d).flatMap(d => d.soru || []).find(x => x.n === "e-ab");
        return [A.cekim(K, n, k, r), A.bicimSec(K, n, k, "epraes.2s", "yt", r), A.bicimYaz(K, n, k, "epraes.3p"), A.bosluk(K, C, r, ["e3-impf"]), A.hazirSoru(hazir, r), A.cumleDiz(K, C, "yt", r, Object.values(K.c)),
          ...(K.n["ep-perf"] ? [A.cekim(K, K.n["ep-perf"], K.k.capio, r), A.bicimYaz(K, K.n["ep-perf"], K.k.capio, "eperf.3s"), A.bosluk(K, Object.values(K.c).find(c => c.y.startsWith("Portae frāctae")), r, ["ep-perf"])] : [])];
      });
      let j = 0; await gitEkran(p, "ders", { tur: "serbest", sorular: S }); await oturum(p, { yanlis: i => i === 3, sonra: async s => { await p.waitForTimeout(200); await foto(p, `${e}${++j}-${s.t}`); await olc(p, "edilgen " + s.t); } });
      await p.evaluate(async () => (await import("./js/ekran/sozluk.js")).kelimeAc("capio")); await p.waitForSelector(".ortu.ac"); await p.waitForTimeout(260); bekle(/edilgen perfectum/.test(await p.innerText(".ortu")), "capiō kartında edilgen perfectum yok"); await foto(p, e + "kart"); await olc(p, "capiō kartı"); await p.goBack(); await p.waitForTimeout(280);
      await gitEkran(p, "not", { no: 15 }); await p.waitForTimeout(200); await olc(p, "not 15"); if (FOTO) await p.screenshot({ path: join(FOTO, e + "not.png"), fullPage: true }); await c.close();
    }
  },
  async "durum dökümü"() {
    const { c, p, ac } = await cihaz({ en: 360, boy: 740, ek: { permissions: ["clipboard-read", "clipboard-write"] } }); await ac();
    const al = async () => { await gitEkran(p, "ayarlar"); await p.waitForSelector("[data-durum]"); await p.click("[data-durum]"); await p.waitForTimeout(150); bekle(/Kopyalandı/.test(await p.innerText("#bildirim")), "kopyalandı demedi"); const m = await p.evaluate(() => navigator.clipboard.readText()); await p.goBack(); await p.waitForTimeout(150); return m; };
    bekle(/Sırada: I\. ünite/.test(await al()), "boş hesabın dökümü");
    await doldur(p, 40); await gitEkran(p, "ders", { tur: "sinav", id: "la05-s", no: 5 }); await oturum(p, { sinav: true, yanlis: i => i % 2 === 0 });
    await p.waitForSelector(".yorum"); await p.click('[data-z="Kolay"]'); await p.click('[data-z="Zor"]'); await foto(p, "60-yorum"); await olc(p, "sınav yorumu"); await p.click("[data-yol]"); await p.waitForTimeout(200);
    const m = await al(); bekle(/En çok zorlandığım/.test(m) && /Yorum · la · V\. ünite, Ünite sınavı · sonuç %\d+ · Zor/.test(m) && !/· Kolay/.test(m) && !/undefined|NaN/.test(m), "döküm: " + m); if (FOTO) console.log(m);
    await gitEkran(p, "ayarlar"); await p.waitForTimeout(150); await p.evaluate(() => document.querySelector("[data-durum]").scrollIntoView({ block: "center" })); await p.waitForTimeout(100); await foto(p, "61-durum"); await olc(p, "ayarlar durum"); await c.close();
  },
  async "ilgi cümlesi"() {
    for (const [en, boy, tema] of [[360, 740, "light"], [800, 1280, "dark"]]) {
      const { c, p, ac } = await cihaz({ en, boy, tema }); await ac(); await doldur(p, 400); const e = `q-${en}-`;
      const S = await p.evaluate(async () => {
        const A = await import("./js/cekirdek/alistirma.js"), { rasgele } = await import("./js/cekirdek/rasgele.js"), K = DIL.G.K, r = rasgele("q"), C = y => Object.values(K.c).find(c => c.y.startsWith(y)), a = C("Puella, quam amō"), b = C("Amīcus, cum quō"), z = C("Eōs, quī fugiunt");
        return [A.cumleDiz(K, a, "yt", r, Object.values(K.c)), A.cumleDiz(K, a, "ty", r, Object.values(K.c)), A.bosluk(K, a, r, ["z-qui-acc"]), A.bosluk(K, b, r, ["z-qui-obl"]), A.cozumle(K, a).find(s => s.tur === "zamir"), A.cozumle(K, a).find(s => s.tur === "nesne"), A.sifatTablo(K, K.n["z-qui-obl"], K.k.qui, r), A.cumleYaz(K, z, "ty")];
      });
      let j = 0; await gitEkran(p, "ders", { tur: "serbest", sorular: S }); await oturum(p, { yanlis: i => i === 2, sonra: async s => { await p.waitForTimeout(200); await foto(p, `${e}${++j}-${s.t}`); await olc(p, "ilgi " + s.t); if (j === 3) bekle(/Cinsi ve sayısı .* hâli kendi cümlesinden: amō fiilinin nesnesi/.test((await p.innerText(".dalt")).replace(/\s+/g, " ")), "quam açıklaması: " + await p.innerText(".dalt")); } });
      // “koşan” geçmiş de olabilir; quōcum bitişik de yazılır
      for (const [y, yaz] of [["Puer, quī currit", "puer qui cucurrit filius meus est"], ["Amīcus, cum quō", "amicus quocum ambulo medicus est"]]) {
        const id = await p.evaluate(y => Object.values(DIL.G.K.c).find(c => c.y.startsWith(y)).id, y);
        await gitEkran(p, "ders", { tur: "serbest", id: null, no: 19, sorular: [{ t: "yaz", tur: "cumle", yon: "ty", c: id, og: [] }] }); await p.waitForSelector("#cevap"); await p.fill("#cevap", yaz); await p.click("[data-is]"); await p.waitForSelector(".dalt.iyi,.dalt.kotu"); bekle(await p.$(".dalt.iyi"), yaz + " doğru sayılmadı"); await p.waitForTimeout(200); await foto(p, e + yaz.split(" ")[1]); await p.goBack(); await p.waitForTimeout(150);
      }
      await p.evaluate(async () => (await import("./js/ekran/sozluk.js")).kelimeAc("qui")); await p.waitForSelector(".ortu.ac"); await p.waitForTimeout(260); bekle(/quibus/.test(await p.innerText(".ortu")), "quī kartında tablo yok"); await foto(p, e + "kart"); await olc(p, "quī kartı"); await p.goBack(); await p.waitForTimeout(280);
      await gitEkran(p, "not", { no: 19 }); await p.waitForTimeout(200); await olc(p, "not 19"); if (FOTO) { await p.setViewportSize({ width: en, height: 3000 }); await p.waitForTimeout(200); await foto(p, e + "not"); } await c.close();
    }
  },
  async "ilk açılış ve dakika"() {
    const { c, p, ac } = await cihaz(); await ac();
    const ileriAl = sn => p.evaluate(sn => { const n = Date.now.bind(Date); Date.now = () => n() + sn * 1000; }, sn);
    await p.click('#sekme [data-s="ben"]'); await p.waitForTimeout(120); await foto(p, "45-ilerleme-bos"); bekle(/Camilla|Cassandra/.test(await metin(p)), "ilk hikâyenin yeri yazmıyor"); await olc(p, "boş ilerleme");
    await p.click('#sekme [data-s="okuma"]'); await p.waitForTimeout(120); await foto(p, "46-okuma-bos"); const o = await metin(p); bekle(/\d+ kelime/.test(o) && /Sonra gelecekler/.test(o), "metnin uzunluğu ve konusu yok"); await olc(p, "okuma listesi");
    await p.click('#sekme [data-s="tekrar"]'); await p.waitForTimeout(120); await foto(p, "47-tekrar-bos"); bekle(/Bugün tekrarın yok/.test(await metin(p)), "boş tekrar ne olduğunu söylemiyor"); await olc(p, "boş tekrar");
    await p.click("[data-yol]"); await p.waitForSelector(".nots"); await p.waitForTimeout(150);
    await ileriAl(80); await p.mouse.wheel(0, 200); await p.waitForTimeout(100); await ileriAl(3600); await p.mouse.wheel(0, 200); await p.waitForTimeout(100);   // 80 sn okudu, sonra bir saat dokunmadı: 90'ı sayılır
    await p.goBack(); await p.waitForTimeout(250);
    const s = Object.values(Object.values((await profil(p)).gun)[0])[0]; bekle(s.s >= 165 && s.s <= 185 && !s.x, "notta geçen süre: " + JSON.stringify(s));
    await p.click('#sekme [data-s="yol"]'); await p.waitForTimeout(120); bekle(/2 dk/.test(await p.innerText(".bas .ust")), "dakika yolun başında yok");
    await gitEkran(p, "ayarlar"); await p.waitForTimeout(100); await p.click('[data-h="10"]'); await p.goBack(); await p.click('#sekme [data-s="ben"]'); await p.waitForTimeout(120); bekle(/Bugün 2 dakika, hedefin 10/.test(await metin(p)), "hedef dakikası değişmedi");
    await doldur(p, 60, 0); await p.click('#sekme [data-s="ben"]'); await p.waitForTimeout(200); await foto(p, "48-ilerleme"); bekle(/günlük seri/.test(await metin(p)), "seri görünmüyor");
    await p.click('#sekme [data-s="tekrar"]'); await p.waitForTimeout(150); await foto(p, "49-tekrar-yok"); bekle(await p.$("[data-yol]") && await p.$(".cub"), "tekrar yokken sıradaki ders ve günler yok");
    await p.click('#sekme [data-s="sozluk"]'); await p.click('[data-w="canto"]'); await p.waitForTimeout(350); await foto(p, "50-kelime"); bekle(/Hafızanda (taze|oturuyor)/.test(await p.innerText(".pen")), "kelime kartında güç yazmıyor");
    await c.close();
  },
  async "tekrar"() {
    const { c, p, ac } = await cihaz(); await ac(); await doldur(p, 25, 6);
    const n = await p.evaluate(async () => (await import("./js/depo.js")).vadesiGelen()); bekle(n > 20, "vadesi gelen yok: " + n);
    await p.click("[data-s=tekrar]"); await p.waitForTimeout(80); await foto(p, "40-tekrar"); await p.click("[data-bas]"); const L = await oturum(p, { yanlis: i => i % 5 === 4 });
    bekle(L.length >= 15, "tekrar kısa: " + L.length); const n2 = await p.evaluate(async () => (await import("./js/depo.js")).vadesiGelen()); bekle(n2 < n - 10, `tekrar listesi azalmadı: ${n} → ${n2}`);
    await foto(p, "41-tekrar-sonuc"); await p.click("[data-yol]"); await p.waitForTimeout(150); bekle(await p.$("[data-bas]"), "tekrar ekranına dönmedi");
    for (const s of ["zayif", "cekim", "kelime"]) { await p.click(`.liste [data-s=${s}]`); const L = await oturum(p); bekle(L.length >= (s === "zayif" ? 1 : 3), `serbest ${s} kısa: ${L.length}`); await p.click("[data-yol]"); await p.waitForTimeout(120); }
    await c.close();
  },
  async "geri tuşu"() {
    const { c, p, ac } = await cihaz(); await ac(); await doldur(p, 7); const ekran = () => p.evaluate(async () => (await import("./js/yon.js")).simdi().ekran), geri = async () => { await p.goBack(); await p.waitForTimeout(320); };
    await p.click("#sekme [data-s=sozluk]"); await p.click("#sekme [data-s=ben]"); bekle(await ekran() === "ben", "sekme"); await geri(); bekle(await ekran() === "yol", "sekmeden geri Yol'a dönmedi: " + await ekran());
    await p.click("#sekme [data-s=ben]"); await p.click("[data-ayar]"); await p.waitForTimeout(60); await geri(); bekle(await ekran() === "ben", "ayarlardan geri"); await geri(); bekle(await ekran() === "yol", "ilerlemeden geri");
    await p.click("[data-basla]"); await p.waitForSelector(".soru");
    if (await ekran() === "not") await geri();
    await geri(); bekle(await ekran() === "yol" && !/soru kaldı/.test(await metin(p)), "cevap vermeden geri: " + await ekran());
    await p.click("[data-basla]"); await p.waitForSelector(".soru"); let s = await p.evaluate(() => DIL.soru);
    while (s.t === "tanit") { await p.click("[data-is]"); s = await p.evaluate(() => DIL.soru); }
    // yarım ders: geri tuşu onaysız çıkar, ders kaldığı yerden sürer, uygulama kapansa da
    const kalan = async () => +((await p.innerText("[data-basla]")).match(/(\d+) soru kaldı/) || [])[1], coz1 = async d => { let s = await p.evaluate(() => DIL.soru); while (s.t === "tanit") { await p.click("[data-is]"); s = await p.evaluate(() => DIL.soru); } await cevapla(p, s, d); };
    await cevapla(p, s, true); await geri(); bekle(await ekran() === "yol", "yarım dersten geri: " + await ekran()); const k1 = await kalan(); bekle(k1 > 5, "yolda devam düğmesi yok: " + k1); await foto(p, "50-yarim-ders");
    await p.click("[data-basla]"); await p.waitForSelector(".kald"); await foto(p, "51-kaldigin-yer"); await olc(p, "kaldığın yer"); await coz1(true); await coz1(false); await p.waitForTimeout(60); await p.reload(); await p.waitForSelector("[data-basla]");
    bekle(await kalan() === k1 - 1, `kapanınca kaldığı yer kayboldu: ${k1} → ${await kalan()}`);
    await p.click("[data-basla]"); await p.waitForSelector(".kald"); const L = await oturum(p); bekle(L.length > 5 && /Ders bitti/.test(await metin(p)), "yarım ders bitmedi");
    const g = await p.evaluate(async () => { const { gunToplam } = await import("./js/cekirdek/puan.js"), d = await import("./js/depo.js"); return { ...gunToplam(d.P, d.bugun()), yarim: d.YARIM }; }), [, sonuc] = (await metin(p)).match(/\/(\d+)\s/) || []; bekle(g.d + g.y === +sonuc, `günlük sayı ${g.d}+${g.y}, derste ${sonuc} soru`); bekle(g.yarim === null, "biten ders yarım duruyor");
    await p.click("[data-yol]"); await p.waitForTimeout(150); await p.click("[data-basla]"); await p.waitForSelector(".soru"); await coz1(true); await p.click("[data-kapat]"); await p.waitForTimeout(320); await p.click("[data-basla]"); await p.click(".kald button"); await p.waitForTimeout(100); bekle(!(await p.$(".kald")) && await p.evaluate(() => parseFloat(document.querySelector(".ilerleme i").style.width)) === 0, "baştan başla"); await p.click("[data-kapat]"); await p.waitForTimeout(320);
    bekle(await ekran() === "yol", "çık: " + await ekran());
    const u = await p.evaluate(() => history.state && history.state.d); bekle(u === 0, "geçmiş derinliği 0 değil: " + u);
    await p.click("#sekme [data-s=sozluk]"); await p.click("[data-w]"); await p.waitForSelector(".ortu.ac"); await p.waitForTimeout(260); await p.mouse.click(200, 20); await p.waitForTimeout(320); bekle(!(await p.$(".ortu")), "dışına dokununca kapanmadı"); bekle(await ekran() === "sozluk", "sözlükte kalmadı");
    await c.close();
  },
  async "çevrimdışı"() {
    const { c, p, ac } = await cihaz({ sw: true }); await ac(); await p.waitForTimeout(2500);      // yalnız bir kez açıldı, sonra internet gitti
    await c.setOffline(true); await p.reload(); await p.waitForSelector("#sekme button", { timeout: 5000 }).catch(() => bekle(false, "internetsiz açılmadı"));
    await gitEkran(p, "ders", { tur: "ders", id: "la04-1", no: 4 }); await oturum(p); bekle(/Ders bitti/.test(await metin(p)), "internetsiz ders çözülmedi");
    await p.reload(); await p.waitForSelector("#sekme button"); bekle((await profil(p)).dil.la.ders["la04-1"], "internetsiz ilerleme kaydolmadı");
    const q = await c.newPage(); await q.goto(URL_); await q.waitForSelector("#sekme button"); await q.evaluate(async () => (await import("./js/depo.js")).dersBitti("la04-2", 100)); await q.waitForTimeout(100);      // iki sekme
    await p.evaluate(async () => (await import("./js/depo.js")).dersBitti("la04-3", 100)); await p.waitForTimeout(150); const iki = (await profil(p)).dil.la.ders; bekle(iki["la04-2"] && iki["la04-3"], "iki sekme birbirini ezdi: " + Object.keys(iki)); await q.close();
    await c.setOffline(false); await p.click("#sekme [data-s=tekrar]"); yeniSurum = "x"; await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); }); await p.waitForTimeout(1500); yeniSurum = "";
    bekle(/Yeni sürüm hazır/.test(await p.innerText("#bildirim")), "yeni sürüm haberi çıkmadı"); await p.click("#bildirim button"); await p.waitForSelector("#sekme button"); await p.waitForTimeout(300);
    const k = await p.evaluate(() => caches.keys()); bekle(k.filter(x => x.startsWith("dil-kabuk")).length === 1 && k.some(x => x.startsWith("dil-kabuk-x")), "eski kabuk silinmedi: " + k); bekle(k.every(x => x.startsWith("dil-")), "yabancı önbellek adı: " + k); await c.close();
  },
  async "güncelleme"() {
    // arkada açık kalan uygulamaya dönünce yeni sürüm kendiliğinden gelmeli; ders ortasında gelmemeli
    const { c, p, ac } = await cihaz({ sw: true }); await ac(); await p.waitForTimeout(2500); await p.reload(); await p.waitForSelector("#sekme button"); await p.waitForTimeout(300);
    const git = async g => { await p.evaluate(g => { Object.defineProperty(document, "hidden", { configurable: true, get: () => g }); document.dispatchEvent(new Event("visibilitychange")); }, g); }, sur = () => p.evaluate(async () => (await caches.keys()).filter(k => k.startsWith("dil-kabuk")).join()), ileri = dk => p.evaluate(dk => { const t = Date.now; Date.now = () => t() + dk * 6e4; }, dk), isle = () => p.evaluate(() => { window.__eski = 1; }), eski = () => p.evaluate(() => window.__eski === 1);
    await p.waitForTimeout(4000); await p.click("#sekme [data-s=sozluk]"); await isle(); let n = swIstek; await git(true); await git(false); await p.waitForTimeout(600); bekle(swIstek === n, "bir dakika geçmeden yeniden soruldu");
    await ileri(5); yeniSurum = "a"; await git(true); await git(false); await p.waitForTimeout(3500); bekle(swIstek > n, "dönünce sorulmadı"); bekle(!(await eski()) && /dil-kabuk-a/.test(await sur()), "dokunulmamış ekran kendisi yenilenmedi: " + await sur()); await p.waitForSelector("#sekme button");
    // ders açıkken: karışmaz, sekmeye dönünce düğme çıkar ve kaybolmaz
    await p.waitForTimeout(3000); await isle(); await gitEkran(p, "ders", { tur: "ders", id: "la04-1", no: 4 }); await p.waitForSelector(".soru"); await ileri(5); yeniSurum = "b"; await git(true); await git(false); await p.waitForTimeout(3500); bekle(await eski() && /dil-kabuk-b/.test(await sur()), "ders açıkken yenilendi"); bekle(!(await p.$("#bildirim.ac")), "derste haber çıktı");
    await p.mouse.click(5, 400); await p.goBack(); await p.waitForTimeout(9500); bekle(await p.$("#bildirim.ac button"), "Yenile düğmesi kayboldu"); await foto(p, "99-guncelle"); await p.click("#bildirim button"); await p.waitForSelector("#sekme button"); await p.waitForTimeout(300); bekle(!(await eski()) && /güncellendi/.test(await p.innerText("#bildirim")), "yenilenmedi");
    // Ayarlar'daki düğme
    await p.waitForTimeout(3000); await p.click("#sekme [data-s=ben]"); await gitEkran(p, "ayarlar"); await p.click("[data-guncel]"); await p.waitForTimeout(700); bekle(/Son sürümü/.test(await p.innerText("#bildirim")), "son sürüm denmedi: " + await p.innerText("#bildirim")); await isle(); await p.locator("[data-guncel]").scrollIntoViewIfNeeded(); await foto(p, "99-ayar"); yeniSurum = "c"; await p.click("[data-guncel]"); await p.waitForTimeout(4000); bekle(!(await eski()) && /dil-kabuk-c/.test(await sur()), "düğmeyle gelmedi"); yeniSurum = ""; await c.close();
  },
  async "senkron"() {
    const gist = { id: "g1", description: "Dil senkron", files: {} }; let istek = 0, var_ = false;
    const taklit = async c => c.route("https://api.github.com/**", async r => {
      istek++; const q = r.request(), u = new URL(q.url()), bas = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
      if (q.method() === "OPTIONS") return r.fulfill({ status: 204, headers: bas });
      if (q.headers().authorization !== "Bearer deneme") return r.fulfill({ status: 401, headers: bas, json: { message: "Bad credentials" } });
      if (u.pathname === "/gists" && q.method() === "GET") return r.fulfill({ headers: bas, json: var_ ? [{ id: gist.id, description: gist.description }] : [] });
      if (q.method() === "POST") { var_ = true; Object.assign(gist.files, q.postDataJSON().files); return r.fulfill({ headers: bas, json: gist }); }
      if (q.method() === "PATCH") for (const [a, f] of Object.entries(q.postDataJSON().files)) gist.files[a] = { content: f.content, truncated: false };
      return r.fulfill({ headers: bas, json: gist });
    });
    const kur = async (X, tok) => { await gitEkran(X.p, "ayarlar"); await X.p.waitForSelector("#sy-ad"); await X.p.fill("#sy-ad", "Deneme"); await X.p.fill("#sy-tok", tok); await X.p.click("form .d.ana"); await X.p.waitForTimeout(500); };
    const A = await cihaz(), B = await cihaz({ en: 800, boy: 1280 }); await taklit(A.c); await taklit(B.c); await A.ac(); await B.ac();
    await kur(A, "yanlis"); bekle(/geçersiz/.test(await A.p.innerText("#bildirim")), "yanlış anahtar uyarısı yok"); await A.p.goBack(); await A.p.waitForTimeout(100);
    await gitEkran(A.p, "ders", { tur: "ders", id: "la01-1", no: 1 }); await oturum(A.p); await A.p.click("[data-yol]"); await A.p.waitForTimeout(100);
    await gitEkran(B.p, "ders", { tur: "ders", id: "la02-1", no: 2 }); await oturum(B.p); await B.p.click("[data-yol]"); await B.p.waitForTimeout(100);
    await kur(A, "deneme"); await foto(A.p, "60-senkron"); await kur(B, "deneme"); await A.p.click("[data-e]"); await A.p.waitForTimeout(500);
    const a = await profil(A.p), b = await profil(B.p), s = x => JSON.stringify(x, (k, v) => v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v);
    bekle(a.dil.la.ders["la01-1"] && a.dil.la.ders["la02-1"], "iki cihazın dersleri birleşmedi"); bekle(s(a.dil.la.ders) === s(b.dil.la.ders), "dersler farklı"); bekle(s(Object.keys(a.dil.la.og).sort()) === s(Object.keys(b.dil.la.og).sort()), "öğeler farklı"); bekle(Object.keys(Object.values(a.gun)[0]).length === 2, "gün iki cihazı göstermiyor");
    bekle(!JSON.stringify(gist).includes('"deneme"') && !JSON.stringify(gist).includes("Bearer"), "anahtar gist'e sızdı"); const i0 = istek; await A.p.click("[data-e]"); await A.p.waitForTimeout(400); bekle(istek - i0 <= 2, "değişiklik yokken yazıyor: " + (istek - i0));
    await A.c.close(); await B.c.close();
  },
  async "claude.ai"() {
    // sayfa claude.ai'de: kayıt kişinin kendi alanında (db), ses ve indirme claude'dan. İki cihaz aynı kaydı paylaşır.
    const db = new Map(); let yazma = 0;
    const kur = async X => {
      await X.c.exposeFunction("__db", (is, yol, v) => { if (is === "oku") return [...db].filter(([k]) => k.startsWith(yol + "/")).map(([k, v]) => [k.slice(yol.length + 1), v]); yazma++; db.set(yol, v); });
      await X.c.addInitScript(() => {
        const don = o => { if (o && typeof o === "object") { Object.values(o).forEach(don); Object.freeze(o); } return o; }; window.__ses = []; window.__dosya = [];
        const Y = { db: { collection: y => { if (y.split("/").length % 2 === 0) throw new Error("yol belge"); return { get: async () => ({ metadata: { fromCache: !navigator.onLine }, docs: (await window.__db("oku", y)).map(([id, v]) => ({ id, exists: true, data: () => don(v) })) }), doc: id => ({ set: v => window.__db("yaz", y + "/" + id, JSON.parse(JSON.stringify(v))) }) }; } },
          user: { id: async () => "u1" }, tts: { speak: async (m, o) => { window.__ses.push([m, o]); }, stop() {} }, downloads: { save: async o => { window.__dosya.push(o); } } };
        window.claude = Object.freeze({ use: async ad => Y[ad] || null, hot: { snapshot: f => { window.__anlik = f; }, ready: f => { const a = sessionStorage.getItem("sicak"); sessionStorage.removeItem("sicak"); f(a ? JSON.parse(a) : {}); } } });
      });
    };
    const A = await cihaz(), B = await cihaz({ en: 800, boy: 1280 }); await kur(A); await kur(B); await A.ac(); await B.ac(); await A.p.waitForTimeout(300);
    await gitEkran(A.p, "ders", { tur: "ders", id: "la02-1", no: 2 }); bekle(await A.p.waitForSelector(".hop", { timeout: 3000 }).catch(() => 0), "claude sesi varken hoparlör yok");
    await A.p.click(".hop"); await A.p.waitForTimeout(80); const ses = await A.p.evaluate(() => window.__ses); bekle(ses.length === 1 && ses[0][1].language === "it", "ses: " + JSON.stringify(ses));
    await oturum(A.p); await A.p.click("[data-yol]"); await gitEkran(B.p, "ders", { tur: "ders", id: "la03-1", no: 3 }); await oturum(B.p); await B.p.click("[data-yol]");
    await A.p.waitForTimeout(7000); const y0 = yazma; await B.p.evaluate(async () => (await import("./js/senkron.js")).esitle()); await A.p.evaluate(async () => (await import("./js/senkron.js")).esitle()); await A.p.waitForTimeout(200);
    const a = await profil(A.p), b = await profil(B.p); for (const x of ["la02-1", "la03-1"]) bekle(a.dil.la.ders[x] && b.dil.la.ders[x], x + " iki cihazda yok"); bekle(yazma - y0 <= 7, "gereksiz yazma: " + (yazma - y0));
    bekle([...db.keys()].every(k => /^data\/users\/u1\/[a-z]+(-\d)?$/.test(k)), "yanlış yer: " + [...db.keys()]);
    const C = await cihaz(); await kur(C); await C.ac(); await C.p.waitForTimeout(600); bekle(/2\. ünite|II\. ünite|I\. ünite/.test(await metin(C.p)), "üçüncü cihaz açılmadı"); bekle((await profil(C.p)).dil.la.ders["la02-1"], "yeni cihaza kayıt gelmedi");
    await gitEkran(C.p, "ayarlar"); await C.p.waitForTimeout(150); bekle(/Claude hesabınla/.test(await metin(C.p)), "ayarlarda senkron yazısı yok"); await foto(C.p, "70-claude-ayarlar");
    await C.p.evaluate(() => sessionStorage.setItem("sicak", JSON.stringify(window.__anlik()))); await C.p.reload(); await C.p.waitForSelector("[data-yedek]", { timeout: 4000 }).catch(() => bekle(false, "yeni sürümde açık ekran geri gelmedi"));
    await C.p.click("[data-yedek]"); await C.p.waitForTimeout(100); bekle((await C.p.evaluate(() => window.__dosya)).length === 1, "yedek inmedi"); for (const X of [A, B, C]) await X.c.close();
  },
  async "ses"() {
    const X = await cihaz(), { c, p, ac } = X;
    await c.addInitScript(() => {
      window.__soy = []; window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
      Object.defineProperty(window, "speechSynthesis", { value: { getVoices: () => [{ lang: "en-US", name: "Google US" }, { lang: "it-IT", name: "Google italiano" }], speak: u => window.__soy.push([u.text, u.voice.lang, u.rate]), cancel() {}, addEventListener() {} } });
    });
    await ac(); await doldur(p, 12); await gitEkran(p, "ders", { tur: "ders", id: "la03-2", no: 3, tohum: "s" }); await p.waitForTimeout(400);
    let S = await p.evaluate(() => window.__soy); bekle(S.length === 1 && S[0][1] === "it-IT", "yeni kelime kendiliğinden okunmadı: " + JSON.stringify(S));
    await p.click(".hop"); await p.waitForTimeout(50); S = await p.evaluate(() => window.__soy); bekle(S.at(-1)[2] < .7, "ikinci dokunuş yavaş okumadı: " + JSON.stringify(S));
    await foto(p, "80-sesli-kelime"); bekle(!(await oturum(p)).includes("diz-dinle"), "derste dinleme sorusu"); await p.click("[data-yol]"); await p.waitForTimeout(100);
    await gitEkran(p, "ders", { tur: "serbest", alt: "dinle" }); const L = await oturum(p, { her: async s => { if (s.yon === "dinle") { await p.waitForTimeout(350); await foto(p, "81-dinle"); bekle((await p.evaluate(() => window.__soy)).length > 0, "dinleme sorusu okunmadı"); } } });
    bekle(L.includes("diz-dinle"), "dinleme sorusu gelmedi: " + [...new Set(L)]); await p.click("[data-yol]"); await p.waitForTimeout(100);
    await gitEkran(p, "metin", { id: "la05-m", no: 5 }); await p.waitForTimeout(150); await p.click("[data-din]"); await p.waitForTimeout(50); bekle(/cam.lla/i.test((await p.evaluate(() => window.__soy)).at(-1)[0]), "metin okunmadı"); await foto(p, "82-sesli-metin"); await c.close();
  },
  async "eklenenler"() {
    // konu seçme, tahmin ettim, kendi kelimeleri, kurma düğmesi
    const { c, p, ac } = await cihaz({ en: 360, boy: 740 }); await ac(); const ortu = async () => { await p.waitForSelector(".ortu.ac"); await p.waitForTimeout(260); };
    await p.click("#sekme [data-s=sozluk]"); await p.click("[data-b=kendi]"); await foto(p, "95-kendi-bos"); await olc(p, "kendi boş");
    await p.click("[data-ekle]"); await ortu(); await foto(p, "95-ekle"); await olc(p, "kelime ekle");
    for (const [l, a] of [["liber, librī", "kitap"], ["mūrus", "duvar"], ["<b>x</b>", "deneme"]]) { await p.fill("#kel-l", l); await p.fill("#kel-a", a); await p.click(".ortu form .d.ana"); await p.waitForTimeout(60); }
    await p.fill("#kel-l", "servus"); bekle(/uygulamada var \(VII\. ünite\)/.test(await p.innerText("[data-var]")), "kursta var uyarısı çıkmadı"); await p.fill("#kel-l", "murus"); bekle(/eklemiştin/.test(await p.innerText("[data-var]")), "eklemiştin uyarısı çıkmadı");
    await p.goBack(); await p.waitForTimeout(300); bekle(await p.locator("[data-k]").count() === 3, "üç kelime listede yok"); await foto(p, "95-kendi"); await olc(p, "kendi liste");
    await p.locator("[data-k]", { hasText: "deneme" }).click(); await ortu(); await p.click("[data-sil]"); await p.waitForTimeout(350); bekle(await p.locator("[data-k]").count() === 2, "silinmedi");
    await p.reload(); await p.waitForSelector("#sekme button"); await p.waitForTimeout(300); await p.click("#sekme [data-s=tekrar]"); bekle(/2 öğe bekliyor/.test(await metin(p)), "kendi kelimeleri tekrara girmedi"); await foto(p, "95-tekrar");
    await p.click("[data-bas]"); const g = await oturum(p); bekle(g.length === 2, `tekrar ${g.length} soru`); await p.click("[data-yol]"); await p.waitForTimeout(150);
    await p.click("[data-s=kendi]"); await oturum(p); await p.click("[data-yol]"); await p.waitForTimeout(150);
    bekle(Object.keys((await profil(p)).dil.la.og).length === 2, "silinen kelimenin kaydı kaldı");
    await doldur(p, 60); await p.click("#sekme [data-s=yol]"); await p.click("#sekme [data-s=tekrar]"); await p.click("[data-s=konu]"); await ortu(); await foto(p, "96-konu"); await olc(p, "konu seç"); bekle(await p.isDisabled(".ortu [data-bas]"), "seçimsiz başlıyor");
    await p.click("[data-u='7']"); await p.click("[data-n='10']"); await foto(p, "96-konu-secili"); await p.click(".ortu [data-bas]"); await p.waitForSelector(".soru"); let ilk = null;
    const T = await oturum(p, { sonra: async s => { if (ilk || !s.og.length) return; ilk = s; await p.waitForTimeout(250); await foto(p, "97-tahmin"); await olc(p, "tahmin"); await p.evaluate(() => { const b = document.querySelector("[data-tahmin]"), i = document.querySelector("[data-is]"); if (b) i.onclick = () => b.click(); }); } });
    bekle(T.length === 10, `konu ${T.length} soru`); const P = await profil(p), b = await p.evaluate(async () => (await import("./js/depo.js")).bugun()); for (const a of ilk.og) bekle(P.dil.la.og[a].v === b + 1, `${a} yarına konmadı: ${JSON.stringify(P.dil.la.og[a])}`);
    await p.click("[data-yol]"); await p.waitForTimeout(150); await p.click("[data-s=konu]"); await ortu(); bekle(await p.isChecked("[data-u='7']"), "son seçim hatırlanmadı"); await p.click("[data-y='1']"); await p.click(".ortu [data-bas]"); await p.waitForSelector(".sonuc"); bekle(/yanlışın yok/.test(await metin(p)), "yanlış yokken mesaj"); await p.goBack(); await p.waitForTimeout(150);
    await gitEkran(p, "ayarlar"); await p.waitForTimeout(100); bekle(/Ana ekrana ekle/.test(await metin(p)), "kurma tarifi yok");
    await p.evaluate(() => { const e = new Event("beforeinstallprompt", { cancelable: true }); e.prompt = async () => { window.__kur = 1; }; e.userChoice = Promise.resolve({}); dispatchEvent(e); }); await foto(p, "98-kur"); await olc(p, "kur"); await p.click("[data-kur]"); await p.waitForTimeout(50); bekle(await p.evaluate(() => window.__kur), "Kur düğmesi çalışmadı"); await c.close();
  },
  async "yeni konular"() {
    // zamir, sum, sahip olmak, nötr, yalnız çoğul, seslenme: ekranda doğru görünüyor mu, eşdeğer biçimler sayılıyor mu?
    const { c, p, ac } = await cihaz(); await ac(); await doldur(p, 60);
    await p.click("#sekme [data-s=sozluk]");
    for (const [w, bek] of [["ego", /mihi/], ["se", /kendine/], ["arma", /armōrum/], ["sum", /erāmus|sumus/], ["habeo", /sahibim/], ["oppidum", /oppida/], ["dominus", /domine/], ["castra", /kampta?|kamp/], ["is", /eōrum/], ["diu", /uzun süre/], ["dico", /söylüyorum/]]) {
      await p.click(`[data-w="${w}"]`); await p.waitForSelector(".ortu.ac"); await p.waitForTimeout(260); const m = await p.innerText(".ortu"); bekle(bek.test(m), `${w} kartı: ${m.slice(0, 120)}`); bekle(!/undefined|null/.test(m), w + " kartında boş değer");
      await foto(p, "90-kelime-" + w); await olc(p, "kelime " + w); await p.goBack(); await p.waitForTimeout(280);
    }
    await gitEkran(p, "not", { no: 9 }); await p.waitForTimeout(120); await p.click("[data-den]"); await p.waitForSelector(".ortu.ac"); await p.waitForTimeout(260); await foto(p, "91-denetim"); await olc(p, "denetim"); await p.goBack(); await p.waitForTimeout(300); await p.goBack(); await p.waitForTimeout(100);
    // “Dün şehirdeydik”: fuimus da olur; “Arkadaşım, hep soruyorsun”: seslenme sona da gelir
    await p.evaluate(async () => (await import("./js/depo.js")).ayarla("klavye", true));
    for (const [y, yaz, sonuc] of [["Herī in oppidō erāmus.", "heri in oppido fuimus", /Bu da olur/], ["Amīce, semper rogās.", "semper rogas amice", /Sıra serbest/], ["In īnsulā numquam fuī.", "in insula numquam eram", /fu/]]) {
      const id = await p.evaluate(y => Object.values(DIL.G.K.c).find(c => c.y === y).id, y), iyi = !/numquam/.test(yaz);
      await gitEkran(p, "ders", { tur: "serbest", id: null, no: 9, sorular: [{ t: "yaz", tur: "cumle", yon: "ty", c: id, og: [] }] }); await p.waitForSelector("#cevap"); await p.fill("#cevap", yaz); await p.click("[data-is]"); await p.waitForSelector(".dalt.iyi,.dalt.kotu");
      bekle((await p.$(".dalt.iyi") !== null) === iyi, `${yaz}: ${iyi ? "doğru sayılmalıydı" : "yanlış sayılmalıydı"}`); bekle(sonuc.test(await p.innerText(".dalt")), `${yaz} açıklaması: ${await p.innerText(".dalt")}`); await p.waitForTimeout(220); await foto(p, "92-" + yaz.replace(/ /g, "-")); await p.goBack(); await p.waitForTimeout(150);
    }
    for (const [no, id] of [[6, "la06-m"], [7, "la07-m"], [8, "la08-m"], [9, "la09-m"], ...(await p.evaluate(() => DIL.G.K.acik.filter(u => u.no > 10).flatMap(u => [u.metin, u.hikaye, u.okuma].filter(Boolean).map(m => [u.no, m.id]))))]) { await gitEkran(p, "metin", { id, no }); await p.waitForTimeout(150); if (await p.$("[data-tr]")) await p.click("[data-tr]"); await foto(p, "93-" + id); await olc(p, id); await p.goBack(); await p.waitForTimeout(100); }
    await c.close();
  },
  async "aradan sonra"() {
    const { c, p, ac } = await cihaz({ en: 360, boy: 740 }); await ac(); await doldur(p, 60, 40);
    await p.evaluate(async () => { const { P, bugun, CIHAZ, kaydet } = await import("./js/depo.js"), b = bugun(); P.gun = { [b - 9]: { [CIHAZ]: { x: 25, s: 600, d: 20, y: 3, o: 2 } } }; await kaydet(true); (await import("./js/yon.js")).sekme("tekrar"); });
    await p.waitForTimeout(120); let m = await metin(p); bekle(/Kısa bir tekrarla başla/.test(m) && !/\d+ öğe/.test(m), "tekrar ekranı sayıyı öne çıkarıyor: " + m.slice(0, 120)); await foto(p, "95-donus-tekrar"); await olc(p, "dönüş tekrar");
    await p.click("#sekme [data-s=yol]"); await p.waitForTimeout(120); m = await metin(p); bekle(/Kaldığın yer duruyor/.test(m), "dönüş karşılaması yok"); bekle(await p.$("#sekme .say.nokta") && !/\d/.test(await p.innerText("#sekme [data-s=tekrar]")), "sekmede sayı duruyor"); await foto(p, "94-donus-yol"); await olc(p, "dönüş yol");
    await p.click("[data-kisa]"); const g = await oturum(p, { yanlis: i => i === 2 }); bekle(g.length >= 9 && g.length <= 12 && !g.some(x => /yaz/.test(x)), "kısa tekrar kolay değil: " + g); await p.waitForTimeout(100); await foto(p, "96-donus-sonuc"); m = await metin(p); bekle(/bugüne yeter/.test(m), "dönüş sonucu: " + m.slice(0, 100)); await olc(p, "dönüş sonuç");
    await p.click("[data-yol]"); await p.waitForTimeout(250); bekle(!/Kaldığın yer duruyor/.test(await metin(p)), "oturum bitince karşılama kalkmadı"); await foto(p, "97-donus-sonrasi"); await c.close();
  },
  async "uzun metin"() {
    for (const [en, boy, tema] of [[360, 740, "light"], [800, 1280, "dark"], [1280, 800, "light"]]) {
      const { c, p, ac } = await cihaz({ en, boy, tema }); await ac(); await doldur(p, 40); const e = `u-${en}-`;
      await p.click("#sekme [data-s=okuma]"); await p.waitForTimeout(100); await olc(p, "okuma listesi"); await p.click("[data-t=antik]"); await foto(p, e + "liste"); await olc(p, "antik liste");
      await p.click("[data-u=karga]"); await p.waitForSelector(".okk"); await p.waitForTimeout(150); await foto(p, e + "karga"); await olc(p, "karga");
      await p.click("[data-geri]"); await p.waitForTimeout(200); await p.click("[data-u=gallia]"); await p.waitForSelector(".okk"); await p.waitForTimeout(150); await foto(p, e + "gallia"); await olc(p, "gallia");
      const dok = async k => { await p.evaluate(k => [...document.querySelectorAll(".oc:not([hidden]) [data-p]")].find(b => b.textContent === k).click(), k); await p.waitForTimeout(80); return p.innerText(".kkart"); };
      let s = await dok("incolunt"); bekle(/oturmak/.test(s) && /incolere/.test(s) && /onlar/.test(s), "incolunt şeridi: " + s); await foto(p, e + "kelime"); await olc(p, "uzun kelime");
      await p.click("[data-ekle]"); await p.waitForTimeout(120); bekle((await profil(p)).dil.la.kel && Object.values((await profil(p)).dil.la.kel).some(k => /^incolō/.test(k.l) && /Caesar/.test(k.n)), "kelime eklenmedi");
      await p.click("[data-dev]"); s = await dok("Hī"); bekle(/bu/.test(s) && !/burada/.test(s), "Hī şeridi: " + s); s = await dok("Gallia"); bekle(!(await p.$("[data-ekle]")), "özel ada ekle düğmesi çıktı");
      await dok("est"); await p.click(".kkart [data-k]"); await p.waitForSelector(".ortu.ac"); await p.waitForTimeout(250); await p.goBack(); await p.waitForTimeout(300); bekle(await p.$(".okk"), "geri tuşu metinden çıkardı");
      await dok("Hī"); await p.click("[data-tr]"); bekle(/farklıdır/.test(await p.innerText(".oc[data-i='1']")), "çeviri açılmadı"); await foto(p, e + "ceviri");
      await oku(p); await p.waitForTimeout(250); bekle(/II\. Orgetorix/.test(await metin(p)), "ikinci bölüm açılmadı");
      for (let i = 0; i < 3; i++) await p.click("[data-dev]"); await p.waitForTimeout(400);
      const yer = (await profil(p)).dil.la.oku.gallia; bekle(yer.b === 2 && yer.c === 4 && yer.m === 1, "yer saklanmadı: " + JSON.stringify(yer));
      await p.goBack(); await p.waitForTimeout(250); bekle(/Devam et/.test(await metin(p)), "listede Devam et yok"); await p.waitForTimeout(400);
      await p.reload(); await p.waitForSelector("#sekme button"); await p.waitForTimeout(250); await p.click("#sekme [data-s=okuma]"); await p.click("[data-t=antik]"); await p.click("[data-u=gallia]"); await p.waitForSelector(".okk"); await p.waitForTimeout(400);
      if (yer.c > 1) { const r = await p.evaluate(c => { const s = document.querySelector(`.oc[data-i='${c - 1}']`).getBoundingClientRect(); return s.top; }, yer.c); bekle(r > 40 && r < boy * .7, "kaldığı yer ekranda değil: " + r); bekle(await p.locator(".oc:visible").count() === yer.c, "kaldığı yer kadar açılmadı"); } await foto(p, e + "kaldigi"); await olc(p, "kaldığı yer");
      await p.click("[data-bol]"); await p.waitForSelector(".ortu.ac"); await p.waitForTimeout(250); await foto(p, e + "bolumler"); await p.click("[data-b='5']"); await p.waitForTimeout(500); bekle(/V\. Köyler/.test(await metin(p)), "bölüm seçilmedi"); await olc(p, "V. bölüm");
      await oku(p); await p.waitForTimeout(300); bekle(/Yeniden/.test(await metin(p)), "bitti görünmüyor: " + (await metin(p)).slice(-300)); await c.close();
    }
  },
  async "sıfatlar"() {
    for (const [en, boy, tema] of [[360, 740, "light"], [412, 915, "dark"]]) {
      const { c, p, ac } = await cihaz({ en, boy, tema }); await ac(); await doldur(p, 80); const e = `s-${en}-`;
      await p.click("#sekme [data-s=sozluk]");
      for (const [w, bek] of [["pulcher", /pulchrārum/], ["meus", /mī/], ["multus", /birçok/i]]) { await p.click(`[data-w="${w}"]`); await p.waitForSelector(".ortu.ac"); await p.waitForTimeout(260); const m = await p.innerText(".ortu"); bekle(bek.test(m), `${w} kartı: ${m.slice(0, 120)}`); bekle(!/undefined|null|NaN/.test(m), w + " kartında boş değer"); await foto(p, e + w); await olc(p, "kelime " + w); await p.goBack(); await p.waitForTimeout(280); }
      const S = await p.evaluate(async () => { const A = await import("./js/cekirdek/alistirma.js"), { rasgele } = await import("./js/cekirdek/rasgele.js"), K = DIL.G.K, r = rasgele("s"), n = K.n["s-obl"], w = K.k.antiquus;
        return [A.uyumSor(K, n, w, r, "yt"), A.uyumSor(K, n, w, r, "ty"), A.uyumSor(K, n, w, r, "yaz"), A.sifatTablo(K, K.n["s-er"], K.k.pulcher, r), A.sifatTablo(K, K.n["s-acc"], K.k.multus, r)]; });
      const C = await p.evaluate(() => ["Laetus sum.", "In viā angustā ambulāmus."].map(y => ({ t: "yaz", tur: "cumle", yon: "ty", c: Object.values(DIL.G.K.c).find(c => c.y === y).id, og: [] })));
      await p.evaluate(async () => (await import("./js/depo.js")).ayarla("klavye", true));
      let i = 0; for (const s of S) { i++; await gitEkran(p, "ders", { tur: "serbest", id: null, no: 10, sorular: [s] }); await p.waitForTimeout(150); await foto(p, `${e}soru${i}`); await olc(p, "sıfat sorusu " + i);
        if (i < 4) { if (s.t === "sec") await p.click(`.sik[data-i="${s.d}"]`); else { await p.fill("#cevap", s.cevap); await p.click("[data-is]"); } await p.waitForSelector(".dalt.iyi"); await p.waitForTimeout(230); await foto(p, `${e}serit${i}`); await olc(p, "sıfat şeridi " + i); }
        await p.goBack(); await p.waitForTimeout(150); }
      for (const [s, yaz, bek] of [[C[0], "laeta sum", /Bu da olur/], [C[1], "in angusta via ambulamus", /Sıra serbest/]]) { await gitEkran(p, "ders", { tur: "serbest", id: null, no: 10, sorular: [s] }); await p.waitForSelector("#cevap"); await p.fill("#cevap", yaz); await p.click("[data-is]"); await p.waitForSelector(".dalt.iyi"); bekle(bek.test(await p.innerText(".dalt")), yaz + ": " + await p.innerText(".dalt")); await p.waitForTimeout(220); await foto(p, e + yaz.replace(/ /g, "-")); await p.goBack(); await p.waitForTimeout(150); }
      await gitEkran(p, "not", { no: 10 }); await p.waitForTimeout(150); await olc(p, "not 10"); if (FOTO) await p.screenshot({ path: join(FOTO, e + "not.png"), fullPage: true });
      await p.goBack(); await gitEkran(p, "metin", { id: "la10-m", no: 10 }); await p.waitForTimeout(150); await p.click("[data-tr]"); await foto(p, e + "metin"); await olc(p, "la10-m"); await c.close();
    }
  },
  async "mors"() {
    // Diller penceresinden girilir; üç ders (biri yanlışlı) çözülür, maniple gerçekten basılıp bırakılır
    for (const [en, boy, tema] of [[360, 640, "light"], [412, 915, "dark"], [1280, 800, "light"]]) {
      const { c, p, ac } = await cihaz({ en, boy, tema }), e = `mors-${en}-`; await ac(); const gor = new Set();
      await p.evaluate(() => { window.__ton = 0; const g = GainNode.prototype, o = AudioParam.prototype.setTargetAtTime; AudioParam.prototype.setTargetAtTime = function (v, ...a) { if (v > 0) window.__ton++; return o.call(this, v, ...a); }; void g; });
      await p.click("[data-dil]"); await p.waitForSelector(".ortu.ac"); await p.waitForTimeout(260); await foto(p, e + "diller"); await olc(p, "diller"); await p.click("[data-mors]"); await p.waitForSelector(".mtab");
      await p.waitForTimeout(150); await foto(p, e + "ana"); await olc(p, "mors ana"); await p.click(".mtab [data-h=S]"); await p.waitForTimeout(250); bekle(await p.evaluate(() => window.__ton === 3), "S üç kez ötmedi");
      const vur = async kod => { const b = await p.locator(".manipl").boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); for (const x of kod) { await p.mouse.down(); await p.waitForTimeout(x === "-" ? 240 : 40); await p.mouse.up(); await p.waitForTimeout(60); } };
      const coz = async ({ yanlis = () => false } = {}) => {
        for (let n = 0; n < 60; n++) {
          const s = await p.evaluate(() => DIL.mors.simdi()), i = await p.evaluate(() => DIL.mors.i()); if (!s) return n;
          const K = await p.evaluate(async s => { const M = await import("./js/cekirdek/mors.js"); return s.w ? M.harfler(s.w).map(h => M.KOD[h]) : [M.KOD[s.h]]; }, s), y = yanlis(s, n), t = s.t + (s.w ? "-w" : "") + (s.h && s.h.length > 1 ? "-i" : "");
          if (!gor.has(t)) { gor.add(t); await p.waitForTimeout(60); await foto(p, e + t); await olc(p, "mors " + t); }
          if (s.t === "tanit") await p.click("[data-devam]");
          else if (s.t === "duy") await p.locator("[data-x]").nth((s.x.indexOf(s.h) + (y ? 1 : 0)) % s.x.length).click();
          else if (s.t === "yaz") { const H = await p.evaluate(async w => (await import("./js/cekirdek/mors.js")).harfler(w), s.w); for (const h of y ? H.slice(1) : H) await p.click(`[data-t="${h}"]`); await p.click("[data-is]"); }
          else if (y) await p.click("[data-bil]");
          else for (const k of K) { await vur(k); await p.waitForTimeout(800); }
          if (s.t === "tanit") continue;
          await p.waitForSelector(".dalt.iyi,.dalt.kotu", { timeout: 4000 }).catch(async () => { await foto(p, e + "takildi"); throw new Error(`takıldı: ${JSON.stringify(s)} · ${await metin(p)}`); }); const iyi = await p.$(".dalt.iyi"); bekle(!!iyi === !y, `${t} ${s.w || s.h}: ${iyi ? "doğru" : "yanlış"} sayıldı`);
          if (!iyi) { if (!gor.has(t + "-y")) { gor.add(t + "-y"); await p.waitForTimeout(230); await foto(p, e + t + "-y"); await olc(p, "mors yanlış " + t); } await p.click("[data-devam]"); }
          await p.waitForFunction(i => DIL.mors.i() > i, i, { timeout: 4000 });
        }
      };
      await p.click(".sira [data-d=mo01]"); await p.waitForSelector(".manipl"); await vur("."); await p.waitForTimeout(850); bekle(/Oldu/.test(await p.innerText(".mgel")), "tanıtımda gönderme tanınmadı");
      await coz(); await p.waitForSelector(".sonuc"); await foto(p, e + "sonuc"); await olc(p, "mors sonuç"); let P = await profil(p);
      bekle(P.dil.mo.ders.mo01.b === 100 && Object.keys(P.dil.mo.og).length === 4, "ders kaydı " + JSON.stringify(P.dil.mo.ders)); bekle(!Object.keys((P.dil.la || {}).og || {}).length, "Latinceye yazıldı"); bekle(Object.values(Object.values(P.gun)[0])[0].x >= 15, "puan yok");
      if (en > 360) { await c.close(); continue; }
      await p.click("[data-son]"); await p.waitForTimeout(100); const y = new Set(); await coz({ yanlis: s => { if (y.has(s.t + !!s.w) || s.t === "tanit") return false; y.add(s.t + !!s.w); return true; } }); await p.waitForSelector(".sonuc"); await foto(p, e + "sonuc-y"); await olc(p, "mors sonuç yanlış");
      P = await profil(p); bekle(P.dil.mo.ders.mo02.b < 100, "yanlış sayılmadı"); await p.click("[data-bit]"); await p.waitForSelector(".mtab"); bekle(/3\. ders/.test(await metin(p)), "sıradaki ders");
      // yarıda bırakmak öğrendiğini silmez; işaret dersi doğrudan açılabilir
      await p.click(".liste [data-d=mo12]"); await p.waitForSelector(".manipl"); await foto(p, e + "tanit-i"); await olc(p, "mors işaret"); await p.click("[data-devam]"); await p.click("[data-devam]"); await p.waitForSelector("[data-x]"); await p.waitForTimeout(100); await foto(p, e + "duy-i"); await olc(p, "mors işaret sorusu"); await p.click("[data-ses]"); bekle(!(await profil(p)).ayar.morsSes.v, "ses kapanmadı"); await p.goBack(); await p.waitForSelector(".mtab");
      // yarına geç: tekrar bekler, Tekrar sekmesinde de görünür
      await p.evaluate(async () => { const d = await import("./js/depo.js"); for (const k of Object.values(d.P.dil.mo.og)) k.v = d.bugun(); await d.kaydet(true); }); await p.goBack(); await p.waitForTimeout(150); await p.click("#sekme [data-s=tekrar]"); await p.waitForTimeout(100); bekle(/işaret bekliyor/.test(await metin(p)), "tekrar sekmesinde yok"); await foto(p, e + "tekrar"); await p.click("[data-mors]"); await p.waitForSelector(".mtab"); await foto(p, e + "ana2"); await olc(p, "mors ana 2");
      await p.click(".sira [data-tek]"); await p.waitForTimeout(80); const t = await coz(); bekle(t >= 8, "tekrar " + t); await p.click("[data-bit]"); await p.waitForSelector(".mtab");
      // serbest
      await p.click("[data-ser]"); await p.waitForSelector(".manipl"); await p.locator(".manipl").scrollIntoViewIfNeeded(); await vur("..."); await p.waitForTimeout(800); await vur("---"); await p.waitForTimeout(2300); await vur("-"); await p.waitForTimeout(850); bekle((await p.innerText(".mcik")).trim() === "SO T", "serbest: " + await p.innerText(".mcik"));
      await p.fill("#mors-yazi", "Işık ve İzmir"); await foto(p, e + "serbest"); await olc(p, "mors serbest"); await p.click("[data-cal]"); await p.waitForTimeout(100); await p.goBack(); await p.waitForSelector(".mtab"); await c.close();
    }
  },
  async "görünüm"() {
    for (const [en, boy, tema] of [[360, 640, "light"], [412, 915, "dark"], [800, 1280, "light"], [1280, 800, "dark"], [740, 360, "light"]]) {
      ad = `görünüm ${en}×${boy} ${tema}`; const { c, p, ac } = await cihaz({ en, boy, tema }); await ac(); const e = `g-${en}-`;
      await olc(p, "ilk açılış"); await doldur(p, 13); await p.waitForTimeout(150); await foto(p, e + "yol"); await olc(p, "yol");
      for (const s of ["tekrar", "okuma", "sozluk", "ben"]) { await p.click(`#sekme [data-s=${s}]`); await p.waitForTimeout(120); await foto(p, e + s); await olc(p, s); }
      await gitEkran(p, "ayarlar"); await p.waitForTimeout(120); await foto(p, e + "ayarlar"); await olc(p, "ayarlar"); await p.goBack(); await p.waitForTimeout(100);
      for (const no of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) { await gitEkran(p, "not", { no }); await p.waitForTimeout(120); await foto(p, e + "not" + no); await olc(p, "not " + no); await p.goBack(); await p.waitForTimeout(100); }
      await gitEkran(p, "metin", { id: "la05-m", no: 5 }); await p.waitForTimeout(120); await foto(p, e + "metin"); await olc(p, "metin"); await p.goBack(); await p.waitForTimeout(100);
      const gor = new Set(); await gitEkran(p, "ders", { tur: "ders", id: "la05-4", no: 5, tohum: "g" });
      await oturum(p, { her: async s => { const t = tur(s); if (gor.has(t)) return; gor.add(t); await p.waitForTimeout(80); await foto(p, e + "soru-" + t); await olc(p, "soru " + t); }, sonra: async s => { const t = "s-" + tur(s); if (gor.has(t)) return; gor.add(t); await p.waitForTimeout(230); await olc(p, "şerit " + tur(s)); } });
      await p.waitForTimeout(100); await foto(p, e + "sonuc"); await olc(p, "sonuç"); await c.close();
    }
  },
};
const t0 = Date.now();
for (const [a, f] of Object.entries(SENARYO)) {
  if (TEK && !a.includes(TEK)) continue;
  ad = a; const n = sorun.length, t = Date.now(); console.log(a);
  try { await f(); } catch (e) { bekle(false, "senaryo durdu: " + String(e.message).split("\n")[0] + " " + (e.stack || "").split("\n").find(x => x.includes("dene.mjs"))); }
  if (sorun.length === n) console.log(`  tamam (${((Date.now() - t) / 1000).toFixed(1)} sn)`);
}
await tarayici.close(); sunucu.close();
console.log(sorun.length ? `\n${sorun.length} sorun` : `\nsorun yok (${Math.round((Date.now() - t0) / 1000)} sn)`);
process.exit(sorun.length ? 1 : 0);
