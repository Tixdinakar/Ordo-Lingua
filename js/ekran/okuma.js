// Okuma: metin listesi ve okuyucu. Okuyucu cümle cümle ilerler; dinleme, Türkçe ve kelime tek yerde, alttaki (geniş ekranda sağdaki) bölmededir.
import { $, $$, esc, ikon, yb, pencere, bildir, roma, azHareket } from "../yardim.js";
import { G, bitti, siradaki } from "../durum.js";
import { D, ogeIsle, yerKoy, gunEkle, sureTut, kendiler, kelKoy } from "../depo.js";
import { uniteyeKadar, uniteYukle, uzunYukle, metinler } from "../kurs.js";
import { sade } from "../cekirdek/metin.js";
import { hazirSoru } from "../cekirdek/alistirma.js";
import { rasgele } from "../cekirdek/rasgele.js";
import { ipucu } from "../aciklama.js";
import { sesVar, soyle, sus } from "../ses.js";
import { git, geri, degistir } from "../yon.js";
import { kelimeAc } from "./sozluk.js";

/** Metnin madalyonundaki şekil (yazi/simge.woff2: Noto Emoji'den yalnız bunlar; yeni şekil eklenince arac/simge-yazi.py). */
const SEKIL = {
  "la05-m": "🏹", "la05-h": "🔮", "la05k1-h": "🍽", "la05k2-h": "🌙", "la06-m": "⛵", "la06-h": "🌊", "la06k1-h": "⚓", "la06k2-h": "⚖", "la07-m": "🌿", "la07-h": "📜", "la07k1-h": "💨", "la07k2-h": "🐺", "la07k3-h": "🏰",
  "la08-m": "🤝", "la08-h": "🎵", "la08k1-h": "🎒", "la08k2-h": "🐚", "la09-m": "⚔", "la09-h": "⏳", "la09k1-h": "🌾", "la09k2-h": "🌷", "la10-m": "⛰", "la10-h": "🐂", "la10-o": "🐎", "la10k1-h": "🛖", "la10k2-h": "🛶", "la10k3-h": "🕯",
  "la11-m": "🐘", "la11-h": "⛓", "la11k1-h": "🎲", "la11k2-h": "🛞", "la11k3-h": "🪤", "la12-m": "🪙", "la12-h": "🍲", "la13-m": "🔥", "la13-h": "🛡", "la13-o": "🐬", "la14-m": "🏝", "la14-h": "🦁", "la15-m": "🪿", "la15-h": "👑",
  "la16-m": "🏛", "la16-h": "📐", "la16-o": "🐴", "la17-m": "🗡", "la17-h": "💎", "la18-m": "🍞", "la18-h": "💀", "la19-m": "🐄", "la19-h": "🦊", "la19-o": "💍", "la20-m": "🌉", "la20-h": "🦌", karga: "🧀", gallia: "🦅",
};
const madalyon = (id, c = "") => `<span class="mad ${c}" aria-hidden="true">${SEKIL[id] || "📜"}</span>`;
let bolme = "kisa";

export function okumaEkrani(kap) {
  const K = G.K, L = K.acik.flatMap(u => metinler(u).map(m => [u, m])), s = siradaki(), simdi = s ? s.u.no : 99, okunan = L.filter(([, m]) => bitti(m.id)), kalan = L.filter(([, m]) => !bitti(m.id)), [bir, ...son] = kalan;
  const kutu = L => `<div class="mizg">${L.map(([u, m]) => `<button type="button" class="miz" data-m="${m.id}" data-no="${u.no}"${bitti(m.id) ? ` aria-label="${esc(m.ad)}, okudun"` : ""}>${madalyon(m.id, bitti(m.id) ? "tam" : u.no > simdi ? "uzak" : "")}<b lang="${K.kod}">${esc(m.ad)}</b></button>`).join("")}</div>`;
  const kisa = () => `${bir ? `<button type="button" class="okh" data-m="${bir[1].id}" data-no="${bir[0].no}">${madalyon(bir[1].id, "buyuk")}<span class="g"><b lang="${K.kod}">${esc(bir[1].ad)}</b><span>${esc(bir[1].alt)}<br>${bir[1].nk} kelime${bir[1].kapali ? ", yardımsız" : ""}</span><span class="d sari">Oku</span></span></button>` : `<p class="soluk" style="margin-top:18px">Hazır metinlerin hepsini okudun.</p>`}
    ${okunan.length ? `<h2>Okudukların</h2>${kutu([...okunan].reverse())}` : ""}${son.length ? `<h2>Sonra gelecekler</h2>${kutu(son)}` : ""}`;
  const uzun = () => `<p class="soluk" style="margin-top:16px">Romalıların kendi yazdıkları. Zordur; kelimeye dokun, takılınca Türkçesini aç.</p><div class="uzl">${K.oku.map(m => { const y = D().oku[m.id], n = m.b.length, bit = y && y.m >= n, top = m.b.reduce((a, b) => a + b[2], 0), ok = bit ? top : y ? m.b.filter(b => b[0] < y.b).reduce((a, b) => a + b[2], 0) + (y.c > 1 ? y.c : 0) : 0; return `<button type="button" class="uz" data-u="${m.id}">${madalyon(m.id, bit ? "tam" : "")}<span class="g"><b lang="${K.kod}">${esc(m.ad)}</b><small>${esc(m.yazar)}, ${esc(m.tr)}</small><span class="ilerleme"><i style="width:${Math.round(100 * ok / top)}%"></i></span></span><span class="d kucuk${bit ? "" : " ana"}">${bit ? "Yeniden" : ok ? "Devam et" : "Başla"}</span></button>`; }).join("")}</div>`;
  const ciz = () => {
    kap.innerHTML = `<div class="sayfa okl"><h1>Okuma</h1><div class="sekm" role="group" aria-label="Metin türü"><button type="button" data-t="kisa" aria-pressed="${bolme === "kisa"}">Hikâyeler</button><button type="button" data-t="antik" aria-pressed="${bolme === "antik"}">Antik metinler</button></div>${bolme === "kisa" ? kisa() : uzun()}</div>`;
    $$("[data-t]", kap).forEach(b => b.onclick = () => { bolme = b.dataset.t; ciz(); });
    $$("[data-m]", kap).forEach(b => b.onclick = () => git("metin", { id: b.dataset.m, no: +b.dataset.no }));
    $$("[data-u]", kap).forEach(b => b.onclick = () => git("uzun", { id: b.dataset.u }));
  };
  ciz();
}

/**
 * Okuyucu. C: [{ic: cümlenin içi, tr, ses}] · n: açık başlayan cümle sayısı · kelime(i, j): {bicim, ic, alt, dinle, sozluk, ekle, var} ya da null (kelimeler kapalı)
 * adim(n): yeni cümle açılınca · son: {yazi, is} hepsi açılınca ana düğme · alt: metnin altındaki yazı
 */
function okuyucu(kap, { K, bas, ust = "", C, n, kelime, adim = () => {}, son, alt = "" }) {
  const ses = sesVar(K.kod); let aktif = n - 1;
  kap.innerHTML = `<div class="okk"><div class="dust"><button type="button" class="kd" data-geri aria-label="Geri">${ikon("geri")}</button><div class="ilerleme" role="progressbar" aria-label="Metinde ilerleme"><i></i></div>${ust}</div>
    <div class="oka"><article>${bas}<div class="ocl">${C.map((c, i) => `<section class="oc" data-i="${i}"${i >= n ? " hidden" : ""}><div lang="${K.kod}">${c.ic}</div>${c.tr ? `<p class="tr" hidden>${esc(c.tr)}</p>` : ""}</section>`).join("")}</div><p class="hep"><button type="button" class="ln" data-hep>Hepsini göster</button></p>${alt}</article></div>
    <div class="okd"><div class="kkart" aria-live="polite"></div><div class="sira">${ses ? `<button type="button" class="d" data-din aria-label="Cümleyi dinle">${ikon("ses")}</button>` : ""}${C[0].tr ? `<button type="button" class="d" data-tr aria-pressed="false">Türkçesi</button>` : ""}<button type="button" class="d ana" data-dev></button></div></div></div>`;
  const S = $$(".oc", kap), kart = $(".kkart", kap), dev = $("[data-dev]", kap), tr = $("[data-tr]", kap), alan = $(".oka", kap);
  const bos = () => { kart.innerHTML = kelime ? `<p class="soluk">Bir kelimeye dokun, karşılığı burada çıkar.</p>` : ""; kart.classList.add("bos"); };
  const goster = i => S[i].scrollIntoView({ block: "center", behavior: azHareket() ? "auto" : "smooth" });
  const ciz = () => {
    S.forEach((s, i) => { s.hidden = i >= n; s.classList.toggle("sim", i === aktif); });
    $(".ilerleme i", kap).style.width = `${100 * n / C.length}%`; $(".hep", kap).hidden = n >= C.length; $(".okk", kap).classList.toggle("bitik", n >= C.length);
    dev.textContent = n < C.length ? "Devam" : son.yazi; if (tr) tr.setAttribute("aria-pressed", !$(".tr", S[aktif]).hidden);
  };
  const sec = i => { aktif = i; ciz(); };
  $("[data-geri]", kap).onclick = geri; bos(); ciz(); dev.focus({ preventScroll: true });
  dev.onclick = () => { if (n >= C.length) return son.is(); n++; adim(n); $$(".sec", kap).forEach(x => x.classList.remove("sec")); bos(); sec(n - 1); goster(aktif); };
  $("[data-hep]", kap).onclick = () => { n = C.length; adim(n); ciz(); };
  if (tr) tr.onclick = () => { const t = $(".tr", S[aktif]); t.hidden = !t.hidden; ciz(); if (!t.hidden) t.scrollIntoView({ block: "nearest", behavior: azHareket() ? "auto" : "smooth" }); };
  const dn = $("[data-din]", kap); if (dn) dn.onclick = () => soyle(C[aktif].ses, K.kod);
  S.forEach((s, i) => s.onclick = e => {
    const b = e.target.closest("[data-p]"); sec(i); if (!b || !kelime) return;
    const k = kelime(i, +b.dataset.p); $$(".sec", kap).forEach(x => x.classList.remove("sec")); b.classList.add("sec"); kart.classList.remove("bos");
    kart.innerHTML = `<div class="g"><b lang="${K.kod}">${esc(k.bicim)}</b><span>${k.ic}</span></div>${ses ? `<button type="button" class="kd" data-s aria-label="Kelimeyi dinle">${ikon("ses")}</button>` : ""}${k.sozluk ? `<button type="button" class="kd" data-k aria-label="Sözlükte aç">${ikon("sozluk")}</button>` : ""}${k.ekle ? `<button type="button" class="kd" data-ekle aria-label="${k.var ? "Kelimelerinde var" : "Kelimelerime ekle"}"${k.var ? " disabled" : ""}>${ikon(k.var ? "onay" : "arti")}</button>` : ""}`;
    const z = $("[data-s]", kart), sz = $("[data-k]", kart), ek = $("[data-ekle]", kart); if (z) z.onclick = () => soyle(k.bicim, K.kod); if (sz) sz.onclick = k.sozluk;
    if (ek) ek.onclick = () => { k.ekle(); ek.disabled = true; ek.innerHTML = ikon("onay"); ek.setAttribute("aria-label", "Kelimelerinde var"); };
  });
  if (n > 1 && n < C.length) { kap.dataset.yer = 1; const d = () => kap.isConnected && alan.scrollTo(0, S[n - 1].offsetTop - alan.clientHeight * .35); d(); if (document.fonts && document.fonts.status !== "loaded") document.fonts.ready.then(d); }
}
const dugme = (i, j, m) => `<button type="button" data-p="${j}">${esc(m)}</button>`;

export async function metinEkrani(kap, v) {
  const K = G.K;
  try { await uniteyeKadar(K, v.no); } catch (e) { kap.innerHTML = `<div class="sayfa"><p class="bosluk">Metin inmedi. İnternet gelince yeniden dene.</p></div>`; return; }
  if (!kap.isConnected) return;
  const m = K.m[v.id], bakilan = new Set(), kapali = m.kapali && !bitti(m.id) && !v.acik;
  okuyucu(kap, {
    K, n: bitti(m.id) || v.acik ? m.cumle.length : 1,
    bas: `<header class="okb0">${madalyon(m.id, "buyuk")}<h1 lang="${K.kod}">${esc(m.ad)}</h1><p>${m.giris}</p>${kapali ? `<p class="yrd">Bu metni kendin oku; kelimeler ve Türkçesi soruları çözünce açılır. <button type="button" class="ln" data-ac>Çok zor, şimdi aç</button></p>` : ""}</header>`,
    C: m.cumle.map(c => ({ ic: kapali ? esc(c.y) : c.p.map((p, j) => `<span class="nw">${dugme(0, j, p[0])}${esc(p[3])}</span>`).join(" "), tr: kapali ? "" : c.tr[0], ses: c.y })),
    kelime: kapali ? null : (i, j) => { const c = m.cumle[i], p = c.p[j], w = K.k[p[1]]; if (!w.oz) bakilan.add("w:" + w.id); return { bicim: p[0], ic: ipucu(K, c, j).replace(/^.*?<\/(?:span|i)>: /, ""), sozluk: w.oz ? null : () => kelimeAc(w.id) }; },
    son: { yazi: `${m.soru.length} soruya geç`, is: () => {
      const og = D().og, n = {}; for (const a of bakilan) if (og[a]) n[a] = 2; if (Object.keys(n).length) ogeIsle(n);
      const r = rasgele(v.id + Date.now()); degistir("ders", { tur: "metin", id: v.id, no: v.no, ilk: kapali, sorular: m.soru.map(s => hazirSoru(s, r)), son: m.son });
    } },
  });
  const ac = $("[data-ac]", kap); if (ac) ac.onclick = () => degistir("metin", { ...v, acik: true });
  const sure = sureTut();
  return () => { sure(); sus(); };
}

/** Uzun metin: bölüm bölüm okunur, her kelimenin karşılığı ve biçimi metnin kendi sözlüğünden gelir, kalınan cümle saklanır. */
export async function uzunEkrani(kap, v) {
  const K = G.K;
  let m; try { [m] = await Promise.all([uzunYukle(K, v.id), ...K.acik.map(u => uniteYukle(K, u.no).catch(() => {}))]); } catch (e) { kap.innerHTML = `<div class="sayfa"><p class="bosluk">Metin inmedi. İnternet gelince yeniden dene.</p></div>`; return; }
  if (!kap.isConnected) return;
  const bakilan = new Set(), son = m.bolum.length, y0 = D().oku[m.id], bas = v.b || (y0 && y0.m >= son ? 1 : y0 ? y0.b : 1), kal = !v.b && y0 && y0.b === bas && !(y0.m >= son) ? y0.c : 1;
  const B = m.bolum.find(b => b.no === bas) || m.bolum[0], cok = son > 1, eski = y0 && (y0.m || 0) >= B.no; let yer = eski ? B.c.length : Math.min(kal, B.c.length);
  if (!eski) yerKoy(m.id, B.no, yer);
  okuyucu(kap, {
    K, n: yer, adim: n => { yer = n; yerKoy(m.id, B.no, n); },
    ust: cok ? `<button type="button" class="d kucuk" data-bol aria-haspopup="dialog">${roma(B.no)}/${roma(son)}</button>` : "",
    bas: `<header class="okb0">${madalyon(m.id, "buyuk")}${B.no === 1 ? `<h1 lang="${K.kod}">${esc(m.ad)}</h1><p>${esc(m.giris)}</p>` : ""}${cok ? `<h2>${roma(B.no)}. ${esc(B.ad)}</h2>` : ""}</header>`,
    C: B.c.map(c => { const dize = c.p.some(p => p[1].includes("\n")); return { tr: c.tr, ses: c.p.map(p => p[0] + p[1].replace("\n", "")).join(" "), ic: `${dize ? '<div class="dz">' : ""}${c.p.map((p, j) => { const [bir, ...iki] = p[1].split("\n"); return `<span class="nw">${dugme(0, j, p[0])}${esc(bir)}</span>${iki.length ? '</div><div class="dz">' + esc(iki.join("")) : " "}`; }).join("")}${dize ? "</div>" : ""}` }; }),
    kelime: (i, j) => {
      const [bicim, , no, et] = B.c[i].p[j], [l, a, wid] = m.s[no], w = wid && K.k[wid], ozel = m.oz.includes(no); if (w) bakilan.add("w:" + w.id);
      return { bicim, ic: `${esc(a.join(", "))}. <span class="soluk">${yb(l, K.kod)}${et ? `, ${esc(et)}` : ""}</span>`, sozluk: w ? () => kelimeAc(w.id) : null, var: !w && !ozel && kendiler().some(([, k]) => sade(k.l, K.kod) === sade(l, K.kod)),
        ekle: w || ozel ? null : () => { kelKoy(null, { l, a: a.join(", "), n: `${m.yazar}, ${m.tr}` }); bildir("Kelimelerine eklendi, tekrarda sorulacak"); } };
    },
    alt: `<details class="kunye"><summary>Metnin kaynağı</summary><p>${esc(m.yazar)}, <span lang="${K.kod}">${esc(m.yer)}</span>. ${esc(m.bas)}; uzunluk çizgileri sonradan eklendi. ${esc(m.far)}${m.far ? " " : ""}Kelimelerin çözümlemesi: ${esc(m.kay)}, Universal Dependencies (${esc(m.lisans)}). Çeviri bu uygulama için yapıldı; anlamı izler, güzel Türkçe aramaz.</p></details>`,
    son: { yazi: B.no < son ? "Sonraki bölüm" : "Metni bitir", is: () => {
      const ilk = B.no > ((D().oku[m.id] || {}).m || 0);
      if (ilk) gunEkle({ x: 5, o: 1 });
      if (B.no < son) { yerKoy(m.id, B.no + 1, 1, B.no); return degistir("uzun", { id: m.id, b: B.no + 1 }); }
      yerKoy(m.id, B.no, B.c.length, B.no); bildir(ilk ? "Metin bitti, +5 puan" : "Metin bitti"); geri();
    } },
  });
  const bol = $("[data-bol]", kap); if (bol) bol.onclick = () => {
    const o = D().oku[m.id] || {}, w = pencere(`<h2 lang="${K.kod}">${esc(m.ad)}</h2><ul class="liste">${m.bolum.map(b => `<li><button type="button" data-b="${b.no}"${b.no === B.no ? ' aria-current="true"' : ""}><span class="g"><b>${roma(b.no)}. ${esc(b.ad)}</b><small>${b.c.length} cümle${b.no === B.no ? ", buradasın" : ""}</small></span>${ikon(b.no <= (o.m || 0) ? "onay" : "ileri")}</button></li>`).join("")}</ul>`, { ad: "Bölümler" });
    $$("[data-b]", w.el).forEach(b => b.onclick = async () => { await w.kapat(); degistir("uzun", { id: m.id, b: +b.dataset.b }); });
  };
  const sure = sureTut();
  return () => { sure(); const og = D().og, n = {}; for (const a of bakilan) if (og[a]) n[a] = 2; if (Object.keys(n).length) ogeIsle(n); sus(); };
}
