#!/usr/bin/env python3
"""Uzun metinler: icerik/la/oku/<id>.yaml + sozluk.tsv -> <id>.json (uygulamanın okuduğu, denetlenmiş hâli).

  KAYNAK=<klasör> python3 arac/oku.py          hepsini denetle; temiz olanı yaz
  KAYNAK=<klasör> python3 arac/oku.py -v       her kelimenin çözümlemesini de göster

Hiçbir şey yalnız Claude'un bildiğiyle kalmaz:
  kelimenin aslı, hâli, zamanı    elle çözümlenmiş metin (UD_Latin-PROIEL, UD_Latin-Perseus)
  uzunluk çizgileri               Morpheus'un biçim listesi (mac/macrons.txt, kapalı hecede de) ve Collatinus
  Türkçe karşılık                 Lewis & Short'un tanımları (sozluk.tsv'deki İngilizce köprüyle)
  metnin kendisi                  Perseus'taki baskı (metin.json), harfi harfine
  cümlenin çevirisi               her ad, fiil, sıfat ve sayının karşılığı çeviride aranır; başka türlü söylenen `ser` ile elle onaylanır
Tutmayan bir şey varsa <id>.json yazılmaz; kur.py eski ya da eksik dosyayı yayımlatmaz (parmak izi: z).
"""
import collections
import json
import re
import sys
import unicodedata

import dogrula as D
from kur import oku, oku_parmak
from dogrula import KAY, KOK, sade, nfc, trk
import latince as L

KL = KOK / "icerik/la/oku"
AYR = "-v" in sys.argv
KEL = re.compile(r"[A-Za-zĀ-žȲȳ]+")
HAL = {"Nom": "nominativus", "Acc": "accusativus", "Gen": "genetivus", "Dat": "dativus", "Abl": "ablativus", "Voc": "vocativus", "Loc": "locativus"}
SAYI = {"Sing": "tekil", "Plur": "çoğul"}
KISI = {"1Sing": "ben", "2Sing": "sen", "3Sing": "o", "1Plur": "biz", "2Plur": "siz", "3Plur": "onlar"}


def agac(k):
    """çözümlenmiş metin: cümle no -> [(biçim, asıl, tür, özellikler)]"""
    o = {}
    for f in (KAY / k["ud"]).glob("*.conllu"):
        for b in f.read_text(encoding="utf-8").split("\n\n"):
            m = re.search(r"# sent_id = (\S+)", b)
            if m and m[1].startswith(k["on"]) and m[1][len(k["on"]):].isdigit():
                o[int(m[1][len(k["on"]):])] = [(c[1], c[2], c[3], dict(z.split("=", 1) for z in c[5].split("|") if "=" in z) | {"_n": c[0], "_b": c[6], "_r": c[7]})
                                               for c in (s.split("\t") for s in b.split("\n") if re.match(r"\d+\t", s)) if c[3] != "PUNCT"]
    return o


def zaman(z):
    t, a, m = z.get("Tense"), z.get("Aspect"), z.get("Mood")
    if t == "Pqp":
        return "plusquamperfectum"
    if t == "Fut":
        return "futurum perfectum" if a == "Perf" else "futurum"
    if t == "Pres":
        return "praesens"
    return "perfectum" if a == "Perf" or a is None and m == "Ind" else "imperfectum"


def etiket(bicim, tur, z, deponens):
    """Şeritte görünen biçim adı: “accusativus çoğul” · “praesens, onlar, edilgen” · “dilek kipi (subiunctivus) …”"""
    ad = " ".join(x for x in (HAL.get(z.get("Case")), SAYI.get(z.get("Number"))) if x)
    ed = [] if deponens or z.get("Voice") != "Pass" else ["edilgen"]
    vf = z.get("VerbForm")
    if vf == "Fin":
        kip = {"Sub": ["dilek kipi (subiunctivus)"], "Imp": ["emir"]}.get(z.get("Mood"), [])
        return ", ".join([*kip, zaman(z), KISI[z["Person"] + z["Number"]], *ed])
    if vf == "Inf":
        return ", ".join(["mastar" + (" (perfectum)" if z.get("Aspect") == "Perf" or z.get("Tense") == "Past" else " (futurum)" if z.get("Tense") == "Fut" else ""), *ed])
    if vf in ("Gdv", "Ger") or z.get("Aspect") == "Prosp" and z.get("Voice") == "Pass":
        return ("-ndus'lu biçim (gerundivum), " if z.get("Gender") else "-ndī'li biçim (gerundium), ") + ad
    if vf == "Part":
        t = "gelecek" if z.get("Tense") == "Fut" or z.get("Aspect") == "Prosp" else "geçmiş" if z.get("Aspect") == "Perf" or z.get("Tense") == "Past" else "şimdiki"
        return f"sıfat-fiil ({t}), {ad}"
    if vf == "Sup":
        return "supinum"
    der = {"Cmp": "karşılaştırma, ", "Sup": "üstünlük (en, çok), "}.get(z.get("Degree"), "")
    return (der + ad).strip(", ")


# ---------- uzunluk ----------
class Uzunluk:
    def __init__(self):
        self.f = collections.defaultdict(list)
        for s in (KAY / "mac/macrons.txt").read_text(encoding="utf-8").splitlines():
            b, e, l, u = s.split("\t")
            y = nfc(re.sub(r"([a-zA-Z])_", "\\1\u0304", u.replace("^", ""))).replace("j", "i").replace("J", "I").lower()
            self.f[sade(b)].append((e, l, y))

    def uyan(self, e, z):
        """LDT etiketi (9 göz) çözümlemeyle çelişiyor mu?"""
        cak = [("Case", 7, {"Nom": "n", "Acc": "a", "Gen": "g", "Dat": "d", "Abl": "b", "Voc": "v"}), ("Number", 2, {"Sing": "s", "Plur": "p"}), ("Person", 1, {"1": "1", "2": "2", "3": "3"}),
               ("Mood", 4, {"Ind": "i", "Sub": "s", "Imp": "m"})]
        return all(z.get(a) not in m or e[i] in ("-", m[z[a]]) or z.get("VerbForm") == "Fin" and a in ("Case",) for a, i, m in cak)

    def bak(self, b, z=None):
        """None: listede yok · [] tutuyor · [beklenenler]"""
        A = self.f.get(sade(b))
        if not A:
            return None
        k = [y for e, _, y in A if z is None or self.uyan(e, z)] or [y for _, _, y in A]
        return [] if nfc(b.lower()) in k else sorted(set(k))


def tr_kok(a):
    """Türkçe karşılığın çeviride aranacak kökleri: 'ele geçirmek' -> geçir"""
    o = set()
    for w in re.findall(r"[a-zçğıöşü]+", trk(re.sub(r"\(.*?\)|çoğul:", "", a))):
        w = re.sub(r"(mek|mak)$", "", w)
        if len(w) < 2 or w in ("en", "bir", "çok", "kadar", "olarak", "ve"):
            continue
        w = w[:max(3, len(w) - (2 if len(w) > 6 else 1 if len(w) > 4 else 0))] if len(w) > 3 else w
        o.add(w)
        if w[-1] in "pçtk" and len(w) > 2:
            o.add(w[:-1] + {"p": "b", "ç": "c", "t": "d", "k": "ğ"}[w[-1]])
    return o


def harf(s):
    return re.findall(r"[a-z]+", sade(re.sub(r"[\u0300-\u036f]", "", unicodedata.normalize("NFD", s))).lower().replace("v", "u").replace("j", "i"))


def main():
    BASKI = json.loads((KAY / "metin.json").read_text())
    U, K, _ = D.yukle()
    ders = collections.defaultdict(list)
    for w in K.values():
        if not w.get("oz"):
            ders[sade(w["l"])].append(w)
    co, ls, uz = D.Collatinus(), D.lewis(), Uzunluk()
    SOZ, ES = {}, {}                             # ES: öbür yazımlar (afficio = adficio)
    ortak = oku(KL / "elle.yml")                 # iki metinde de geçen gerekçeli istisnalar
    for s in (KL / "sozluk.tsv").read_text().splitlines():
        if s and s[0] != "#":
            a = s.split("\t")
            ad, _, tr_ = a[0].partition("/")
            ks = [sade(x) + ("/" + tr_ if tr_ else "") for x in ad.split("|")]
            assert not set(ks) & set(ES), f"sözlükte iki kez: {a[0]}"
            ES.update({x: ks[0] for x in ks})
            SOZ[ks[0]] = {"bas": a[5] if len(a) > 5 else "", "l": a[1], "t": a[2], "a": [x.strip() for x in a[3].split(";")], "en": [x.strip() for x in a[4].split(";")] if len(a) > 4 else []}
    kul, tum = set(), 0
    TURE = {"NOUN": "i", "PROPN": "i", "ADJ": "s", "VERB": "f", "AUX": "f", "DET": "s", "PRON": "is"}            # UD türü -> kurstaki tür; hī (bu) ile hīc (burada) karışmasın

    def uzunluk(b, z=None):
        """iki kaynak: Morpheus (bütün heceler) ve Collatinus (açık heceler). Döner: sorun ya da None"""
        m, c = uz.bak(b, z), co.bicim_uygun(b)
        if c is None:
            c = next((x for x in (D.uzunluk_farki(b, y[0], True) for y in ls.get(sade(b), [])) if x == []), None)
        if m == [] and not c:                       # Collatinus tanımıyorsa Morpheus yeter
            return None
        if m is None and c == []:
            return None
        return f"Morpheus: {'yok' if m is None else 'uyuyor' if m == [] else '/'.join(m)} · Collatinus: {'yok' if c is None else 'uyuyor' if c == [] else 'fark var'}"

    for p in sorted(KL.glob("*.yaml")):
        M = oku(p)
        DUZ = {k: v["z"] for k, v in (M.get("duzelt") or {}).items()}
        T, sor, elle = agac(M["kaynak"]), [], {**ortak, **(M.get("elle") or {})}
        cikti, sozd, gorulen_e = [], {}, set()
        for B in M["bolumler"]:
            cs = []
            for n, c in enumerate(B["cumleler"], 1):
                yer = f"{M['id']} {B['no']}.{n}"
                tok = []
                for i in c["ud"]:
                    G = [(*t[:3], {**t[3], **DUZ.get(f"{i}:{t[0]}:{t[3]['_n']}", {})}) for t in T.get(i, [])]          # duzelt: çözümlenmiş metnin yanlışı, gerekçesiyle
                    N = {t[3]["_n"]: t for t in G}
                    for t in G:                                   # sıfat isminin hâlinde mi? (insan eli de yanılır: cum omnibus cōpiīs dativus olamaz)
                        h = N.get(t[3]["_b"])
                        if h and f"{i}:{t[0]}:{t[3]['_n']}" not in (M.get("duzelt") or {}) and t[3]["_r"].split(":")[0] in ("amod", "det", "nummod") and t[3].get("Case") and h[3].get("Case") and (t[3]["Case"], t[3].get("Number")) != (h[3]["Case"], h[3].get("Number")) and t[2] in ("ADJ", "DET", "NUM", "VERB"):
                            sor.append(f"{yer}: {i}:{t[0]}:{t[3]['_n']} {t[3]['Case']} {t[3].get('Number')} ama {h[0]} {h[3]['Case']} {h[3].get('Number')}")
                        # mortuus est: yardımcı fiil sıfat-fiille birlikte tek zaman kurar
                        if h and t[2] == "AUX" and t[3]["_r"].startswith("aux") and h[3].get("Aspect") == "Perf" and t[3].get("Tense"):
                            t[3]["_y"] = "sıfat-fiille birlikte " + {"Pres": "perfectum", "Past": "plusquamperfectum", "Pqp": "plusquamperfectum", "Fut": "futurum perfectum"}[t[3]["Tense"]]
                    tok += G
                eksik = [i for i in c["ud"] if i not in T]
                if eksik:
                    sor.append(f"{yer}: çözümlenmiş metinde cümle yok {eksik}")
                w = list(KEL.finditer(c["la"]))
                par, j, i = [], 0, 0
                tr = " " + trk(re.sub(r"[^\w']+", " ", c["tr"])) + " "
                while i < len(w):
                    # bir kelime = bir ya da birkaç parça (minimēque); bir parça = iki kelime de olabilir (nihilō minus)
                    s, al = sade(w[i][0]), []
                    birles, k = "", j
                    while k < len(tok) and len(birles) < len(s):
                        birles += sade(re.sub(r"\W", "", tok[k][0]))
                        al.append(tok[k])
                        k += 1
                    son = i
                    if birles != s and al and birles.startswith(s):
                        while son + 1 < len(w) and s != birles:
                            son += 1
                            s += sade(w[son][0])
                        al = al[:1]
                        k = j + 1
                    if birles != s:
                        sor.append(f"{yer}: “{w[i][0]}” çözümlenmiş metindeki “{' '.join(t[0] for t in tok[j:j + 2])}” ile tutmuyor")
                        break
                    j = k
                    b = c["la"][w[i].start():w[son].end()]
                    ara = c["la"][w[son].end():(w[son + 1].start() if son + 1 < len(w) else len(c["la"]))]
                    ara = "\n".join(x.strip() for x in ara.split("/")) if "/" in ara else ara.strip()
                    # ek parçalar: -que, -cum
                    ana = al[0]
                    ekler = [sade(t[0]) for t in al[1:]]
                    if s == "neque":
                        ana, ekler = ("neque", "neque", "CCONJ", {}), []
                    bic, asil, tur, z = ana
                    kim = M.get("asil", {}).get(sade(bic)) or sade(re.sub(r"[()]", "", asil))
                    g = next((ES[a] for a in (f"{kim}/{tur}", kim) if a in ES), None)
                    kw = [x for x in ders.get(kim, []) if x["t"] in TURE.get(tur, "zbe")]
                    if tur == "PRON" and asil in ("se", "sui"):
                        kw, g = [K["se"]], None
                    if g and g.endswith("SCONJ"):
                        kw = []
                    if not g and not kw:
                        sor.append(f"{yer}: “{b}” ({asil}/{tur}) sözlükte yok")
                        i = son + 1
                        continue
                    e = SOZ[g] if g else {"l": ", ".join(kw[0]["k"].split(", ")[:2]) if kw[0].get("k") else kw[0]["l"], "a": kw[0]["a"], "t": kw[0]["t"]}
                    if g:
                        kul.add(g)
                    key = g or "k:" + kw[0]["id"]
                    if key not in sozd:
                        sozd[key] = [len(sozd), [e["l"], e["a"], kw[0]["id"] if kw else 0]]
                    dep = e["l"].split(", ")[0].endswith("or") and e["t"] == "f"
                    et = z.get("_y") or etiket(bic, tur, z, dep)
                    if ekler:
                        et += (", " if et else "") + " ".join({"que": "-que: ve", "cum": "-cum: ile"}[x] for x in ekler)
                    par.append([b, ara, sozd[key][0], et])
                    tum += 1
                    if AYR:
                        print(yer, b, "|", e["l"], "|", "; ".join(e["a"]), "|", et)
                    # uzunluk: ek parçası ayrı bakılır
                    kok_ = b
                    for x in reversed(ekler):
                        kok_ = kok_[:-len(x)]
                    for x in kok_.split():
                        if (u := uzunluk(x, z if " " not in kok_ else None)) and x not in elle:
                            sor.append(f"{yer}: “{x}” uzunluğu · {u}")
                        elif u:
                            gorulen_e.add(x)
                    # çeviri
                    if tur in ("NOUN", "VERB", "ADJ", "NUM", "PROPN") and kim not in ("sum",) and not any(x in tr for a in e["a"] for x in tr_kok(a)) and not (" bir " in tr and "bir" in e["a"][0].split(", ")) and not (e["t"] == "öz" and (trk(e["a"][0])[:4] in tr or sade(e["l"])[:5] in sade(tr))):
                        if kim not in c.get("ser", []):
                            sor.append(f"{yer}: çeviride “{b}” ({'; '.join(e['a'])}) aranıp bulunamadı")
                    i = son + 1
                if j < len(tok) and not any(x.startswith(yer + ": “") and "tutmuyor" in x for x in sor):
                    sor.append(f"{yer}: metinde eksik kalan: {' '.join(t[0] for t in tok[j:])}")
                for x in ("değil", "non"):
                    pass
                cs.append({"id": f"{M['id']}-{B['no']}-{n}", "p": par, "tr": c["tr"]})
            cikti.append({"no": B["no"], "ad": B["ad"], "c": cs})
        # bu metnin sözlüğü
        for key in sozd:
            if key.startswith("k:"):
                continue
            e = SOZ[key]
            for x in e["l"].split(", "):
                x = x.lstrip("-")
                for y in x.split():
                    if (u := uzunluk(y)) and y not in elle:
                        sor.append(f"sözlük {e['l']}: “{y}” · {u}")
                    elif u:
                        gorulen_e.add(y)
            bas = sade(e["l"].split(", ")[0].lstrip("-"))
            A = ls.get(sade(e["bas"])) if e["bas"] else ls.get(bas) or ls.get(sade(key.split("/")[0])) or []
            if not A:
                if e["l"].split(", ")[0] not in elle:
                    sor.append(f"sözlük {e['l']}: Lewis & Short'ta yok")
                else:
                    gorulen_e.add(e["l"].split(", ")[0])
                continue
            if e["t"] == "öz":
                continue
            if e["t"][0] == "i" and len(e["t"]) == 2:
                cn = {x[2][:1] for x in A if x[2]}
                if cn and e["t"][1] not in cn and "c" not in cn and key not in elle:
                    sor.append(f"sözlük {e['l']}: cinsi {e['t'][1]}, Lewis & Short'ta {cn}")
            tan = [x[3] for x in A]
            tan += [y[3] for t in tan if "→" in t for h in t.split("→")[1].split() for y in ls.get(D.ciplak(h), [])]
            if len(e["en"]) != len(e["a"]):
                sor.append(f"sözlük {e['l']}: {len(e['a'])} anlam, {len(e['en'])} İngilizce")
            for a, en in zip(e["a"], e["en"]):
                ok = any(x[1:] in re.sub(r"<[^>]+>", "", y[4]) if x[0] == "§" else re.search(rf"\b{re.escape(x)}", t) for x in en.split("|") for t, y in zip(tan, [*A, *A[-1:] * len(tan)]))
                if not ok and f"{key}={a}" not in elle:
                    sor.append(f"sözlük {e['l']}: “{a}” ({en}) Lewis & Short'ta yok")
                elif not ok:
                    gorulen_e.add(f"{key}={a}")
        # harfi harfine baskıdaki metin mi? Bilerek ayrılan cümleler `ayri` listesinde, okura `fark` olarak yazılır
        bsk = " " + " ".join(harf(BASKI[M["baski"]["dosya"]])) + " "
        ay = {c["ud"][0] for B in M["bolumler"] for c in B["cumleler"] if " " + " ".join(harf(c["la"])) + " " not in bsk}
        if x := ay ^ set(M["baski"].get("ayri") or []):
            sor.append(f"baskıdaki metinden ayrılıyor ya da listede fazla: {sorted(x)}")
        if f := set(M.get("elle") or {}) - gorulen_e:
            sor.append(f"elle listesinde gereksiz: {', '.join(sorted(f))}")
        nc, nk = sum(len(b["c"]) for b in cikti), sum(len(c["p"]) for b in cikti for c in b["c"])
        print(f"{M['id']}: {len(cikti)} bölüm, {nc} cümle, {nk} kelime, {len(sozd)} sözlük maddesi, elle gerekçeli {len(elle)}" + (f", {len(sor)} nokta tutmadı:" if sor else ", temiz"))
        for x in sor:
            print("  ·", x)
        y = KL / f"{M['id']}.json"
        if sor:
            y.unlink(missing_ok=True)
        else:
            o = {k: M[k] for k in ("id", "ad", "tr", "yazar", "yer", "alt", "giris")}
            o |= {"bas": M["baski"]["ad"], "far": M["baski"].get("fark", ""), "kay": M["kaynak"]["ud"].replace("_", " "), "lisans": M["kaynak"]["lisans"], "bolum": cikti, "s": [v[1] for v in sorted(sozd.values())], "oz": sorted(v[0] for k, v in sozd.items() if k in SOZ and SOZ[k]["t"] == "öz")}
            y.write_text(json.dumps({"z": oku_parmak(p), "sira": M["sira"], "m": o}, ensure_ascii=False, separators=(",", ":")))
    if f := set(SOZ) - kul:
        print("sözlükte kullanılmayan:", ", ".join(sorted(f)))


if __name__ == "__main__":
    main()
