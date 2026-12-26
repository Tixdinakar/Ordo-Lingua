// Kendi kelimelerin: kitapta, videoda rastlananlar. Tekrar listesine karışır. Doğruluğu denetlenmez, kullanıcının yazdığı gibi durur.
import { $, $$, esc, ikon, pencere, bildir } from "../yardim.js";
import { G, uniteYer } from "../durum.js";
import { D, kendiler, kelKoy, kelSil } from "../depo.js";
import { sade } from "../cekirdek/metin.js";
import { DILLER } from "../cekirdek/diller.js";
import { git } from "../yon.js";
import { gucHTML } from "./sozluk.js";

export function kendiListe(ic) {
  const K = G.K, og = D().og, L = kendiler().sort((a, b) => b[1].ilk - a[1].ilk);
  ic.innerHTML = `<p class="soluk" style="margin-top:12px">Perek'te ya da Familia Romana'da rastladığın kelimeyi ekle, tekrarına karışsın. Bunları kitaptaki gibi yaz: buradakiler denetlenmiyor.</p>
    <div class="sira" style="margin-top:14px"><button type="button" class="d ana" data-ekle>Kelime ekle</button>${L.length ? `<button type="button" class="d" data-cal>Bunları çalış</button>` : ""}</div>
    ${L.length ? `<ul class="liste kelb" style="margin-top:10px">${L.map(([id, k]) => `<li><button type="button" data-k="${id}"><span class="g"><span class="yb" lang="${K.kod}">${esc(k.l)}</span><small>${esc(k.a)}${k.n ? ` (${esc(k.n)})` : ""}</small></span>${gucHTML(og["w:" + id])}</button></li>`).join("")}</ul>` : ""}`;
  const yine = () => ic.isConnected && kendiListe(ic);
  $("[data-ekle]", ic).onclick = () => form(null, yine);
  const c = $("[data-cal]", ic); if (c) c.onclick = () => git("ders", { tur: "serbest", alt: "kendi" });
  $$("[data-k]", ic).forEach(b => b.onclick = () => form(b.dataset.k, yine));
}
function form(id, yine) {
  const K = G.K, k = id ? D().kel[id] : { l: "", a: "", n: "" }, T = DILLER[K.kod].tuslar;
  const w = pencere(`<h2>${id ? "Kelimeyi düzenle" : "Kelime ekle"}</h2><form class="alan">
    <label>${esc(K.ad)}<input id="kel-l" lang="${K.kod}" class="yb" value="${esc(k.l)}" maxlength="120" required autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="ör. liber, librī"></label>
    ${T.length ? `<div class="tus" style="margin-top:0">${T.map(t => `<button type="button" tabindex="-1">${t}</button>`).join("")}</div>` : ""}
    <label>Türkçesi<input id="kel-a" value="${esc(k.a)}" maxlength="120" required autocomplete="off" placeholder="ör. kitap"></label>
    <label>Nereden (istersen)<input id="kel-n" value="${esc(k.n || "")}" maxlength="60" autocomplete="off" placeholder="ör. Perek, s. 12"></label>
    <p class="soluk" data-var hidden></p>
    <div class="sira">${id ? `<button type="button" class="d" data-sil>Sil</button>` : ""}<button class="d ana" style="flex:1">${id ? "Kaydet" : "Ekle"}</button></div></form>`, { ad: "Kelime", kapaninca: yine });
  const l = $("#kel-l", w.el), a = $("#kel-a", w.el), n = $("#kel-n", w.el), vr = $("[data-var]", w.el), ilk = s => sade(s.split(",")[0].trim(), K.kod);
  $$(".tus button", w.el).forEach(b => { b.onpointerdown = e => e.preventDefault(); b.onclick = () => { l.setRangeText(b.textContent, l.selectionStart, l.selectionEnd, "end"); l.focus(); bak(); }; });
  // kursta ya da listede zaten varsa söyle; eklemek yine serbest
  const bak = () => {
    const s = ilk(l.value), v = s && K.sozluk.find(x => !x.oz && sade(x.l, K.kod) === s), e = s && kendiler().find(([i, x]) => i !== id && ilk(x.l) === s);
    vr.hidden = !v && !e; vr.textContent = e ? `Bunu eklemiştin: ${e[1].a}.` : v ? `Bu kelime uygulamada var (${uniteYer(v.u)}): ${v.a.join(", ")}.` : "";
  };
  l.oninput = bak; if (!id) setTimeout(() => l.isConnected && l.focus({ preventScroll: true }), 260);
  $("form", w.el).onsubmit = async e => {
    e.preventDefault(); const y = { l: l.value.trim().normalize("NFC"), a: a.value.trim(), n: n.value.trim() };
    if (!sade(y.l.split(",")[0], K.kod).trim() || !y.a.split(",")[0].trim()) return bildir("İki kutuyu da doldur");
    kelKoy(id, y);
    if (id) { await w.kapat(); return bildir("Kaydedildi"); }
    l.value = a.value = ""; vr.hidden = true; l.focus(); bildir(`${y.l.split(",")[0]} eklendi`);          // art arda eklenebilsin; "nereden" kalır
  };
  const s = $("[data-sil]", w.el); if (s) s.onclick = async () => { kelSil(id); await w.kapat(); bildir("Silindi", "Geri al", () => { kelKoy(null, k); yine(); }); };
}
