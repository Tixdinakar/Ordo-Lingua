// Birim denemeleri: node arac/birim.mjs  (ts-fsrs varsa zamanlayıcıyı onunla da karşılaştırır: npm i ts-fsrs)
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import * as T from "../js/cekirdek/tekrar.js";
import * as L from "../js/cekirdek/latince.js";
import * as M from "../js/cekirdek/metin.js";
import * as A from "../js/cekirdek/alistirma.js";
import * as O from "../js/cekirdek/oturum.js";
import { rasgele } from "../js/cekirdek/rasgele.js";
import * as Kr from "../js/kurs.js";
import * as P from "../js/cekirdek/profil.js";
import * as Pu from "../js/cekirdek/puan.js";
import * as Tr from "../js/cekirdek/turkce.js";
import { anlamC } from "../js/aciklama.js";
import * as Mo from "../js/cekirdek/mors.js";
import { durumMetni, zorlar } from "../js/cekirdek/durumozet.js";

const kok = new URL("../", import.meta.url);
Kr.getirici(async y => JSON.parse(readFileSync(new URL("veri/" + y, kok), "utf8")));
let n = 0; const dene = (ad, f) => { f(); n++; console.log("  ✓", ad); };

// ---------- zamanlayıcı ----------
try {
  const { FSRS } = await import(process.env.TSFSRS || "ts-fsrs");
  const f = new FSRS({});
  dene("FSRS-6, ts-fsrs ile aynı sonuç", () => {
    const r = rasgele(1);
    for (let k = 0; k < 400; k++) {
      let h = null, b = null;
      for (let i = 0; i < 12; i++) {
        const g = 1 + r.tam(4), gun = i ? 1 + r.tam(60) : 0;
        h = T.sonraki(h, gun, g); b = f.next_state(b && { stability: b.stability, difficulty: b.difficulty }, gun, g);
        assert.ok(Math.abs(h.s - b.stability) < 1e-3 * Math.max(1, b.stability), `s ${h.s} ${b.stability}`);
        assert.ok(Math.abs(h.d - b.difficulty) < 1e-3, `d ${h.d} ${b.difficulty}`);
        assert.equal(T.aralik(b.stability), f.next_interval(b.stability, 0));
      }
    }
  });
} catch (e) { if (e.code !== "ERR_MODULE_NOT_FOUND") throw e; console.log("  – ts-fsrs yok, karşılaştırma atlandı"); }
dene("aynı gün içinde sıra ve sayı sonucu değiştirmez", () => {
  const k = T.isle(null, 100, 3, 1);
  const a = T.isle(T.isle(T.isle(k, 104, 3, 2), 104, 1, 3), 104, 3, 4), b = T.isle(k, 104, 1, 4);
  assert.deepEqual([a.s, a.d, a.n, a.l, a.v], [b.s, b.d, b.n, b.l, b.v]);
  assert.equal(a.l, 1); assert.equal(a.v, 105);
  assert.equal(T.sadelestir(a, 105).o, undefined);
});

// ---------- profil ----------
const rp = t => {
  const r = rasgele("p" + t), p = P.bosProfil(), D = P.dilBolumu(p, "la");
  for (let i = 0; i < 12; i++) if (r() < .7) { let k = null; for (let j = 0; j < 1 + r.tam(3); j++) k = T.isle(k, 100 + j * 3 + r.tam(2), 1 + r.tam(3), 1000 + r.tam(50)); D.og["w:" + i] = k; }
  for (let i = 0; i < 5; i++) if (r() < .6) D.ders["d" + i] = { n: 1 + r.tam(4), b: r.tam(100), ...(r() < .5 ? { i: r.tam(100), ia: 900 + r.tam(20) } : {}), at: 1000 + r.tam(50) };
  for (let i = 0; i < 6; i++) if (r() < .7) p.gun[100 + i] = { ["c" + r.tam(2)]: { x: r.tam(60), s: r.tam(900) } };
  if (r() < .5) p.ayar.dakika = { v: r.tam(5) * 10, at: 1000 + r.tam(50) };
  if (r() < .3) D.sifir = 1000 + r.tam(30);
  for (let i = 0; i < 4; i++) if (r() < .6) { const at = 1000 + r.tam(50), sil = r() < .3; D.kel["kendi-" + i] = sil ? { sil: 1, at, ilk: 5 } : { l: "l" + r.tam(9), a: "a", n: "", ilk: 5, at }; if (!sil) D.og["w:kendi-" + i] = T.isle(null, 100, 2, 1040 + r.tam(20)); }
  for (let i = 0; i < 2; i++) if (r() < .6) D.oku["o" + i] = { b: 1 + r.tam(3), c: 1 + r.tam(4), ...(r() < .5 ? { m: 1 + r.tam(3) } : {}), at: 1031 + r.tam(8) };       // sıfırlamadan sonraki kayıtlar: öncekinin m'si sıfırlamayı bilmeyen üçüncü bir kopyada kalabilir, zararsız
  return p;
};
const sirali = x => JSON.stringify(x, (k, v) => v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v);
dene("profil birleştirme: sıra önemsiz, tekrar zararsız", () => {
  for (let t = 0; t < 300; t++) {
    const [a, b, c] = [rp(t), rp(t + 1e3), rp(t + 2e3)], B = P.birlestir;
    assert.equal(sirali(B(a, b)), sirali(B(b, a))); assert.equal(sirali(B(B(a, b), c)), sirali(B(a, B(b, c)))); const x = B(a, b); assert.equal(sirali(B(x, x)), sirali(x)); assert.equal(sirali(B(x, a)), sirali(x));
  }
});
dene("profil parçala/topla kayıpsız", () => { for (let t = 0; t < 100; t++) { const a = rp(t); assert.equal(sirali(P.topla(JSON.parse(JSON.stringify(P.parcala(a, 0))))), sirali(a)); } });
dene("tahmin ettim: yarın gelir, kalıcılık artmaz", () => {
  const y = T.isle(null, 100, T.TAHMIN, 1); assert.equal(y.v, 101);
  const k = T.isle(T.isle(null, 100, 3, 1), 103, 3, 2), t = T.isle(k, k.v, T.TAHMIN, 3);
  assert.equal(t.v, k.v + 1); assert.ok(t.s <= k.s); assert.equal(t.l, k.l);
  assert.equal(T.isle(t, k.v, 3, 4).v, k.v + 1); assert.ok(T.isle(t, k.v, 1, 5).l === k.l + 1);       // günün en düşük notu geçer
});
dene("seri: haftada bir gün ara, sınav modu, bugün", () => {
  const p = P.bosProfil(), g = (...L) => { p.gun = Object.fromEntries(L.map(n => [n, { c: { x: 15 } }])); return p; };
  const pzt = 20815;                                                         // 28 Aralık 2026, Pazartesi
  assert.equal(new Date(pzt * 864e5).getUTCDay(), 1);
  assert.equal(Pu.seri(g(), pzt), 0); assert.equal(Pu.seri(g(pzt), pzt), 1); assert.equal(Pu.seri(g(pzt), pzt + 1), 1);
  assert.equal(Pu.seri(g(pzt, pzt + 1, pzt + 3), pzt + 3), 3);               // Çarşamba boş, izinli
  assert.equal(Pu.seri(g(pzt, pzt + 2, pzt + 4), pzt + 4), 2);               // aynı hafta iki boş gün: seri kopar
  assert.equal(Pu.seri(g(pzt), pzt + 9), 0);
  p.ayar.sinavlar = { v: [[pzt + 1, pzt + 14]], at: 1 }; p.gun = { [pzt]: { c: { x: 12 } }, [pzt + 15]: { c: { x: 12 } } }; assert.equal(Pu.seri(p, pzt + 15), 2);
});

// ---------- Latince ----------
dene("hece ve vurgu", () => {
  const V = { puella: "pu-EL-la", "amīcus": "a-MĪ-cus", dominus: "DO-mi-nus", "rēgīna": "rē-GĪ-na", "fēmina": "FĒ-mi-na", agricola: "a-GRI-co-la", epistula: "e-PIS-tu-la", sagitta: "sa-GIT-ta",
    "imperātor": "im-pe-RĀ-tor", aqua: "A-qua", hasta: "HAS-ta", "cantāre": "can-TĀ-re", "fābula": "FĀ-bu-la", iam: "IAM", "nōn": "NŌN", "cantābāmus": "can-tā-BĀ-mus", "cantāverant": "can-TĀ-ve-rant",
    aurum: "AU-rum", "victōria": "vic-TŌ-ri-a", philosophia: "phi-lo-SO-phi-a", "Caesar": "CAE-sar", "Iūlius": "IŪ-li-us", via: "VI-a", "fīliae": "FĪ-li-ae", "hodiē": "HO-di-ē", "anteā": "AN-te-ā", integra: "IN-te-gra", maior: "MA-ior" };
  for (const [k, b] of Object.entries(V)) assert.equal(L.hecele(k).map((h, i) => i === L.vurgu(k) ? h.m.toUpperCase() : h.m).join("-"), b);
});
dene("okunuş ve ses yazımı", () => {
  const ok = k => L.okunus(k).map(x => x[0]).join("·");
  assert.equal(ok("vocō"), "wo·kō"); assert.equal(ok("Cicerō"), "ki·ke·rō"); assert.equal(ok("aqua"), "a·kwa"); assert.equal(ok("Caesar"), "kay·sar"); assert.equal(ok("Iūlius"), "yū·li·us"); assert.equal(ok("magnus"), "mañ·nus"); assert.equal(ok("agricola"), "a·gri·ko·la"); assert.equal(L.italyancaYaz("Magna."), "mànghna.");
  assert.equal(L.italyancaYaz("Rēgīna puellam vocat."), "reghìna puèllam uòcat.");
  assert.equal(L.italyancaYaz("Camilla in silvā habitat."), "camìlla in sìlua hàbitat.");
});

// ---------- cevap denetimi ----------
const dz = await Kr.dizin(), K = await Kr.kursYukle(dz.diller[0]);
await Kr.uniteyeKadar(K, 99);
const bil = new Set(Object.values(K.k).flatMap(w => w.f ? Object.values(w.f).flat().map(b => M.sade(A.duz(b), "la")) : [M.sade(w.l, "la")]));
const c = y => Object.values(K.c).find(x => x.y === y) || assert.fail(y);
const H = (ce, y, o) => M.denetleHedef(ce, c(y), "la", { serbest: true, bilinen: bil, yazili: true, ...o });
dene("Latince cümle: uzunluk işareti, büyük harf, u/v önemsiz", () => {
  assert.ok(H("regina puellam uocat", "Rēgīna puellam vocat.").dogru);
  assert.ok(H("Rēgīna puellam vocat!", "Rēgīna puellam vocat.").dogru);
});
dene("Latince cümle: serbest sıra, bağlı kelimeler", () => {
  const x = H("puellam regina vocat", "Rēgīna puellam vocat."); assert.ok(x.dogru && x.baskaSira);
  assert.ok(H("in silva puella ambulat", "Puella in silvā ambulat.").dogru);
  assert.ok(!H("puella silva in ambulat", "Puella in silvā ambulat.").dogru);
  assert.ok(!H("non puella in silva ambulat", "Puella in silvā ambulat.").dogru);
  assert.ok(H("puella et regina ambulant", "Rēgīna et puella ambulant.").dogru);
  assert.ok(!H("et regina puella ambulant", "Rēgīna et puella ambulant.").dogru);
  assert.ok(H("reginae filia cantat", "Fīlia rēgīnae cantat.").dogru);
  assert.ok(!H("saltamus et cantamus", "Cantāmus et saltāmus.").dogru);
  assert.ok(!H("semper non pugnamus", "Nōn semper pugnāmus.").dogru);
});
dene("Latince cümle: ek hatası hatadır, gövdede bir harf kaymadır", () => {
  const x = H("regina puella vocat", "Rēgīna puellam vocat."); assert.ok(!x.dogru); assert.deepEqual(x.eksik, [1]);
  assert.ok(!H("cantamur", "Cantāmus.").dogru); assert.ok(!H("cantatis", "Cantāmus.").dogru);
  const y = H("regina feminnas laudavit", "Rēgīna fēminās laudāvit."); assert.ok(y.dogru && y.kaymalar.length === 1);
});
dene("Latince cümle: seslenme yer değiştirir, eram ile fuī birbirinin yerine geçer, quoque ayrılmaz", () => {
  assert.ok(H("semper rogas, amice", "Amīce, semper rogās.").dogru); assert.ok(H("semper, amice, rogas", "Amīce, semper rogās.").dogru);
  assert.ok(!H("nautae in patria sunt", "In īnsulā numquam fuī.").dogru);
  const x = H("heri in oppido fuimus", "Herī in oppidō erāmus."); assert.ok(x.dogru); assert.equal(x.baska, "fuimus");
  assert.ok(!H("in insula numquam eram", "In īnsulā numquam fuī.").dogru);        // "bulunmadım" yalnız fuī
  assert.ok(H("poeta quoque magister erat", "Magister quoque poēta erat.").dogru === false); assert.ok(H("poeta magister quoque erat", "Magister quoque poēta erat.").dogru);
  assert.ok(H("regina sagittas habebat, sed non pugnavit", "Rēgīna sagittās habuit, sed nōn pugnāvit.").dogru);
});
dene("Latince cümle: sıfat isminin önünde de arkasında da olur, başka ismin yanına geçemez", () => {
  assert.ok(H("longam hastam porto", "Hastam longam portō.").dogru); assert.ok(H("porto hastam longam", "Hastam longam portō.").dogru);
  assert.ok(!H("hastam porto longam", "Hastam longam portō.").dogru); assert.ok(!H("hastam longum porto", "Hastam longam portō.").dogru);
  assert.ok(H("in angusta via ambulamus", "In viā angustā ambulāmus.").dogru); assert.ok(!H("angusta in via ambulamus", "In viā angustā ambulāmus.").dogru);
  assert.ok(H("poetae antiqui verba laudamus", "Verba poētae antīquī laudāmus.").dogru); assert.ok(H("laudamus antiqui poetae verba", "Verba poētae antīquī laudāmus.").dogru);
  assert.ok(H("pulchrae et magnae insulae sunt", "Īnsulae magnae et pulchrae sunt.").dogru); assert.ok(H("pulchra est filia reginae", "Fīlia rēgīnae pulchra est.").dogru);
  const x = H("laeta sum", "Laetus sum."); assert.ok(x.dogru); assert.equal(x.baska, "Laeta"); assert.ok(!H("laeti sum", "Laetus sum.").dogru);
});
dene("Latince cümle: ilgi cümleciği bölünmez, isminin arkasında durur, bağlı değilse sona gidebilir", () => {
  const c = y => { const x = Object.values(K.c).find(c => c.y === y); assert.ok(x, y); return x; }, o = { serbest: true }, d = (a, y) => M.denetleHedef(a, c(y), "la", o).dogru;
  const a = "Puella, quam amō, rīdet.", b = "Amīcus, cum quō ambulō, medicus est.", e = "Is, quī semper timet, nōn vincit.", s = "Servum, quī fūgit, quaerimus.";
  for (const [x, y] of [["puella quam amo ridet", a], ["ridet puella quam amo", a], ["puella ridet quam amo", a], ["amicus quocum ambulo medicus est", b], ["amicus cum quo ambulo est medicus", b], ["is qui timet semper non vincit", e], ["quaerimus servum qui fugit", s], ["servum qui fugiebat quaerimus", s]]) assert.ok(d(x, y), x);
  for (const [x, y] of [["puella amo quam ridet", a], ["quam amo puella ridet", a], ["puella quam ridet amo", a], ["puella quae amo ridet", a], ["servum qui quaerimus fugit", s], ["amicus quo cum ambulo medicus est", b]]) assert.ok(!d(x, y), x);
});
dene("Türkçe karşılık: çeviri listesi, büyük İ/I, kesme", () => {
  const t = c("Semper labōrās.").tr;
  assert.equal(M.denetleTurkce("hep çalışıyorsun", t).dogru, true);
  assert.equal(M.denetleTurkce("Her zaman çalışıyor", t).dogru, false);
  assert.ok(M.denetleTurkce("Camillayı ormanda", ["Camilla'yı ormanda."]).dogru);
  assert.ok(M.denetleTurkce("ISPARTA İZMİR", ["ısparta izmir"]).dogru);
});

// ---------- içerik ve üreteç ----------
const sorular = [];
dene("Türkçe ekler ve edatla gelen anlam", () => {
  for (const [f, x, y] of [["den", "Rōma", "Rōma'dan"], ["den", "Trēs Tabernae", "Trēs Tabernae'den"], ["den", "Forum Appiī", "Forum Appiī'den"], ["ye", "Arīcia", "Arīcia'ya"], ["ye", "Fundī", "Fundī'ye"], ["ye", "Forum Appiī", "Forum Appiī'ye"],
    ["dilE", "Latince", "Latinceye"], ["dilE", "Rusça", "Rusçaya"], ["dilDe", "Rusça", "Rusçada"], ["bulunma", "orman", "ormanda"], ["bulunma", "yol", "yolda"], ["bulunma", "ormanlar", "ormanlarda"], ["bulunma", "kitap", "kitapta"], ["bulunma", "köy", "köyde"]]) assert.equal(Tr[f](x), y);
  const c = Object.values(K.c), bul = (la, m) => { const x = c.find(x => x.y === la); return anlamC(K, x, x.p.findIndex(p => p[0] === m)); };
  assert.equal(bul("Puella in silvā ambulat.", "silvā"), "ormanda"); assert.equal(bul("Fēmina cum fīliā cantat.", "fīliā"), "kızla"); assert.equal(bul("Rēgīna hastā pugnat.", "hastā"), "mızrakla / mızraktan"); assert.equal(bul("Cum puellīs saltāmus.", "puellīs"), "kızlarla");
});
dene("her cümlenin kendi çevirisi ve kendi sırası doğru sayılır", () => {
  for (const x of [...Object.values(K.c), ...Object.values(K.m).flatMap(m => m.cumle)]) {
    assert.ok(M.denetleHedef(x.y, x, "la", { serbest: true, bilinen: bil, yazili: true }).dogru, x.y);
    for (const t of x.tr) assert.ok(M.denetleTurkce(t, x.tr).dogru, t);
  }
});
dene("bütün dersler, sınavlar ve tekrarlar kurulur; her soru çözülebilir", () => {
  const bak = (s, yer) => {
    sorular.push([s, yer]);
    if (s.t === "sec") {
      assert.ok(s.x.length >= 4, `${yer}: ${s.x.length} şık · ${JSON.stringify(s)}`); assert.equal(new Set(s.x).size, s.x.length, yer);
      assert.ok(s.d >= 0 && s.d < s.x.length, yer); assert.ok(s.x.every(Boolean), yer + JSON.stringify(s));
    }
    if (s.t === "diz") {
      const x = K.c[s.c], bek = s.yon === "yt" ? A.trParca(x.tr[0]) : x.p.map(p => p[0]), dil = s.yon === "yt" ? "tr" : "la";
      const kalan = s.tas.map(m => M.sade(m, dil)); for (const b of bek) { const i = kalan.indexOf(M.sade(b, dil)); assert.ok(i >= 0, `${yer}: taş eksik ${b}`); kalan.splice(i, 1); }
      assert.ok(kalan.length >= 2, `${yer}: çeldirici az ${s.tas}`); assert.equal(new Set(s.tas.map(m => M.sade(m, dil))).size + (bek.length - new Set(bek.map(b => M.sade(b, dil))).size), s.tas.length, `${yer} ${s.tas}`);
    }
    if (s.t === "yaz" && s.tur !== "cumle") assert.ok(s.soru && s.kabul.every(Boolean), yer);
    if (s.t === "cekim") { const d = s.bos.map(e => A.duz(A.bicim(K, K.k[s.k], e))); for (const b of d) assert.ok(s.tas.includes(b), yer); }
    if (yer !== "dinle") assert.notEqual(s.yon, "dinle", yer + ": dinleme sorusu");
    if (s.t === "bul") {
      const x = K.c[s.c], w = K.k[x.p[s.i[0]][1]]; assert.ok(!s.i.includes(s.f) && x.p.length - 1 > s.i.length, yer + " çözümleme: " + x.y);
      if (s.tur === "ozne") assert.ok(x.p[s.i[0]][2].startsWith("nom"), x.y); if (s.tur === "nesne") assert.ok(x.p[s.i[0]][2].startsWith("acc"), x.y);
      if (s.tur === "zamir") assert.equal(w.c, x.p[s.f][2].slice(-1), x.y);
    }
    if (s.c && (s.yon === "ty" || s.t === "yaz")) assert.ok(!K.c[s.c].p.some(p => K.k[p[1]].tn), yer + ": tanınacak kelime Latinceye çevirtiliyor");
    if (s.k && K.k[s.k].tn) assert.notEqual(s.yon, "ty", yer);
    if (s.t === "vurgu") assert.equal(s.h.join(""), s.m);
    for (const o of s.og) assert.ok(K.k[o.slice(2)] || K.n[o.slice(2)], o);
  };
  let enAz = 99, enCok = 0;
  for (let t = 0; t < 40; t++) for (const id of K.sira) for (const no of [0, 1]) {
    const q = O.dersKur(K, id, { no, r: rasgele(`${id}${t}${no}`), ses: t % 2 === 0, klavye: t % 3 === 0 });
    q.forEach(s => bak(s, `${id} (${t})`)); enAz = Math.min(enAz, q.length); enCok = Math.max(enCok, q.length);
  }
  console.log(`    ders uzunluğu ${enAz}–${enCok} soru`);
  for (let t = 0; t < 40; t++) for (const u of K.acik) { const q = O.sinavKur(K, u.no, { r: rasgele(t + u.id) }); q.forEach(s => bak(s, `sınav ${u.no}`)); assert.ok(q.length >= 13, `sınav ${u.no}: ${q.length}`); }
  const biten = Object.fromEntries(K.sira.map(x => [x, 1]));
  { const og = Object.fromEntries(Object.values(K.k).filter(w => !w.oz).map((w, i) => ["w:" + w.id, { s: 1 + i, d: 5, t: 60, n: 2, l: 0, v: 70 }])), q = O.tekrarKur(K, og, biten, 100, { r: rasgele("kisa"), en: 10, kolay: true, klavye: true }); assert.equal(q.length, 10); assert.ok(q.every(s => s.t !== "yaz" && s.yon !== "ty"), "kısa dönüşte yazma sorusu: " + q.map(s => s.t + s.yon)); }
  for (let t = 0; t < 60; t++) {
    const r = rasgele(t), og = {};
    for (const a of [...Object.values(K.k).filter(w => !w.oz).map(w => "w:" + w.id), ...K.nokta.map(x => "g:" + x.id)]) if (r() < .5) og[a] = { s: 1 + r() * 80, d: 5, t: 90, n: 2, l: r.tam(3), v: 95 + r.tam(10) };
    const q = O.tekrarKur(K, og, biten, 100, { r, ses: true, klavye: t % 2 === 0 }); const vad = Object.values(og).filter(k => k.v <= 100).length; assert.ok(q.length >= Math.min(6, vad / 3), `tekrar ${q.length} soru, ${vad} öğe`); q.forEach(s => bak(s, "tekrar"));
    for (const tur of ["zayif", "cekim", "dinle", "kelime"]) O.serbestKur(K, og, biten, tur, { r }).forEach(s => bak(s, tur));
  }
});
dene("futurum perfectum yalnız tanınır; ana fiil sorusu küçük cümlenin fiilini doğru saymaz", () => {
  const og = Object.fromEntries(Object.values(K.n).filter(n => n.tani).map(n => ["g:" + n.id, { s: 90, d: 5, t: 60, n: 5, l: 0, v: 70 }])), biten = Object.fromEntries(K.sira.map(x => [x, 1])); assert.equal(Object.keys(og).length, 5);
  for (let t = 0; t < 40; t++) for (const s of [...O.tekrarKur(K, og, biten, 100, { r: rasgele(t) }), ...O.dersKur(K, "la04-4", { no: t % 2, r: rasgele(t) }), ...O.dersKur(K, "la16-5", { no: t % 2, r: rasgele(t) })]) {
    if (s.og.some(a => K.n[a.slice(2)] && K.n[a.slice(2)].tani && a[0] === "g")) assert.ok(!["cekim", "yaz"].includes(s.t) && s.yon !== "ty", JSON.stringify(s));
    if (s.c && (s.yon === "ty" || s.t === "yaz")) assert.ok(!K.c[s.c].p.some(p => p[2].startsWith("futp.")), K.c[s.c].y);
  }
  let n = 0;
  for (const c of Object.values(K.c)) for (const s of A.cozumle(K, c).filter(s => s.tur === "anafiil")) {
    n++; const cn = c.c[s.f]; for (const i of s.i) { assert.notEqual(c.c[i], cn, c.y); assert.ok(K.k[c.p[i][1]].t === "f" || c.p[i][2].startsWith("epp."), c.y); }
    assert.equal(c.p.filter((p, i) => c.c[i] === c.c[s.i[0]] && K.k[p[1]].t === "f" && !p[2].startsWith("epp.")).length, 1, c.y);
  }
  assert.ok(n > 40, "ana fiil sorusu: " + n);
});
dene("kelime paketleri: ünite dersi ve sınavı paket kelimesi sormaz; paket yalnız öğrettiklerini sınar", () => {
  const pk = w => !Number.isInteger(K.k[w].u), bak = (q, yer) => { for (const s of q) { if (s.k) assert.ok(!pk(s.k), `${yer}: ${s.k}`); if (s.c) assert.ok(!K.c[s.c].p.some(p => pk(p[1])), `${yer}: ${K.c[s.c].y}`); } };
  for (let t = 0; t < 8; t++) for (const u of K.acik.filter(u => !u.pk)) { for (const d of u.ders) bak(O.dersKur(K, d.id, { no: t % 2, r: rasgele(d.id + t) }), d.id); bak(O.sinavKur(K, u.no, { r: rasgele("s" + t) }), u.id + "-s"); }
  for (const u of K.acik.filter(u => u.pk)) {
    assert.equal(u.nk, 10, u.id); const q = O.sinavKur(K, u.no, { r: rasgele(u.id) }), W = new Set(u.ders.flatMap(d => K.d[d.id].yeni)); assert.equal(q.length, 15, u.id);
    for (const w of W) assert.ok(q.some(s => !s.c && s.k === w), `${u.id}: ${w} sınavda yok`);
    for (const d of u.ders) for (const w of K.d[d.id].yeni) assert.ok(O.dersKur(K, d.id, { no: 0, r: rasgele(w) }).some(s => s.t === "tanit" && s.k === w), w);
  }
});
dene("şıklı sorularda ikinci bir doğru cevap yok", () => {
  for (const [s, yer] of sorular) {
    if (s.t !== "sec" || s.tur === "hazir") continue;
    if (s.tur === "bosluk") { const ya = (K.c[s.c].ya || []).filter(x => x[0] === s.i).map(x => x[1].toLowerCase()); assert.ok(!s.x.some(x => ya.includes(x.toLowerCase())), `${yer}: ${K.c[s.c].y} ${s.x}`); }
    if (s.tur === "uyum") {                                  // cümle dışında da tek doğru: poētae + bonī, bonae olamaz
      const w = K.k[s.k], o = K.k[s.o], T = Object.keys(o.f).flatMap(z => o.f[z].map((b, i) => [z, i, A.duz(b)])).filter(([z, i]) => i < 5 && (!w.sy || z === "p"));
      if (s.yon === "ty") { const uyan = new Set(T.filter(([, , b]) => b === s.ad).map(([z, i]) => A.duz(w.f[z + o.c][i]))); assert.equal(s.x.filter(x => uyan.has(x)).length, 1, `${yer}: ${s.ad} ${s.x}`); }
      else { const uyan = new Set(T.filter(([z, i, b]) => { const f = A.duz(w.f[z + o.c][i]); return `${b} ${f}` === s.soru || `${f} ${b}` === s.soru; }).map(([z, i]) => `${w.a[0]} ${o.tr[w.sy ? "s" : z][i]}`)); assert.equal(s.x.filter(x => uyan.has(x)).length, 1, `${yer}: ${s.soru} ${s.x}`); }
    }
    if (s.tur === "bicim" && A.esdeger(K.k[s.k], s.e)) {       // “idik” sorulurken fuimus, fuimus sorulurken “idik” şık olamaz
      const w = K.k[s.k], x = A.esdeger(w, s.e), yanlis = s.yon === "ty" ? A.duz(A.bicim(K, w, x)) : A.anlam(K, w, x); assert.ok(!s.x.includes(yanlis), `${yer}: ${s.soru} → ${s.x}`);
    }
    if (s.tur === "bicim" && s.yon === "ty") {               // "şarkı söylüyorduk" -> yalnız bir şık bu anlamı taşır
      const w = K.k[s.k], tum = Object.keys(w.f).flatMap(z => w.f[z].map((b, i) => [A.duz(b), w.tr[z][i]]));
      const uyan = s.x.filter(x => tum.some(([b, a]) => b === x && a === s.soru)); assert.equal(uyan.length, 1, `${yer}: ${s.soru} → ${uyan}`);
    }
    if (s.tur === "bicim" && s.yon === "yt") {
      const w = K.k[s.k], an = new Set(Object.keys(w.f).flatMap(z => w.f[z].map((b, i) => A.duz(b) === s.soru ? w.tr[z][i] : null)).filter(Boolean));
      assert.equal(s.x.filter(x => an.has(x)).length, 1, `${yer}: ${s.soru} → ${s.x}`);
    }
  }
});
dene("durum dökümü: boş hesapta da çalışır, sayılar tutar, cihaz kimliği ve kendi kelimeleri sızmaz", () => {
  const p = P.bosProfil(), D = P.dilBolumu(p, "la"); assert.match(durumMetni(K, p, 100), /Zorlandığım konu ya da kelime kaydı yok/);
  D.og["w:servus"] = T.isle(T.isle(null, 90, 3), 95, 1); D.og["g:i2-nom"] = T.isle(null, 99, 1); D.og["w:canto"] = T.isle(null, 99, 3); D.og["w:kendi-1"] = T.isle(null, 99, 1); D.kel["kendi-1"] = { l: "gizli", a: "x", at: 1 };
  D.ders["la02-1"] = { n: 1, b: 55, at: 1 }; D.ders["la05-h"] = { n: 1, b: 75, i: 50, ia: 1, at: 1 }; D.ders["la02-s"] = { n: 1, b: 90, at: 1 }; p.gun[100] = { cihaz9x: { x: 10, s: 600, d: 9, y: 1 } };
  const m = durumMetni(K, p, 100, "2. ünite"); assert.deepEqual(zorlar(D.og, "w:").map(x => x[0]), ["w:servus", "w:kendi-1"]);
  for (const r of [/Sırada: 2\. ünite/, new RegExp(`Ders: 1/${K.sira.length}`), /2:90/, /Son 7 gün: 1 gün çalışma, 10 dakika, 10 soruda %90/, /Cassandra: yardımsız ilk okuyuş %50, en iyi %75/, /la02-1 .* %55/, /kelimeler: servus$/m]) assert.match(m, r);
  assert.ok(!/cihaz9x|gizli|undefined|NaN/.test(m), m);
});
const say = {}; for (const [s] of sorular) { const a = s.t + (s.tur ? ":" + s.tur : "") + (s.yon ? ":" + s.yon : ""); say[a] = (say[a] || 0) + 1; }
console.log("    türler:", Object.entries(say).map(([a, b]) => `${a} ${b}`).join(", "));
dene("konu seçerek alıştırma: yalnız seçilen üniteler, tekrarsız, istenen sayıda", () => {
  const b = Object.fromEntries(K.sira.map(x => [x, 1]));
  for (const u of K.acik) for (const n of [10, 20, 40]) for (const ses of [true, false]) {
    const q = O.konuKur(K, {}, b, { u: [u.no], yanlis: false, n }, { r: rasgele(`k${u.no}${n}${ses}`), ses });
    assert.ok(q.length <= n && q.length >= Math.min(n, 14), `${u.no}. ünite ${n}: ${q.length}`);
    for (const s of q) { if (s.c) assert.equal(K.c[s.c].u, u.no); if (s.x) { assert.equal(s.x.length, 5); assert.equal(new Set(s.x).size, 5); } for (const a of s.og) if (a[0] === "g" && !s.c) assert.equal(K.n[a.slice(2)].u, u.no); }
  }
  const og = { "w:servus": T.isle(null, 100, 1), "w:dominus": T.isle(null, 100, 3), "g:i2-nom": T.isle(null, 100, 3) }, w = Object.keys(K.k);
  assert.ok(w.includes("servus") && w.includes("dominus"));
  const q = O.konuKur(K, og, b, { u: [7, 8, 9], yanlis: true, n: 20 }, { r: rasgele("y") });
  assert.ok(q.length); for (const s of q) assert.ok(s.og.includes("w:servus") , JSON.stringify(s));
  assert.equal(O.konuKur(K, {}, b, { u: [2], yanlis: true, n: 20 }, { r: rasgele("z") }).length, 0);
});
dene("her metnin madalyonunda bir şekil var, ikisi aynı değil", () => {
  const S = readFileSync(new URL("js/ekran/okuma.js", kok), "utf8").match(/const SEKIL = \{([\s\S]*?)\n\};/)[1], M = Object.fromEntries([...S.matchAll(/"?([a-z0-9-]+)"?: "([^"]+)"/g)].map(x => [x[1], x[2]]));
  for (const id of [...K.acik.flatMap(u => Kr.metinler(u).map(m => m.id)), ...K.oku.map(m => m.id)]) assert.ok(M[id], id + " şekilsiz");
  assert.equal(new Set(Object.values(M)).size, Object.keys(M).length, "aynı şekil iki metinde");
});
dene("mors: kodlar standartla aynı, dersler ve sorular tutarlı", () => {
  // ITU-R M.1677-1'den ayrıca yazıldı (tablodan kopyalanmadı)
  const ITU = "a.- b-... c-.-. d-.. e. f..-. g--. h.... i.. j.--- k-.- l.-.. m-- n-. o--- p.--. q--.- r.-. s... t- u..- v...- w.-- x-..- y-.-- z--.. 0----- 1.---- 2..--- 3...-- 4....- 5..... 6-.... 7--... 8---.. 9----.";
  for (const x of ITU.split(" ")) assert.equal(Mo.KOD[x[0].toUpperCase()], x.slice(1), x);
  for (const [h, k] of [[".", ".-.-.-"], [",", "--..--"], ["?", "..--.."], ["/", "-..-."], ["-", "-....-"], ["basla", "-.-.-"], ["bekle", ".-..."], ["anlasildi", "...-."], ["bitti", ".-.-."], ["kapat", "...-.-"], ["hata", "........"], ["Ç", "-.-.."], ["Ğ", "--.-."], ["Ö", "---."], ["Ş", ".--.."], ["Ü", "..--"]]) assert.equal(Mo.KOD[h], k, h);
  assert.equal(Mo.KOD.sos, Mo.KOD.S + Mo.KOD.O + Mo.KOD.S);
  const H = Object.keys(Mo.KOD); assert.equal(new Set(Object.values(Mo.KOD)).size, H.length, "aynı kod iki kez"); for (const h of H) assert.equal(Mo.coz(Mo.KOD[h]), h);
  assert.deepEqual([...Mo.TUM].sort(), [...H].sort()); assert.equal(new Set(Mo.TUM).size, Mo.TUM.length);
  // PARIS + kelime arası = 50 birim (hız tanımı)
  const c = Mo.cizelge([...Mo.metinDizi("paris"), null], "tam", 1); assert.equal(c.sure + 3, 50);
  assert.deepEqual(Mo.cizelge(["A"], "yavas", 1), { vur: [[0, 1], [2, 3]], sure: 5 });
  assert.deepEqual(Mo.metinDizi("Işık iki"), ["I", "Ş", "I", "K", null, "I", "K", "I"]);
  let bilinen = [];
  for (const d of Mo.DERSLER) {
    const hav = new Set([...bilinen, ...d.h]);
    for (const w of d.w ? d.w.split(" ") : []) { assert.ok(Mo.harfler(w).length === [...w].length, w); for (const h of Mo.harfler(w)) assert.ok(hav.has(h), `${d.id} ${w}: ${h} öğretilmedi`); assert.ok(Mo.harfler(w).some(h => d.h.includes(h)), `${d.id} ${w}: yeni harf yok`); }
    for (let t = 0; t < 200; t++) for (const once of [bilinen, []]) {
      const Q = Mo.dersKur(d, once, rasgele(`${d.id}${t}`)), g = new Set(once);
      assert.ok(Q.length >= 13 && Q.length <= 36, `${d.id} ${Q.length}`);
      for (const q of Q) {
        if (q.t === "tanit") g.add(q.h); const hs = q.w ? Mo.harfler(q.w) : [q.h]; for (const h of hs) assert.ok(g.has(h), `${d.id}: ${h} tanıtılmadan soruldu`);
        if (q.x) { assert.ok(q.x.includes(q.h)); for (const x of q.x) assert.ok(g.has(x), `${d.id}: ${x} tanıtılmadan şık oldu`); assert.equal(new Set(q.x).size, q.x.length); assert.ok(q.x.length >= 2 && q.x.length <= 5, `${d.id} ${q.x}`); for (const x of q.x) assert.equal(!!Mo.ISARET[x], !!Mo.ISARET[q.h]); }
        if (q.tus) for (const h of hs) assert.ok(q.tus.includes(h));
      }
      for (const h of d.h) assert.ok(Q.some(q => q.t === "duy" && q.h === h) && Q.some(q => q.t === "bas" && q.h === h));
    }
    bilinen = [...bilinen, ...d.h];
  }
  const og = {}; for (const h of Mo.TUM) og["m:" + h] = T.isle(null, 100, h === "Q" ? 1 : 3);
  const Q = Mo.tekrarKur(og, rasgele("t"), { gun: og["m:Q"].v }); assert.ok(Q.some(q => q.h === "Q") && !Q.some(q => q.h === "E"));
  assert.equal(Mo.tekrarKur(og, rasgele("t"), { gun: 100 }).length, 21);
  const V = Mo.tekrarKur(og, rasgele("v"), { gun: 200 }); assert.ok(V.filter(q => q.t === "bas" && q.h).every(q => V.some(z => z.t === "duy" && z.h === q.h)), "yalnız gönderilen harf var");
  for (const [a, b, k] of [["TOST", "OST", "T"], ["TANE", "TANE", ""], ["TANE", "TENE", "A"], ["KARA", "KRA", "A"], ["SAAT", "SAT", "A"], ["MASA", "", "MASA"], ["ET", "TE", "E"], ["ATOM", "ATOMO", ""]]) assert.equal(Mo.kacan(a, b).join(""), k, a + " " + b);
  assert.equal(Mo.coz("......."), "hata"); assert.equal(Mo.coz("......"), null);
});
console.log(`${n} deneme geçti, ${sorular.length} soru denetlendi`);
