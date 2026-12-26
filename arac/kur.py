#!/usr/bin/env python3
"""icerik/ (elle yazılan YAML) -> veri/ (uygulamanın okuduğu JSON). Önce denetler, hata varsa yazmaz.

  python3 arac/kur.py            içerik + kabuk damgası
  python3 arac/kur.py denetle    yalnız denetim
  python3 arac/kur.py damga      yalnız kabuk damgası (js/css/html değişince)
  python3 arac/kur.py sayfa <boş klasör>   claude.ai kopyası için yayımlanacak dosyalar

Latincesi dogrula.py'den geçmemiş ya da geçtikten sonra değişmiş içerik "denetlenmedi" diye bildirilir ve sayfa hazırlanmaz.
"""
import hashlib
import html
import json
import re
import sys
from pathlib import Path

import yaml

sys.path.insert(0, str(Path(__file__).parent))
import latince as L          # noqa: E402
import turkce as T           # noqa: E402



class Yukle(yaml.SafeLoader):
    """YAML 1.1 'no' ve 'on'u false/true sayar; burada yalnız true/false mantıksal."""


Yukle.yaml_implicit_resolvers = {k: [r for r in v if r[0] != "tag:yaml.org,2002:bool"] for k, v in yaml.SafeLoader.yaml_implicit_resolvers.items()}
Yukle.add_implicit_resolver("tag:yaml.org,2002:bool", re.compile(r"^(?:true|false)$"), list("tf"))


def oku(p):
    return yaml.load(p.read_text(), Loader=Yukle)


KOK = Path(__file__).resolve().parent.parent
ICERIK, VERI = KOK / "icerik", KOK / "veri"
KEL = re.compile(r"[A-Za-zÀ-ɏ\u0301]+")
HATA, UYARI = [], []
KOD = "la"                     # o an derlenen dil; notlardaki lang etiketi
HAL_AD = {"nom": ("Nominativus", "yalın"), "acc": ("Accusativus", "-i"), "gen": ("Genetivus", "-in"),
          "dat": ("Dativus", "-e"), "abl": ("Ablativus", "ile, -den, -de"), "voc": ("Vocativus", "seslenme")}


def hata(yer, m):
    HATA.append(f"{yer}: {m}")


def uyar(yer, m):
    UYARI.append(f"{yer}: {m}")


def slug(s):
    return re.sub(r"[^a-z0-9]", "", L.kisalt(s).lower())


def tr_kucuk(s):
    return s.replace("I", "ı").replace("İ", "i").lower()


def ozet(b):
    return hashlib.sha1(b if isinstance(b, bytes) else b.encode()).hexdigest()[:8]


def oku_parmak(p):
    """Uzun metin, sözlüğü ya da gerekçeleri değişince denetim yenilenir (oku.py)."""
    return ozet("".join(x.read_text() for x in (p, p.parent / "sozluk.tsv", p.parent / "elle.yml")))


def ozet_kelime(w):
    """Denetimden geçen kelimenin parmak izi: biri değişirse yeniden denetlenmesi gerekir (denetim/la.json)."""
    return ozet(json.dumps([w["l"], w.get("k"), w["a"], w.get("c"), w.get("f"), *(x for x in (w.get("iy"), w.get("sy")) if x)], ensure_ascii=False))


def ozet_cumle(c):
    return ozet(json.dumps([c["y"], c["tr"], [p[1:3] for p in c["p"]]], ensure_ascii=False))


def ozet_yazi(u):
    """Kelime ve cümle listesi dışındaki yazılar: not, hazır sorular, okumanın girişi ve sonu, kelimelerin yanındaki tanıdık sözcükler; kurs.json'da duraklar."""
    kalan = {k: v for k, v in u.items() if k not in ("kelime", "cumle", "kaynak", "nokta")}
    return ozet(json.dumps([kalan, [w.get("iz") for w in u["kelime"] if isinstance(w, dict)]], ensure_ascii=False, sort_keys=True))


# ---------- kelime ----------

def kelime(d, no, zamanlar):
    p = [x.strip() for x in d["k"].split(",")]
    tur = d.get("t") or ("f" if len(p) >= 3 else "i" if d.get("c") else None)
    if not tur:
        raise ValueError(f"türü belli değil: {d['k']} (t: ya da c: yaz)")
    w = {"id": d.get("id") or slug(p[0]), "t": tur, "l": p[0], "a": d["a"], "u": no}
    if len(p) > 1:
        w["k"] = ", ".join(p)
    for a in ("iz", "not", "c", "y", "yh"):      # yh: Latincedeki -i hâli Türkçede hangi hâl (timeō: abl, -den korkmak)
        if d.get(a):
            w[a] = d[a]
    if d.get("ozel"):
        w["oz"] = 1
    if d.get("tani"):                              # yalnız okurken tanınacak: Latinceye çevirtilmez, yazdırılmaz
        w["tn"] = 1
    taban = d.get("ty") or re.sub(r"\s*\(.*?\)", "", d["a"][0])
    tam = None
    if tur == "f":
        tam = L.sum_() if p[0] == "sum" else L.fiil(*p[:3])
        w["s"] = tam["sinif"]
        if L.duz(tam["praes"][0]) != p[0] or (p[0] != "sum" and L.duz(tam["inf"]) != p[1]):
            raise ValueError(f"temel biçimler tutmuyor: {d['k']}")
        edg = EDILGEN.get(w["id"])                 # edilgeni öğretilen fiiller: ünite dosyasındaki edilgen listesi (3: yalnız üçüncü kişi sorulur)
        tam = {z: b for z, b in tam.items() if edg and edg != 4 or z not in ("epraes", "eimpf", "efut")}
        if edg and len(p) > 3:                     # captus est: ortaç + sum
            tam |= L.edilgen_bitmis(p[3])
        w["f"] = {z: tam[z] for z in zamanlar if z in tam}
        w["tr"] = {z: [T.olmak(z, s) if p[0] == "sum" else T.fiil(T.edilgen(taban), z[1:], s) if z[0] == "e" else T.fiil(taban, z, s) for s in T.SAHIS] for z in w["f"]}
        if edg in (3, 4):
            w["e3"] = 1
        if "eperf" in w["f"]:
            w["pp"] = L.ortac(p[3])
    elif tur == "i" and p[0] in L.ZAMIR:
        tam = L.zamir(p[0])
        w["s"] = tam["sinif"]
        w["f"] = {k: [b or "" for b in tam[k]] for k in "sp" if k in tam}         # sē'nin yalın hâli yok: ""
        w["tr"] = {k: [b or "" for b in T.zamir(p[0])] for k in w["f"]}
    elif tur == "i":
        tam = L.isim(p[0], p[1], d["c"], d.get("i", False), d.get("cogul", True))
        if L.duz(tam["s" if "s" in tam else "p"][0]) != p[0]:
            raise ValueError(f"yalın hâl tutmuyor: {d['k']}")
        w["s"] = tam["sinif"]
        w["f"] = {k: tam[k] for k in "sp" if k in tam}
        w["tr"] = {k: [T.isim(taban, h, "s" if d.get("tek") else k, d.get("tyg")) for h in L.HAL] for k in w["f"]}
        if d.get("voc") is False and "s" in w["f"]:   # seslenme hâli kaynaklarda tanıklı değil (socius)
            w["f"]["s"][5] = w["tr"]["s"][5] = ""
        if d.get("tek"):                          # castra: Latincede çoğul, Türkçede tekil (kamp)
            w["tk"] = 1
    elif tur == "s" and p[0] in L.ISARET:
        w["s"], w["f"] = p[0], L.isaret(p[0])
        tam = w["f"]
        if d.get("ile"):
            w["il"] = d["ile"]
    elif tur == "s":
        tam = L.sifat(*p[:3])
        if L.duz(tam["m"]["s"][0]) != p[0]:
            raise ValueError(f"sıfat çekimi tutmuyor: {d['k']}")
        w["s"] = "3" if tam["sinif"] == "3" else "12r" if p[0].endswith("er") else "12"
        w["f"] = tam = L.sifat_duz(tam)
        for a, b in (("iye", "iy"), ("say", "sy"), ("ile", "il")):
            if d.get(a):
                w[b] = 1 if d[a] is True else d[a]
    if tur in "fis":
        if tur == "f":
            tam = {z: tam[z] for z in zamanlar if z in tam}
        dz = L.dizin(tur, tam)
        for a, b in w.get("pp", {}).items():
            dz.setdefault(L.duz(b), []).append(f"epp.{a}")
    else:
        dz = {x: [""] for x in (p if tur == "e" else p[:1])}         # ab, ā
    return w, dz


# ---------- cümle ----------

def parcala(yer, s):
    """'LA = TR | TR2 {biçim=etiket}' -> (la, [tr..], {biçim: etiket})"""
    m = re.match(r"^(.*?)\s*=\s*(.*?)(?:\s*\{(.*)\})?$", s.strip())
    if not m:
        hata(yer, f"cümle biçimi 'LA = TR' değil: {s}")
        return None
    ip = {}
    for x in (m[3] or "").split(";"):
        if x.strip():
            a, _, b = x.partition("=")
            ip[a.strip().lower()] = b.strip()
    return m[1].strip(), [x.strip() for x in m[2].split("|") if x.strip()], ip


# ---------- sıfatlar ----------
def uyar_mi(es, ei, w):
    """Sıfatın etiketi (acc.sf) ismin etiketine (acc.s) ve cinsine uyuyor mu?"""
    return w["t"] == "i" and w["s"] != "zamir" and es == ei + w["c"]


def ilgi_mi(p):
    """quī, quae, quod: kendi cümleciğini açar, yanındaki isme bağlanmaz"""
    return bool(p[1]) and W[p[1]]["t"] == "s" and W[p[1]]["s"] == "quī"


def ilgiler(par, c):
    """Her quī için [sıra, bağlandığı ismin sırası | None, cümleciğin ilk kelimesi, cümleciğin numarası, serbest mi].
    İsim önceki cümlecikten gelir, cinsi ve sayısı uyar: puella, quam … Yalnız sıfatlarıyla ayrılmışsa hemen önündeki isimdir, değilse uyan tek isim.
    is, ille de olur: eōs, quī fugiunt. serbest: uyan başka isim yok, cümlecik sona da gidebilir (puellam videō, quam amō)."""
    o = []
    for i, p in enumerate(par):
        if not ilgi_mi(p):
            continue
        bas = min(j for j in range(len(par)) if c[j] == c[i])
        sc = p[2].split(".")[1]
        def uy(j):
            w, e = W[par[j][1]], par[j][2]
            return w["t"] == "i" and w["s"] != "zamir" and (e[-1], w["c"]) == (sc[0], sc[1]) or w["t"] == "s" and w["s"] in ("is", "ille") and not any(uyar_mi(e, par[q][2], W[par[q][1]]) for q in (j + 1, j + 2) if q < len(par)) and e[-2:] == sc
        J = [j for j in range(bas) if uy(j) and not ilgi_mi(par[j])]
        y = bas - 1
        while y >= 0 and W[par[y][1]]["t"] == "s" and W[par[y][1]]["s"] not in ("is", "ille"):
            y -= 1
        h = y if y in J else J[-1] if len(J) == 1 else None
        diger = [j for j in range(len(par)) if c[j] != c[i] and j != h and W[par[j][1]]["t"] == "i" and W[par[j][1]]["s"] != "zamir" and (par[j][2][-1], W[par[j][1]]["c"]) == (sc[0], sc[1])]
        o.append([i, h, bas, c[i], int(not diger)])
    return o


def ilgi_isi(par, c, i):
    """i. kelimenin ilgi cümleciğindeki quī: (sırası, işi). iş: ozne (koşan) | sahip (cuius: oğlu hasta olan) | baska (gördüğüm). Ana cümledeyse None"""
    q = next((j for j in range(len(par)) if c[j] == c[i] and ilgi_mi(par[j])), None)
    if q is None:
        return None
    h = par[q][2].split(".")[0]
    if h == "gen":                                       # cuius: sonraki isim onun; o isim özneyse fiil -en alır (atı koşan)
        s = next((j for j in range(q + 1, len(par)) if c[j] == c[q] and W[par[j][1]]["t"] == "i"), None)
        return q, "sahip" if s is not None and par[s][2].startswith("nom") else "baska"
    return q, "ozne" if h == "nom" else "baska"


def edat(par, i):
    """i. kelimenin önündeki edat; aradaki sıfatlar atlanır: in magnā silvā. Yoksa ''."""
    j = i - 1
    while j >= 0 and par[j][1] and W[par[j][1]]["t"] == "s" and not ilgi_mi(par[j]):
        j -= 1
    return par[j][1] if j >= 0 and par[j][1] and W[par[j][1]]["t"] == "e" else ""


def komsu(par, i):
    """i. sıfatın yanındaki isimler; araya başka sıfat ya da et girebilir: via longa et angusta"""
    for adim in (-1, 1):
        j = i + adim
        while 0 <= j < len(par) and par[j][1] and (W[par[j][1]]["t"] == "s" or par[j][1] == "et" and 0 <= j + adim < len(par) and par[j + adim][1] and W[par[j + adim][1]]["t"] == "s"):
            j += adim
        if 0 <= j < len(par) and par[j][1] and W[par[j][1]]["t"] == "i":
            yield j


def yuklem_tr(w, tr):
    """Türkçesinde sıfat yüklem mi: “yol kolay değildi”, “zaman kısa.” (“zavallı kız ormanda” değil)"""
    t = tr_kucuk(tr[0] if tr else "")
    return any(re.search(rf"\b{re.escape(tr_kucuk(a))}(y?[dt][ıiuü]\w*)?( değil\w*)?\s*([.,!?;:”]|$|ama\b|ve\b)", t) for a in w["a"])


def ortaclar(par, c):
    """captus est: [ortacın sırası, sum'un sırası | None]. “captī et necātī sunt”ta iki ortaç bir sum'a bağlanır."""
    o = []
    for i, p in enumerate(par):
        if p[2].startswith("epp."):
            J = sorted((j for j in range(len(par)) if c[j] == c[i] and W[par[j][1]].get("s") == "sum"), key=lambda j: (abs(j - i), j < i))
            o.append([i, J[0] if J else None])
    return o


def baglar(par, c, tr=()):
    """Her sıfat için [sıra, ismin sırası, yüklem mi]. İsim yoksa (laetus sum) -1; uyduğu bir şey bulunamazsa None."""
    o = []
    for i, p in enumerate(par):
        if W[p[1]]["t"] != "s" or ilgi_mi(p):
            continue
        if W[p[1]]["s"] in L.ISARET:                      # is vir: “o adam”; yanında uyduğu isim yoksa zamirdir (yerini())
            j = i + 1
            while j < len(par) and W[par[j][1]]["t"] == "s" and W[par[j][1]]["s"] not in L.ISARET:
                j += 1
            if j < len(par) and W[par[j][1]].get("oz") and p[2].startswith("nom"):      # is Porsenna nōn est: o, Porsenna değil
                continue
            if j < len(par) and c[j] == c[i] and uyar_mi(p[2], par[j][2], W[par[j][1]]):
                o.append([i, j, 0])
            continue
        ix = [j for j in range(len(par)) if c[j] == c[i]]
        sm = None if any(par[j][2].startswith("epp.") for j in ix) else next((j for j in ix if W[par[j][1]].get("s") == "sum"), None)
        uy = sorted((j for j in ix if uyar_mi(p[2], par[j][2], W[par[j][1]])), key=lambda j: (abs(j - i), j > i))
        N = [j for j in ix if W[par[j][1]]["t"] == "i" and par[j][2].startswith("nom")]
        ad = [j for j in N if W[par[j][1]]["s"] != "zamir"]
        var = any(re.search(r"\b(var|yok|vardı|yoktu)\b", t) for t in tr[:1])
        yer_ = any(W[par[j][1]]["t"] == "e" or W[par[j][1]].get("y") == "yer" for j in ix)      # misera puella in silvā est: yüklem yer
        if sm is None or not p[2].startswith("nom") or var or ad and par[sm][2][-2] != "3" and uy and uy[0] in ad or ad and (yer_ and not yuklem_tr(W[p[1]], tr) or W[p[1]].get("iy")):
            o.append([i, uy[0] if uy else None, 0])
            continue
        birden = len(ad) > 1 and any(par[j][1] == "et" for j in range(ad[0], ad[-1]))
        if birden and p[2][-2] == "p" and not any(par[j][2] == "nom.p" for j in ad):          # Puer et puella laetī sunt
            c_ = {W[par[j][1]]["c"] for j in ad}
            o.append([i, ad[0] if p[2][-1] == ("m" if "m" in c_ else "f" if "f" in c_ else "n") else None, 1])
        elif not ad:                                                                          # Laeta sum. Vōs fessī estis.
            o.append([i, -1 if p[2][-2] == par[sm][2][-1] else None, 1])
        elif len(ad) > 1:
            o.append([i, uy[0] if uy else None, 0])
        else:                                                                                 # Dominus meus bonus est: yalnız sondaki yüklem
            S = [j for j in ix if W[par[j][1]]["t"] == "s" and par[j][2].startswith("nom")]
            S = [j for j in S if not W[par[j][1]].get("iy")] or S
            yk = {S[-1]}
            for a, b in zip(reversed(S[:-1]), reversed(S)):
                if b in yk and b == a + 2 and par[a + 1][1] == "et":
                    yk.add(a)
            o.append([i, ad[0] if ad[0] in uy else None, int(i in yk)])
    return o


def yerini(par, bag, c=()):
    """Tek başına duran işaret zamirleri -> [sıra, yerini tuttuğu ismin sırası | None]. Önceki isimlerden cinsi ve sayısı uyan tek bir isim varsa odur."""
    o, B = [], {i for i, _, _ in bag}
    if c:
        ilg = ilgiler(par, c)
        o = [[i, h] for i, h, *_ in ilg]
        B |= {i for i, *_ in ilg} | {h for _, h, *_ in ilg if h is not None}      # eōs, quī fugiunt: eōs'un yerini cümlecik söyler
    for i, p in enumerate(par):
        if W[p[1]]["t"] == "s" and W[p[1]]["s"] in L.ISARET and i not in B:
            sc = p[2].split(".")[1]
            J = [j for j in range(i) if W[par[j][1]]["t"] == "i" and W[par[j][1]]["s"] != "zamir" and (par[j][2][-1], W[par[j][1]]["c"]) == (sc[0], sc[1])]
            J = [j for j in J if not c or c[j] == c[i] or not any(c[q] == c[j] and ilgi_mi(par[q]) for q in range(len(par)))]
            if p[2].startswith("gen") and i - 1 in J:            # equum eius: atın kendisi değil
                J.remove(i - 1)
            if c and not p[2].startswith("nom"):                 # et fābulam eius laudat: laudat'ın öznesi olsaydı suam denirdi
                ix = [j for j in range(len(par)) if c[j] == c[i]]
                if not any(par[j][2].startswith("nom") for j in ix) and any(W[par[j][1]]["t"] == "f" and par[j][2][-2:-1] == "3" for j in ix):
                    oz = [j for j in J if par[j][2].startswith("nom")]
                    if oz and len(J) > len(oz):
                        J = [j for j in J if j not in oz]
            o.append([i, J[-1] if len({par[j][1] for j in J}) == 1 else None])
    return o


def coz(yer, la, ipucu, dizin, bilinen):
    """Cümleyi kelimelere ayırır, her birini tek bir sözlük biçimine bağlar."""
    par, son = [], 0
    for m in KEL.finditer(la):
        if par:
            par[-1][3] = la[son:m.start()].rstrip() if la[son:m.start()].strip() else ""
        elif m.start():
            hata(yer, f"cümle işaretle başlıyor: {la}")
        par.append([m[0], None, "", ""])
        son = m.end()
    if par:
        par[-1][3] = la[son:].strip()
    aday = {}
    for i, p in enumerate(par):
        b = p[0]
        ad = [(w, e) for x in dict.fromkeys([b, b[0].lower() + b[1:]]) for w, e in dizin.get(x, [])]
        ad = [a for a in ad if a[0] in bilinen]
        if i and b[0].isupper() and not re.search(r"[.:?!]", par[i - 1][3]):      # cümle içindeki Poenīs Kartacalılardır, poenīs cezalar
            ad = [a for a in ad if a in dizin.get(b, [])] or ad
        if not ad:
            uz = {x for x in dizin if L.kisalt(x).lower() == L.kisalt(b).lower()}
            gec = {w for x in uz for w, _ in dizin[x]}
            if uz and not (gec & bilinen):
                hata(yer, f"“{b}” bu derste henüz öğretilmedi: {la}")
            elif uz:
                hata(yer, f"“{b}” yazımı tutmuyor, belki {', '.join(sorted(uz))}: {la}")
            else:
                hata(yer, f"“{b}” sözlükte yok: {la}")
            continue
        p[1] = ad[0][0]                             # sıfatın ismini ararken türü bilinsin
        ist = ipucu.get(b.lower())
        if ist:
            ad = [a for a in ad if a[1] == ist]
            if not ad:
                hata(yer, f"“{b}” için {ist} olamaz: {la}")
                p[1] = None
                continue
        elif len(ad) > 1:
            on = W.get(edat(par, i)) if W[ad[0][0]]["t"] in "is" else None
            if on and on.get("y"):
                ad = [a for a in ad if a[1].startswith(tuple(on["y"].split("|")))]      # in: abl|acc
            ad = [a for a in ad if not a[1].startswith("voc")] or ad
        aday[i] = ad
    for i in [i for i in aday if W[par[i][1]]["t"] == "s"]:           # yanındaki sıfat ismin belirsizliğini giderir: poētae bonī
        for j in komsu(par, i):
            if j in aday and (x := [a for a in aday[j] if any(uyar_mi(b[1], a[1], W[a[0]]) for b in aday[i])]):
                aday[j] = x
    for i in sorted(aday, key=lambda i: 2 if any(a[1].startswith("epp.") for a in aday[i]) else 3 if ilgi_mi(par[i]) else W[par[i][1]]["t"] == "s"):
        p, b, ad = par[i], par[i][0], aday[i]
        if len(ad) > 1 and ilgi_mi(p):                       # puellae, quae: cinsi ve sayısı önündeki isimden, hâli kendi cümlesinden
            bas = i - 1 if i and par[i - 1][1] and W[par[i - 1][1]]["t"] == "e" else i
            for j in range(bas - 1, -1, -1):
                q = par[j]
                if q[1] and q[2] and (W[q[1]]["t"] == "i" and W[q[1]]["s"] != "zamir" or W[q[1]]["s"] in ("is", "ille") and par[j][3]) and (x := [a for a in ad if a[1][-2:] == (q[2][-1] + W[q[1]]["c"] if W[q[1]]["t"] == "i" else q[2][-2:])]):
                    ad = x
                    break
            if len(ad) > 1 and bas == i:
                ad = [a for a in ad if not a[1].startswith("abl")] or ad
            if len({a[1].split(".")[0] for a in ad}) == 2 and {a[1][:3] for a in ad} == {"nom", "acc"}:      # quod puer amat / quod magnum est
                son = next((j for j in range(i, len(par)) if par[j][3]), len(par) - 1)
                oz = any(q[2].startswith("nom") and W[q[1]]["t"] == "i" for q in par[i + 1:son + 1] if q[1]) or any(q[2][-2:-1] in "12" and W[q[1]]["t"] == "f" for q in par[i + 1:son + 1] if q[1] and q[2])
                nes = any(q[2].startswith("acc") for q in par[i + 1:son + 1] if q[1]) or any(W[q[1]].get("s") == "sum" or q[2][:1] == "e" for q in par[i + 1:son + 1] if q[1])
                if oz != nes:
                    ad = [a for a in ad if a[1].startswith("acc" if oz else "nom")]
        if len(ad) > 1 and any(a[1].startswith("epp.") for a in ad):           # capta est: özneye ve sum'un sayısına uyan
            sm = min((q for q in par if q[1] and W[q[1]].get("s") == "sum"), key=lambda q: abs(par.index(q) - i), default=None)
            y = {W[q[1]]["c"] for q in par if q[1] and W[q[1]]["t"] == "i" and W[q[1]]["s"] != "zamir" and q[2].startswith("nom")}
            ad = [a for a in ad if a[1].startswith("epp.") and (not sm or not sm[2] or a[1][-2] == sm[2][-1]) and (len(y) != 1 or a[1][-1] in y)] or ad
        if len(ad) > 1 and W[ad[0][0]]["t"] == "s":
            x = [a for a in ad if any(uyar_mi(a[1], par[j][2], W[par[j][1]]) for j in komsu(par, i))]
            sm = next((q for q in par if q[1] and W[q[1]].get("s") == "sum"), None)
            if not x and sm:                        # Laeta sum · Puella hodiē laeta est
                y = {W[q[1]]["c"] for q in par if q[1] and W[q[1]]["t"] == "i" and W[q[1]]["s"] != "zamir" and q[2].startswith("nom")}
                x = [a for a in ad if a[1].startswith("nom." + sm[2][-1]) and (len(y) != 1 or a[1][-1] in y)]
                x = [a for a in x if a[1][-1] != "n"] if len(x) > 1 else x
                x = x[:1] if len(x) == 2 and not y else x      # Trīstis es: eril de dişil de aynı
            ad = x or ad
        if len(ad) > 1 and len({e for _, e in ad}) == 1 and len({W[w]["u"] for w, _ in ad}) > 1:      # amīcīs: önce öğretilen (amīcus)
            ad = [min(ad, key=lambda a: W[a[0]]["u"])]
        if len(ad) != 1:
            p[1] = None
            hata(yer, f"“{b}” belirsiz ({', '.join(w + ' ' + e for w, e in ad)}); sonuna {{{b.lower()}=...}} yaz: {la}")
            continue
        p[1], p[2] = ad[0]
    return par


def kurallar(par, tek=()):
    """Latincede sıra serbest; bozulmaması gerekenler: cümlecik sırası, edat+isim, nōn+sonraki, X et Y, tamlayan, sıfat+isim (['s',sıfat,isim]: önce de sonra da olur).
    c: her kelimenin cümleciği (-1: seslenme, her yerde durabilir). k: ['b',i] i'den hemen sonra i+1 gelir | ['y',i,j] yan yana | ['e',i,j,k] j ortada."""
    fiil = [p[1] and W[p[1]]["t"] == "f" for p in par]
    c, no, n = [], 0, len(par)
    ana, son = 0, 0                                         # Puer, quī currit, frāter meus est: üçüncü parça ilkinin devamı
    for i, p in enumerate(par):
        if i and re.search(r"[,;:.?!]", par[i - 1][3]):
            son += 1
            acan = ilgi_mi(p) or bool(p[1]) and W[p[1]]["t"] == "e" and i + 1 < n and ilgi_mi(par[i + 1])
            devam = any(ilgi_mi(par[j]) and c[j] == c[-1] for j in range(i)) and "," in par[i - 1][3] and not (p[1] and W[p[1]]["t"] == "b")
            no = son if acan or not devam else ana
            if not acan:
                ana = no
        elif i and p[1] and W[p[1]]["t"] == "b":
            bas = next((j for j in range(i) if c[j] == no), 0)
            yarim = any(fiil[bas:i]) and all(par[j][2].startswith("epp.") for j in range(bas, i) if fiil[j])      # captus et necātus est
            if any(fiil[bas:i]) and not yarim and any(fiil[i + 1:]) and not any(ilgi_mi(par[j]) and c[j] == no for j in range(i)):
                son += 1
                ana = no = son
        c.append(no)
    for n_ in set(c):                                       # "Amīce, semper rogās" = "Semper rogās, amīce"
        ix = [i for i in range(n) if c[i] == n_]
        if n > len(ix) and all(par[i][2].startswith("voc") for i in ix):
            for i in ix:
                c[i] = -1
    k = []
    for i, j in ortaclar(par, c):                            # captus est: araya bir şey girmemişse yan yana
        if j is not None and abs(i - j) == 1:
            k.append(["y", min(i, j), max(i, j)])
    for i, p in enumerate(par):
        if not p[1]:
            continue
        w = W[p[1]]
        if (w["t"] == "e" or p[1] == "non") and i + 1 < n:
            k.append(["b", i])
        if w["t"] == "z" and w.get("y") == "sonra" and i:   # quoque, vurguladığı kelimenin hemen arkasında durur
            k.append(["b", i - 1])
        if w["t"] == "b" and i and i + 1 < n and c[i] == c[i - 1]:
            k.append(["e", i - 1, i, i + 1])
        elif w["t"] == "b" and i and c[i] != c[i - 1]:
            k.append(["i", i])                      # yeni cümleciğin ilk kelimesi
        if p[2].startswith("gen") and (w["t"] == "i" or i in tek) and i:
            j = i - 1
            while j >= 0 and W[par[j][1]]["t"] == "s" and w["t"] == "i" and uyar_mi(par[j][2], p[2], w):      # bonae rēgīnae fīlia
                j -= 1
            if j >= 0 and c[j] == c[i] and not ilgi_mi(par[j]):
                k.append(["y", j, i])
            elif i + 1 < n and c[i + 1] == c[i]:            # quī rēgis fīlius est
                k.append(["y", i, i + 1])
    for i, h, bas, cn, sb in ilgiler(par, c):               # cümlecik bölünmez, quī (ya da edatı) başta, ismi önündedir
        if h is not None:
            k.append(["r", bas, h, cn, sb])
    return c, k


GECMIS = ("praes", "impf", "perf", "plup")
VAR = {"praes": "var", "impf": "vardı", "fut": "olacak", "perf": "vardı", "plup": "vardı", "futp": "olacak"}


def zf(par, c, i):
    """Zamiri nesne alan fiil Türkçede başka hâl istiyorsa (eum timeō: ondan) o hâl"""
    f = next((W[q[1]] for j, q in [*enumerate(par)][i + 1:] + [*enumerate(par)][:i][::-1] if c[j] == c[i] and W[q[1]]["t"] == "f"), None)
    return {"abl": "den", "dat": "dat"}.get((f or {}).get("yh"), "")


def yerinde(par, c, tr, tek=()):
    """Kelimeye dokununca görünen karşılık cümledeki göreviyle ayrılıyorsa beşinci göze yazılır (silvam timet: ormandan)."""
    ort = ortaclar(par, c)
    esi = {**{i: (i, j) for i, j in ort if j is not None}, **{j: (i, j) for i, j in reversed(ort) if j is not None}}
    for i, p in enumerate(par):
        w, (a, _, b) = W[p[1]], p[2].partition(".")
        ilg = ilgi_isi(par, c, i) if w["t"] == "f" or p[2].startswith("epp.") else None
        if ilg:                                                  # quem videō: gördüğüm; quī captus est: yakalanan
            o, z = (W[par[esi[i][0]][1]], "perf") if i in esi else (w, a)
            s = par[esi[i][1]][2].split(".")[1] if i in esi else b
            m = "olmak" if o["id"] == "habeo" or o.get("s") == "sum" else re.sub(r"\s*\(.*?\)", "", o["a"][0])
            p.append(T.ilgi(T.edilgen(m) if i in esi or z[0] == "e" else m, z.lstrip("e"), s, ilg[1] != "baska", any(q[1] in ("non", "numquam") and c[j] == c[i] for j, q in enumerate(par)))[0])
            continue
        if i in esi:                                             # captus est: ikisi birden “yakalandı”
            o, (z, _, s) = W[par[esi[i][0]][1]], par[esi[i][1]][2].partition(".")
            p.append(T.fiil(T.edilgen(re.sub(r"\s*\(.*?\)", "", o["a"][0])), {"praes": "perf", "impf": "plup", "fut": "futp"}[z], s))
            continue
        edg = any(c[j] == c[i] and q[2][:1] == "e" for j, q in enumerate(par))      # cümlecik edilgen mi
        if i in tek:                                             # eam spectō: onu
            yr, sz = T.edat_hal(edat(par, i), a, edg)
            p.append(T.isaret(w["s"], a, b[0], yr or (zf(par, c, i) if a == "acc" else ""), sz))
            continue
        f = next((W[q[1]] for j, q in enumerate(par) if c[j] == c[i] and j > i and W[q[1]]["t"] == "f"), None) \
            or next((W[q[1]] for j, q in reversed(list(enumerate(par))) if c[j] == c[i] and W[q[1]]["t"] == "f"), None)
        if w["id"] in T.SAATI and a == "abl" and not edat(par, i):      # prīmā hōrā: ilk saatte
            p.append(T.yer_bicim(w["tr"][b], "loc"))
            continue
        if w["t"] == "i" and a == "abl" and f and f["id"] in T.YERLES and edat(par, i) == "in" and re.search(r"\b" + re.escape(x := T.yer_bicim(w["tr"][b], "dat")) + r"\b", tr[0]):
            p.append(x)
            continue
        if w["t"] == "i" and a == "acc" and f and f.get("yh") and not edat(par, i):
            p.append(w["tr"][b][L.HAL.index(f["yh"])].split(" / ")[-1])
        elif w["t"] == "i" and i and (e := T.edat_hal(edat(par, i), a, edg))[0] not in ("", "loc", "ile"):      # ad oppidum: şehre, sine tē: sensiz, in silvam: ormanın içine
            if any(c[j] == c[i] and q[1] == "muto" for j, q in enumerate(par)):      # in aurum mūtat: altına
                e = ("dat", "")
            p.append(T.yer_bicim(w["tr"].get("s", w["tr"][b]) if e[0] == "siz" else w["tr"][b], *e))
        elif w["t"] == "f" and (w["id"] == "habeo" or w.get("s") == "sum") and re.search(r"\b(var|yok|vardı|yoktu)\b", tr[0]):
            p.append(VAR[a])
        elif w["id"] == "omnis" and b[0] == "s":              # omne oppidum: her şehir; çoğulu bütün
            p.append("her")
        elif w.get("s") == "sum" and a in ("perf", "plup", "futp") and any(c[j] == c[i] and q[2].startswith("nom") and W[q[1]]["t"] == "i" for j, q in enumerate(par)) and "bulun" not in tr[0]:
            p.append(T.fiil("olmak", a, b))                        # servus fuistī: köle oldun; in īnsulā fuī: bulundum


def degisik(par, tr, bag=()):
    """Türkçesi ayırt etmeyen biçimler: “şehirdeydim” eram da olur fuī de. [kelimenin sırası, öbür biçim, etiketi]"""
    o = []
    for i, p in enumerate(par):
        w, (z, _, s) = W[p[1]], p[2].partition(".")
        if w["t"] == "f" and not any(q[2].startswith("epp.") for q in par) and (w["id"] == "habeo" or w.get("s") == "sum") and z in ("impf", "perf") and "bulun" not in tr[0]:
            z2 = "perf" if z == "impf" else "impf"
            b = L.duz(w["f"][z2][T.SAHIS.index(s)])
            o.append([i, b[0].upper() + b[1:] if p[0][0].isupper() else b, f"{z2}.{s}"])
        # “kılıçsız” sine gladiō da olur sine gladiīs de
        elif w["t"] == "i" and i and par[i - 1][1] == "sine" and w["s"] != "zamir" and len(w["f"]) == 2 and re.search(r"s[ıiuü]z\b", tr[0]):
            s2 = "p" if p[2].endswith("s") else "s"
            o.append([i, L.duz(w["f"][s2][L.HAL.index("abl")]), f"abl.{s2}"])
    c, _ = kurallar(par)
    ort = {j for x in ortaclar(par, c) for j in x}
    for i, p in enumerate(par):                             # “koşan çocuk”: currit de olur currēbat da cucurrit de
        w, (z, _, s) = W[p[1]], p[2].partition(".")
        if w["t"] == "f" and ilgi_isi(par, c, i) and z.lstrip("e") in GECMIS:
            for z2 in ("praes", "impf") if i in ort else GECMIS:
                z2 = ("e" if z[0] == "e" else "") + z2
                if z2 != z and z2 in w["f"] and " " not in (b := L.duz(w["f"][z2][T.SAHIS.index(s)])) and not any(x[0] == i and x[1] == b for x in o):
                    o.append([i, b, f"{z2}.{s}"])
    for i, p in enumerate(par[:-1]):                        # ā rēge: ab rēge de olur; m, p, b, f, v önünde yalnız ā (Lewis & Short, ab)
        if p[1] == "ab" and L.kisalt(p[0]).lower() == "a" and par[i + 1][0][0].lower() not in "mpbfv":
            o.append([i, "Ab" if p[0][0].isupper() else "ab", ""])
    ort = {i: j for i, j in ortaclar(par, [0] * len(par)) if j is not None}
    if not any(q[2].startswith("nom") for q in par):        # “çağrıldın”: kadınsa vocāta es
        for i, j in ort.items():
            sy = par[i][2][-2]
            for cn in "mf":
                if cn != par[i][2][-1]:
                    b = L.duz(W[par[i][1]]["pp"][sy + cn])
                    o.append([i, b[0].upper() + b[1:] if par[i][0][0].isupper() else b, f"epp.{sy}{cn}"])
    for i, h, yk in bag:                                    # “mutluyum”: konuşan kadınsa laeta, erkekse laetus
        if h == -1 and yk and not any(W[q[1]].get("s") in L.ISARET and q[2].startswith("nom") for q in par):      # is laetus est: cinsi belli
            w, sy = W[par[i][1]], par[i][2][-2]
            for cn in "mf":
                if cn != par[i][2][-1] and L.duz(w["f"][sy + cn][0]) != L.duz(w["f"][sy + par[i][2][-1]][0]):      # fortis ikisinde de aynı
                    b = L.duz(w["f"][sy + cn][0])
                    o.append([i, b[0].upper() + b[1:] if par[i][0][0].isupper() else b, f"nom.{sy}{cn}"])
    return o


BELIRSIZ = []


def cumle(yer, s, dizin, bilinen):
    x = parcala(yer, s)
    if not x:
        return None
    la, tr, ip = x
    par = coz(yer, la, ip, dizin, bilinen)
    if any(not p[1] for p in par):
        return None
    for p, q in zip(par, par[1:]):
        if L.kisalt(p[0]).lower() == "a" and p[1] == "ab" and q[0][0].lower() in "aeiouāēīōūh":
            hata(yer, f"ünlü önünde ā olmaz, ab yaz: {la}")
        if p[0].lower() == "ab" and q[0][0].lower() in "mpbfv":
            hata(yer, f"{q[0][0]} önünde ab olmaz, ā yaz: {la}")
    for t in tr:
        if t.rstrip("”")[-1] not in ".!?…":
            hata(yer, f"Türkçe cümle noktasız: {t}")
    if len(set(tr)) != len(tr):
        hata(yer, f"aynı çeviri iki kez: {s}")
    c, _ = kurallar(par)
    for i, j in ortaclar(par, c):
        if j is None:
            hata(yer, f"“{par[i][0]}” ortacının yanında sum yok: {la}")
            return None
    c, k = kurallar(par, [i for i, _ in yerini(par, baglar(par, c, tr), c)])
    bag = baglar(par, c, tr)
    for i, h, yk in bag:
        if h is None:
            hata(yer, f"“{par[i][0]}” sıfatının uyduğu isim yok: {la}")
            return None
        if not yk:
            k.append(["s", i, h])
    zm = yerini(par, bag, c)
    if len([1 for i, _ in zm if ilgi_mi(par[i])]) != len({c[i] for i, _ in zm if ilgi_mi(par[i])}):
        hata(yer, f"bir cümlecikte iki quī: {la}")
    yerinde(par, c, tr, [i for i, _ in zm])
    o = {"id": "c" + ozet(L.kisalt(la).lower())[:6], "y": la, "tr": tr, "p": par}
    if y := degisik(par, tr, bag):
        o["ya"] = y
    if bag:
        o["s"] = bag
    if x := [z for z in zm if z[1] is not None]:                # z: zamir hangi ismin yerini tutuyor
        o["z"] = x
    if len(x) < len(zm):
        BELIRSIZ.append(f"{yer}: {la}")
    if any(c):
        o["c"] = c
    if k:
        o["k"] = k
    return o


# ---------- not (küçük markdown) ----------

def satir(s):
    s = re.sub(r"(?<![\w.-])-(?=[a-zāēīōūçğıöşü\[])", "-\u2060", html.escape(s, quote=False))      # “-il” satır sonunda tireden bölünmesin
    s = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", s)
    return re.sub(r"\*(.+?)\*", lambda m: f'<i lang="{KOD}">' + re.sub(r"\[(.+?)\]", r"<b>\1</b>", m[1]) + "</i>", s)


def ekli(b):
    p = [html.escape(x) for x in b.split("|")]
    return p[0] if len(p) == 1 else p[0] + "".join(f"<u>{x}</u>" for x in p[1:-1]) + f"<b>{p[-1]}</b>"


def tr_ekli(b, taban):
    n = 0
    while n < min(len(b), len(taban)) and b[n] == taban[n]:
        n += 1
    return html.escape(b[:n]) + (f"<b>{html.escape(b[n:])}</b>" if b[n:] else "")


def tablo(yer, komut):
    tur, ad, *ek = komut.split()
    w = next((x for x in W.values() if x["l"] == ad), None)
    if not w:
        hata(yer, f"tablo: {ad} sözlükte yok")
        return ""
    if tur == "fiil":
        z = ek[0]
        r = "".join(f'<tr><th>{T.ZAMIR[s]}</th><td lang="{KOD}">{ekli(b)}</td><td>{tr_ekli(t, w["tr"][z][2])}</td></tr>'
                    for s, b, t in zip(T.SAHIS, w["f"][z], w["tr"][z]))
        return f'<div class="kay"><table class="cek">{r}</table></div>'
    if tur == "sifat":                     # {{sifat magnus s}}: üç cins yan yana, tekil ya da çoğul
        r = "".join(f"<tr><th><abbr title=\"{HAL_AD[h][0]}\">{h}.</abbr></th>" + "".join(f'<td lang="{KOD}">{ekli(w["f"][ek[0] + c][L.HAL.index(h)])}</td>' for c in "mfn") + "</tr>" for h in ("nom", "acc", "gen", "dat", "abl"))
        return f'<div class="kay"><table class="uc"><tr><th>{"tekil" if ek[0] == "s" else "çoğul"}</th><th>eril</th><th>dişil</th><th>nötr</th></tr>{r}</table></div>'
    if tur == "zamir":                     # {{zamir ego nōs}}: iki zamir yan yana
        iki = [w, *(next(x for x in W.values() if x["l"] == a) for a in ek)]
        r = ""
        for h in ("nom", "acc", "gen", "dat", "abl"):
            i, hc = L.HAL.index(h), ""
            for x in iki:
                k = next(iter(x["f"]))
                hc += f'<td><span lang="{KOD}">{ekli(x["f"][k][i])}</span><small>{html.escape(x["tr"][k][i])}</small></td>' if x["f"][k][i] else "<td></td>"
            r += f"<tr><th>{HAL_AD[h][0]}<small>{HAL_AD[h][1]}</small></th>{hc}</tr>"
        return f'<div class="kay"><table class="cek hal">{r}</table></div>'
    r = ""
    for h in ("nom", "acc", "gen", "dat", "abl", "voc"):
        i = L.HAL.index(h)
        hc = "".join(f'<td><span lang="{KOD}">{ekli(w["f"][s][i])}</span><small>{html.escape(w["tr"][s][i])}</small></td>' for s in "sp" if s in w["f"])
        r += f"<tr><th>{HAL_AD[h][0]}<small>{HAL_AD[h][1]}</small></th>{hc}</tr>"
    bas = "".join(f"<th>{a}</th>" for s, a in (("s", "tekil"), ("p", "çoğul")) if s in w["f"])
    return f'<div class="kay"><table class="cek hal"><tr><td></td>{bas}</tr>{r}</table></div>'


def not_html(yer, s):
    o = []
    if not s.strip():
        return ""
    for b in re.split(r"\n\s*\n", s.strip()):
        st = [x.strip() for x in b.split("\n")]
        if st[0].startswith("## "):
            o.append(f"<h3>{satir(st[0][3:])}</h3>")
            st = st[1:]
            if not st:
                continue
        if st[0].startswith("{{"):
            o.append(tablo(yer, st[0].strip("{} ")))
        elif st[0].startswith("- "):
            o.append("<ul>" + "".join(f"<li>{satir(x[2:])}</li>" for x in st) + "</ul>")
        elif st[0].startswith("|"):
            r = [[satir(c.strip()) for c in x.strip("|").split("|")] for x in st]
            o.append('<div class="kay"><table><tr>' + "".join(f"<th>{c}</th>" for c in r[0]) + "</tr>"
                     + "".join("<tr>" + "".join(f"<td>{c}</td>" for c in x) + "</tr>" for x in r[1:]) + "</table></div>")
        elif st[0].startswith("> "):
            o.append('<div class="orn">' + "".join(
                '<p><i lang="{}">{}</i><span>{}</span></p>'.format(KOD, *[satir(y) for y in x[2:].split(" = ")]) for x in st) + "</div>")
        elif st[0].startswith("! "):
            o.append(f'<p class="uy">{satir(" ".join(st)[2:])}</p>')
        else:
            o.append(f"<p>{satir(' '.join(st))}</p>")
    return "".join(o)


def soru(yer, d, noktalar):
    if len(d["y"]) != 4:
        hata(yer, f"5 şık olmalı: {d['s']}")
    sik = [str(d["d"])] + [str(x) for x in d["y"]]
    if len(set(sik)) != 5:
        hata(yer, f"aynı şık iki kez: {d['s']}")
    uz = sorted(len(x) for x in sik[1:])
    if len(sik[0]) > 14 and len(sik[0]) > 1.5 * uz[-1]:
        uyar(yer, f"doğru şık öbürlerinden belirgin uzun: {d['s']}")
    if d.get("n") and d["n"] not in noktalar:
        hata(yer, f"nokta yok: {d['n']}")
    o = {"id": "s" + ozet(d["s"])[:6], "s": satir(d["s"]), "x": sik}
    if d.get("a"):
        o["a"] = satir(d["a"])
    if d.get("n"):
        o["n"] = d["n"]
    return o


# ---------- kurs ----------
W, EDILGEN = {}, {}
METIN = (("metin", "m"), ("hikaye", "h"), ("okuma", "o"))       # açıklamalı metin, yardımsız hikâye, okuma sınavı


def kurs(kod):
    global W, KOD
    W, KOD = {}, kod
    kl = ICERIK / kod
    k = oku(kl / "kurs.yaml")
    dosya = {}
    for p in sorted(kl.glob("[0-9]*.yaml")):
        u = oku(p)
        u["_ad"] = p.name
        if u.get("paket"):                                   # kelime paketi: no'su bağlı olduğu ünite; sırada ondan sonra gelir (5.01, 5.02 …)
            u["uno"], u["no"] = u["no"], round(u["no"] + u["paket"] / 100, 2)
            if u.get("noktalar") or u.get("not") or u.get("edilgen"):
                hata(p.name, "kelime paketi gramer öğretmez (noktalar, not, edilgen olmaz)")
        dosya[u["no"]] = u
    EDILGEN.clear()
    for u in dosya.values():
        e = u.get("edilgen", {})
        EDILGEN.update({**{x: 1 for x in e.get("hep", [])}, **{x: 3 for x in e.get("o", [])}, **{x: 4 for x in e.get("bitmis", [])}})
    zamanlar = list(dict.fromkeys(n["zaman"] for u in dosya.values() for n in u.get("noktalar", []) if n.get("tur") == "fiil"))
    dizin, sozluk, noktalar = {}, [], {}
    for no, u in sorted(dosya.items()):
        for d in u.get("kelimeler", []):
            try:
                w, dz = kelime(d, no, zamanlar)
            except (ValueError, KeyError, StopIteration) as e:
                hata(u["_ad"], f"kelime {d.get('k')}: {e}")
                continue
            if w["id"] in W:
                hata(u["_ad"], f"kimlik iki kez: {w['id']} (id: ver)")
            W[w["id"]] = w
            for b, es in dz.items():
                dizin.setdefault(b, []).extend((w["id"], e) for e in es)
        for n in u.get("noktalar", []):
            if n["id"] in noktalar:
                hata(u["_ad"], f"nokta iki kez: {n['id']}")
            noktalar[n["id"]] = n
    for w in W.values():
        for x in w.get("il", []):
            if x not in W or W[x]["t"] != "i":
                hata("sıfat", f"{w['l']}: ile listesindeki isim yok: {x}")
    uniteli, unite_d, gorulen, kul = {i for i, w in W.items() if w.get("oz")}, {}, {}, {}
    paketli = set(uniteli)                                   # paketler geçilebilir: ünitelerin cümlelerinde paket kelimesi olmaz, tersi olur
    for no, u in sorted(dosya.items()):
        yer, pk = u["_ad"], u.get("paket")
        bilinen = paketli if pk else uniteli
        kendi = [i for i, w in W.items() if w["u"] == no]
        o = {"id": f"{kod}{u['uno']:02d}k{pk}" if pk else f"{kod}{no:02d}", "no": no, "not": not_html(yer, u.get("not") or ""), "kaynak": u.get("kaynak", {}),
             "nokta": u.get("noktalar", []), "kelime": [W[i] for i in kendi], "cumle": [], "ders": []}
        ogretilen, kim = [], set()
        for d in u["dersler"]:
            y2 = f"{yer} · {d['ad']}"
            if d.get("id") in kim or d.get("id") is None:
                hata(y2, "dersin id'si yok ya da iki kez")
            kim.add(d.get("id"))
            for w in d.get("yeni", []):
                if w not in W or W[w]["u"] != no:
                    hata(y2, f"yeni kelime bu ünitede yok: {w}")
                    continue
                ogretilen.append(w)
                bilinen.add(w)
                paketli.add(w)
            dd = {"id": f"{o['id']}-{d['id']}", "ad": d["ad"], "alt": d.get("alt", ""), "yeni": d.get("yeni", []), "n": d.get("noktalar", []), "c": []}
            for n in dd["n"]:
                if n not in noktalar:
                    hata(y2, f"nokta yok: {n}")
            for s in d.get("cumleler", []):
                c = cumle(y2, s, dizin, bilinen)
                if not c:
                    continue
                if c["id"] in gorulen:
                    hata(y2, f"cümle iki kez: {c['y']} ({gorulen[c['id']]})")
                gorulen[c["id"]] = y2
                for p in c["p"]:
                    kul[p[1]] = kul.get(p[1], 0) + 1
                dd["c"].append(c["id"])
                if BELIRSIZ:
                    uyar(y2, f"zamirin kimi gösterdiği cümleden belli değil: {c['y']}")
                    BELIRSIZ.clear()
                o["cumle"].append(c)
            if d.get("sahis"):
                dd["sahis"] = d["sahis"]
            if d.get("sorular"):
                dd["soru"] = [soru(y2, s, noktalar) for s in d["sorular"]]
            if d.get("vurgular"):
                dd["vurgu"] = d["vurgular"]
            o["ders"].append(dd)
        for i in kendi:
            if i not in ogretilen and not W[i].get("oz"):
                hata(yer, f"kelime hiçbir derste öğretilmiyor: {W[i]['l']}")
            elif kul.get(i, 0) < 2 and not W[i].get("oz") and not W[i].get("tn"):
                uyar(yer, f"“{W[i]['l']}” yalnız {kul.get(i, 0)} cümlede geçiyor")
        for tur, harf in METIN:
            if not (m := u.get(tur)):
                continue
            y2 = f"{yer} · {tur}"
            o[tur] = {"id": f"{o['id']}-{harf}", "ad": m["ad"], "alt": m.get("alt", ""), "giris": satir(m.get("giris", "")), "son": satir(m.get("son", "")),
                      "cumle": [x for x in (cumle(y2, s, dizin, bilinen) for s in m["cumleler"]) if x],
                      "soru": [soru(y2, s, noktalar) for s in m.get("sorular", [])]}
            if tur != "metin":                               # kelimeler ve çeviri sorular çözülene kadar kapalı
                o[tur]["kapali"] = 1
                nk, (az, cok) = sum(len(c["p"]) for c in o[tur]["cumle"]), (30, 80) if pk else (60, 150) if tur == "hikaye" else (85, 160)
                if not az <= nk <= cok:
                    uyar(y2, f"{nk} kelime; {az}–{cok} arası olmalı")
            if tur == "okuma":                               # görülmemiş metin: önceki hiçbir cümle geçmez
                o[tur]["sinav"] = 1
            BELIRSIZ.clear()
            for c in o[tur]["cumle"]:
                if tur != "metin" and c["id"] in gorulen:
                    hata(y2, f"cümle başka yerde de var: {c['y']} ({gorulen[c['id']]})")
                gorulen[c["id"]] = y2
        unite_d[no] = o
        sozluk += [{"id": w["id"], "l": w["l"], "a": w["a"], "u": no, **({"oz": 1} if w.get("oz") else {})} for w in o["kelime"]]
    def yola(x, d):
        """Yolda görünen özet: adımlar, metinler, sayılar; ünitenin dosyası ayrıca iner."""
        x["id"] = d["id"]
        x["ders"] = [{"id": e["id"], "ad": e["ad"], "alt": e["alt"]} for e in d["ders"]]
        for tur, _ in METIN:
            if tur in d:
                x[tur] = {a: d[tur][a] for a in ("id", "ad", "alt", "kapali", "sinav") if a in d[tur]} | {"ns": len(d[tur]["soru"]), "nk": sum(len(c["p"]) for c in d[tur]["cumle"])}
        x["nk"], x["nc"] = sum(1 for w in d["kelime"] if not w.get("oz")), len(d["cumle"])
        j = json.dumps(d, ensure_ascii=False, separators=(",", ":"))
        dosyalar[f"{kod}/{d['id']}.json"] = j
        x["h"] = ozet(j)
        return x

    out = {"kod": kod, "yol": k["yol"], "birim": k["birim"], "liste": k.get("liste", ""), "nokta": [], "kelime": sozluk, "bolum": []}
    dosyalar = {}
    for b in k["bolumler"]:
        bb = {"ad": b["ad"], "bas": b["baslangic"], "ac": b.get("aciklama", ""), "unite": []}
        for u in b["uniteler"]:
            x = {"no": u["no"], "ad": u["ad"]}
            for a in ("durak", "mil", "bilgi"):
                if a in u:
                    x[a] = u[a]
            d = unite_d.get(u["no"])
            if d:
                yola(x, d)
                out["nokta"] += [{**n, "u": u["no"]} for n in d["nokta"]]
            elif u.get("cevik"):
                x["cevik"] = u["cevik"]
            bb["unite"].append(x)
            for n, p in dosya.items():
                if p.get("uno") == u["no"]:
                    bb["unite"].append(yola({"no": n, "pk": 1, "ad": p["ad"]}, unite_d[n]))
            bb["unite"].sort(key=lambda x: x["no"])
        out["bolum"].append(bb)
    out["oku"] = []                                          # uzun metinler: oku.py denetleyip yazar
    for p in sorted((kl / "oku").glob("*.yaml")):
        y = p.with_suffix(".json")
        o = json.loads(y.read_text()) if y.exists() else {}
        if o.get("z") != oku_parmak(p):
            UYARI.append(f"{p.name}: denetlenmemiş, uygulamaya girmedi. Sırada: arac/oku.py")
            continue
        m, j = o["m"], json.dumps(o["m"], ensure_ascii=False, separators=(",", ":"))
        dosyalar[f"{kod}/o-{m['id']}.json"] = j
        out["oku"].append({**{a: m[a] for a in ("id", "ad", "tr", "yazar", "yer", "alt")}, "sira": o["sira"], "h": ozet(j), "nk": sum(len(c["p"]) for b in m["bolum"] for c in b["c"]), "b": [[b["no"], b["ad"], len(b["c"])] for b in m["bolum"]]})
    out["oku"].sort(key=lambda x: x["sira"])
    eksik = {u.get("uno", n) for n, u in dosya.items()} - {u["no"] for b in k["bolumler"] for u in b["uniteler"]}
    if eksik:
        hata("kurs.yaml", f"ünite iskelette yok: {sorted(eksik)}")
    dosyalar[f"{kod}/kurs.json"] = json.dumps(out, ensure_ascii=False, separators=(",", ":"))
    say = {"unite": sum(not u.get("paket") for u in dosya.values()), "paket": sum(bool(u.get("paket")) for u in dosya.values()), "kelime": sum(1 for w in W.values() if not w.get("oz")), "cumle": len(gorulen),
           "soru": sum(len(d.get("soru", [])) for u in unite_d.values() for d in u["ders"]), "metin": sum(t in u for u in unite_d.values() for t, _ in METIN)}
    return dosyalar, say


def denetlenmemis():
    """Denetimden (denetim/<kod>.json) geçmemiş ya da geçtikten sonra değişmiş kelime, cümle ve yazılar."""
    o = []
    for p in sorted(VERI.glob("*/[a-z][a-z][0-9]*.json")):
        d = KOK / "denetim" / f"{p.parent.name}.json"
        d = json.loads(d.read_text()) if d.exists() else {"kelime": {}, "cumle": {}, "yazi": {}}
        u = json.loads(p.read_text())
        o += [f"{u['no']}. ünite · not ve sorular"] * (d["yazi"].get(p.stem) != ozet_yazi(u))
        o += [f"{u['no']}. ünite · {w['l']}" for w in u["kelime"] if d["kelime"].get(w["id"], {}).get("z") != ozet_kelime(w)]
        o += [f"{u['no']}. ünite · {c['y']}" for c in [*u["cumle"], *(c for t, _ in METIN for c in u.get(t, {}).get("cumle", []))] if ozet_cumle(c) not in d["cumle"]]
        if u["no"] == 1 and d["yazi"].get("kurs") != ozet_yazi(json.loads((p.parent / "kurs.json").read_text())):
            o.append("kurs.yaml · duraklar")
    return o


def icerik(yaz=True):
    diller = oku(ICERIK / "diller.yaml")
    tum = {}
    for d in diller:
        if d["durum"] != "acik":
            continue
        f, say = kurs(d["kod"])
        tum.update(f)
        d["say"], d["h"] = say, ozet(f[f"{d['kod']}/kurs.json"])
        print(f"{d['ad']}: " + ", ".join(f"{v} {k}" for k, v in say.items()))
    tum["dizin.json"] = json.dumps({"v": 1, "diller": diller}, ensure_ascii=False, separators=(",", ":"))
    for u in UYARI:
        print("  uyarı ·", u)
    if HATA:
        print(f"\n{len(HATA)} hata, hiçbir şey yazılmadı:")
        for h in HATA:
            print("  hata ·", h)
        sys.exit(1)
    if yaz:
        for a, j in tum.items():
            p = VERI / a
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(j)
        for p in VERI.rglob("*.json"):
            if str(p.relative_to(VERI)) not in tum:
                p.unlink()
        print(f"veri/: {len(tum)} dosya, {sum(len(j.encode()) for j in tum.values()) // 1024} KB")
        if x := denetlenmemis():
            print(f"DENETLENMEDİ: {len(x)} parça ({'; '.join(x[:4])}{' …' if len(x) > 4 else ''}). Sırada: arac/dogrula.py")


# ---------- kabuk damgası ----------
KABUK = ["index.html", "stil.css", "manifest.webmanifest"]


def damga():
    """sw.js'e kabuk dosyalarının listesini ve ortak özetini yazar. Özet değişince cihazdaki kabuk topluca yenilenir."""
    f = sorted([*KABUK, *(str(p.relative_to(KOK)) for d, u in (("js", "*.js"), ("yazi", "*.woff2"), ("simge", "*.png")) for p in (KOK / d).rglob(u))])
    h = hashlib.sha1()
    for p in f:
        h.update(p.encode() + (KOK / p).read_bytes())
    s = KOK / "sw.js"
    t = re.sub(r'const SURUM = "[^"]*"', f'const SURUM = "{h.hexdigest()[:10]}"', s.read_text())
    t = re.sub(r"const KABUK = \[.*?\];", "const KABUK = " + json.dumps(["./", *[x for x in f if x != "index.html"]]) + ";", t, flags=re.S)
    s.write_text(t)
    print(f"damga: {h.hexdigest()[:10]} ({len(f)} dosya)")


def sayfa(klasor):
    """claude.ai'deki kopya: aynı dosyalar, yalnız manifest ve çevrimdışı işçisi yok (orada ikisi de çalışmaz)."""
    if x := denetlenmemis():
        sys.exit(f"Latincesi denetlenmemiş {len(x)} parça var, sayfa hazırlanmadı: {'; '.join(x[:6])}. Önce arac/dogrula.py")
    h = Path(klasor)
    if h.exists() and any(h.iterdir()):
        sys.exit(f"{h} boş değil")
    for d, u in ((".", "stil.css"), ("js", "*.js"), ("veri", "*.json"), ("yazi", "*.woff2"), ("yazi", "OFL.txt"), ("simge", "64.png"), ("simge", "192.png")):
        for p in (KOK.glob(u) if d == "." else (KOK / d).rglob(u)):
            y = h / p.relative_to(KOK)
            y.parent.mkdir(parents=True, exist_ok=True)
            y.write_bytes(p.read_bytes())
    t = (KOK / "index.html").read_text()
    (h / "index.html").write_text(re.sub(r'<link rel="manifest"[^>]*>\n', "", t))
    f = sorted(str(p.relative_to(h)) for p in h.rglob("*") if p.is_file())
    print(f"{len(f)} dosya, {sum((h / x).stat().st_size for x in f) // 1024} KB")


if __name__ == "__main__":
    is_ = sys.argv[1] if len(sys.argv) > 1 else ""
    if is_ == "sayfa":
        sayfa(sys.argv[2])
        sys.exit()
    if is_ != "damga":
        L._sina()
        T._sina()
        icerik(is_ != "denetle")
    if is_ != "denetle" and (KOK / "sw.js").exists():
        damga()
