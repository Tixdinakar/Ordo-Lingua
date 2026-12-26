// Tekrar: vadesi gelenler, önümüzdeki günler, serbest alıştırma.
import { $, $$, esc, ikon } from "../yardim.js";
import { G, bitenDersler, siradaki } from "../durum.js";
import { D, bugun, vadesiGelen, kendiler, donus, YIGIN } from "../depo.js";
import { gunTarih } from "../cekirdek/tekrar.js";
import { sesVar } from "../ses.js";
import { git } from "../yon.js";
import { konuSec } from "./konu.js";
import { adimaGit } from "./yol.js";
import { morsDurum } from "./mors.js";

export function tekrarEkrani(kap) {
  const b = bugun(), og = Object.values(D().og), v = vadesiGelen(), var_ = Object.keys(bitenDersler()).length > 0, sir = v ? null : siradaki();
  const dn = donus(), cok = dn || v > YIGIN;
  const gun = Array.from({ length: 7 }, (_, i) => og.filter(k => i ? k.v === b + i : k.v <= b).length), en = Math.max(...gun, 1);
  const kn = kendiler().length, KN = kn ? [["kendi", "Kendi kelimelerin", `Eklediğin ${kn} kelime`]] : [];
  const S = !var_ ? KN : [["konu", "Konu seç", "Hangi ünite, kaç soru, istersen yalnız yanlışların"], ["zayif", "Zorlandıkların", "Yanlış yaptığın ve henüz oturmamış olanlar"], ["cekim", "Çekim", "Tablolar ve ekler"], ["kelime", "Kelime", "Karışık kelime soruları"], ...(sesVar(G.K.kod) ? [["dinle", "Dinleme", "Duyduğunu diz"]] : []), ...KN];
  const mo = morsDurum();
  kap.innerHTML = `<div class="sayfa"><h1>${dn ? "Kısa bir tekrarla başla" : cok ? "Tekrar" : v ? `${v} öğe bekliyor` : "Bugün tekrarın yok"}</h1>
    <p class="soluk">${dn ? "On kolay soru, üç dakika kadar. Birikenler günlere yayılır, hepsini bugün bitirmen gerekmiyor." : cok ? "Biriken çok ama acelesi yok: günde bir iki oturum yeter. Bir oturum 15 soru, dört beş dakika." : v ? "Unutmaya en yakın olanlardan başlar. Bir oturum 15 soru, dört beş dakika." : og.length ? "Sıradakiler vakti gelince burada olacak." : "Ders bitirdikçe kelimeler ve ekler burada, unutmana yakın bir günde yeniden sorulur."}</p>
    ${v ? `<button type="button" class="d ana genis" data-bas style="margin-top:18px">${dn ? "Kısa tekrar" : "Tekrara başla"}</button>` : ""}
    ${sir ? `<p style="margin-top:18px">Yolda sıradaki: <b>${esc(sir.tur === "not" || sir.tur === "sinav" ? sir.u.ad : sir.ad)}</b></p><button type="button" class="d ana genis" data-yol style="margin-top:10px">${esc(sir.cta)}</button>` : ""}
    ${mo.bek ? `<ul class="liste" style="margin-top:14px"><li><button type="button" data-mors><span class="g"><b>Mors kodu</b><small>${mo.bek} işaret bekliyor</small></span>${ikon("ileri")}</button></li></ul>` : ""}
    ${og.length ? `<h2>Önümüzdeki günler</h2><div class="cub">${gun.map((n, i) => `<div><b>${!i && cok ? "" : n || ""}</b><i style="height:${Math.round(64 * n / en)}px"></i>${i ? gunTarih(b + i).toLocaleDateString("tr", { weekday: "short" }) : "Bugün"}</div>`).join("")}</div>` : ""}
    ${S.length ? `<h2>Serbest alıştırma</h2><p class="soluk">Sırası gelmeden de çalışabilirsin.</p><ul class="liste" style="margin-top:4px">${S.map(([a, ad, alt]) => `<li><button type="button" data-s="${a}"><span class="g"><b>${ad}</b><small>${esc(alt)}</small></span>${ikon("ileri")}</button></li>`).join("")}</ul>` : ""}</div>`;
  const t = $("[data-bas]", kap); if (t) t.onclick = () => git("ders", { tur: "tekrar", ...(dn ? { kisa: true } : {}) });
  const y = $("[data-yol]", kap); if (y) y.onclick = () => adimaGit(sir);
  const m = $("[data-mors]", kap); if (m) m.onclick = () => git("mors");
  $$("[data-s]", kap).forEach(x => x.onclick = () => x.dataset.s === "konu" ? konuSec() : git("ders", { tur: "serbest", alt: x.dataset.s }));
}
