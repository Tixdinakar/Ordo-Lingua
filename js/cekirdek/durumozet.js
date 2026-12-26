// Ayarlar › "Durumumu kopyala": Claude'un okuyacağı kısa döküm. Saf işlev; ad, anahtar ve cihaz kimliği yazılmaz.
import { metinler } from "../kurs.js";
import { gunToplam, seri } from "./puan.js";
import { guc, gunTarih } from "./tekrar.js";

const GUC = ["yeni", "taze", "oturuyor", "sağlam", "kalıcı"], tarih = d => d.toLocaleDateString("tr", { day: "numeric", month: "long", year: "numeric" });
/** Unutulan ya da ilk görüldüğünde bilinemeyip henüz oturmayan öğeler, en kötüsü önce: [id, kayıt] */
export const zorlar = (og, on) => Object.entries(og).filter(([a, k]) => a.startsWith(on) && (k.l > 0 || k.s < 1.29)).sort((a, b) => (b[1].l || 0) - (a[1].l || 0) || a[1].s - b[1].s || (a[0] < b[0] ? -1 : 1));
export function durumMetni(K, P, bugun, sirada = "") {
  const D = P.dil[K.kod] || {}, og = D.og || {}, dr = D.ders || {}, L = [], biten = K.sira.filter(id => dr[id]).length;
  const son = n => Array.from({ length: n }, (_, i) => gunToplam(P, bugun - i)), top = G => G.reduce((a, g) => ({ s: a.s + g.s, d: a.d + g.d, y: a.y + g.y, g: a.g + (g.s >= 60 || g.x > 0) }), { s: 0, d: 0, y: 0, g: 0 });
  L.push(`Ordo Lingua durumum · ${K.ad} · ${tarih(gunTarih(bugun))}`, "", `Sırada: ${sirada || "hazır üniteler bitti"}`, `Ders: ${biten}/${K.sira.length}`);
  const U = K.acik.filter(u => dr[u.id + "-s"]), yer = u => u.pk ? `Kelimeler (${Math.floor(u.no)}. üniteden sonra)` : `${u.no}. ünite`;
  if (U.length) L.push(`Geçilen sınavlar (en iyi %): ${U.map(u => `${u.pk ? `${u.ad} (kelime)` : u.no}:${dr[u.id + "-s"].b}`).join(", ")}`);
  for (const n of [7, 30]) { const t = top(son(n)); L.push(`Son ${n} gün: ${t.g} gün çalışma, ${Math.round(t.s / 60)} dakika${t.d + t.y ? `, ${t.d + t.y} soruda %${Math.round(100 * t.d / (t.d + t.y))} doğru` : ""}`); }
  L.push(`Seri: ${seri(P, bugun)}`, `Tekrar bekleyen: ${Object.values(og).filter(k => k.v <= bugun).length}`);
  const W = K.sozluk.filter(w => !w.oz), say = [0, 0, 0, 0, 0]; W.forEach(w => say[guc(og["w:" + w.id])]++);
  L.push(`Kelimeler: ${GUC.map((g, i) => `${g} ${say[i]}`).join(", ")}`);
  const M = K.acik.flatMap(u => metinler(u).filter(m => dr[m.id]).map(m => `  ${yer(u)}, ${m.ad}: ${dr[m.id].ia ? `yardımsız ilk okuyuş %${dr[m.id].i}` : m.kapali ? "açıklamalar açılarak okundu" : "açıklamalı okuma"}, en iyi %${dr[m.id].b}`));
  if (M.length) L.push("Okumalar:", ...M);
  const zayifDers = K.acik.flatMap(u => u.ders.filter(d => dr[d.id] && dr[d.id].b < 70).map(d => `${d.id} ${d.ad} %${dr[d.id].b}`));
  if (zayifDers.length) L.push(`En iyi sonucu %70'in altında kalan dersler: ${zayifDers.join("; ")}`);
  const g = zorlar(og, "g:").map(([a, k]) => [K.n[a.slice(2)], k]).filter(x => x[0]).slice(0, 10), w = zorlar(og, "w:").map(([a, k]) => [W.find(x => x.id === a.slice(2)), k]).filter(x => x[0]).slice(0, 20), kez = k => k.l ? `${k.l} kez unutuldu` : "oturmadı";
  if (g.length) L.push("En çok zorlandığım konular:", ...g.map(([x, k]) => `  ${x.ad} (${x.u}. ünite, ${kez(k)})`));
  if (w.length) L.push(`En çok zorlandığım kelimeler: ${w.map(([x, k]) => `${x.l}${k.l > 1 ? ` ×${k.l}` : ""}`).join(", ")}`);
  if (!g.length && !w.length) L.push("Zorlandığım konu ya da kelime kaydı yok.");
  return L.join("\n");
}
