// Mors sesi, ışığı ve maniple (basılı tutulan düğme). Ses WebAudio ile üretilir, dosya yok.
import { cizelge, coz } from "./cekirdek/mors.js";
import { titre } from "./yardim.js";

const TON = 620;
let ac = null, kazanc = null, sesAcik = true, uyku = 0;
/** İlk dokunuşta çağrılır: tarayıcı sesi ancak dokunuşla açar. */
export function sesHazirla() {
  clearTimeout(uyku);
  try {
    if (!ac) { ac = new (globalThis.AudioContext || globalThis.webkitAudioContext)({ latencyHint: "interactive" }); const o = ac.createOscillator(); kazanc = ac.createGain(); kazanc.gain.value = 0; o.frequency.value = TON; o.connect(kazanc).connect(ac.destination); o.start(); }
    if (ac.state !== "running") return Promise.race([ac.resume().catch(() => {}), new Promise(r => setTimeout(r, 600))]);      // ses açılmazsa ışık yine çalışsın
  } catch (e) { ac = null; }
  return Promise.resolve();
}
/** Mors ekranından çıkınca ses kanalı bırakılır: arkada açık kalıp pil yemesin, müziği kısmasın. */
export const sesBirak = () => { sus(); clearTimeout(uyku); uyku = setTimeout(() => { if (ac && ac.state === "running") ac.suspend().catch(() => {}); }, 2000); };
export const sesAyarla = a => { sesAcik = a; if (!a && kazanc) { kazanc.gain.cancelScheduledValues(0); kazanc.gain.value = 0; } };
const seviye = (v, t) => { kazanc.gain.setTargetAtTime(v, t, .003); };   // keskin kesilirse çıt sesi gelir

let calan = null;
/** Çalar; isik(true/false) lambayı sürer. Bitince true, araya girilirse false döner. */
export function cal(dizi, { hiz, isik = () => {} } = {}) {
  sus();
  const C = cizelge(dizi, hiz), Z = [], b = { isik };
  return new Promise(bit => {
    b.dur = tamam => { if (calan !== b) return; calan = null; Z.forEach(clearTimeout); isik(false); if (ac && kazanc) { kazanc.gain.cancelScheduledValues(0); seviye(0, ac.currentTime); } bit(tamam); };
    calan = b;
    sesHazirla().then(() => {
      if (calan !== b) return;
      const on = 120, t0 = ac ? ac.currentTime + on / 1000 : 0;
      for (const [t, s] of C.vur) {
        if (ac && sesAcik) { seviye(.32, t0 + t / 1000); seviye(0, t0 + (t + s) / 1000); }
        Z.push(setTimeout(() => isik(true), on + t), setTimeout(() => isik(false), on + t + s));
      }
      Z.push(setTimeout(() => b.dur(true), on + C.sure + 120));
    });
  });
}
export const sus = () => { if (calan) calan.dur(false); };
if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => { if (document.hidden) { sus(); if (ac && kazanc) kazanc.gain.value = 0; } });

/** Bu süreden uzun basış çizgidir (ms); harf, son basıştan sonra bu kadar beklenince biter. */
export const ESIK = 190, HARF_ARA = 750, KELIME_ARA = 2100;
/**
 * Düğmeyi maniple yapar: dokunma, fare ya da boşluk tuşu. Dönen işlev bağı koparır.
 * vur(kod): her işaretten sonra; harf(harf | null, kod): ara verilince; bosluk(): uzun arada
 */
export function manipl(d, { vur = () => {}, harf = () => {}, bosluk = null } = {}) {
  let bas = 0, kod = "", z = 0, z2 = 0;
  const in_ = () => {
    if (bas || d.disabled) return; clearTimeout(z); clearTimeout(z2); sus(); bas = performance.now(); d.classList.add("basili");
    sesHazirla(); if (ac && sesAcik) { kazanc.gain.cancelScheduledValues(0); seviye(.32, ac.currentTime); }
    titre(12);
  };
  const cik = () => {
    if (!bas) return; const s = performance.now() - bas; bas = 0; d.classList.remove("basili"); if (ac && kazanc) seviye(0, ac.currentTime);
    kod += s >= ESIK ? "-" : "."; vur(kod);
    z = setTimeout(() => { const k = kod; kod = ""; harf(coz(k), k); if (bosluk) z2 = setTimeout(bosluk, KELIME_ARA - HARF_ARA); }, HARF_ARA);
  };
  const pd = e => { if (e.button) return; e.preventDefault(); try { d.setPointerCapture(e.pointerId); } catch (x) { /* yapay olay */ } in_(); };
  const yaz = e => e.target.closest && e.target.closest("input,textarea");
  const kd = e => { if (e.code !== "Space" || yaz(e)) return; e.preventDefault(); if (!e.repeat) in_(); }, ku = e => { if (e.code !== "Space" || yaz(e)) return; e.preventDefault(); cik(); };
  const yok = e => e.preventDefault();
  d.addEventListener("pointerdown", pd); d.addEventListener("pointerup", cik); d.addEventListener("pointercancel", cik); d.addEventListener("contextmenu", yok);
  document.addEventListener("keydown", kd); document.addEventListener("keyup", ku); addEventListener("blur", cik);
  return () => { bas && cik(); clearTimeout(z); clearTimeout(z2); document.removeEventListener("keydown", kd); document.removeEventListener("keyup", ku); removeEventListener("blur", cik); };
}
