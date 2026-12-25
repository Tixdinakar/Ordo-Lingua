// Uygulamayı cihaza kurma: Chrome izin verince (beforeinstallprompt) Ayarlar'da düğme, vermezse menü tarifi.
import { $, bildir } from "./yardim.js";

let olay = null, yer = null;
const kurulu = () => matchMedia("(display-mode: standalone)").matches;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); olay = e; if (yer && yer.isConnected) kurCiz(yer); });
addEventListener("appinstalled", () => { olay = null; bildir("Kuruldu, ana ekranında"); if (yer && yer.isConnected) kurCiz(yer); });

export function kurCiz(kap) {
  yer = kap;
  if (globalThis.claude || kurulu()) { kap.innerHTML = ""; return; }
  kap.innerHTML = `<h2>Cihaza kur</h2><p class="soluk">${olay ? "Ana ekranına simge olarak gelir, internetsiz de açılır." : "Kurmak için Chrome'da sağ üstteki ⋮ menüsünden “Ana ekrana ekle”ye bas. Zaten kuruluysa simgesinden açabilirsin."}</p>${olay ? `<button type="button" class="d ana" data-kur style="margin-top:12px">Kur</button>` : ""}`;
  const d = $("[data-kur]", kap);
  if (d) d.onclick = async () => { const o = olay; olay = null; d.disabled = true; try { await o.prompt(); await o.userChoice; } catch (e) { /* vazgeçti */ } if (kap.isConnected) kurCiz(kap); };
}
