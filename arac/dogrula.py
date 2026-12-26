#!/usr/bin/env python3
"""İçerik denetimi: her kelimeyi, her biçimi, her cümleyi ve çevirisini birbirinden bağımsız kaynaklarla karşılaştırır.

Buğra dili bilmeden hatayı göremez; hatayı aramak onun değil bu betiğin (ve Claude'un) işidir. Temiz çıkanlar
denetim/la.json'a yazılır; kur.py orada olmayan ya da sonradan değişen kelime ve cümleyi yayımlatmaz.

  KAYNAK=<klasör> python3 arac/dogrula.py            denetle, sonucu yaz
  KAYNAK=<klasör> python3 arac/dogrula.py -v         her cümlenin dayanağını da göster
  KAYNAK=<klasör> python3 arac/dogrula.py sina       denetimin kendisini dener: bilerek hata koyar, kaçını yakaladığını sayar

Kaynaklar (depoda durmaz; arac/kaynak.py <klasör> indirir):
  pyc/        Collatinus sözlüğü ve çekim motoru (pycollatinus, iki hatası düzeltilmiş)
  ls.xml      Lewis & Short sözlüğü (PerseusDL/lexica)
  UD_Latin-*  elle çözümlenmiş Latince metinler (Universal Dependencies): hangi fiil hangi hâlle kullanılmış
  udm/        o metinlerle eğitilmiş üç çözümleyici (UDPipe): cümleyi benden bağımsız çözümler
  metin.json  364 antik eserin düz metni, 6,9 milyon kelime (PerseusDL/canonical-latinLit)
  fr.txt      (varsa) Familia Romana'nın metni: cümlelerin oradan alınmadığına bakılır
Depodakiler: denetim/familia-romana.tsv (kitabın dizininden yazım ve yer), denetim/anlam.tsv (Türkçe anlam = sözlükteki İngilizcesi).

Bir şey tutmazsa ya içerik düzeltilir ya da denetim/la-elle.yaml'a gerekçesi kaynağıyla yazılır.
"""
import collections
import copy
import glob
import itertools
import json
import os
import random
import re
import sys
import unicodedata
import warnings
from pathlib import Path

import yaml

warnings.filterwarnings("ignore")
KOK = Path(__file__).resolve().parent.parent
KAY = Path(os.environ.get("KAYNAK", "/home/claude/kaynak"))
sys.path.insert(0, str(Path(__file__).parent))
import latince as L          # noqa: E402
import turkce as T           # noqa: E402
import kur                   # noqa: E402
from kur import METIN, ozet_cumle, ozet_kelime, ozet_yazi, oku          # noqa: E402

AYR = "-v" in sys.argv
sade = lambda s: L.kisalt(s).lower().replace("v", "u").replace("j", "i")
nfc = lambda s: unicodedata.normalize("NFC", s)
ciplak = lambda s: sade(re.sub(r"[\u0300-\u036f]", "", unicodedata.normalize("NFD", s.replace("ў", "y"))))      # Collatinus kısa y'yi Kiril harfiyle yazıyor


# ---------- 1. sözlükler ----------
def unluler(s):
    """Sözlük yazımındaki ünlüler: (harf, 1 uzun | 0 kısa | None belirsiz ya da işaretsiz)."""
    o = []
    for c in nfc(s.lower()).replace("j", "i").replace("ў", "y\u0306").replace("qu", "q").replace("qŭ", "q"):      # qu'daki u ünlü değil
        d = unicodedata.normalize("NFD", c)
        if d[0] in "aeiouy":
            o.append([d[0], 1 if "\u0304" in d and "\u0306" not in d else 0 if "\u0306" in d and "\u0304" not in d else None])
        elif c in "^_" and o:                                      # Lewis & Short: ŭbī^ iki türlü de olur
            o[-1][1] = None
        elif c == "\u0306" and o:
            o[-1][1] = None if o[-1][1] == 1 else 0
        elif c == "\u0304" and o:
            o[-1][1] = None if o[-1][1] == 0 else 1
    return o


def acik_heceler(b, kume=False):
    """Hangi ünlüler açık hecede? Collatinus vezin için kapalı heceyi de uzun yazar; yalnız açık hecede karşılaştırılır.
    kume: agrī, patria gibi patlayıcı + r/l önündeki hece de sayılsın mı (Lewis & Short orada da ünlünün kendisini yazar)."""
    t = unicodedata.normalize("NFD", b.lower()).replace("\u0304", "").replace("qu", "q")
    ix = [i for i, c in enumerate(t) if c in "aeiouy"]
    o = []
    for n, i in enumerate(ix):
        if t[i:i + 2] in ("ae", "oe", "au") or i and t[i - 1:i + 1] in ("ae", "oe", "au"):
            o.append(False)
            continue
        ara = t[i + 1:ix[n + 1] if n + 1 < len(ix) else len(t)]
        if n + 1 == len(ix):
            o.append(len(ara) <= 1 and ara not in ("x", "z"))
        else:
            o.append(len(ara) <= 1 and ara != "x" or kume and len(ara) == 2 and ara[0] in "pbtdcgf" and ara[1] in "lr")
    return o


def uzunluk_farki(benim, onlarin, kume=False):
    """Açık hecelerde uzunluğu çelişen ünlüler; yazım başkaysa None."""
    a, b, ac = unluler(benim), unluler(onlarin), acik_heceler(benim, kume)
    if len(a) != len(b) or [x[0] for x in a] != [x[0] for x in b]:
        return None
    return [i for i, (x, y) in enumerate(zip(a, b)) if i < len(ac) and ac[i] and y[1] is not None and (x[1] == 1) != (y[1] == 1)]


def tekili(l):
    """yalnız çoğulu öğretilen isim: cōpiae -> cōpia, castra -> castrum"""
    return l[:-1] if l.endswith("ae") else l[:-1] + "um" if l.endswith("a") else l[:-1] + "us" if l[-1] in "iī" else l


class Collatinus:
    HAL = {"nominatif": "nom", "vocatif": "voc", "accusatif": "acc", "génitif": "gen", "datif": "dat", "ablatif": "abl"}
    ZAM = {"présent": "praes", "imparfait": "impf", "futur": "fut", "parfait": "perf", "PQP": "plup", "plus-que-parfait": "plup", "futur antérieur": "futp"}

    def __init__(self):
        sys.path.insert(0, str(KAY / "pyc"))
        from pycollatinus import Lemmatiseur
        self.a = Lemmatiseur()
        self.bellek, self.et, self.no, self.st = {}, {}, {}, {}                  # st: sıfat biçimleri, cinsiyle (acc.sf)
        for i in range(1, 417):
            try:
                m = self.a.morpho(i)
            except Exception:
                continue
            if m:
                self.no[i] = m
                if e := self.etiket(m):
                    self.et[i] = e
                if (x := re.match(r"^(\w+) (masculin|féminin|neutre) (singulier|pluriel)$", m.strip())) and x[1] in self.HAL:
                    self.st[i] = f"{self.HAL[x[1]]}.{'s' if x[3] == 'singulier' else 'p'}{x[2][0]}"

    def etiket(self, m):
        m = m.strip()
        sy = "s" if m.endswith("singulier") else "p"
        x = re.match(r"^(\w+) (?:(masculin|féminin|neutre) )?(singulier|pluriel)$", m)
        if x and x[1] in self.HAL and x[2] in (None, "masculin"):        # zamirler cinsle yazılır; üçü de aynıdır
            return self.HAL[x[1]] + "." + sy
        x = re.match(r"^([123]).* (singulier|pluriel) indicatif (.+) actif$", m)
        if x and x[3] in self.ZAM:
            return self.ZAM[x[3]] + "." + x[1] + ("s" if x[2] == "singulier" else "p")
        x = re.match(r"^nominatif (masculin|féminin|neutre) (singulier|pluriel) participe parfait passif$", m)
        if x:
            return f"epp.{'s' if x[2] == 'singulier' else 'p'}{x[1][0]}"
        x = re.match(r"^([123]).* (singulier|pluriel) indicatif (.+) passif$", m)
        if x and self.ZAM.get(x[3]) in ("praes", "impf", "fut"):
            return "e" + self.ZAM[x[3]] + "." + x[1] + ("s" if x[2] == "singulier" else "p")
        return None

    def adaylar(self, l):
        for ad in dict.fromkeys([l, l.replace("v", "u"), l.lower(), l.lower().replace("v", "u")]):
            for no in ("", "2", "3", "4", "5"):
                if m := self.a._lemmes.get(ad + no):
                    yield no, m

    def cek(self, m, hepsi=False, sifat=False):
        """Bir sözlük maddesinin bütün biçimleri: etiket (ya da biçim numarası) -> uzunluklu yazımlar."""
        md, r = m.modele(), {}
        et = self.no if hepsi else self.st if sifat else self.et
        for i, e in et.items():
            for d in md._desinences.get(i) or []:
                for rad in m._radicaux.get(d.numRad()) or []:
                    r.setdefault(e, []).append(rad.grq() + d.grq())
        for ir in getattr(m, "_irregs", []):
            for i in ir.morphos():
                if e := et.get(i):
                    r.setdefault(e, []).append(ir.grq())
        return r

    def tablo(self, w):
        """Benim üretecimden bağımsız çekim. Aynı yazılan maddelerden (volō uçmak / volō istemek) çekimi benimkiyle en çok örtüşen seçilir."""
        if w["id"] not in self.bellek:
            ben = {(f"{a}.{T.SAHIS[i]}" if w["t"] == "f" else f"{L.HAL[i]}.{a}"): L.duz(b) for a, B in w["f"].items() for i, b in enumerate(B) if b}
            aday, ad = [], [*self.adaylar(L.kisalt(w["l"]))]
            if not ad and w["t"] == "i" and "s" not in w["f"]:            # cōpiae sözlüklerde cōpia'nın içindedir
                ad = [*self.adaylar(tekili(L.kisalt(w["l"])))]
            for no, m in ad:
                r = self.cek(m, sifat=w["t"] == "s")
                aday.append((-sum(any(uzunluk_farki(b, x) == [] for x in r.get(e, [])) for e, b in ben.items()), no, r))
            self.bellek[w["id"]] = min(aday, key=lambda x: x[:2])[2] if aday else {}
        return self.bellek[w["id"]]

    def bicim_uygun(self, b):
        """Notlarda geçen herhangi bir biçim: sözlükte var mı, uzunlukları tutuyor mu? None: yok · []: tutuyor · [..]: fark"""
        en = None
        for x in self.a.lemmatise(L.kisalt(b)) or []:
            for f in {f for _, m in self.adaylar(x["lemma"]) for F in self.cek(m, True).values() for f in F}:          # eş yazılan bütün maddeler: dīcō, dicō
                if ciplak(f) == sade(b):
                    fark = uzunluk_farki(b, f)
                    if fark == []:
                        return []
                    en = fark if en is None else en
        for _, m in self.adaylar(L.kisalt(b)):
            for y in m.grq().split(","):
                fark = uzunluk_farki(b, y)
                if fark == []:
                    return []
                en = fark if en is None else en
        return en


def lewis():
    """Lewis & Short: madde başı -> [(uzunluklu yazım, çekim numarası, cins, tanımlar, maddenin tamamı)]"""
    t = (KAY / "ls.xml").read_text(encoding="utf-8")
    o = collections.defaultdict(list)
    for b in t.split("<entryFree")[1:]:
        bas = b[:900].split("</entryFree>")[0]
        orth = [re.sub(r"<[^>]+>", "", x) for x in re.findall(r"<orth[^>]*>(.*?)</orth>", bas)][:2]
        if not orth:
            continue
        it = re.sub(r"\([^)]*(?:\)|$)", "", re.sub(r"<[^>]+>", "", bas.split("<sense")[0].split(">", 1)[-1]))
        it = (re.findall(r",\s*([1-4])\b", it) or [""])[0]                                # "vĭdĕo, vīdi, vīsum, 2": çekim numarası
        g = re.search(r"<gen>(.*?)</gen>", b[:4000].split("</entryFree>")[0])
        tan = " ".join(re.sub(r"<[^>]+>", " ", x) for x in re.findall(r'<hi rend="ital">(.*?)</hi>', b[:16000].split("</entryFree>")[0], re.S)).lower()
        duz = re.sub(r"<[^>]+>", "", b[:1500].split("</entryFree>")[0].split(">", 1)[-1])
        if len(duz) < 200:                                          # yalnız gönderme olan madde: "patria, ae, v. patrius" · "tēcum, i. e. cum te; v. tu"
            tan += " " + duz.lower() + " →" + " ".join(re.findall(r"\bv\. (?:\d\. )?([^\W\d_]+)", unicodedata.normalize("NFC", duz)))
        for x in orth:
            o[ciplak(re.sub(r"[^\w\u0300-\u036f]|_", "", unicodedata.normalize("NFD", x)))].append((nfc(x), it, (g[1] if g else "").strip("."), tan, b))
    return o


def tsv(ad):
    p, o = KOK / "denetim" / ad, {}
    for s in p.read_text().splitlines() if p.exists() else []:
        if s and s[0] != "#":
            a, *b = s.split("\t")
            o[a] = b
    return o


# ---------- 2. çözümlenmiş metinler ----------
def agaclar():
    """UD metinlerinden: fiil -> hangi hâl ve edatlarla kaç kez."""
    say = collections.defaultdict(collections.Counter)
    for f in sorted(glob.glob(str(KAY / "UD_Latin-*" / "*.conllu"))):
        for blok in Path(f).read_text(encoding="utf-8").split("\n\n"):
            S = {}
            for s in blok.split("\n"):
                c = s.split("\t")
                if len(c) == 10 and c[0].isdigit():
                    S[c[0]] = c
            cocuk = collections.defaultdict(list)
            for c in S.values():
                cocuk[c[6]].append(c)
            for c in S.values():
                if c[3] not in ("VERB", "AUX"):
                    continue
                v = sade(re.sub(r"\d", "", c[2]))
                for d in cocuk[c[0]]:
                    h = re.search(r"Case=(\w+)", d[5])
                    if not h or d[7].startswith(("nsubj", "vocative", "advcl", "punct")):
                        continue
                    ed = [sade(re.sub(r"\d", "", x[2])) for x in cocuk[d[0]] if x[7] == "case"]
                    say[v][(ed[0] + "+" if ed else "") + h[1].lower()] += 1
    return say


class Cozumleyici:
    """Üç bağımsız çözümleyici; her kelime için hâl+sayı ya da kişi+sayı oyu."""
    def __init__(self):
        from ufal.udpipe import Model, Pipeline, ProcessingError
        self.hata = ProcessingError()
        self.p, self.m = {}, {}
        for m in ("proiel", "perseus", "ittb"):
            self.m[m] = Model.load(str(KAY / "udm" / f"latin-{m}.udpipe"))      # model bellekte tutulmazsa kütüphane çöker
            self.p[m] = Pipeline(self.m[m], "horizontal", "tag", "parse", "conllu")

    def hepsi(self, L_):
        """L_: [cümlenin kelimeleri]. Döner: her cümle için en çok üç çözümleme."""
        o = [[] for _ in L_]
        for ad, p in self.p.items():
            sat = []
            for par in L_:
                kel = []
                for x in par:
                    kel.append(sade(x[0]) if ad == "proiel" else L.kisalt(x[0]))
                    if x[3] and ad != "proiel":
                        kel.append(x[3][0])
                sat.append(" ".join(kel))
            cik = p.process("\n".join(sat), self.hata).strip().split("\n\n")
            assert len(cik) == len(L_), (ad, len(cik), len(L_))
            for n, blok in enumerate(cik):
                r = [s.split("\t") for s in blok.split("\n") if s and s[0] != "#"]
                r = [c for c in r if re.search(r"\w", c[1])]
                if len(r) == len(L_[n]):
                    o[n].append([dict(z.split("=") for z in c[5].split("|") if "=" in z) | {"tur": c[3], "bag": c[7]} for c in r])
        return o


ZAM = {"praes": lambda z: z.get("Tense") == "Pres", "impf": lambda z: z.get("Tense") in ("Past", "Imp") and z.get("Aspect") != "Perf",
       "fut": lambda z: z.get("Tense") == "Fut" and z.get("Aspect") != "Perf", "perf": lambda z: z.get("Tense") == "Past",
       "plup": lambda z: z.get("Tense") == "Pqp", "futp": lambda z: z.get("Tense") == "Fut"}


def oy(tag, z):
    """Çözümleyicinin bulduğu, benim etiketimle uyuşuyor mu?"""
    a, b = tag.split(".")
    if a == "epp":
        return z.get("VerbForm") == "Part" and z.get("Case") in (None, "Nom") and z.get("Number") == ("Sing" if b[0] == "s" else "Plur") and z.get("Gender", "")[:1].lower() in ("", b[1])
    if len(b) == 2 and b[1] in "mfn":                              # sıfat; çözümleyici cinsi bazen yazmaz
        return z.get("Case", "").lower() == a and z.get("Number") == ("Sing" if b[0] == "s" else "Plur") and z.get("Gender", "")[:1].lower() in ("", b[1])
    if a in L.HAL:
        return z.get("Case", "").lower() == a and z.get("Number") == ("Sing" if b == "s" else "Plur")
    if a[0] == "e" and z.get("Voice") != "Pass":
        return False
    return z.get("Person") == b[0] and z.get("Number") == ("Sing" if b[1] == "s" else "Plur") and ZAM[a.lstrip("e")](z)


class Metin:
    """Antik metinler: iki kelime birbirine yakın geçiyor mu? (sorun sayılmaz, yazarken yol gösterir)"""
    PEN = 6

    def __init__(self, K):
        self.t = [[sys.intern(x) for x in re.findall(r"[a-z]+", y.lower().replace("v", "u").replace("j", "i"))] for y in json.loads((KAY / "metin.json").read_text()).values()]
        self.bic = {w["id"]: {sade(L.duz(b)) for B in (w.get("f") or {}).values() if isinstance(B, list) for b in B if b} | {sade(w["l"])} for w in K.values()}
        ara = set().union(*self.bic.values())
        self.yer, self.say = collections.defaultdict(list), collections.Counter()
        for n, y in enumerate(self.t):
            for i, x in enumerate(y):
                if x in ara:
                    self.yer[x].append((n, i))
                    self.say[x] += 1

    def birlikte(self, a, b):
        B = self.bic[b]
        return sum(any(x in B for x in self.t[n][max(0, i - self.PEN):i + self.PEN + 1]) for f in self.bic[a] for n, i in self.yer[f])


# ---------- 3. Türkçe karşılık ----------
YAKIN = {"tergum", "bracchium", "digitus", "familia", "cauda", "manus", "crus", "genu", "dextra", "venter", "dens", "os",  "uxor", "cor", "mens",  "sinistra", "caput", "corpus", "pes", "pater", "mater", "frater", "filia", "filius", "amicus", "amica", "puer", "dominus", "servus", "magister"}   # Türkçede kendiliğinden iyelik alır: cum fīliā “kızıyla”
SERBEST = {"prope+acc", "circum+acc", "sub+abl", "propter+acc", "in+acc", "per+acc", "contra+acc", "supra+acc", "de+abl", "ab+abl", "post+acc", "ante+acc", "inter+acc", "trans+acc", "apud+acc", "in+abl", "cum+abl", "ad+acc", "ex+abl", "sine+abl"}               # yer, yön, eşlik her fiille olur; fiil başına örnek aranmaz
ESANLAM = {"semper": ["her zaman", "hep"], "iam": ["çoktan", "artık"], "saepe": ["sık sık", "çoğu zaman"], "mox": ["yakında", "az sonra", "birazdan"],
           "et": ["ve"], "sed": ["ama", "fakat", ","], "nunc": ["şimdi", "artık"], "hodie": ["bugün"], "heri": ["dün"], "cras": ["yarın"], "antea": ["daha önce", "önceden"],
           "non": [], "quoque": ["da", "de", "ta", "te"], "etiam": ["bile", "da", "de", "ta", "te"], "numquam": ["hiç", "asla", "hiçbir zaman"], "tum": ["o zaman", "sonra", "o sırada"], "nam": ["çünkü"]}
DOLGU = {"bir", "ve", "ile", "ama"}
SE = {"gen": ["kendinin", "kendisinin", "kendilerinin"], "dat": ["kendine", "kendisine", "kendilerine"], "acc": ["kendini", "kendisini", "kendilerini"], "abl": ["kendiyle", "kendisiyle", "kendileriyle", "kendinden", "kendisinden"]}
trk = lambda s: s.replace("I", "ı").replace("İ", "i").lower()
parantezsiz = lambda s: re.sub(r"\s*\(.*?\)", "", s)


def iyelik(ad, hal):
    """kraliçenin kızı, kızını, kızına, kızıyla; biten ek 3. kişi iyelik"""
    if ad == "gözyaşılar":
        ad = "gözyaşları"
    k = ad if ad.startswith("gözyaş") else T.isim(ad, "acc") if ad[-1] not in T.UNLU or trk(ad) in T.GOVDE else ad + "s" + T.dort(ad)
    a, d = T.iki(k), T.dort(k)
    return {"nom": [k], "acc": [k + "n" + d], "dat": [k + "n" + a], "gen": [k + "n" + d + "n"], "abl": [k + "yl" + a, k + " ile", k + "nd" + a + "n"], "loc": [k + "nd" + a], "voc": [k]}[hal]


def iyelik_kisi(ad, kisi, sayi):
    """mızrağım, mızrağın, mızrağı, mızrağımız … ; sayi p: mızraklarım"""
    cog = ad + "l" + T.iki(ad) + "r"
    k = cog if sayi == "p" else ad
    if kisi == "3s":
        return iyelik(k, "nom")
    if kisi == "3p":
        return iyelik(cog, "nom") + iyelik(ad, "nom")
    g = T.isim(k, "acc") if k[-1] not in T.UNLU or trk(k) in T.GOVDE else k
    d = T.dort(g)
    return [g + {"1s": "m", "2s": "n", "1p": f"m{d}z", "2p": f"n{d}z"}[kisi]]


def genis(m, s):
    """geniş zaman: 'şarkı söyler', 'övmez' (olumlu ve olumsuz)"""
    on, g = T.bol(m)
    i = T.SAHIS.index(s)
    TEK = {"al", "ol", "öl", "bil", "bul", "gel", "gör", "kal", "san", "var", "ver", "vur", "dur"}
    if g[-1] in T.UNLU:
        r = g + "r"
    else:
        h = g[:-1] + "d" if g in T.YUMUSAR_FIIL else g
        tekh = sum(c in T.UNLU for c in g) == 1
        r = h + (T.dort(h) if not tekh or g in TEK else T.iki(h)) + "r"
    d = T.dort(r)
    olumlu = [r + x for x in (d + "m", "s" + d + "n", "", d + "z", "s" + d + "n" + d + "z", "l" + T.iki(r) + "r")][i]
    n = g + "m" + T.iki(g)
    dn = T.dort(n)
    olumsuz_ = [n[:-1] + n[-1] + "m", n + "zs" + dn + "n", n + "z", n + "y" + dn + "z", n + "zs" + dn + "n" + dn + "z", n + "zl" + T.iki(n) + "r"][i]
    return on + olumlu, on + olumsuz_


def genis_hikaye(m, s):
    r, o = genis(m, "3s"), []
    for b in r:
        d = T.dort(b)
        o.append([b + ("t" if b[-1] in T.SERT else "d") + d + x for x in ("m", "n", "", "k", "n" + d + "z")] + [b + "l" + T.iki(b) + "rd" + T.dort(T.iki(b))])
    return [x[T.SAHIS.index(s)] for x in o]


def soru_eki(m, z, s, neg):
    """görüyor musun, yürüyecek misiniz, gördün mü, görüyor muydun"""
    i, u3 = T.SAHIS.index(s), T.fiil(m, "praes" if z == "impf" else z, "3s", neg)
    d = T.dort(u3)
    if z in ("praes", "fut"):
        return T.fiil(m, z, "3p", neg) + " m" + T.dort("a" if T.iki(u3) == "a" else "e") if s == "3p" else u3 + " m" + d + ["y" + d + "m", "s" + d + "n", "", "y" + d + "z", "s" + d + "n" + d + "z"][i]
    if z == "impf":
        return u3 + " m" + d + "yd" + d + ["m", "n", "", "k", "n" + d + "z", ""][i]
    b = T.fiil(m, z, s, neg)
    return b + " m" + T.dort(b)


def ek_fiil(b, z, s, neg):
    """Yüklem olan isim ya da yer: şairim, şair değildik, bahçedeydi, burada olacağız, adada bulunmadım"""
    i, d, a = T.SAHIS.index(s), T.dort(b), T.iki(b)
    ol = []
    if z not in ("praes", "impf"):
        ol = [b + " " + T.fiil(f, z, k, neg) for f in ("olmak", "bulunmak") for k in ({s, "3s"} if s == "3p" else {s})]
    if z == "praes":
        if neg:
            return [b + " değil" + x for x in (["im"], ["sin"], ["", "dir"], ["iz"], ["siniz"], ["", "ler", "dir"])[i]]
        g = b + "y" + d if b[-1] in T.UNLU else T.isim(b, "acc")
        r = b + ("t" if b[-1] in T.SERT else "d") + d + "r"
        return [[g + "m"], [b + f"s{d}n"], [b, r], [g + "z"], [b + f"s{d}n{d}z"], [b, r, b + f"l{a}r", r + f"l{a}r"]][i]
    if z in ("impf", "perf"):
        if neg:
            return ol + [b + " değildi" + ["m", "n", "", "k", "niz", "ler"][i]] + ([b + " değildi"] if s == "3p" else [])
        k = b + ("y" if b[-1] in T.UNLU else "") + ("t" if b[-1] in T.SERT else "d") + d
        return ol + [[k + "m"], [k + "n"], [k], [k + "k"], [k + f"n{d}z"], [k, k + f"l{a}r", b + f"l{a}rd" + ("ı" if a == "a" else "i")]][i]
    return ol


VAR = {"praes": ("var", "yok"), "impf": ("vardı", "yoktu"), "perf": ("vardı", "yoktu"), "plup": ("vardı", "yoktu"), "fut": ("olacak", "olmayacak"), "futp": ("olacak", "olmayacak")}


def cumlecik(c, i):
    """i. kelimeyle aynı cümlecikteki kelimelerin sıraları."""
    cl = c.get("c") or [0] * len(c["p"])
    return [j for j, x in enumerate(cl) if x == cl[i]]


def fiili(K, c, i):
    """i. kelimenin bağlı olduğu fiil: cümlecikte sona doğru ilk, yoksa geriye doğru ilk."""
    ix = [j for j in cumlecik(c, i) if K[c["p"][j][1]]["t"] == "f"]
    return next((j for j in ix if j > i), ix[-1] if ix else None)


def olumsuz(K, c, i):
    """nōn ya da numquam bu fiili mi değilliyor? Arada zarf olabilir (nōn semper pugnāmus); sum'da araya isim girer (nōn poēta sum)."""
    P, sm = c["p"], K[c["p"][i][1]]["s"] == "sum"
    return any(P[j][1] in ("non", "numquam") and (sm or all(K[P[q][1]]["t"] == "z" for q in range(j + 1, i))) for j in cumlecik(c, i) if sm or i - 4 <= j < i)


def sifatlari(K, c, i):
    """i. isme bağlı sıfatların sıraları (yüklem olanlar hariç)"""
    return [a for a, h, yk in bag(K, c) if h == i and not yk]


def bag(K, c):
    """Sıfat–isim bağları her seferinde etiketlerden yeniden kurulur; derleyicinin yazdığına güvenilmez."""
    kur.W.update({x: K[x] for x in K if x not in kur.W})
    return kur.baglar(c["p"], c.get("c") or [0] * len(c["p"]), c["tr"])


def ortac(K, c):
    """{ortacın sırası: sum'un sırası}: captus est tek fiildir"""
    kur.W.update({x: K[x] for x in K if x not in kur.W})
    return {i: j for i, j in kur.ortaclar(c["p"], c.get("c") or [0] * len(c["p"])) if j is not None}


def edati(c, i):
    return kur.edat(c["p"], i)


def ilgi(K, c):
    """quī'ler: [sıra, ismi, ilk kelime, cümlecik, serbest]; bağlar her seferinde etiketlerden yeniden kurulur"""
    kur.W.update({x: K[x] for x in K if x not in kur.W})
    return kur.ilgiler(c["p"], c.get("c") or [0] * len(c["p"]))


def ilgi_isi(K, c, i):
    kur.W.update({x: K[x] for x in K if x not in kur.W})
    return kur.ilgi_isi(c["p"], c.get("c") or [0] * len(c["p"]), i)


def ilgi_fiil(K, c, i, ort):
    """İlgi cümleciğindeki fiilin karşılıkları: koşan, gördüğüm, yakalanan. eōs, quī fugiunt: kaçanları"""
    P = c["p"]
    q, is_ = ilgi_isi(K, c, i)
    w, (z, s) = K[P[i][1]], P[i][2].split(".")
    neg = any(P[j][1] in ("non", "numquam") for j in cumlecik(c, i))
    if i in ort:
        z, s = P[ort[i]][2].split(".")
        z = "e" + {"praes": "perf", "impf": "plup", "fut": "futp"}.get(z, z)
    AN = ["olmak"] if w["id"] == "habeo" or w["s"] == "sum" else w["a"]
    ad = any(P[j][2].startswith("nom") and K[P[j][1]]["t"] == "i" and K[P[j][1]]["s"] != "zamir" for j in cumlecik(c, i))
    o = []
    for m in AN:
        F = T.ilgi(T.edilgen(m) if z[0] == "e" else m, z.lstrip("e"), s, is_ != "baska", neg)
        o += F if s != "3p" or is_ != "baska" or ad else F[:1]            # askerlerin gördüğü / gördükleri
    h = next((h for j, h, *_ in ilgi(K, c) if j == q), None)
    if h is not None and K[P[h][1]]["t"] == "s":                          # kaçanları, kaçanlardan
        hal, sy = P[h][2].split(".")
        yerler, f = T.EDAT.get(f"{edati(c, h)}+{hal}", []), fiili(K, c, h)
        if hal == "acc" and not yerler and f is not None and K[P[f][1]].get("yh"):
            yerler = [({"abl": "den", "dat": "dat"}[K[P[f][1]]["yh"]], "")]
        x = [[T.isim(b, k, sy[0]) for k in L.HAL] for b in o]
        o = [T.yer_bicim(y, *yr) for y in x for yr in yerler] if yerler else [b for y in x for b in y[L.HAL.index(hal)].split(" / ")]
    return o


# quī'nin edatı ya da hâli Türkçede çoğu zaman söylenmez, söylenirse bunlardan biriyle söylenir (içinde yaşadığımız ev, birlikte yürüdüğüm dost)
ILGI_SOZ = {"in+abl": {"içinde", "üstünde"}, "in+acc": {"içine"}, "cum+abl": {"birlikte", "kendisiyle"}, "de+abl": {"hakkında"}, "ex+abl": {"içinden"}, "ab+abl": {"tarafından", "kendisinden"}, "+dat": {"kendisine"}, "per+acc": {"içinden"}, "+abl": {"onunla"}}


def turkce_bek(K, c, i):
    """i. kelimenin Türkçede alabileceği biçimler."""
    P = c["p"]
    wid, tag = P[i][1:3]
    w = K[wid]
    ort = ortac(K, c) if any(p[2].startswith("epp.") for p in P) else {}
    if i in ort.values():                                                  # captus est: anlam ortaçta aranır
        return []
    il = ilgi_isi(K, c, i) if tag else None
    if kur.ilgi_mi(P[i]) or w["t"] == "s" and w["s"] in ("is", "ille") and any(h == i for _, h, *_ in ilgi(K, c)):
        return []                                                          # quī: karşılığı fiilin ekinde
    if il and w["t"] == "f":
        return ilgi_fiil(K, c, i, ort)
    if w["t"] == "f" and tag:
        z, s = tag.split(".")
        neg, o = olumsuz(K, c, i), []
        if i in ort:
            z, s = P[ort[i]][2].split(".")
            z, neg = "e" + {"praes": "perf", "impf": "plup", "fut": "futp"}.get(z, z), any(j and P[j - 1][1] in ("non", "numquam") for j in (i, ort[i])) 
        # "Kadınlar çalışıyor": -lar yalnız çoğul özne cümlede yazılıysa düşer
        sah = {s, "3s"} if s == "3p" and any(p[2].startswith("nom") for p in P) else {s}
        if w["s"] == "sum":
            return ([VAR[z][neg]] if s[0] == "3" else []) + (["vardır"] if s[0] == "3" and z == "praes" and not neg else []) + ([T.fiil(q, z, k, neg) for q in ("bulunmak", "olmak") for k in sah] if z not in ("praes", "impf") else [])
        if wid == "habeo":
            o = [VAR[z][neg]]
        AN = w["a"]
        if z[0] == "e":
            z, AN = z[1:], [T.edilgen(x) for x in AN]
        for mm in AN:
            for ss in sah:
                o.append(T.fiil(mm, z, ss, neg))
                if z == "praes" and mm != "sahip olmak":
                    o.append(genis(mm, ss)[neg])
                if z == "impf" and mm != "sahip olmak":
                    o.append(genis_hikaye(mm, ss)[neg])
            if "?" in P[cumlecik(c, i)[-1]][3]:
                o.append(soru_eki(mm, z, s, neg))
            # ortak ek yalnız sonda: "şarkı söylüyor ve dans ediyoruz", "yürüyor ve şarkı söylüyordum"
            if any(P[j][1] == "et" for j in range(i, len(P))) and any(q[2].lstrip("e") == tag.lstrip("e") for q in P[i + 1:]):
                o += [T.fiil(mm, z, "3s", neg), T.fiil(mm, "praes" if z == "impf" else z, "3s", neg)]
            on = T.bol(mm)[0]
            if on and sum(q[1] == wid for q in P) > 1:                    # ikinci kez geçince "şarkı" söylenmeyebilir
                o += [x[len(on):] for x in o if x.startswith(on)]
        return o
    if w["t"] == "i" and tag:
        h, s = tag.split(".")
        J, x = L.HAL, w["tr"][s]
        edat = edati(c, i)
        S = [K[P[j][1]] for j in sifatlari(K, c, i)]
        iy, sy = next((y["iy"] for y in S if y.get("iy")), None), any(y.get("sy") for y in S)
        fi = fiili(K, c, i)
        f = K[P[fi][1]] if fi is not None else None
        yerler = T.EDAT.get(f"{edat}+{h}", [])                            # in + abl: ormanda · in + acc: ormanın içine, ormana
        yer, soz = yerler[0] if yerler else (None, "")
        if h == "abl" and edat == "in" and f and f["id"] in T.YERLES:
            yerler = [*yerler, ("dat", "")]
        if h == "abl" and not edat and wid in T.SAATI:
            yerler = [("loc", "")]
        if h == "acc" and not edat and f and f.get("yh"):
            yerler = [({"abl": "den", "dat": "dat"}[f["yh"]], "")]
        if w["s"] == "zamir" and il and h == "nom":                         # quem ego vīdī: benim gördüğüm
            return [x[1].strip("()")]
        if w["s"] == "zamir":
            if wid == "se":
                return [b + (" " + soz if soz else "") for yer, soz in yerler or [(h, "")] for b in SE[{"den": "abl", "ile": "abl"}.get(yer) or yer]]
            if yerler:
                return [T.yer_bicim(x, *y) for y in yerler] + ([x[0] + " olmadan"] if yer == "siz" else [])
            return x[4].split(" / ") if h == "abl" else [x[J.index(h)]]
        if w.get("oz"):
            return [trk(parantezsiz(w["tb"]))]
        if il and P[il[0]][2].startswith("gen") and next((j for j in range(il[0] + 1, len(P)) if K[P[j][1]]["t"] == "i"), None) == i:      # cuius fīlius: oğlu
            cog = P[il[0]][2].split(".")[1][0] == "p"
            return [b for ad in dict.fromkeys([parantezsiz(w["tb"]), *(parantezsiz(a) for a in w["a"])]) for ad2 in ([ad + "l" + T.iki(ad) + "r"] if s == "p" else [ad, ad + "l" + T.iki(ad) + "r"] if cog else [ad])
                    for b in iyelik(ad2, {"den": "abl", "ile": "abl"}.get(yer, yer) or h)]
        if il and il[1] == "baska" and h == "nom" and not (f and f["s"] == "sum" and fi not in ort.values()):      # quam rēgīna amat: kraliçenin sevdiği
            return [x for a in w["a"] if wid in YAKIN for x in iyelik(a, "gen")] + [T.isim(parantezsiz(a), "gen", "s" if sy or w.get("tk") else s) for a in dict.fromkeys([w["tb"], *w["a"]])]
        if il and f and f["id"] == "habeo" and il[1] == "ozne" and h == "acc":      # quī equum habet: atı olan
            return [b for a in dict.fromkeys([w["tb"], *w["a"]]) for b in iyelik(parantezsiz(a) if s == "s" or sy else parantezsiz(a) + "l" + T.iki(parantezsiz(a)) + "r", "nom")]
        sonra_gen = any(p[2].startswith("gen") for p in P[i + 1:i + 2] + P[max(0, i - 1):i]) or i + 3 < len(P) and P[i + 1][1] == "et" and P[i + 2][2] == tag and P[i + 3][2].startswith("gen")      # fidem et virtūtem virī
        habeo, o = f and f["id"] == "habeo", []
        for ad in dict.fromkeys([parantezsiz(w["tb"]), *(parantezsiz(a) for a in w["a"])]):        # arkadaş, dost
            tekil = iy or sy or w.get("tk")
            if iy == "3s":                                                # equum suum: kendi atını
                cog = tek = iyelik(ad + "l" + T.iki(ad) + "r" if s == "p" and not sy and not w.get("tk") else ad, "nom")[0]
                x = [iyelik(ad + "l" + T.iki(ad) + "r" if s == "p" and not sy and not w.get("tk") else ad, k)[0] for k in J]
                y3 = iyelik(ad + "l" + T.iki(ad) + "r" if s == "p" and not sy and not w.get("tk") else ad, "abl")
                x[J.index("abl")] = y3[0] + " / " + y3[2]
            else:
                if iy:                                                    # equus meus: atım, atımı, atımla; ek ismin üstünde
                    ad = iyelik_kisi(ad, iy, "s" if sy else s)[0]
                x = [T.isim(ad, k, "s" if tekil else s) for k in J]       # multī servī: birçok köle
                cog, tek = x[0], ad
            ile, den = x[J.index("abl")].split(" / ")
            bagli = (sonra_gen or wid in YAKIN) and iy != "3s"
            if yerler and w["t"] == "i":
                for yer, soz in yerler:
                    b = [T.yer_bicim(x, yer)] if yer != "loc" or iy != "3s" else [iyelik(ad, "loc")[0] if s == "s" or sy or w.get("tk") else iyelik(ad + "l" + T.iki(ad) + "r", "loc")[0]]
                    if yer == "ile":
                        b.append(cog + " ile")
                    if yer == "siz":
                        b = [T.siz(ad), cog + " olmadan"]
                    if bagli:
                        b += iyelik(cog, {"loc": "loc", "ile": "abl", "den": "abl", "siz": "nom"}.get(yer, yer))
                    o += [z + (" " + soz if soz else "") for z in b]
                continue
            if h == "nom":
                o += [cog, tek]
                if habeo:
                    o += [x[J.index("gen")], *([] if iy == "3s" else iyelik(cog, "gen"))]
                if i + 1 < len(P) and P[i + 1][1] == "et":                # rēgīna et puella: kraliçeyle kız
                    o += [ile, cog + " ile"]
            elif h == "acc":
                o += [x[J.index("acc")], cog, tek]
                if habeo:
                    o += [*([] if iy == "3s" else iyelik_kisi(ad, P[fi][2].split(".")[1], "s" if sy else s)), x[J.index("dat")]]
            elif h in ("gen", "dat"):
                o.append(x[J.index(h)])
            elif h == "voc":
                o += [cog, x[J.index("voc")], *iyelik_kisi(ad, "1s", s)]
            else:
                o += [ile, den, cog + " ile"]
            if bagli and h not in ("gen", "voc"):
                o += iyelik(cog, h)
                if habeo and h == "acc":
                    o += iyelik(cog, "nom")
        return o
    if w["t"] == "s" and w["s"] in L.ISARET and not any(a == i for a, _, _ in bag(K, c)):
        h, s = tag.split(".")
        yerler = T.EDAT.get(f"{edati(c, i)}+{h}", [])
        fi = fiili(K, c, i)
        if h == "acc" and not yerler and fi is not None and K[P[fi][1]].get("yh"):
            yerler = [({"abl": "den", "dat": "dat"}[K[P[fi][1]]["yh"]], "")]
        return [T.isaret(x, h, s[0], *y) for y in yerler or [("", "")] for x in ([w["s"], "is"] if w["s"] == "ille" else [w["s"]])]      # ille: şu, o
    if w["t"] == "s":
        return [trk(a) for a in w["a"]]
    if wid == "non" and not any(K[P[j][1]]["t"] == "f" for j in cumlecik(c, i)):
        return ["değil"]
    if wid in ESANLAM:
        return ESANLAM[wid]
    if w["t"] == "e":
        return []
    return [trk(parantezsiz(a)) for a in w["a"]]


def turkce_denet(K, c, tr, ilk=False):
    """Çevirideki her kelime Latincedeki bir kelimenin karşılığı mı, Latincedeki her kelimenin karşılığı var mı?
    ilk: ekranda gösterilen çeviri. Ondan Latinceye dönülebilmeli; Latincedeki çoğul Türkçede de çoğul yazılır (cultrōs: bıçaklar)."""
    m = " " + trk(re.sub(r"[.!?;:]", ",", re.sub(r"[“”\"]", "", tr))).strip(", ").replace(",", " , ") + " "
    m = re.sub(r"\s+", " ", m)
    ek, kalan, tamam = [], m, set()
    P = c["p"]
    B = bag(K, c)
    for i, h, yk in B:                          # Türkçede sıfat isminin hemen önünde durur: başka ismin önüne kaymışsa çeviri yanlıştır
        if h is None or h < 0 or yk:
            continue
        if K[P[i][1]].get("iy") and sum(q[1] == P[i][1] for q in P) > 1:          # “oğullarım benim mücevherlerim”: benim bir kez söylenir
            continue
        w, kat = K[P[i][1]], [trk(a) for j, h2, y2 in B if h2 == h and j != i for a in K[P[j][1]]["a"]]
        n_ = [trk(x) for x in turkce_bek(K, c, h)]
        if K[P[h][1]]["t"] == "i" and any(K[P[j][1]].get("s") == "sum" for j in cumlecik(c, h)):
            n_ = [x + r"\w*" for x in map(re.escape, n_)]
        else:
            n_ = [re.escape(x) for x in n_]
        ara = "(?: (?:" + "|".join(map(re.escape, [*kat, "bir", "ve"])) + "))*"
        if any(f" {trk(a)} " in m for a in w["a"]) and not re.search(f" (?:{'|'.join(re.escape(trk(a)) for a in w['a'])}){ara} (?:{'|'.join(n_)}) ", m):
            ek.append(f"“{P[i][0]}” Türkçede {P[h][0]} isminin önünde değil")
    IL, izin = ilgi(K, c), set()
    for i, h, bas, cn, _ in IL:                 # ilgi cümlesi de sıfat gibi isminin hemen önünde durur: “koşan küçük çocuk”
        izin |= ILGI_SOZ.get(f"{edati(c, i)}+{P[i][2].split('.')[0]}", set())
        if h is None or K[P[h][1]]["t"] == "s":
            continue
        ic = [j for j in range(len(P)) if (c.get("c") or [0] * len(P))[j] == cn]
        fl = [x for j in ic if K[P[j][1]]["t"] == "f" for x in turkce_bek(K, c, j)]
        if any(K[P[j][1]].get("s") == "sum" for j in ic):                       # quī in urbe est: kentte olan, kentteki
            fl += [x + "ki" for j in ic if edati(c, j) == "in" and K[P[j][1]]["t"] == "i" for x in turkce_bek(K, c, j)]
        n_ = [re.escape(trk(x)) + r"(?:'?\w+)?" for x in turkce_bek(K, c, h)]
        kat = [trk(a) for j, h2, y2 in B if h2 == h and not y2 for a in turkce_bek(K, c, j)] + [trk(x) for j, p in enumerate(P) if p[2].startswith("gen") and abs(j - h) <= 2 and j not in ic for x in turkce_bek(K, c, j)]
        ara = "(?: (?:" + "|".join(map(re.escape, [*kat, "bir", "ve"])) + "))*"
        if not re.search(f" (?:{'|'.join(re.escape(trk(x)) for x in fl) or '-'}){ara} (?:{'|'.join(n_) or '-'}) ", m):
            ek.append(f"“{P[i][0]}” cümleciği Türkçede {P[h][0]} isminin önünde değil (beklenen: {', '.join(fl[:4])})")

    def sil(x):
        nonlocal kalan
        kalan = kalan.replace(f" {x} ", " ", 1) if f" {x} " in kalan else kalan

    # olmak: yüklem ismin ya da yer bildirenin üstüne biner (şairim, bahçedeydik)
    ort = ortac(K, c)
    for i, p in enumerate(P):
        if K[p[1]]["t"] != "f" or K[p[1]]["s"] != "sum" or i in ort.values():
            continue
        if ilgi_isi(K, c, i):                   # quī in urbe est: kentteki; öbür türlü fiil gibi “olan” aranır
            for j in cumlecik(c, i):
                if edati(c, j) == "in" and (x := next((x for b in turkce_bek(K, c, j) if f" {(x := trk(b) + 'ki')} " in m), None)):
                    tamam |= {i, j}
                    sil(x)
            continue
        z, s = p[2].split(".")
        neg, bulunan = olumsuz(K, c, i), []
        for j in cumlecik(c, i):
            w, tag = K[P[j][1]], P[j][2]
            if j == i or not (w["t"] == "i" and (tag.startswith("nom") or edati(c, j)) or w["t"] == "s" and any(a == j and y for a, _, y in B) or w["t"] == "s" and w["s"] in L.ISARET and edati(c, j) and not any(a == j for a, _, _ in B) or w["t"] == "z" and w.get("y") == "yer"):
                continue
            bk = turkce_bek(K, c, j) or []
            if w.get("oz"):
                ad = w["tb"]
                bk = [trk(ad)] + ([trk(ad + "'" + T.isim(ad, "abl").split(" / ")[1][len(ad):][:2])] if edati(c, j) == "in" else [])
            for b in map(trk, bk):
                for x in ek_fiil(b, z, s, neg):
                    if f" {x} " in m:
                        # çıplak isim (sıfır ek) yalnız cümlenin sonunda yüklemdir: "Kız bahçede."
                        bulunan.append((x not in map(trk, bk) or re.search(re.escape(f" {x} ") + r"(?:, |ama |$)", m) is not None, len(x), j, x))
        if bulunan and max(bulunan)[0]:
            _, _, j, x = max(bulunan)
            tamam |= {i, j}
            sil(x)
            for a, h, yk in B:                   # “büyük ve güzel”, “büyük ve güzeldi”: ek yalnız sonda, öbür yüklem sıfat yalın
                if yk and a != j and K[P[j][1]]["t"] == "s" and i in cumlecik(c, a) and (y := next((y for y in turkce_bek(K, c, a) if f" {y} ve " in kalan), None)):
                    tamam.add(a)
                    sil(y)
    for i, p in enumerate(P):
        if i in tamam:
            continue
        b = turkce_bek(K, c, i)
        if not b:
            continue
        b = sorted({trk(x) for x in b}, key=len, reverse=True)
        if K[p[1]].get("oz"):
            bul = next((x for x in b if re.search(r" " + re.escape(x) + r"(?:'\w+)? ", kalan)), None)
            sz = [y for _, y in T.EDAT.get(f"{edati(c, i)}+{p[2].split('.')[0]}", []) if y and f" {y} " in kalan]
            kalan = re.sub(r" " + re.escape(b[0]) + r"(?:'\w+)? ", " ", kalan, count=1)
            if sz:                                                        # in Italiam: İtalya'nın içine
                sil(sz[0])
        else:
            bul = next((x for x in b if f" {x} " in kalan), None) or next((x for x in b if f" {x} " in m), None)
            if bul:
                # "Kız şarkı söylüyor": başta yalın duran isim öznedir, Latincesi -i hâlinde olamaz ("Bir mızrak taşıyor" olur)
                w, f = K[p[1]], fiili(K, c, i)
                if p[2].startswith("acc") and w["t"] == "i" and w["s"] != "zamir" and bul in {trk(T.isim(parantezsiz(a), "nom", y)) for a in [w["tb"], *w["a"]] for y in "sp"} and f is not None and not ilgi_isi(K, c, i) and P[f][2].split(".")[1][0] == "3" \
                        and re.search(rf"(?:^| ,) {re.escape(bul)} ", m):
                    ek.append(f"“{bul}” Türkçede özne, {p[0]} nesne")
                if ilk and w["t"] == "i" and w["s"] != "zamir" and "s" in w["f"] and p[2] in ("acc.p", "dat.p", "abl.p", "gen.p") \
                        and not any(bul.startswith(trk(T.isim(parantezsiz(a), "nom", "p"))) for a in [w["tb"], *w["a"]]) and i not in [y[0] for y in c.get("ya", [])] and not any(K[P[j][1]].get("sy") or K[P[j][1]].get("iy") for j in sifatlari(K, c, i)):
                    ek.append(f"{p[0]} çoğul, “{bul}” tekil: Türkçeden geri dönülemez")
                sil(bul)
        if not bul and K[p[1]].get("iy") and any(h is not None and h >= 0 and a == i for a, h, _ in B):       # “atım yorgun”: benim, isimdeki ekte
            continue
        if not bul and not (p[1] == "et" and (re.search(r"y?l[ae] ", m) or " , " in m)):
            ek.append(f"“{p[0]}” karşılığı yok (beklenen: {', '.join(b[:5])})")
    soru = {"mı", "mi", "mu", "mü"} if "?" in tr else set()
    art = [x for x in kalan.split() if x not in DOLGU | soru | izin and x != ","]
    if art:
        ek.append(f"fazladan: {' '.join(art)}")
    return ek


# ---------- 4. dilbilgisi kuralları ----------
SURE = {"dies", "annus", "nox"}
ZAMIR_KISI = {"ego": "1s", "tu": "2s", "nos": "1p", "vos": "2p"}


def uyum(K, c):
    """Özne–yüklem uyumu, edatın hâli, her cümlecikte yüklem."""
    o, P = [], c["p"]
    cl = c.get("c") or [0] * len(P)
    B = bag(K, c)
    o += [f"{P[i][0]} ({P[i][2]}) hiçbir isme uymuyor" for i, h, _ in B if h is None]
    for i, h, bas, cn, _ in ilgi(K, c):                                    # quī: cinsi ve sayısı isminden, hâli kendi cümlesinden
        ic, (hl, sc) = [j for j in range(len(P)) if cl[j] == cn], P[i][2].split(".")
        if h is None:
            o.append(f"{P[i][0]} ({P[i][2]}) önündeki hiçbir isme uymuyor ya da birden çok isme uyuyor")
        if i not in (bas, bas + 1) or i == bas + 1 and not edati(c, i):
            o.append(f"{P[i][0]} cümleciğinin başında değil")
        F = [j for j in ic if K[P[j][1]]["t"] == "f" and not P[j][2].startswith("epp.")]
        oz = [j for j in ic if P[j][2].startswith("nom") and K[P[j][1]]["t"] == "i"]
        if not F:
            o.append(f"{P[i][0]} cümleciğinde yüklem yok")
        if hl == "nom":
            o += [f"{P[i][0]} özne, fiil {P[j][0]}" for j in F if P[j][2].split(".")[1] != "3" + sc[0]]
            if oz and not any(K[P[j][1]].get("s") == "sum" for j in F):
                o.append(f"iki özne: {P[i][0]}, {P[oz[0]][0]}")
            o += [f"{P[j][0]}, {P[i][0]} ile uymuyor" for j in ic if (P[j][2].startswith("epp.") or [j, -1, 1] in B) and P[j][2].split(".")[1] != sc]
        if hl == "acc" and not edati(c, i):
            if any(P[j][2].startswith("acc") and not edati(c, j) and K[P[j][1]]["t"] == "i" for j in ic):
                o.append(f"iki nesne: {P[i][0]}")
            if any(K[P[j][1]].get("s") == "sum" or P[j][2][0] == "e" for j in F):
                o.append(f"{P[i][0]}: bu fiil nesne almaz")
        if hl == "gen" and not any(K[P[j][1]]["t"] == "i" and j > i for j in ic):
            o.append(f"{P[i][0]}: yanında sahip olunan isim yok")
    ort = ortac(K, c)
    o += [f"{p[0]}: yanında sum yok" for i, p in enumerate(P) if p[2].startswith("epp.") and i not in ort]
    for i, j in ort.items():                                                # captus est: ortaç özneye ve sum'a uyar
        N = [q for q in range(len(P)) if cl[q] == cl[i] and P[q][2].startswith("nom") and K[P[q][1]]["t"] == "i"]
        sc, A = P[i][2].split(".")[1], [q for q in N if K[P[q][1]]["s"] != "zamir"]
        if P[j][2][-1] != sc[0]:
            o.append(f"{P[i][0]} ile {P[j][0]} sayıca uymuyor")
        C = {K[P[q][1]]["c"] for q in A}
        if A and sc[1] != ("m" if "m" in C else "f" if "f" in C else "n"):
            o.append(f"{P[i][0]} öznenin cinsine uymuyor: {P[A[0]][0]}")
        if not A and any(P[q][2].startswith("nom.") and K[P[q][1]]["s"] in L.ISARET and P[q][2][-1] != sc[1] for q in range(len(P)) if cl[q] == cl[i] and K[P[q][1]]["t"] == "s"):
            o.append(f"{P[i][0]} zamirin cinsine uymuyor")
    for i, h, yk in B:
        if yk and h is not None:                                            # yüklem sıfatın sayısı fiilinkiyle bir
            f = next((P[j][2] for j in cumlecik(c, i) if K[P[j][1]].get("s") == "sum"), "")
            if f[-1:] != P[i][2][-2]:
                o.append(f"{P[i][0]} ile fiilin sayısı uymuyor")
            if h >= 0 and f[-2:-1] != "3":
                o.append(f"{P[h][0]} … {P[i][0]}: fiil üçüncü kişi olmalı")
        elif h is not None and P[i][1] in ("multus", "paucus") and P[i][2][-2] == "s":
            o.append("multus, paucus burada yalnız çoğul öğretiliyor")
    for n in sorted(set(cl) - {-1}):
        ix = [i for i, x in enumerate(cl) if x == n]
        fi = [i for i in ix if K[P[i][1]]["t"] == "f" and P[i][2] and i not in ort]         # captus est'te kişiyi sum söyler
        yk = [i for i in ix if P[i][2].startswith("nom") and K[P[i][1]]["t"] == "i"]
        pas = lambda i: P[i][2][0] == "e" or i in ort.values()
        if any(map(pas, fi)):                                 # edilgen: nesne yok, yapan kişi ab ile
            if all(map(pas, fi)) and any(P[i][2].startswith("acc") and not edati(c, i) for i in ix):
                o.append("edilgen fiilin nesnesi olmaz")
            for i in ix:
                if P[i][2].startswith("abl") and not edati(c, i) and P[i][1] in KISI:
                    o.append(f"{P[i][0]}: edilgende işi yapan kişi ab ile söylenir")
        for i in ix:
            if edati(c, i) == "ab" and P[i][1] not in KISI and K[P[i][1]]["t"] == "i" and not K[P[i][1]].get("oz") and any(map(pas, fi)) and any("tarafından" in t for t in c["tr"]):
                o.append(f"{P[i][0]}: araç ab almaz, yalın ablativus olur")
        if not fi:
            if not (n and any(K[x[1]]["t"] == "f" for x in P)):
                o.append("yüklem yok")
            continue
        zam = [i for i in yk if P[i][1] in ZAMIR_KISI]
        ad = [i for i in yk if i not in zam]
        ve = any(P[j][1] == "et" for j in ix)
        for i in fi:
            k, sm = P[i][2].split(".")[1], K[P[i][1]]["s"] == "sum" and i not in ort.values()
            if zam:
                kis = {ZAMIR_KISI[P[j][1]] for j in zam}
                bek = kis if len(kis) == 1 and not (ve and ad) else {"1p"} if kis & {"1s", "1p"} else {"2p"}
                if k not in bek:
                    o.append(f"zamir ile yüklem uymuyor: {P[zam[0]][0]} / {P[i][0]} ({k})")
                if sm and any(P[j][2][-1] != k[1] for j in ad):
                    o.append(f"yüklem isminin sayısı uymuyor: {P[ad[0]][0]} / {P[i][0]}")
            elif ad:
                sayi = {P[j][2][-1] for j in ad}
                birden = len(ad) > 1 and any(P[j][1] == "et" for j in range(ad[0], ad[-1]))
                yada = len(ad) > 1 and any(P[j][1] == "aut" for j in range(ad[0], ad[-1]))          # Cibus aut aqua portātur
                if sm:                                                      # Poēta sum · Virī poētae sunt · Dominus et servus amīcī sunt
                    if len(sayi) > 1 and not birden:
                        o.append("özne ile yüklem isminin sayısı uymuyor")
                    if k[1] != ("p" if "p" in sayi or birden else "s"):
                        o.append(f"özne ile yüklem uymuyor: {' '.join(P[j][0] for j in ad)} / {P[i][0]} ({k})")
                elif k != ("3p" if birden or P[ad[0]][2] == "nom.p" else "3s"):
                    o.append(f"özne ile yüklem uymuyor: {' '.join(P[j][0] for j in ad)} / {P[i][0]} ({k})")
                elif len(ad) > 1 and not birden and not yada:
                    o.append(f"iki özne: {' '.join(P[j][0] for j in ad)}")
        tk = [i for i in ix if P[i][2].startswith("nom") and K[P[i][1]]["t"] == "s" and K[P[i][1]]["s"] in L.ISARET and not kur.ilgi_mi(P[i]) and not any(a == i for a, _, _ in B)]
        if len(tk) == 1 and not yk and not ve:                              # Is … vincit
            o += [f"{P[tk[0]][0]} ile {P[i][0]} uymuyor" for i in fi if P[i][2].split(".")[1] != "3" + P[tk[0]][2].split(".")[1][0]]
        ver = [i for i in ix if P[i][2].startswith("dat") and not any(a == i for a, _, _ in B) and not (K[P[i][1]]["t"] == "s" and not K[P[i][1]]["s"] in L.ISARET)]
        if len(ver) > 1 and not ve:
            o.append(f"iki dativus: {' '.join(P[i][0] for i in ver)}")
        nes = [i for i in ix if P[i][2].startswith("acc") and K[P[i][1]]["t"] == "i" and not edati(c, i)]
        if len(nes) > 1 and len([i for i in nes if P[i][1] not in SURE]) == 1:      # paucōs diēs tē exspectāvī: süre nesne değil
            nes = [i for i in nes if P[i][1] not in SURE]
        if len(nes) > 1 and not ve and K[P[fi[0]][1]]["id"] != "doceo":
            o.append(f"iki nesne: {' '.join(P[i][0] for i in nes)}")
        for i in fi:
            f = K[P[i][1]]
            if f["s"] == "sum" and nes and i not in ort.values():
                o.append(f"sum nesne almaz: {P[nes[0]][0]}")
            if f.get("yh") and not nes and any(P[j][2].startswith("abl") and not edati(c, j) for j in ix):
                o.append(f"{f['l']} ablativus değil accusativus ister")
            if P[i][1] == "habeo" and not nes and not any(kur.ilgi_mi(P[j]) and P[j][2].startswith("acc") for j in ix):
                o.append("habeō nesnesiz")
            if P[i][1] == "habeo" and P[i][2][-2:-1] == "3" and not yk and any(P[j][2].startswith("gen") for j in ix):
                o.append("habeō: sahip olan genetivus değil nominativus olmalı")
    for i, p in enumerate(P):
        w = K[p[1]]
        if w["t"] == "e" and (i + 1 >= len(P) or not P[i + 1][2].startswith(tuple(w["y"].split("|")))):
            o.append(f"{p[0]} + {w['y']} değil")
        if p[2].startswith("voc") and cl[i] != -1:
            o.append(f"seslenme virgülle ayrılmamış: {p[0]}")
        if p[1] in ("se", "suus") and any(P[j][2].split(".")[-1][0] != "3" for j in cumlecik(c, i) if K[P[j][1]]["t"] == "f"):
            o.append(f"{w['l']} yalnız üçüncü kişiyle")
    return o


KISI = set("ancilla familia discipulus tribunus inimicus puella regina femina agricola nauta poeta filia dominus servus amicus filius puer vir magister lupus medicus captivus nuntius gallus legatus populus socius romanus poenus scriba sabinus rex miles dux homo hostis "
           "exercitus senatus cervus coclitis cocles piscator vulpes vacca bestia hercules cacus senex iuvenis gens uxor graecus troianus lupa pastor sacerdos turba pater mater frater civis legio leo pirata ego tu nos vos se consul imperator mulier canis obses anser senator deus copiae delphinus equus".split())


def kaliplar(K, c):
    """Fiil + tümleç kalıpları: (fiil, 'acc' | 'dat' | 'abl' | 'in+abl' …, tümleç)"""
    o = []
    isim = {i: h for i, h, *_ in ilgi(K, c) if h is not None and K[c["p"][h][1]]["t"] == "i"}       # cui crēdō: crēdō + dativus
    for i, p in enumerate(c["p"]):
        h = p[2].split(".")[0]
        if K[p[1]]["t"] != "i" and i not in isim or h not in ("acc", "dat", "abl"):
            continue
        ed = edati(c, i)
        f = fiili(K, c, i)
        if f is not None:
            o.append((c["p"][f][1], (sade(ed) + "+" if ed else "") + h, c["p"][isim.get(i, i)][1]))
    return o


# ---------- 5. notlar, sorular, duraklar ----------
KEL = re.compile(r"[A-Za-zĀ-žȲȳ]+")
EGIK = re.compile(r"(?<!\*)\*([^*\n]+)\*(?!\*)")


def latince_parcalar(u):
    """Ünite dosyasındaki, cümle ve kelime listesi dışında kalan bütün Latince: (nerede, metin)"""
    for m in EGIK.finditer(u.get("not") or ""):
        yield "not", m[1]
    for m in re.finditer(r"^\s*> (.+?) = ", u.get("not") or "", re.M):
        yield "not", m[1]
    for s in [s for d in u["dersler"] for s in d.get("sorular", [])] + [s for t, _ in METIN for s in (u.get(t) or {}).get("sorular", [])]:
        for a in ("s", "a"):
            for m in EGIK.finditer(s.get(a) or ""):
                yield "soru", m[1]
    for d in u["dersler"]:
        for v in d.get("vurgular", []):
            yield "vurgu", v["k"]
    for w in u.get("kelimeler", []):
        for a in ("not", "iz"):
            for m in KEL.findall(w.get(a) or ""):
                if any(c in "āēīōūȳĀĒĪŌŪ" for c in m):
                    yield "kelime notu", m
    for t in (u[t] for t, _ in METIN if u.get(t)):
        yield "metin adı", t["ad"]
        for a in ("giris", "son"):
            for m in EGIK.finditer(t.get(a) or ""):
                yield "metin", m[1]


def not_denet(S, dizin, elle):
    """Notlardaki her Latince kelime ya bu kursun denetlenmiş biçimlerinden biri ya da sözlükte aynı uzunlukla bulunur."""
    o, n = [], 0

    def sikli(u):
        """Şıkları Latince olan hazır sorular ("hangi kelimede y sesi vardır?"): en az üçü sözlükteyse beşine de bakılır."""
        for s in [s for d in u["dersler"] for s in d.get("sorular", [])]:
            x = [s["d"], *s["y"]]
            if sum(len(k) > 1 and (S.co.bicim_uygun(k) is not None or sade(k) in S.ls) for k in x) >= 3:
                yield from (("şık", k) for k in x)

    for p in sorted((KOK / "icerik/la").glob("[0-9]*.yaml")):
        u = oku(p)
        for yer, m in [*latince_parcalar(u), *sikli(u)]:
            m = m.replace("[", "").replace("]", "").replace("·", " ")
            for parca in re.split(r"[\s,/=]+", m):
                k = parca.strip(".;:!?()“”\"'")
                if not KEL.search(k) or k.startswith("-") or k in elle or len(k) == 1:
                    continue
                n += 1
                if k.endswith("-"):
                    if not any(b.startswith(k.rstrip("-")) for b in dizin):
                        o.append(f"{p.name} · {yer}: “{k}” gövdesi hiçbir biçimde yok")
                    continue
                if k in dizin or k[:1].lower() + k[1:] in dizin:
                    continue
                f = S.co.bicim_uygun(k)
                if f is None:
                    f = next((x for x in (uzunluk_farki(k, y[0], True) for y in S.ls.get(sade(k), [])) if x is not None), None)
                if f is None:
                    o.append(f"{p.name} · {yer}: “{k}” sözlüklerde yok")
                elif f:
                    o.append(f"{p.name} · {yer}: “{k}” uzunluğu tutmuyor")
    kr = oku(KOK / "icerik/la/kurs.yaml")
    for x in [u["durak"] for b in kr["bolumler"] for u in b["uniteler"] if u.get("durak")] + [b["baslangic"] for b in kr["bolumler"]]:
        for k in x.split():
            n += 1
            y = [z for z in (uzunluk_farki(k, z[0], True) for z in S.ls.get(sade(k), [])) if z is not None]
            f = S.co.bicim_uygun(k)
            if k not in elle and f != [] and [] not in y:
                o.append(f"kurs.yaml · durak: “{k}” {'uzunluğu tutmuyor' if f or y else 'sözlüklerde yok'}")
    return o, n


def ornek_denet(S, K, ek, elle):
    """Notlardaki "> Latince = Türkçe" örnekleri de cümle gibi denetlenir. Etiketleri yazılı olmadığı için tutan bir okunuşu olması yeter."""
    kur.W.update(K)
    dz, o, n = collections.defaultdict(set), [], 0
    for w in K.values():
        for a, B in (w["f"] if w["t"] in "fis" else {}).items():
            for k, b in enumerate(B):
                if b:
                    dz[L.duz(b)].add((w["id"], f"{a}.{T.SAHIS[k]}" if w["t"] == "f" else f"{L.HAL[k]}.{a}"))
        for a, b in (w.get("pp") or {}).items():
            dz[L.duz(b)].add((w["id"], f"epp.{a}"))
        if w["t"] not in "fis":
            for x in (w.get("k") or w["l"]).split(", ") if w["t"] == "e" else [w["l"]]:
                dz[x].add((w["id"], ""))
    for p in sorted((KOK / "icerik/la").glob("[0-9]*.yaml")):
        for m in re.finditer(r"^\s*> (.+?) = (.+?)\s*$", oku(p).get("not") or "", re.M):
            la, ke = m[1], list(KEL.finditer(m[1]))
            if len(ke) < 2 or la in elle:                  # "Caesar = kaysar" okunuştur
                continue
            ara = [la[a.end():(b.start() if b else len(la))].strip() for a, b in itertools.zip_longest(ke, ke[1:])]
            ad = [sorted(dz.get(x[0], set()) | dz.get(x[0][0].lower() + x[0][1:], set())) for x in ke]
            if not all(ad):
                o.append(f"{p.name} · örnek {la}: öğretilmeyen kelime")
                continue
            n, en = n + 1, None
            for sec in itertools.islice(itertools.product(*ad), 500):
                par = [[x[0], *y, z] for x, y, z in zip(ke, sec, ara)]
                cl = kur.kurallar(par)[0]
                s = cumle_denet(S, K, {"y": la, "tr": [m[2]], "p": par, **({"c": cl} if any(cl) else {})}, [], ek)[1]
                en = s if en is None or len(s) < len(en) else en
                if not s:
                    break
            o += [f"{p.name} · örnek {la} · {x}" for x in en]
    return o, n


def kopya_denet(U):
    """Familia Romana'nın metninde aynı cümle var mı? (üç ve daha çok kelimeliler)"""
    p = next((x for x in (KAY / "fr.txt", KAY.parent / "fr" / "fr.txt") if x.exists()), None)
    if not p:
        return None
    duz = lambda s: " ".join(KEL.findall(ciplak(s)))
    t = " " + duz(re.sub(r"-\n", "", p.read_text())) + " "
    return [f"{u['no']}. ünite · {c['y']} · Familia Romana'da aynen geçiyor" for u, c in U
            if len(c["p"]) >= 3 and f" {duz(' '.join(x[0] for x in c['p']))} " in t]


# ---------- 6. denetim ----------
class Kaynaklar:
    def __init__(self):
        self.co, self.ls, self.fr, self.an = Collatinus(), lewis(), tsv("familia-romana.tsv"), tsv("anlam.tsv")
        self.ist = (oku(KOK / "denetim/la-elle.yaml") or {}).get("bicim") or {}       # kaynağıyla gerekçeli tek biçimler: mī
        self.say = agaclar()
        self.cz = Cozumleyici()


def kelime_denet(S, w):
    """(dayanak, sorunlar)"""
    d, s, mad = {}, [], w["l"]
    if w["t"] in "fis":
        T_, n = S.co.tablo(w), 0
        if not T_:
            s.append("Collatinus'ta yok")
        for a, B in w["f"].items():
            for i, b in enumerate(B):
                if " " in b:                                                # captus sum: ortaç aşağıda ayrıca karşılaştırılır
                    continue
                e = f"{a}.{T.SAHIS[i]}" if w["t"] == "f" else f"{L.HAL[i]}.{a}"
                var = T_.get(e) or (T_.get(e[:-1] + ("p" if e[-1] == "s" else "s")) if w["s"] == "zamir" else None)
                if not b or not var or f"{w['id']} {e}" in S.ist:
                    continue
                n, b = n + 1, L.duz(b)
                ayni = [x for x in var if ciplak(x) == sade(b)]
                if not ayni:
                    s.append(f"{e} biçimi farklı: bende {b}, Collatinus'ta {var[0]}")
                elif all(uzunluk_farki(b, x) for x in ayni):
                    s.append(f"{e} uzunluğu farklı: bende {b}, Collatinus'ta {ayni[0]}")
        for a, b in (w.get("pp") or {}).items():
            var, b = T_.get(f"epp.{a}") or [], L.duz(b)
            n += bool(var)
            if var and f"{w['id']} epp" not in S.ist and not any(ciplak(x) == sade(b) and not uzunluk_farki(b, x) for x in var):
                s.append(f"epp.{a} ortacı farklı: bende {b}, Collatinus'ta {var[0]}")
        if "epraes" in w["f"] and not any(e.startswith("epraes") for e in T_):            # faciō: facitur değil fit
            s.append("Collatinus edilgen praesensini vermiyor")
        if T_ and not n:
            s.append("Collatinus'la hiçbir biçimi karşılaştırılamadı")
        d["collatinus"] = n
    else:
        m = [y for _, x in S.co.adaylar(sade(mad)) for y in x.grq().split(",") if uzunluk_farki(mad, y) is not None]
        d["collatinus"] = len(m)
        if m and all(uzunluk_farki(mad, y) for y in m):
            s.append(f"uzunluk farklı: bende {mad}, Collatinus'ta {m[0]}")
    # Lewis & Short: uzunluk, cins, çekim, anlam
    A = S.ls.get(sade(mad)) or []
    if not A and w["t"] == "i" and "s" not in w["f"]:
        mad = tekili(mad)
        A = S.ls.get(sade(mad)) or []
    uy = [x for x in A if uzunluk_farki(mad, x[0], True) == []]
    if A and not uy:
        s.append(f"Lewis & Short'ta uzunluk farklı: {A[0][0]}")
    elif not A:
        s.append("Lewis & Short'ta yok")
    else:
        d["lewis"] = uy[0][0]
        if w["t"] == "i" and w["s"] != "zamir":
            c = {x[2][:1] for x in uy if x[2]}
            if c and w["c"] not in c and "c" not in c:
                s.append(f"cinsi farklı: bende {w['c']}, Lewis & Short'ta {c}")
        cek = {x[1] for x in uy if x[1]}
        if w["t"] == "f" and cek and w["s"][0] in "1234" and w["s"][0] not in cek:
            s.append(f"çekimi farklı: bende {w['s']}, Lewis & Short'ta {', '.join(sorted(cek))}")
        if not w.get("oz"):
            an = dict(x.split("=") for x in (S.an.get(w["id"]) or [""])[0].split("; ") if "=" in x)
            tan = [x[3] for x in uy]
            tan += [y[3] for t in tan if "→" in t for h in t.split("→")[1].split() for y in S.ls.get(ciplak(h), [])]
            for a in w["a"]:
                en = an.get(a)
                if not en:
                    s.append(f"anlam.tsv'de “{a}” yok")
                elif en[0] == "§":                                  # uzun maddenin içindeki tanım: hīc, “in this place, here”
                    if not any(en[1:] in re.sub(r"<[^>]+>", "", x[4]) for x in uy):
                        s.append(f"“{a}” ({en}) Lewis & Short'ta yok")
                    else:
                        d["anlam"] = d.get("anlam", 0) + 1
                elif not any(re.search(rf"\b{re.escape(e)}\b", t) for t in tan for e in en.split("|")):
                    s.append(f"“{a}” ({en}) Lewis & Short'un tanımlarında yok")
                else:
                    d["anlam"] = d.get("anlam", 0) + 1
    # Familia Romana
    if w["id"] in S.fr:
        y, yer = S.fr[w["id"]]
        ben = w["k"].split(", ")[1] if w["t"] == "f" else mad
        d["familia"] = yer
        if nfc(y) != nfc(ben):
            s.append(f"Familia Romana'da {y}, bende {ben}")
    if sum(bool(d.get(a)) for a in ("collatinus", "lewis", "familia")) < 2:
        s.append("iki bağımsız kaynak yok")
    return d, s


def cumle_denet(S, K, c, R, elle=()):
    """(dayanak, sorunlar). R: çözümleyicilerin sonuçları"""
    s = uyum(K, c)
    for p in c["p"]:                            # her biçimi Collatinus'un çekim motoru da aynı mı çözümlüyor?
        w = K[p[1]]
        if p[2]:
            T_ = S.co.tablo(w)
            v = T_.get(p[2], []) + (T_.get(p[2][:-1] + ("p" if p[2][-1] == "s" else "s"), []) if w["s"] == "zamir" else [])
            if sade(p[0]) not in [ciplak(x) for x in v] and w["id"] not in elle and f"{w['id']} {p[2]}" not in S.ist:
                s.append(f"Collatinus {p[0]} için {p[2]} demiyor")
    kal = []
    for f, k, ad in kaliplar(K, c):
        ns = sum(x[k] for x in S.say.values()) if k in SERBEST else S.say[sade(K[f]["l"])][k]
        kal.append([K[f]["l"], k, ns, ad, f])
        if ns < 3:
            s.append(f"{K[f]['l']} + {k} çözümlenmiş metinlerde {ns} kez")
    for n, t in enumerate(c["tr"]):
        s += [f"“{t}” · {x}" for x in turkce_denet(K, c, t, not n)]
    oylar = [sum(oy(p[2], r[i]) for r in R) if p[2] else None for i, p in enumerate(c["p"])]
    return {"kal": [x[:3] for x in kal], "oy": oylar, "_kal": kal}, s


def yukle():
    U = [json.loads(p.read_text()) for p in sorted((KOK / "veri/la").glob("la[0-9]*.json"))]
    K = {w["id"]: w for u in U for w in u["kelime"]}
    for w in K.values():
        t = (w.get("tr") or {}).get("s") if w["t"] == "i" else None
        w["tb"] = parantezsiz(t[0] if t and t[0] else w["a"][0])
    return U, K, [(u, c) for u in U for c in [*u["cumle"], *(c for t, _ in METIN if t in u for c in u[t]["cumle"])]]


def main():
    U, K, HEP = yukle()
    p = KOK / "denetim/la-elle.yaml"
    elle = (yaml.safe_load(p.read_text()) if p.exists() else None) or {}
    ek, ec, en = elle.get("kelime") or {}, elle.get("cumle") or {}, elle.get("not") or {}
    print("kaynaklar okunuyor")
    S = Kaynaklar()
    M = Metin(K)
    print(f"  {sum(sum(x.values()) for x in S.say.values())} fiil+tümleç örneği, {sum(len(x) for x in M.t)} kelime antik metin")
    sonuc, sorun, n = {"kelime": {}, "cumle": {}}, [], collections.Counter()
    for w in K.values():
        d, s = kelime_denet(S, w)
        d["metin"] = max(M.say[x] for x in M.bic[w["id"]])
        if d["metin"] < 5:
            s.append(f"antik metinlerde en sık biçimi {d['metin']} kez")
        if s and w["id"] in ek:
            # gerekçe uzunluktan söz etmiyorsa uzunluk farkı örtülmez (Curius böyle Cūrius diye kaçmıştı)
            d["elle"], s = ek[w["id"]], [x for x in s if "uzunluk" in x and "zunlu" not in ek[w["id"]]]
            n["elle"] += 1
        sorun += [f"kelime {w['l']}: {x}" for x in s]
        n["kelime"] += 1
        for a in ("collatinus", "lewis", "familia", "anlam"):
            n[a] += bool(d.get(a))
        n["bicim"] += d.get("collatinus") or 0
        if not s:
            sonuc["kelime"][w["id"]] = {**d, "z": ozet_kelime(w)}
    oyT, ayri = collections.Counter(), []
    for (u, c), R in zip(HEP, S.cz.hepsi([c["p"] for _, c in HEP])):
        d, s = cumle_denet(S, K, c, R, ek)
        kal = d.pop("_kal")
        az = [p[0] for p, o in zip(c["p"], d["oy"]) if o == 0 and R]
        for o in d["oy"]:
            if o is not None and R:
                oyT["bicim"] += 1
                oyT["en az bir"] += o > 0
                oyT["cogunluk"] += o * 2 > len(R)
        if s and c["y"] in ec:
            d["elle"], s = ec[c["y"]], []
            n["elle"] += 1
        sorun += [f"{u['no']}. ünite · {c['y']} · {x}" for x in s]
        n["cumle"] += 1
        n["kalip"] += len(kal)
        n["ceviri"] += len(c["tr"])
        if not s:
            sonuc["cumle"][ozet_cumle(c)] = {**d, "y": c["y"]}
        if AYR:
            yan = [(K[f]["l"], K[ad]["l"], k, M.birlikte(f, ad)) for _, k, _, ad, f in kal if not K[ad].get("oz")]
            print(("✗" if s else "✓"), u["no"], c["y"], " [" + " ".join(f"{a}+{b} {x}" for a, b, _, x in yan) + "]", "tanımadılar: " + ", ".join(az) if az else "")
            ayri += [f"{a} + {b} ({k}): {c['y']}" for a, b, k, x in yan if not x]
    if ayri:
        print("\nantik metinlerde yan yana hiç geçmeyen fiil–tümleç (hata değil, doğallığına bak):")
        for x in ayri:
            print("  ~", x)
    dizin = {b for w in K.values() for b in [*(L.duz(x) for B in (w.get("f") or {}).values() for x in B if x), w["l"], *(w.get("k") or "").split(", ")] if b}
    s, nn = not_denet(S, dizin, en)
    so, no = ornek_denet(S, K, ek, en)
    s += so
    sorun += s
    kurs = json.loads((KOK / "veri/la/kurs.json").read_text())
    sonuc["yazi"] = {a: ozet_yazi(u) for a, b, u in [*((u["id"], f"{u['id'][2:]}-", u) for u in U), ("kurs", "kurs.yaml", kurs)] if not any(x.startswith(b) for x in s)}
    kp = kopya_denet(HEP)
    sorun += kp or []
    print(f"\n{n['kelime']} kelime, {n['bicim']} biçim: {n['collatinus']} Collatinus, {n['lewis']} Lewis & Short, {n['familia']} Familia Romana; anlamı sözlükte bulunan {n['anlam']}")
    print(f"{n['cumle']} cümle, {n['ceviri']} çeviri, {n['kalip']} fiil kalıbı; çözümleyiciler {oyT['bicim']} biçimin {oyT['en az bir']} tanesinde (çoğunluk {oyT['cogunluk']}) aynı sonuca vardı")
    print(f"notlarda, sorularda ve duraklarda {nn} Latince kelime, {no} örnek cümle; " + ("Familia Romana metni yok, kopya denetimi atlandı" if kp is None else f"Familia Romana'yla aynı cümle: {len(kp)}") + f"; elle gerekçeli {n['elle']}")
    if kull := [k for k in ek if k not in K] + [k for k in ec if k not in {c["y"] for _, c in HEP}]:
        print("la-elle.yaml'da artık kullanılmayan:", ", ".join(kull))
    if sorun:
        print(f"\n{len(sorun)} nokta tutmadı:")
        for x in sorun:
            print("  ·", x)
    sonuc["ozet"] = {"kelime": n["kelime"], "bicim": n["bicim"], "cumle": n["cumle"], "ceviri": n["ceviri"], "sorun": len(sorun)}
    (KOK / "denetim/la.json").write_text(json.dumps(sonuc, ensure_ascii=False, indent=0, sort_keys=True))
    return 1 if sorun else 0


# ---------- 7. denetimin denenmesi ----------
def sina():
    """Doğru içeriğe bilerek tek bir hata koyar ve denetimin onu bulup bulmadığına bakar."""
    U, K, HEP = yukle()
    S, r = Kaynaklar(), random.Random(7)
    say, kac = collections.defaultdict(lambda: [0, 0]), []
    ters = str.maketrans("aeiouāēīōū", "āēīōūaeiou")

    def bak(tur, bulundu, ne):
        say[tur][0] += 1
        say[tur][1] += bool(bulundu)
        if not bulundu:
            kac.append(f"{tur}: {ne}")

    # kelimeler (yalın hâlin son ünlüsünü kur.py çekim tablosuyla zaten tutar, o yüzden burada denenmez)
    for w in K.values():
        if w.get("oz") or w["t"] == "i" and w["s"] == "zamir":
            continue
        ix = [i for i, h in enumerate(w["l"].lower()) if h in "aeiouāēīōū"]
        ac = [i for n, i in enumerate(ix) if acik_heceler(w["l"])[n:n + 1] == [True] and (w["t"] not in "fis" or i < len(w["l"]) - 2)]
        if ac:
            j = r.choice(ac)
            y = w["l"][:j] + w["l"][j].translate(ters) + w["l"][j + 1:]
            x = {**copy.deepcopy(w), "l": y}
            if w["t"] in "fis":
                for B in x["f"].values():
                    B[:] = [b[:j] + b[j].translate(ters) + b[j + 1:] if b and L.kisalt(b[:j + 1]) == L.kisalt(w["l"][:j + 1]) else b for b in B]
            S.co.bellek.pop(w["id"], None)
            bak("uzunluk işareti", kelime_denet(S, x)[1], f"{w['l']} → {y}")
            S.co.bellek.pop(w["id"], None)
        es = [z for z in K.values() if z["t"] == w["t"] and z["id"] != w["id"] and not z.get("oz") and not set(z["a"]) & set(w["a"])]
        if es:
            z = r.choice(es)
            S2 = copy.copy(S)
            S2.an = {**S.an, w["id"]: S.an.get(z["id"], [""])}
            bak("yanlış anlam", kelime_denet(S2, {**w, "a": z["a"]})[1], f"{w['l']} = {z['a'][0]}")
        if w["t"] == "i":
            c = {"m": "f", "f": "n", "n": "m"}[w["c"]]
            bak("yanlış cins", kelime_denet(S, {**w, "c": c})[1], f"{w['l']} {c}")
    # cümleler
    dene = []
    for _, c in HEP:
        for i, p in enumerate(c["p"]):
            w = K[p[1]]
            if not p[2] or w.get("oz"):
                continue
            h0 = p[2].split(".")[0]
            if p[2].startswith("epp."):
                e, b = r.choice([(f"epp.{a}", L.duz(b)) for a, b in w["pp"].items() if L.duz(b) != p[0]])
                x = copy.deepcopy(c)
                x["p"][i][0], x["p"][i][2] = b, e
                dene.append(("yanlış ek (Latince)", c, x, f"{c['y']} · {p[0]} yerine {b} ({e})"))
                continue
            baska = [(f"{a}.{T.SAHIS[k]}" if w["t"] == "f" else f"{L.HAL[k]}.{a}", L.duz(b)) for a, B in w["f"].items() for k, b in enumerate(B) if b and " " not in b]
            baska = [(e, b) for e, b in baska if e != p[2] and not e.startswith("voc") and h0 != "voc" and (w["t"] == "f" or e.split(".")[0] != h0 or w["t"] == "s" and b != p[0])]
            if baska:
                e, b = r.choice(baska)
                x = copy.deepcopy(c)
                x["p"][i][0], x["p"][i][2] = b, e
                dene.append(("yanlış ek (Latince)", c, x, f"{c['y']} · {p[0]} yerine {b} ({e})"))
            if w["s"] in ("zamir", "sum"):
                continue
            es = [z for z in K.values() if z["t"] == w["t"] and z["id"] not in (w["id"], "habeo") and not z.get("oz") and z["s"] not in ("zamir", "sum") and not set(z["a"]) & set(w["a"])
                  and (w["t"] == "f" and p[2].split(".")[0] in z["f"] or w["t"] != "f" and p[2].split(".")[1] in z["f"])]
            if es:
                z, (a, b) = r.choice(es), p[2].split(".")
                y = L.duz(z["f"][a][T.SAHIS.index(b)] if w["t"] == "f" else z["f"][b][L.HAL.index(a)])
                x = copy.deepcopy(c)
                x["p"][i][0], x["p"][i][1] = y, z["id"]
                dene.append(("yanlış kelime (Latince)", c, x, f"{c['y']} · {p[0]} yerine {y}"))
            tr0, bek = trk(c["tr"][0]), {trk(z) for z in turkce_bek(K, c, i) or []}
            var = [b for b in bek if re.search(rf"(?<!\w){re.escape(b)}(?!\w)", tr0)]
            if var:
                b = max(var, key=len)
                yan = [b2 for B2 in w["tr"].values() for b2 in B2] if w["t"] == "f" else [T.isim(w["tb"], h, s2) for h in ("nom", "acc", "dat", "gen") for s2 in "sp"]
                yan = [q for q in yan if trk(q) not in bek]
                if yan:
                    x = copy.deepcopy(c)
                    x["tr"] = [re.sub(rf"(?<!\w){re.escape(b)}(?!\w)", r.choice(yan), tr0, count=1)]
                    dene.append(("yanlış ek (Türkçe)", c, x, f"{c['tr'][0]} → {x['tr'][0]}  ({c['y']})"))
        for i, *_ in ilgi(K, c):                      # quī isminin cinsine ya da sayısına uymazsa
            w, (h0, sc) = K[c["p"][i][1]], c["p"][i][2].split(".")
            baska = [(f"{h0}.{a}", L.duz(B[L.HAL.index(h0)])) for a, B in w["f"].items() if L.duz(B[L.HAL.index(h0)]) != c["p"][i][0].lower()]
            e, b = r.choice(baska)
            x = copy.deepcopy(c)
            x["p"][i][0], x["p"][i][2] = b, e
            dene.append(("ilgi zamiri uymuyor", c, x, f"{c['y']} · {c['p'][i][0]} yerine {b} ({e})"))
        for i, h, yk in bag(K, c):                    # sıfat başka ismin önüne kayarsa: "iyi öğretmen çocukları" / "öğretmen iyi çocukları"
            a = next((a for a in turkce_bek(K, c, i) if re.search(rf"(?<!\w){re.escape(a)}(?!\w)", trk(c["tr"][0]))), None)
            if a and not yk:
                y = trk(c["tr"][0]).split()
                n1 = len(a.split())
                j = next(j for j in range(len(y)) if re.sub(r"[^\w ]", "", " ".join(y[j:j + n1])) == a)
                kl = y[:j] + y[j + n1:]
                if j + n1 < len(y) and (yeri := [q for q in range(len(kl)) if abs(q - j) > 1]):
                    q = r.choice(yeri)
                    x = copy.deepcopy(c)
                    x["tr"] = [" ".join(kl[:q] + [a] + kl[q:])]
                    dene.append(("sıfat yanlış yerde (Türkçe)", c, x, f"{c['tr'][0]} → {x['tr'][0]}"))
        n_ = [i for i, p in enumerate(c["p"]) if p[1] in ("non", "semper", "saepe", "hodie", "heri", "cras", "numquam")]
        if n_ and len(c["p"]) > 1 and not c.get("c"):
            x = copy.deepcopy(c)
            del x["p"][n_[0]]
            dene.append(("eksik kelime", c, x, f"{c['y']} · {c['p'][n_[0]][0]} çıkarıldı"))
    temel = {}
    for (tur, c, x, ne), R in zip(dene, S.cz.hepsi([x["p"] for _, _, x, _ in dene])):
        if id(c) not in temel:
            temel[id(c)] = cumle_denet(S, K, c, [])[1]
        if not temel[id(c)]:                     # yalnız temiz cümlelerde ölçülür
            bak(tur, cumle_denet(S, K, x, R)[1], ne)
    print("\nbilerek konan hata      denendi  yakalandı")
    for a, (x, y) in say.items():
        print(f"  {a:24}{x:5}  {y:5}  %{100 * y / x:.1f}")
    print(f"  {'toplam':24}{sum(x for x, _ in say.values()):5}  {sum(y for _, y in say.values()):5}")
    print("\nkaçanlar:")
    for x in kac:
        print("  ·", x)


if __name__ == "__main__":
    sys.exit(sina() if "sina" in sys.argv else main())
