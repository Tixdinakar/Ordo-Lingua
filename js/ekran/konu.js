// Konu seçerek alıştırma: hangi üniteler, hepsi mi yalnız yanlışlar mı, kaç soru.
import { $, $$, esc, pencere, roma } from "../yardim.js";
import { G, bitenDersler } from "../durum.js";
import { git } from "../yon.js";

const S = { kod: "", u: null, yanlis: false, n: 20 };        // son seçim, uygulama kapanana kadar
export function konuSec() {
  const b = bitenDersler(), U = G.K.acik.filter(u => u.ders.some(d => b[d.id]));
  if (S.kod !== G.K.kod) Object.assign(S, { kod: G.K.kod, u: null });
  const sec = new Set(S.u ? U.filter(u => S.u.includes(u.no)).map(u => u.no) : []);
  const w = pencere(`<h2>Ne çalışacaksın?</h2><p>Yalnız çözdüğün derslerden sorulur.</p>
    <ul class="liste konu">${U.map(u => `<li><label class="sec"><span class="g"><b>${roma(u.no)}. ${esc(u.ad)}</b></span><input type="checkbox" class="kut" data-u="${u.no}"${sec.has(u.no) ? " checked" : ""}></label></li>`).join("")}</ul>
    <button type="button" class="ln" data-hepsi></button>
    <div class="sekm" role="group" aria-label="Hangi sorular">${[["", "Karışık"], ["1", "Yalnız yanlışların"]].map(([a, y]) => `<button type="button" data-y="${a}">${y}</button>`).join("")}</div>
    <div class="sekm" role="group" aria-label="Soru sayısı">${[10, 20, 40].map(n => `<button type="button" data-n="${n}">${n} soru</button>`).join("")}</div>
    <button type="button" class="d ana genis" data-bas>Başla</button>`, { ad: "Konu seç" });
  const ciz = () => {
    $$("[data-u]", w.el).forEach(x => { x.checked = sec.has(+x.dataset.u); });
    $$("[data-y]", w.el).forEach(x => x.setAttribute("aria-pressed", !!x.dataset.y === S.yanlis));
    $$("[data-n]", w.el).forEach(x => x.setAttribute("aria-pressed", +x.dataset.n === S.n));
    $("[data-hepsi]", w.el).textContent = sec.size === U.length ? "Seçimi kaldır" : "Hepsini seç";
    $("[data-bas]", w.el).disabled = !sec.size;
  };
  $$("[data-u]", w.el).forEach(x => x.onchange = () => { x.checked ? sec.add(+x.dataset.u) : sec.delete(+x.dataset.u); ciz(); });
  $("[data-hepsi]", w.el).onclick = () => { if (sec.size === U.length) sec.clear(); else U.forEach(u => sec.add(u.no)); ciz(); };
  $$("[data-y]", w.el).forEach(x => x.onclick = () => { S.yanlis = !!x.dataset.y; ciz(); });
  $$("[data-n]", w.el).forEach(x => x.onclick = () => { S.n = +x.dataset.n; ciz(); });
  $("[data-bas]", w.el).onclick = async () => { S.u = [...sec]; await w.kapat(); git("ders", { tur: "serbest", alt: "konu", secim: { u: S.u, yanlis: S.yanlis, n: S.n } }); };
  ciz();
}
