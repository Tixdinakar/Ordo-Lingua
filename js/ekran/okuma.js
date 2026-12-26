// Okuma: kısa metinler. Her kelimeye dokununca karşılığı ve biçimi çıkar.
import { $, $$, esc, ikon, yb, pencere, bildir, roma } from "../yardim.js";
import { G, bitti, uniteBitti, siradaki, uniteYer } from "../durum.js";
import { D, ogeIsle, yerKoy, gunEkle, sureTut, kendiler, kelKoy } from "../depo.js";
import { uniteyeKadar, uniteYukle, uzunYukle, metinler } from "../kurs.js";
import { sade } from "../cekirdek/metin.js";
import { hazirSoru } from "../cekirdek/alistirma.js";
import { rasgele } from "../cekirdek/rasgele.js";
import { ipucu } from "../aciklama.js";
import { sesVar, soyle, sus } from "../ses.js";
import { git, geri, degistir } from "../yon.js";
import { kelimeAc } from "./sozluk.js";

export function okumaEkrani(kap) {
  const K = G.K, L = K.acik.flatMap(u => metinler(u).map(m => [u, m])), s = siradaki(), simdi = s ? s.u.no : 99, simdiki = L.filter(([u]) => u.no <= simdi), sonraki = L.filter(([u]) => u.no > simdi);
  const liste = L => `<ul class="liste" style="margin-top:14px">${L.map(([u, m]) => `<li><button type="button" data-m="${m.id}" data-no="${u.no}"><span class="g"><span class="yb" lang="${K.kod}" style="font-size:25px;font-weight:650;line-height:1.2;display:block">${esc(m.ad)}</span><small>${m.sinav ? "Okuma sınavı: hiç görmediğin bir metin" : esc(m.alt) + (m.kapali ? ", yardımsız" : "")}.${bitti(m.id) ? " Okudun." : ""}</small><small>${m.nk} kelime. ${esc(uniteYer(u.no))}, ${esc(u.ad.toLocaleLowerCase("tr"))}</small></span>${ikon(bitti(m.id) ? "onay" : "ileri")}</button></li>`).join("")}</ul>`;
  kap.innerHTML = `<div class="sayfa"><h1>Okuma</h1><p class="soluk">Öğrendiğin kelimelerle yazılmış kısa metinler. Hikâyelerde kelimeler ve Türkçesi, sen soruları çözünce açılır.</p>
    ${simdiki.length ? liste(simdiki) : ""}
    ${sonraki.length ? `<h2>Sırası gelmeyenler</h2><p class="soluk">İstersen şimdi de açabilirsin, bilmediğin kelimeler çıkar.</p>${liste(sonraki)}` : ""}
    ${K.oku.length ? `<h2>Antik metinler</h2><p class="soluk">Romalıların kendi yazdıkları; bilmediğin kelime ve kural çok olacak. Kelimeye dokun, takılınca çeviriyi aç. Yerin saklanır.</p><ul class="liste" style="margin-top:4px">${K.oku.map(m => { const y = D().oku[m.id], n = m.b.length, bit = y && y.m >= n; return `<li><button type="button" data-u="${m.id}"><span class="g"><span class="yb" lang="${K.kod}" style="font-size:25px;font-weight:650;line-height:1.2;display:block">${esc(m.ad)}</span><small>${esc(m.yazar)}, ${esc(m.tr)}. ${bit ? "Okudun." : y ? `${n > 1 ? `${roma(y.b)}. bölüm, ` : ""}${y.c}. cümlede kaldın.` : `${esc(m.alt)}, ${m.nk} kelime.`}</small></span>${ikon(bit ? "onay" : "ileri")}</button></li>`; }).join("")}</ul>` : ""}
    <p class="soluk" style="margin-top:22px">Yeni ünitelerle yeni metinler gelir. Hedef, Horatius'un bu yolu anlattığı şiiri kendin okuyabilmen.</p></div>`;
  $$("[data-m]", kap).forEach(b => b.onclick = () => git("metin", { id: b.dataset.m, no: +b.dataset.no }));
  $$("[data-u]", kap).forEach(b => b.onclick = () => git("uzun", { id: b.dataset.u }));
}

export async function metinEkrani(kap, v) {
  const K = G.K;
  try { await uniteyeKadar(K, v.no); } catch (e) { kap.innerHTML = `<div class="sayfa"><p class="bosluk">Metin inmedi. İnternet gelince yeniden dene.</p></div>`; return; }
  if (!kap.isConnected) return;
  const m = K.m[v.id], ses = sesVar(K.kod), bakilan = new Set(), kapali = m.kapali && !bitti(m.id) && !v.acik;
  kap.innerHTML = `<div class="bar"><button type="button" class="kd" data-geri aria-label="Geri">${ikon("geri")}</button><h1>${esc(m.alt)}</h1></div>
    <article class="okm"><h1 lang="${K.kod}">${esc(m.ad)}</h1><p class="gir">${m.giris}</p>${kapali ? `<p class="yrd">Önce kendin oku. ${m.soru.length} soruyu çözünce kelimeler ve Türkçesi açılır.</p>` : ""}
    ${m.cumle.map((c, i) => `<div class="okc"><div class="c" lang="${K.kod}">${kapali ? esc(c.y) : `${c.p.map((p, j) => `<span class="nw"><button type="button" data-c="${i}" data-p="${j}">${esc(p[0])}</button>${esc(p[3])}</span>`).join(" ")}<div class="tr" lang="tr" hidden>${esc(c.tr[0])}</div>`}</div>${ses ? `<button type="button" class="hop sade" data-oku="${i}" aria-label="Cümleyi dinle">${ikon("ses")}</button>` : ""}</div>`).join("")}
    <div class="sira" style="margin:22px 0 0">${kapali ? "" : `<button type="button" class="d" data-tr aria-pressed="false">Türkçesini göster</button>`}<button type="button" class="d ana" data-soru style="flex:1">${m.soru.length} soruya geç</button></div>${kapali ? `<p style="margin:16px 0 0;text-align:center"><button type="button" class="ln" data-ac>Çok zor, açıklamaları şimdi aç</button></p>` : ""}</article>
    <div class="dalt" data-serit hidden style="position:sticky;bottom:0"><div></div></div>`;
  $("[data-geri]", kap).onclick = geri;
  const serit = $("[data-serit]", kap), ic = $("div", serit);
  $$(".okc .c button", kap).forEach(b => b.onclick = () => {
    const c = m.cumle[+b.dataset.c], i = +b.dataset.p, p = c.p[i], w = K.k[p[1]];
    $$(".okc .sec", kap).forEach(x => x.classList.remove("sec")); b.classList.add("sec"); if (!w.oz) bakilan.add("w:" + w.id);
    serit.hidden = false; ic.innerHTML = `<div style="display:flex;align-items:center;gap:10px"><p style="flex:1;font-size:17px">${ipucu(K, c, i)}</p>${ses ? `<button type="button" class="kd" data-s aria-label="Dinle">${ikon("ses")}</button>` : ""}${w.oz ? "" : `<button type="button" class="kd" data-k aria-label="Sözlükte aç">${ikon("sozluk")}</button>`}</div>`;
    const s = $("[data-s]", ic), k = $("[data-k]", ic); if (s) s.onclick = () => soyle(p[0], K.kod); if (k) k.onclick = () => kelimeAc(w.id);
  });
  $$("[data-oku]", kap).forEach(b => b.onclick = () => soyle(m.cumle[+b.dataset.oku].y, K.kod));
  const ac = $("[data-ac]", kap); if (ac) ac.onclick = () => degistir("metin", { ...v, acik: true });
  const t = $("[data-tr]", kap); if (t) t.onclick = () => { const a = t.getAttribute("aria-pressed") !== "true"; t.setAttribute("aria-pressed", a); t.textContent = a ? "Türkçesini gizle" : "Türkçesini göster"; $$(".tr", kap).forEach(x => x.hidden = !a); };
  $("[data-soru]", kap).onclick = () => {
    const og = D().og, n = {}; for (const a of bakilan) if (og[a]) n[a] = 2; if (Object.keys(n).length) ogeIsle(n);
    const r = rasgele(v.id + Date.now()); degistir("ders", { tur: "metin", id: v.id, no: v.no, ilk: kapali, sorular: m.soru.map(s => hazirSoru(s, r)), son: m.son });
  };
  const sure = sureTut();
  return () => { sure(); sus(); };
}

/** Uzun metin: bölüm bölüm okunur, her kelimenin karşılığı ve biçimi metnin kendi sözlüğünden gelir, kalınan cümle saklanır. */
export async function uzunEkrani(kap, v) {
  const K = G.K;
  let m; try { [m] = await Promise.all([uzunYukle(K, v.id), ...K.acik.map(u => uniteYukle(K, u.no).catch(() => {}))]); } catch (e) { kap.innerHTML = `<div class="sayfa"><p class="bosluk">Metin inmedi. İnternet gelince yeniden dene.</p></div>`; return; }
  if (!kap.isConnected) return;
  const ses = sesVar(K.kod), kay = kap.parentElement, bakilan = new Set(), son = m.bolum.length;
  const y0 = D().oku[m.id], bas = v.b || (y0 && y0.m >= son ? 1 : y0 ? y0.b : 1), kal = !v.b && y0 && y0.b === bas && !(y0.m >= son) ? y0.c : 1;
  const B = m.bolum.find(b => b.no === bas) || m.bolum[0], cok = son > 1;
  kap.innerHTML = `<div class="bar"><button type="button" class="kd" data-geri aria-label="Geri">${ikon("geri")}</button><h1>${esc(m.tr)}</h1>${cok ? `<button type="button" class="d kucuk" data-bol aria-haspopup="dialog">${roma(B.no)} / ${roma(son)}</button>` : ""}</div>
    <article class="okm uzun">${B.no === 1 ? `<h1 lang="${K.kod}">${esc(m.ad)}</h1><p class="soluk">${esc(m.yazar)}, <span lang="${K.kod}">${esc(m.yer)}</span></p><p class="gir">${esc(m.giris)}</p>` : ""}${cok ? `<h2>${roma(B.no)}. ${esc(B.ad)}</h2>` : ""}
    ${B.c.map((c, i) => { const dize = c.p.some(p => p[1].includes("\n")); return `<section class="okc" data-i="${i}"><div class="c" lang="${K.kod}">${dize ? '<div class="dz">' : ""}${c.p.map((p, j) => { const [bir, ...iki] = p[1].split("\n"); return `<span class="nw"><button type="button" data-c="${i}" data-p="${j}">${esc(p[0])}</button>${esc(bir)}</span>${iki.length ? '</div><div class="dz">' + esc(iki.join("")) : " "}`; }).join("")}${dize ? "</div>" : ""}<div class="tr" lang="tr" hidden>${esc(c.tr)}</div></div><div class="yanlar"><button type="button" class="kd trd" data-ct="${i}" aria-expanded="false" aria-label="Bu cümlenin Türkçesi">TR</button>${ses ? `<button type="button" class="hop sade" data-oku="${i}" aria-label="Cümleyi dinle">${ikon("ses")}</button>` : ""}</div></section>`; }).join("")}
    <div class="sira" style="margin:26px 0 0"><button type="button" class="d ana" data-son style="flex:1">${B.no < son ? `Sonraki bölüm: ${esc(m.bolum.find(b => b.no === B.no + 1).ad)}` : "Metni bitir"}</button></div>
    <p class="soluk kunye">Metin: ${esc(m.bas)}; uzunluk çizgileri sonradan eklendi. ${esc(m.far)}${m.far ? " " : ""}Kelimelerin çözümlemesi: ${esc(m.kay)}, Universal Dependencies (${esc(m.lisans)}). Çeviri bu uygulama için yapıldı; anlamı izler, güzel Türkçe aramaz.</p></article>
    <div class="dalt" data-serit hidden style="position:sticky;bottom:0"><div></div></div>`;
  $("[data-geri]", kap).onclick = geri;
  const S = $$(".okc", kap), serit = $("[data-serit]", kap), ic = $("div", serit);
  // ---------- kalınan yer ----------
  let yer = Math.min(kal, S.length), zam = 0;
  const koy = () => { clearTimeout(zam); yerKoy(m.id, B.no, yer); };
  const izle = () => { const ust = kay.getBoundingClientRect().top + 64, i = S.findIndex(s => s.getBoundingClientRect().bottom > ust + 12); yer = (i < 0 ? S.length - 1 : i) + 1; clearTimeout(zam); zam = setTimeout(koy, 500); };
  if (yer > 1) { S[yer - 1].insertAdjacentHTML("beforebegin", `<p class="kald" role="status">Burada kalmıştın</p>`); kap.dataset.yer = 1; const d = () => { const r = S[yer - 1].getBoundingClientRect(); kay.scrollTop += r.top - kay.getBoundingClientRect().top - 104; }; d(); if (document.fonts && document.fonts.status !== "loaded") document.fonts.ready.then(() => kap.isConnected && !dokundu && d()); }
  let dokundu = false; const dk = () => { dokundu = true; };
  requestAnimationFrame(() => requestAnimationFrame(() => kap.isConnected && kay.addEventListener("scroll", izle, { passive: true })));
  kay.addEventListener("pointerdown", dk, { once: true, passive: true });
  koy();
  // ---------- kelime ----------
  $$(".okc .c button", kap).forEach(b => b.onclick = () => {
    const c = B.c[+b.dataset.c], [bicim, , no, et] = c.p[+b.dataset.p], [l, a, wid] = m.s[no], w = wid && K.k[wid], ozel = m.oz.includes(no);
    $$(".okc .sec", kap).forEach(x => x.classList.remove("sec")); b.classList.add("sec"); if (w) bakilan.add("w:" + w.id);
    const kn = !w && !ozel && kendiler().some(([, k]) => sade(k.l, K.kod) === sade(l, K.kod));
    serit.hidden = false; ic.innerHTML = `<div style="display:flex;align-items:center;gap:10px"><p style="flex:1;font-size:17px">${yb(bicim, K.kod)}: ${esc(a.join(", "))}<br><span class="soluk">${yb(l, K.kod)}${et ? `, ${esc(et)}` : ""}</span></p>${ses ? `<button type="button" class="kd" data-s aria-label="Dinle">${ikon("ses")}</button>` : ""}${w ? `<button type="button" class="kd" data-k aria-label="Sözlükte aç">${ikon("sozluk")}</button>` : ozel ? "" : `<button type="button" class="kd" data-ekle aria-label="${kn ? "Kelimelerinde var" : "Kelimelerime ekle"}"${kn ? " disabled" : ""}>${ikon(kn ? "onay" : "arti")}</button>`}</div>`;
    const s = $("[data-s]", ic), k = $("[data-k]", ic), e = $("[data-ekle]", ic); if (s) s.onclick = () => soyle(bicim, K.kod); if (k) k.onclick = () => kelimeAc(w.id);
    if (e) e.onclick = () => { kelKoy(null, { l, a: a.join(", "), n: `${m.yazar}, ${m.tr}` }); e.disabled = true; e.innerHTML = ikon("onay"); e.setAttribute("aria-label", "Kelimelerinde var"); bildir("Kelimelerine eklendi, tekrarda sorulacak"); };
  });
  $$("[data-oku]", kap).forEach(b => b.onclick = () => soyle(B.c[+b.dataset.oku].p.map(p => p[0] + p[1].replace("\n", "")).join(" "), K.kod));
  $$("[data-ct]", kap).forEach(b => b.onclick = () => { const t = $(".tr", S[+b.dataset.ct]), a = t.hidden; t.hidden = !a; b.setAttribute("aria-expanded", a); });
  const bol = $("[data-bol]", kap); if (bol) bol.onclick = () => {
    const o = D().oku[m.id] || {}, w = pencere(`<h2 lang="${K.kod}">${esc(m.ad)}</h2><ul class="liste">${m.bolum.map(b => `<li><button type="button" data-b="${b.no}"${b.no === B.no ? ' aria-current="true"' : ""}><span class="g"><b>${roma(b.no)}. ${esc(b.ad)}</b><small>${b.c.length} cümle${b.no === B.no ? ", buradasın" : ""}</small></span>${ikon(b.no <= (o.m || 0) ? "onay" : "ileri")}</button></li>`).join("")}</ul>`, { ad: "Bölümler" });
    $$("[data-b]", w.el).forEach(b => b.onclick = async () => { await w.kapat(); degistir("uzun", { id: m.id, b: +b.dataset.b }); });
  };
  $("[data-son]", kap).onclick = () => {
    const ilk = B.no > ((D().oku[m.id] || {}).m || 0); clearTimeout(zam);
    if (ilk) gunEkle({ x: 5, o: 1 });
    if (B.no < son) { yerKoy(m.id, B.no + 1, 1, B.no); return degistir("uzun", { id: m.id, b: B.no + 1 }); }
    yer = S.length; yerKoy(m.id, B.no, yer, B.no); bildir(ilk ? "Metin bitti, +5 puan" : "Metin bitti"); geri();
  };
  const sure = sureTut();
  return () => { sure(); kay.removeEventListener("scroll", izle); kay.removeEventListener("pointerdown", dk); if (zam) { clearTimeout(zam); if (((D().oku[m.id] || {}).b || B.no) === B.no) koy(); } const og = D().og, n = {}; for (const a of bakilan) if (og[a]) n[a] = 2; if (Object.keys(n).length) ogeIsle(n); sus(); };
}
