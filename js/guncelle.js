// Yeni sürüm: ne zaman bakılır, inince ne olur. Yalnız GitHub Pages'te (service worker) çalışır.
// Android kurulu uygulamayı günlerce arkada tutar ve dönünce sayfayı baştan açmaz: bu yüzden her dönüşte ayrıca sorulur.
import { $, bildir } from "./yardim.js";

const W = navigator.serviceWorker, ARA = 6e4;
export const guncellenir = "serviceWorker" in navigator && /(^|\.)github\.io$|^localhost$|^127\./.test(location.hostname);
let hazir = false, dokundu = false, son = 0, kayit = null, sekmede = () => false, gorunur = false;
const bizim = () => W.controller && W.controller.scriptURL === new URL("sw.js", document.baseURI).href;

function yenile() { try { sessionStorage.setItem("dil.yeni", "1"); } catch (e) { /* izin yok */ } location.reload(); }
/** Ekran değişince ve sürüm inince çağrılır. Dokunulmamışsa kendisi yeniler; dokunulmuşsa düğme çıkar ve sekmelerde kalır. Derse karışmaz. */
export function surumSoyle() {
  if (!hazir) return;
  if (!sekmede()) { if (gorunur) { gorunur = false; $("#bildirim").classList.remove("ac"); } return; }
  if (!dokundu) return yenile();
  gorunur = true; bildir("Yeni sürüm hazır", "Yenile", yenile, true);
}
/** Yeni sürüm var mı? "yeni" | "ayni" | "yok" (internet yok ya da çalışmıyor) */
export async function bak(hemen) {
  if (!kayit || (!hemen && Date.now() - son < ARA)) return "yok"; son = Date.now();
  if (hazir) return "yeni";
  try { const r = await kayit.update() || kayit; return r.installing || r.waiting || hazir ? "yeni" : "ayni"; } catch (e) { return "yok"; }
}
export const simdiYenile = () => { if (hazir) yenile(); else dokundu = false; };
/** f: sekme ekranında mı (ders, pencere açık değil) · ilkKurulum: ilk açılışta içeriği indirir */
export async function guncelleBaslat(f, ilkKurulum) {
  sekmede = f;
  try { if (sessionStorage.getItem("dil.yeni")) { sessionStorage.removeItem("dil.yeni"); bildir("Uygulama güncellendi"); } } catch (e) { /* izin yok */ }
  if (!guncellenir) return;
  // sayfayı üst klasörün işçisi (atlas) yönetiyor olabilir: bizimki mi diye adresine bakılır
  let ilk = !bizim();
  document.addEventListener("pointerdown", () => { dokundu = true; }, true); document.addEventListener("keydown", () => { dokundu = true; }, true);
  W.addEventListener("controllerchange", () => { if (!bizim()) return; if (ilk) { ilk = false; ilkKurulum(); return; } hazir = true; surumSoyle(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) return; dokundu = false; if (hazir) surumSoyle(); else bak(); });
  addEventListener("online", () => bak());
  setInterval(() => { if (!document.hidden) bak(); }, 20 * 6e4);
  try { kayit = await W.register("sw.js", { updateViaCache: "none" }); son = Date.now(); } catch (e) { /* çevrimdışı çalışmaz, gerisi çalışır */ }
}
