// Mors kodu: dersler, tekrar, serbest çalışma. Dillerden ayrı durur; kaydı P.dil.mo'da, aynı seri ve dakikaya sayılır.
import { $, $$, esc, ikon, bildir, titre } from "../yardim.js";
import { git, geri, degistir } from "../yon.js";
import { P, D, ayar, ayarla, bugun, ogeIsle, dersBitti, gunEkle, sureTut } from "../depo.js";
import { oturumPuan } from "../cekirdek/puan.js";
import { rasgele } from "../cekirdek/rasgele.js";
import { KOD, ISARET, DERSLER, dersAd, gorunen, altAd, harfler, metinDizi, dersKur, tekrarKur, kacan } from "../cekirdek/mors.js";
import { cal, sus, manipl, sesAyarla, sesHazirla, sesBirak } from "../manipl.js";

const MO = "mo";
/** Kaydı okur ama yoksa açmaz. */
export function morsDurum() {
  const d = P.dil[MO] || {}, og = d.og || {}, dr = d.ders || {}, b = bugun();
  return { og, dr, bek: Object.values(og).filter(k => k.v <= b).length, bilinen: Object.keys(og).map(a => a.slice(2)).filter(h => KOD[h]), sira: DERSLER.find(x => !dr[x.id]) };
}
/** "Durumumu kopyala"ya eklenen satır. */
export function morsOzet() {
  const S = morsDurum(), n = DERSLER.filter(d => S.dr[d.id]).length; if (!n && !S.bilinen.length) return "";
  const z = Object.entries(S.og).filter(([, k]) => k.l > 0 || k.s < 1.29).sort((a, b) => (b[1].l || 0) - (a[1].l || 0) || a[1].s - b[1].s).slice(0, 10).map(([a]) => gorunen(a.slice(2)));
  return `Mors kodu: ${n}/${DERSLER.length} ders, ${S.bilinen.length} işaret, ${S.bek} bekleyen${z.length ? `, zorlandıklarım: ${z.join(" ")}` : ""}`;
}
const okunur = k => [...k].map(x => x === "-" ? "çizgi" : "nokta").join(" ");
const sekil = (k, c = "") => `<span class="mkod ${c}" role="img" aria-label="${okunur(k)}">${[...k].map(x => `<i class="${x === "-" ? "c" : "n"}"></i>`).join("")}</span>`;
const lamba = (ad = "Yeniden çal") => `<button type="button" class="lamba" data-cal aria-label="${ad}">${ikon("oyna")}</button>`;
const isikla = e => a => e && e.classList.toggle("yan", a);

export function morsEkrani(kap) {
  const S = morsDurum(), n = Object.keys(S.dr).length, si = S.sira, no = si && DERSLER.indexOf(si) + 1;
  sesAyarla(ayar("morsSes"));
  kap.innerHTML = `<div class="bar"><button type="button" class="kd" data-geri aria-label="Geri">${ikon("geri")}</button><h1>Mors kodu</h1></div><div class="sayfa" style="padding-top:4px">
    ${S.bek ? `<p>${S.bek} işaret tekrar bekliyor.</p>` : n ? "" : `<p>Harfleri nokta çizgi sayarak değil, kulağınla öğreneceksin. Duyduğunu seçer, sonra düğmeye basarak kendin gönderirsin. Bir ders beş dakika kadar.</p>`}
    <div class="sira" style="margin-top:16px">${S.bek ? `<button type="button" class="d ana" data-tek style="flex:1">Tekrara başla</button>` : ""}${si ? `<button type="button" class="d${S.bek ? "" : " ana"}" data-d="${si.id}" style="flex:1">${no}. ders: ${esc(dersAd(si))}</button>` : ""}${!S.bek && S.bilinen.length ? `<button type="button" class="d" data-tek style="flex:1">Karışık çalış</button>` : ""}</div>
    <h2>Dersler</h2><ul class="liste">${DERSLER.map((d, i) => `<li><button type="button" data-d="${d.id}"><span class="g"><b>${i + 1}. ${esc(dersAd(d))}</b>${S.dr[d.id] ? `<small>En iyi sonucun yüzde ${S.dr[d.id].b}</small>` : ""}</span>${ikon(S.dr[d.id] ? "onay" : "ileri")}</button></li>`).join("")}</ul>
    <h2>Serbest</h2><ul class="liste"><li><button type="button" data-ser><span class="g"><b>Gönder ve çevir</b><small>Düğmeyle istediğini gönder ya da yazdığını Mors olarak dinle</small></span>${ikon("ileri")}</button></li></ul>
    <h2>Harf arası boşluk</h2><p class="soluk">Harflerin kendi hızı değişmez, yalnız araları açılır. Kelimeleri rahat duyunca kısalt.</p><div class="sekm" role="group" aria-label="Harf arası boşluk">${[["yavas", "Uzun"], ["orta", "Orta"], ["tam", "Gerçek hız"]].map(([k, a]) => `<button type="button" data-hiz="${k}" aria-pressed="${ayar("morsHiz") === k}">${a}</button>`).join("")}</div>
    <h2>Tablo</h2><p class="soluk">Dokununca çalar.</p><div class="mtab">${DERSLER.flatMap(d => d.h).filter(h => !ISARET[h]).sort(sirala).map(hucre).join("")}</div>
    <h3 style="font-size:17px;margin:22px 0 8px">Telsiz işaretleri</h3><div class="mtab gen">${Object.keys(ISARET).map(hucre).join("")}</div>
    <p class="soluk kucuk" style="margin-top:22px">Kodlar uluslararası standarda göre (ITU-R M.1677-1). Ç, Ğ, Ö, Ş ve Ü o standartta yok; burada Türkçe için yaygın olan karşılıkları var.</p></div>`;
  $("[data-geri]", kap).onclick = geri;
  $$("[data-d]", kap).forEach(b => b.onclick = () => { sesHazirla(); git("morsders", { id: b.dataset.d }); });
  $$("[data-tek]", kap).forEach(b => b.onclick = () => { sesHazirla(); git("morsders", { tekrar: true }); });
  $("[data-ser]", kap).onclick = () => git("morsserbest");
  $$("[data-hiz]", kap).forEach(b => b.onclick = () => { ayarla("morsHiz", b.dataset.hiz); $$("[data-hiz]", kap).forEach(z => z.setAttribute("aria-pressed", z === b)); });
  $$("[data-h]", kap).forEach(b => b.onclick = () => cal([b.dataset.h], { isik: isikla(b) }));
  return sesBirak;
}
const sira1 = h => /\d/.test(h) ? 2 : h.toLowerCase() === h.toUpperCase() ? 3 : 1;
const sirala = (a, b) => sira1(a) - sira1(b) || a.localeCompare(b, "tr");
const hucre = h => `<button type="button" data-h="${esc(h)}"><b>${esc(gorunen(h))}</b>${sekil(KOD[h])}</button>`;

// ---------- ders ve tekrar ----------
export function morsDersEkrani(kap, v) {
  const S = morsDurum(), d = v.id && DERSLER.find(x => x.id === v.id), r = rasgele(v.tohum || Date.now()), hiz = ayar("morsHiz");
  const Q = (d ? dersKur(d, S.bilinen, r) : tekrarKur(S.og, r, { gun: bugun() })).map(s => ({ s, ilk: true })), O = { i: 0, dogru: 0, toplam: Q.filter(q => q.s.t !== "tanit").length, yanlis: new Set(), sure: 0, son: Date.now(), yS: 0, yD: 0, yY: 0, ya: 0 };
  let kopar = null, zam = 0, bitti = false;
  const say = () => { const n = Date.now(); O.sure += Math.min(60, (n - O.son) / 1000); O.son = n; };
  const yazGun = () => { say(); const s = Math.round(O.sure - O.yS), a = O.dogru - O.yD, y = O.ya - O.yY; if (a + y > 0) { gunEkle({ s, d: a, y }); O.yS += s; O.yD += a; O.yY += y; } };
  const temizle = () => { clearTimeout(zam); if (kopar) kopar(); kopar = null; sus(); };
  sesAyarla(ayar("morsSes"));
  kap.innerHTML = `<div class="ders"><div class="dust"><button type="button" class="kd" data-kapat aria-label="Kapat">${ikon("kapat")}</button><div class="ilerleme" role="progressbar" aria-label="İlerleme"><i style="width:0"></i></div><button type="button" class="kd" data-ses></button></div><div class="soru"><div></div></div><div class="dalt"><div></div></div></div>`;
  const govde = $(".soru>div", kap), alt = $(".dalt", kap), sd = $("[data-ses]", kap);
  const sesCiz = () => { const a = ayar("morsSes"); sd.innerHTML = ikon(a ? "ses" : "sessiz"); sd.setAttribute("aria-label", a ? "Sesi kapat, ışıktan oku" : "Sesi aç"); };
  sesCiz(); sd.onclick = () => { ayarla("morsSes", !ayar("morsSes")); sesAyarla(ayar("morsSes")); sesCiz(); if (!ayar("morsSes")) bildir("Ses kapalı: lambanın yanıp sönmesinden oku"); };
  $("[data-kapat]", kap).onclick = geri;
  const altCiz = (c, ic) => { alt.className = "dalt" + (c ? " " + c : ""); $("div", alt).innerHTML = ic; };
  const ileri = () => { temizle(); O.i++; goster(); };

  function goster() {
    if (O.i >= Q.length) return bitir();
    $(".ilerleme i", kap).style.width = `${100 * O.i / Q.length}%`; const q = Q[O.i], s = q.s;
    govde.parentElement.scrollTop = 0;
    ({ tanit, duy, bas, yaz })[s.t](q, s);
  }
  /** notlar: {harf: 1 | 2 | 3} */
  function sonuc(q, dogru, notlar, acik = "", dinle = null) {
    say(); titre(dogru ? 15 : [30, 40, 30]);
    if (q.ilk) { dogru ? O.dogru++ : O.ya++; const n = Object.fromEntries(Object.entries(notlar).map(([h, x]) => ["m:" + h, x])); if (Object.keys(n).length) ogeIsle(n, MO); }
    if (!dogru) { for (const h in notlar) if (notlar[h] === 1) O.yanlis.add(h); if (q.ilk) Q.push({ s: q.s, ilk: false }); }
    if (dogru) { altCiz("iyi", `<h3>Doğru</h3>`); zam = setTimeout(ileri, 850); return; }
    altCiz("kotu", `<div class="ust"><div><h3>Olmadı</h3><div class="acik">${acik}</div></div></div><div class="sira">${dinle ? `<button type="button" class="d ikinci" data-dinle>Dinle</button>` : ""}<button type="button" class="d" data-devam>Devam</button></div>`);
    $("[data-devam]", alt).onclick = ileri; if (dinle) $("[data-dinle]", alt).onclick = dinle;
    $("[data-devam]", alt).focus({ preventScroll: true });
  }
  const harfAcik = h => `<p><b>${esc(gorunen(h))}</b> ${sekil(KOD[h])}</p>`;
  const MANIPL = `<button type="button" class="manipl" aria-label="Maniple: kısa bas nokta, uzun bas çizgi"></button>`;

  function tanit(q, s) {
    const a = altAd(s.h);
    govde.innerHTML = `<p class="yon">${S.bilinen.includes(s.h) ? "" : `Yeni ${ISARET[s.h] ? "işaret" : "harf"}. `}Dinle, sonra sen gönder</p>${d && d.not && d.h[0] === s.h ? `<p class="mnot">${esc(d.not)}</p>` : ""}<div class="mbuyuk${ISARET[s.h] ? " uzun" : ""}">${esc(gorunen(s.h))}</div>${a ? `<p class="malt">${esc(a)}</p>` : ""}<div class="mgos">${sekil(KOD[s.h], KOD[s.h].length > 5 ? "orta" : "buyuk")}</div>${lamba("Dinle").replace("lamba", "lamba ufak")}<p class="mgel" aria-live="polite"></p><div class="itici"></div>${MANIPL}`;
    const L = $(".lamba", govde), gel = $(".mgel", govde), c = () => cal([s.h], { isik: isikla(L) }); L.onclick = c;
    altCiz("", `<button type="button" class="d ana genis" data-devam>Devam</button>`); $("[data-devam]", alt).onclick = ileri;
    kopar = manipl($(".manipl", govde), { vur: k => { gel.innerHTML = sekil(k); }, harf: (h, k) => { gel.innerHTML = h === s.h ? `${sekil(k)} <b class="iyi">Oldu</b>` : `${sekil(k)} ${esc(neOldu(s.h, h, k))}`; } });
    zam = setTimeout(c, 350);
  }
  function duy(q, s) {
    const isr = !!ISARET[s.h];
    govde.innerHTML = `<p class="yon">${isr ? "Bu işaret ne diyor?" : "Hangisini duydun?"}</p>${lamba()}<div class="itici"></div><div class="${isr ? "siklar" : "msik"}">${s.x.map(h => `<button type="button" class="${isr ? "sik" : ""}" data-x="${esc(h)}">${esc(gorunen(h))}</button>`).join("")}</div>`;
    const L = $(".lamba", govde), c = () => cal([s.h], { isik: isikla(L) }); L.onclick = c; altCiz("", ""); zam = setTimeout(c, 300);
    let oldu = false;
    const sec = b => {
      if (oldu) return; oldu = true; temizle(); const h = b.dataset.x, dg = h === s.h;
      $$("[data-x]", govde).forEach(x => { x.disabled = true; if (x.dataset.x === s.h) x.classList.add("d1"); else if (x === b) x.classList.add("y1"); });
      sonuc(q, dg, dg ? { [s.h]: 3 } : { [s.h]: 1 }, `<p>Duyduğun:</p>${harfAcik(s.h)}<p>Seçtiğin:</p>${harfAcik(h)}`, async () => { if (await cal([s.h], { isik: isikla(L) })) await new Promise(r => setTimeout(r, 500)); if (O.i < Q.length && Q[O.i] === q) cal([h], { isik: isikla(L) }); });
    };
    $$("[data-x]", govde).forEach(b => b.onclick = () => sec(b));
    tusla(e => { const b = $$("[data-x]", govde)["12345".indexOf(e.key)]; if (e.key && b && !s.x.includes(e.key)) sec(b); else { const h = !isr && harfler(e.key.length === 1 ? e.key : "")[0], y = h && $$("[data-x]", govde).find(x => x.dataset.x === h); if (y) sec(y); } });
  }
  function bas(q, s) {
    const H = s.w ? harfler(s.w) : [s.h], tek = !s.w; let i = 0, hata = 0, dondu = false; const N = {};
    govde.innerHTML = `<p class="yon">${tek ? "Bunu gönder" : "Kelimeyi harf harf gönder"}</p><div class="mbuyuk${tek && !ISARET[s.h] ? "" : " uzun"}">${tek ? esc(gorunen(s.h)) : [...s.w].map(h => `<span>${esc(h)}</span>`).join("")}</div><p class="mgel" aria-live="polite">Kısa bas nokta, uzun bas çizgi${matchMedia("(hover:hover)").matches ? ". Boşluk tuşu da olur" : ""}</p><div class="itici"></div>${MANIPL}`;
    const gel = $(".mgel", govde), SP = $$(".mbuyuk span", govde), M = $(".manipl", govde), isaretle = () => SP.forEach((x, j) => { x.className = j < i ? "gec" : j === i ? "sim" : ""; }); isaretle();
    const bit = dg => {
      if (dondu) return; dondu = true; clearTimeout(zam); M.disabled = true;
      sonuc(q, dg, N, dg ? "" : `<p>${tek ? "Doğrusu:" : "Takıldığın harf:"}</p>${harfAcik(H[i])}`, () => cal([H[i]], { isik: isikla(M) }));
    };
    altCiz("", `<button type="button" class="d genis" data-bil>Bilmiyorum</button>`); $("[data-bil]", alt).onclick = () => { N[H[i]] = 1; bit(false); };
    kopar = manipl(M, { vur: k => { if (!dondu) gel.innerHTML = sekil(k); }, harf: (h, k) => {
      if (dondu) return;
      if (h === H[i]) { N[h] = Math.min(N[h] || 3, hata ? 2 : 3); hata = 0; i++; isaretle(); gel.innerHTML = `${sekil(k)} <b class="iyi">${esc(gorunen(h))}</b>`; if (i === H.length) bit(true); return; }
      if (++hata > 1) { N[H[i]] = 1; return bit(false); }
      gel.innerHTML = `${sekil(k)} ${esc(neOldu(H[i], h, k))}`;
    } });
  }
  function yaz(q, s) {
    let y = [];
    govde.innerHTML = `<p class="yon">Duyduğun kelimeyi yaz</p>${lamba()}<div class="myaz" aria-live="polite"></div><div class="itici"></div><div class="mtus">${s.tus.map(h => `<button type="button" data-t="${esc(h)}">${esc(h)}</button>`).join("")}<button type="button" data-sil aria-label="Sil">${ikon("sil")}</button></div>`;
    const L = $(".lamba", govde), Y = $(".myaz", govde), c = () => cal(metinDizi(s.w), { hiz, isik: isikla(L) }); L.onclick = c;
    altCiz("", `<button type="button" class="d ana genis" data-is disabled>Kontrol et</button>`);
    const ciz = () => { Y.textContent = y.join(""); $("[data-is]", alt).disabled = !y.length; }, ekle = h => { if (y.length < 14) y.push(h); ciz(); }, sil = () => { y.pop(); ciz(); };
    const kontrol = () => {
      if (!y.length) return; temizle(); const H = harfler(s.w), dg = H.join("") === y.join(""), k = kacan(s.w, y.join(""));
      $$(".mtus button", govde).forEach(b => b.disabled = true); if (dg) Y.textContent = s.w;
      sonuc(q, dg, dg ? Object.fromEntries(H.map(h => [h, 3])) : Object.fromEntries([...new Set(k)].map(h => [h, 1])), `<p>Doğrusu <b>${esc(s.w)}</b>, sen <b>${esc(y.join(""))}</b> yazdın.</p>${[...new Set(k)].slice(0, 3).map(harfAcik).join("")}`, c);
    };
    $$("[data-t]", govde).forEach(b => b.onclick = () => ekle(b.dataset.t)); $("[data-sil]", govde).onclick = sil; $("[data-is]", alt).onclick = kontrol;
    tusla(e => { if (e.key === "Backspace") return sil(); if (e.key === "Enter" && !e.target.closest("button")) return kontrol(); const h = e.key.length === 1 && harfler(e.key)[0]; if (h && s.tus.includes(h)) ekle(h); });
    zam = setTimeout(c, 350);
  }
  function tusla(f) { const g = e => { if (!e.ctrlKey && !e.metaKey && !e.altKey) f(e); }; document.addEventListener("keydown", g); kopar = () => document.removeEventListener("keydown", g); }

  function bitir() {
    bitti = true; temizle(); yazGun(); const oran = O.toplam ? Math.round(100 * O.dogru / O.toplam) : 0, puan = oturumPuan(d ? "ders" : "tekrar", O.dogru, O.toplam), once = d && S.dr[d.id];
    if (d) dersBitti(d.id, oran, false, MO); gunEkle({ x: puan, o: 1 });
    const son = d && morsDurum().sira, yn = [...O.yanlis];
    kap.innerHTML = `<div class="sonuc"><h1>${d ? "Ders bitti" : "Tekrar bitti"}</h1><p>${oran === 100 ? "Hiç yanlışın yok." : d && oran < 80 && !once ? "Yeni harflere geçmeden bu dersi bir kez daha yapman iyi olur." : yn.length ? "Yanlışların tekrar listene girdi." : ""}</p>
      <div class="sayilar"><div><b>${O.dogru}/${O.toplam}</b><span>ilk denemede doğru</span></div><div><b>+${puan}</b><span>puan</span></div><div><b>${Math.max(1, Math.round(O.sure / 60))}</b><span>dakika</span></div></div>
      ${yn.length ? `<h2 style="font-size:18px;margin-bottom:10px">Bir daha dinle</h2><div class="mtab${yn.some(h => ISARET[h]) ? " gen" : ""}">${yn.map(hucre).join("")}</div>` : ""}
      <div class="sira msonuc" style="margin-top:28px">${d && oran < 80 ? `<button type="button" class="d ana" data-yine style="flex:1">Yeniden yap</button>` : ""}${son ? `<button type="button" class="d${oran < 80 ? "" : " ana"}" data-son style="flex:1">Sıradaki ders</button>` : ""}<button type="button" class="d${d && (son || oran < 80) ? "" : " ana"}" data-bit style="flex:1">Bitir</button></div></div>`;
    $$("[data-h]", kap).forEach(b => b.onclick = () => cal([b.dataset.h], { isik: isikla(b) }));
    $("[data-bit]", kap).onclick = geri; const a = $("[data-son]", kap), y = $("[data-yine]", kap); if (a) a.onclick = () => degistir("morsders", { id: son.id }); if (y) y.onclick = () => degistir("morsders", { id: d.id });
  }
  globalThis.DIL.mors = { simdi: () => bitti ? null : Q[O.i] && Q[O.i].s, i: () => O.i };     // denemeler için
  goster();
  return () => { temizle(); sesBirak(); if (!bitti) yazGun(); };
}
/** Yanlış gönderilen harf için kısa yol gösterme. */
export function neOldu(istenen, h, kod) {
  const k = KOD[istenen];
  if (kod.length === k.length && [...k].every((x, i) => x === kod[i] || (x === "-" && kod[i] === "."))) return "Çizgiyi daha uzun bas";
  if (kod.length === k.length && [...k].every((x, i) => x === kod[i] || (x === "." && kod[i] === "-"))) return "Noktayı daha kısa bas";
  if (kod.length < k.length && k.startsWith(kod)) return "Yarım kaldı, arada bekleme";
  return h ? `Bu ${gorunen(h)} oldu, yeniden dene` : "Böyle bir harf yok, yeniden dene";
}

// ---------- serbest ----------
export function morsSerbestEkrani(kap) {
  let y = ""; const dur = sureTut(); sesAyarla(true);
  kap.innerHTML = `<div class="bar"><button type="button" class="kd" data-geri aria-label="Geri">${ikon("geri")}</button><h1>Gönder ve çevir</h1></div><div class="sayfa" style="padding-top:4px">
    <h2 style="margin-top:8px">Gönder</h2><p class="soluk">Kısa bas nokta, uzun bas çizgi. Biraz bekleyince harf biter, daha uzun bekleyince kelime.</p><div class="mcik" aria-live="polite"></div><p class="mgel"></p><button type="button" class="manipl" aria-label="Maniple: kısa bas nokta, uzun bas çizgi"></button><div class="sira" style="justify-content:center;margin-top:16px"><button type="button" class="d kucuk" data-geral>Son harfi sil</button><button type="button" class="d kucuk" data-tem>Temizle</button></div>
    <h2>Çevir</h2><input class="giris" id="mors-yazi" maxlength="80" autocomplete="off" placeholder="Bir şey yaz" aria-label="Mors koduna çevrilecek yazı" style="margin-top:4px"><div class="mcev"></div><button type="button" class="d ana genis" data-cal disabled style="margin-top:14px">Dinle</button></div>`;
  const cik = $(".mcik", kap), gel = $(".mgel", kap), ciz = () => { cik.textContent = y || " "; }; ciz();
  const kopar = manipl($(".manipl", kap), { vur: k => { gel.innerHTML = sekil(k); }, harf: (h, k) => { gel.innerHTML = h ? "" : `${sekil(k)} Böyle bir harf yok`; if (h) { y += ISARET[h] ? ` [${gorunen(h)}] ` : h; y = y.slice(-120); ciz(); } }, bosluk: () => { if (y && !y.endsWith(" ")) { y += " "; ciz(); } } });
  $("[data-geral]", kap).onclick = () => { y = y.trimEnd(); y = y.endsWith("]") ? y.slice(0, y.lastIndexOf("[")).trimEnd() : y.slice(0, -1); gel.textContent = ""; ciz(); }; $("[data-tem]", kap).onclick = () => { y = ""; gel.textContent = ""; ciz(); };
  const g = $("#mors-yazi", kap), cv = $(".mcev", kap), b = $("[data-cal]", kap);
  g.oninput = () => { const L = metinDizi(g.value); b.disabled = !L.length; cv.innerHTML = L.map(h => h === null ? `<span class="ara2"></span>` : `<span><b>${esc(h)}</b>${sekil(KOD[h])}</span>`).join(""); };
  b.onclick = () => cal(metinDizi(g.value), { hiz: ayar("morsHiz"), isik: isikla(b) });
  $("[data-geri]", kap).onclick = geri;
  return () => { kopar(); sesBirak(); dur(); };
}
