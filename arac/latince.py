"""Latince çekim üreteci.

Sözlük biçiminden (cantō, cantāre, cantāvī, cantātum / puella, puellae) bütün biçimleri üretir.
Biçimler parçalı döner: 'cantā|bā|mus' = gövde | zaman eki | şahıs eki. Uygulama çizgileri siler,
açıklamada ekleri ayrı göstermek için kullanır. Uzun ünlüler (ā ē ī ō ū) her yerde yazılır.

Kapsam: fiilde dört çekim ve -iō'lu üçüncü çekim, haber kipi etken ve edilgen (edilgende yalnız
praesens, imperfectum, futurum), mastar, emir, sum. İsimde beş çekim, sıfatta üç tip.
Kip (subiunctivus), sıfat-fiil ve edilgen perfectum Perek'in II. bölümü gelince eklenir.
"""

KISA = str.maketrans("āēīōūȳĀĒĪŌŪȲ", "aeiouyAEIOUY")


def kisalt(s):
    return s.translate(KISA)


def duz(s):
    return s.replace("|", "")


ZAMAN = {
    "praes": "praesens (şimdiki zaman)",
    "impf": "imperfectum (sürerlik geçmişi)",
    "fut": "futurum (gelecek zaman)",
    "perf": "perfectum (bitmiş geçmiş)",
    "plup": "plusquamperfectum (daha önceki geçmiş)",
    "futp": "futurum perfectum (gelecekte bitmişlik)",
}
HAL = ["nom", "gen", "dat", "acc", "abl", "voc"]


def fiil_sinifi(l, inf):
    if inf.endswith("āre"):
        return "1"
    if inf.endswith("ēre"):
        return "2"
    if inf.endswith("īre"):
        return "4"
    if inf.endswith("ere"):
        return "3i" if l.endswith("iō") else "3"
    raise ValueError(f"fiil sınıfı anlaşılmadı: {l}, {inf}")


def fiil(l, inf, perf=None, sup=None):
    """Düzenli fiil. Döner: {sinif, praes:[6], impf:[6], ... , epraes:[6] (edilgen) ..., inf, emir:[2]}"""
    s = fiil_sinifi(l, inf)
    f = {"sinif": s}
    if s in "12":
        g = inf[:-2]                       # cantā, docē
        k = kisalt(g[-1])
        kg = g[:-1] + k                    # canta, doce
        f["praes"] = [(g[:-1] if s == "1" else kg) + "|ō", g + "|s", kg + "|t", g + "|mus", g + "|tis", kg + "|nt"]
        f["impf"] = [g + "|" + e for e in ("ba|m", "bā|s", "ba|t", "bā|mus", "bā|tis", "ba|nt")]
        f["fut"] = [g + "|" + e for e in ("b|ō", "bi|s", "bi|t", "bi|mus", "bi|tis", "bu|nt")]
        f["epraes"] = [(g[:-1] if s == "1" else kg) + "|or", g + "|ris", g + "|tur", g + "|mur", g + "|minī", kg + "|ntur"]
        f["eimpf"] = [g + "|" + e for e in ("ba|r", "bā|ris", "bā|tur", "bā|mur", "bā|minī", "ba|ntur")]
        f["efut"] = [g + "|" + e for e in ("b|or", "be|ris", "bi|tur", "bi|mur", "bi|minī", "bu|ntur")]
        f["emir"] = [g, g + "|te"]
        f["einf"] = g + "|rī"
        f["inf"] = g + "|re"
    else:
        g = inf[:-3]                       # reg, cap, aud
        if s == "4":
            u, k = g + "ī", g + "i"        # audī, audi
            f["praes"] = [k + "|ō", u + "|s", k + "|t", u + "|mus", u + "|tis", k + "|unt"]
            f["epraes"] = [k + "|or", u + "|ris", u + "|tur", u + "|mur", u + "|minī", k + "|untur"]
            f["emir"], f["inf"], f["einf"] = [u, u + "|te"], u + "|re", u + "|rī"
        else:
            k = g + "i" if s == "3i" else g
            f["praes"] = [k + "|ō", g + "|is", g + "|it", g + "|imus", g + "|itis", k + "|unt"]
            f["epraes"] = [k + "|or", g + "|eris", g + "|itur", g + "|imur", g + "|iminī", k + "|untur"]
            f["emir"], f["inf"], f["einf"] = [g + "e", g + "|ite"], g + "|ere", g + "|ī"
        f["impf"] = [k + "ē|" + e for e in ("ba|m", "bā|s", "ba|t", "bā|mus", "bā|tis", "ba|nt")]
        f["fut"] = [k + "|" + e for e in ("a|m", "ē|s", "e|t", "ē|mus", "ē|tis", "e|nt")]
        f["eimpf"] = [k + "ē|" + e for e in ("ba|r", "bā|ris", "bā|tur", "bā|mur", "bā|minī", "ba|ntur")]
        f["efut"] = [k + "|" + e for e in ("a|r", "ē|ris", "ē|tur", "ē|mur", "ē|minī", "e|ntur")]
    if perf:
        f.update(_perfectum(perf))
    return f


def _perfectum(perf):
    p = perf[:-1]
    return {
        "perf": [p + "|" + e for e in ("ī", "istī", "it", "imus", "istis", "ērunt")],
        "plup": [p + "|" + e for e in ("era|m", "erā|s", "era|t", "erā|mus", "erā|tis", "era|nt")],
        "futp": [p + "|" + e for e in ("er|ō", "eri|s", "eri|t", "eri|mus", "eri|tis", "eri|nt")],
        "p.inf": p + "|isse",
    }


def ortac(sup):
    """captum -> captus est'in ilk parçası, yalın hâlleri: {sm: capt|us, pm: capt|ī, sf, pf, sn, pn}"""
    g = sup[:-2]
    return {"sm": g + "|us", "pm": g + "|ī", "sf": g + "|a", "pf": g + "|ae", "sn": g + "|um", "pn": g + "|a"}


def edilgen_bitmis(sup):
    """captus sum, captus eram, captus erō (erkek için; dişisi capta, nötrü captum)"""
    o, s = ortac(sup), sum_()
    return {ad: [duz(o["sm" if i < 3 else "pm"]) + " " + duz(b) for i, b in enumerate(s[z])] for ad, z in (("eperf", "praes"), ("eplup", "impf"), ("efutp", "fut"))}


def sum_():
    f = {
        "sinif": "sum",
        "praes": ["sum", "es", "est", "sumus", "estis", "sunt"],
        "impf": ["era|m", "erā|s", "era|t", "erā|mus", "erā|tis", "era|nt"],
        "fut": ["er|ō", "eri|s", "eri|t", "eri|mus", "eri|tis", "eru|nt"],
        "inf": "esse",
        "emir": ["es", "este"],
    }
    f.update(_perfectum("fuī"))
    return f


# Şahıs zamirleri: nom gen dat acc abl. Yalnız bir sayısı olur; sē'nin yalın hâli yoktur, tekili çoğulu birdir.
ZAMIR = {
    "ego": ("s", ["ego", "meī", "mihi", "mē", "mē"]),
    "tū": ("s", ["tū", "tuī", "tibi", "tē", "tē"]),
    "nōs": ("p", ["nōs", "nostrum", "nōbīs", "nōs", "nōbīs"]),
    "vōs": ("p", ["vōs", "vestrum", "vōbīs", "vōs", "vōbīs"]),
    "sē": ("s", [None, "suī", "sibi", "sē", "sē"]),
}


def zamir(l):
    sayi, b = ZAMIR[l]
    return {"sinif": "zamir", sayi: b}


# işaret zamirleri: cinse göre çekilir, sıfat gibi de durur (is vir), tek başına da (eum videō). nom gen dat acc abl
ISARET = {
    "is": {"sm": ["is", "eius", "eī", "eum", "eō"], "pm": ["eī", "eōrum", "eīs", "eōs", "eīs"],
           "sf": ["ea", "eius", "eī", "eam", "eā"], "pf": ["eae", "eārum", "eīs", "eās", "eīs"],
           "sn": ["id", "eius", "eī", "id", "eō"], "pn": ["ea", "eōrum", "eīs", "ea", "eīs"]},
    "hic": {"sm": ["hic", "huius", "huic", "hunc", "hōc"], "pm": ["hī", "hōrum", "hīs", "hōs", "hīs"],
            "sf": ["haec", "huius", "huic", "hanc", "hāc"], "pf": ["hae", "hārum", "hīs", "hās", "hīs"],
            "sn": ["hoc", "huius", "huic", "hoc", "hōc"], "pn": ["haec", "hōrum", "hīs", "haec", "hīs"]},
    "ille": {"sm": ["ille", "illīus", "illī", "illum", "illō"], "pm": ["illī", "illōrum", "illīs", "illōs", "illīs"],
             "sf": ["illa", "illīus", "illī", "illam", "illā"], "pf": ["illae", "illārum", "illīs", "illās", "illīs"],
             "sn": ["illud", "illīus", "illī", "illud", "illō"], "pn": ["illa", "illōrum", "illīs", "illa", "illīs"]},
    "quī": {"sm": ["quī", "cuius", "cui", "quem", "quō"], "pm": ["quī", "quōrum", "quibus", "quōs", "quibus"],
            "sf": ["quae", "cuius", "cui", "quam", "quā"], "pf": ["quae", "quārum", "quibus", "quās", "quibus"],
            "sn": ["quod", "cuius", "cui", "quod", "quō"], "pn": ["quae", "quōrum", "quibus", "quae", "quibus"]},
}


def isaret(l):
    return {k: [*v, ""] for k, v in ISARET[l].items()}


def isim(nom, gen, cins, i_govde=False, cogul=True):
    """Döner: {sinif, s:[nom gen dat acc abl voc], p:[...]}"""
    f = {}
    if gen.endswith(("ārum", "ōrum")):       # yalnız çoğulu olanlar: arma, armōrum · Formiae, Formiārum
        g = gen[:-4]
        f = isim(g + ("um" if cins == "n" else "us" if gen.endswith("ōrum") else "a"), g + ("ī" if gen.endswith("ōrum") else "ae"), cins)
        f.pop("s")
        return f
    if gen.endswith("ae"):
        g, f["sinif"] = gen[:-2], "1"
        yal, ses = (g + "|ās", g + "|ā") if nom.endswith("ās") else (g + "|a", g + "|a")      # Midās, Midae: Yunan adı
        f["s"] = [yal, g + "|ae", g + "|ae", g + "|am", g + "|ā", ses]
        f["p"] = [g + "|ae", g + "|ārum", g + "|īs", g + "|ās", g + "|īs", g + "|ae"]
    elif gen.endswith(("ēī", "eī")) and nom.endswith("ēs"):
        g, f["sinif"] = gen[:-2], "5"
        ge = gen[-2:]
        f["s"] = [g + "|ēs", g + "|" + ge, g + "|" + ge, g + "|em", g + "|ē", g + "|ēs"]
        f["p"] = [g + "|ēs", g + "|ērum", g + "|ēbus", g + "|ēs", g + "|ēbus", g + "|ēs"]
    elif gen.endswith("ī"):
        g, f["sinif"] = gen[:-1], "2"
        if cins == "n":
            f["s"] = [g + "|um", g + "|ī", g + "|ō", g + "|um", g + "|ō", g + "|um"]
            f["p"] = [g + "|a", g + "|ōrum", g + "|īs", g + "|a", g + "|īs", g + "|a"]
        else:
            us = nom.endswith("us")
            yal = g + "|us" if us else nom
            ses = (g[:-1] + "|ī" if nom.endswith("ius") else g + "|e") if us else nom
            f["s"] = [yal, g + "|ī", g + "|ō", g + "|um", g + "|ō", ses]
            f["p"] = [g + "|ī", g + "|ōrum", g + "|īs", g + "|ōs", g + "|īs", g + "|ī"]
    elif gen.endswith("ūs"):
        g, f["sinif"] = gen[:-2], "4"
        if cins == "n":
            f["s"] = [g + "|ū", g + "|ūs", g + "|ū", g + "|ū", g + "|ū", g + "|ū"]
            f["p"] = [g + "|ua", g + "|uum", g + "|ibus", g + "|ua", g + "|ibus", g + "|ua"]
        else:
            f["s"] = [g + "|us", g + "|ūs", g + "|uī", g + "|um", g + "|ū", g + "|us"]
            f["p"] = [g + "|ūs", g + "|uum", g + "|ibus", g + "|ūs", g + "|ibus", g + "|ūs"]
        if nom == "domus":                  # ikinci çekimle karışık: Allen & Greenough § 93 (domōrum geç ya da şiirde)
            f["s"][4], f["p"][3] = "dom|ō", "dom|ōs"
    elif gen.endswith("is"):
        g, f["sinif"] = gen[:-2], "3"
        um = "ium" if i_govde else "um"
        if cins == "n":
            ab, a = ("ī", "ia") if i_govde else ("e", "a")
            f["s"] = [nom, g + "|is", g + "|ī", nom, g + "|" + ab, nom]
            f["p"] = [g + "|" + a, g + "|" + um, g + "|ibus", g + "|" + a, g + "|ibus", g + "|" + a]
        else:
            f["s"] = [nom, g + "|is", g + "|ī", g + "|em", g + "|e", nom]
            f["p"] = [g + "|ēs", g + "|" + um, g + "|ibus", g + "|ēs", g + "|ibus", g + "|ēs"]
    else:
        raise ValueError(f"isim çekimi anlaşılmadı: {nom}, {gen}")
    if not cogul:
        f.pop("p")
    return f


def sifat(m, f_, n=None):
    """bonus, bona, bonum / pulcher, pulchra, pulchrum / fortis, forte / fēlīx, fēlīcis (gen)."""
    er3 = n and n.endswith("e")             # celer, celeris, celere: yalnız eril yalın hâli ayrı
    if n and not er3:                       # 1. ve 2. çekim
        g = f_[:-1]
        er = isim(m, g + "ī", "m")
        if m.endswith("ius"):
            er["s"][5] = g + "|e"           # sıfatta seslenme -ie
        if m == "meus":
            er["s"][5] = "mī"                # mī amīce (Allen & Greenough § 110.a, not)
        di, no = isim(g + "a", g + "ae", "f"), isim(n, g + "ī", "n")
        if m in ("tuus", "vester", "suus"):  # “senin”e seslenilmez; sözlükler de vermez
            for x in (er, di, no):
                x["s"][5] = x["p"][5] = ""
        return {"sinif": "12", "m": er, "f": di, "n": no}
    if er3:
        g, nm, nn = f_[:-2], m, n
    elif f_.endswith("e"):                  # fortis, forte
        g = f_[:-1]
        nm, nn = m, f_
    else:                                   # fēlīx, fēlīcis
        g = f_[:-2]
        nm = nn = m
    e = {"s": [nm if nm == nn else g + "|is", g + "|is", g + "|ī", g + "|em", g + "|ī", nm if nm == nn else g + "|is"],
         "p": [g + "|ēs", g + "|ium", g + "|ibus", g + "|ēs", g + "|ibus", g + "|ēs"]}
    n_ = {"s": [nn, g + "|is", g + "|ī", nn, g + "|ī", nn],
          "p": [g + "|ia", g + "|ium", g + "|ibus", g + "|ia", g + "|ibus", g + "|ia"]}
    if er3:
        er = {"s": [nm, *e["s"][1:5], nm], "p": e["p"]}
        di = {"s": [g + "|is", g + "|is", *e["s"][2:5], g + "|is"], "p": e["p"]}
        return {"sinif": "3", "m": er, "f": di, "n": n_}
    return {"sinif": "3", "m": e, "f": e, "n": n_}


def sifat_duz(f):
    """sifat() çıktısı isim gibi tek kat: {sm: [6 hâl], pm, sf, pf, sn, pn}"""
    return {sy + c: f[c][sy] for c in "mfn" for sy in "sp"}


def dizin(tur, f):
    """biçim (uzunluklu, çizgisiz) -> [etiket]: 'praes.3s', 'acc.p', sıfatta 'acc.sf' (sayı ve cins)"""
    d = {}

    def ekle(b, e):
        d.setdefault(duz(b), []).append(e)

    if tur == "f":
        for z, L in f.items():
            if z in ("sinif",):
                continue
            if z == "emir":
                ekle(L[0], "emir.2s")
                ekle(L[1], "emir.2p")
            elif isinstance(L, list):
                for i, b in enumerate(L):
                    ekle(b, f"{z}.{i % 3 + 1}{'s' if i < 3 else 'p'}")
            else:
                ekle(L, z)
    elif tur == "i":
        for sy in "sp":
            for h, b in zip(HAL, f.get(sy, [])):
                if b:
                    ekle(b, f"{h}.{sy}")
    elif tur == "s":
        for sc, L in f.items():
            for h, b in zip(HAL, L):
                if b:
                    ekle(b, f"{h}.{sc}")
    return d


def _sina():
    amo = fiil("amō", "amāre", "amāvī", "amātum")
    D = lambda L: " ".join(duz(x) for x in L)
    bek = {
        "praes": "amō amās amat amāmus amātis amant", "impf": "amābam amābās amābat amābāmus amābātis amābant",
        "fut": "amābō amābis amābit amābimus amābitis amābunt", "perf": "amāvī amāvistī amāvit amāvimus amāvistis amāvērunt",
        "plup": "amāveram amāverās amāverat amāverāmus amāverātis amāverant",
        "futp": "amāverō amāveris amāverit amāverimus amāveritis amāverint",
        "epraes": "amor amāris amātur amāmur amāminī amantur", "eimpf": "amābar amābāris amābātur amābāmur amābāminī amābantur",
        "efut": "amābor amāberis amābitur amābimur amābiminī amābuntur",
    }
    for k, v in bek.items():
        assert D(amo[k]) == v, (k, D(amo[k]))
    m = fiil("moneō", "monēre", "monuī", "monitum")
    assert D(m["praes"]) == "moneō monēs monet monēmus monētis monent" and D(m["fut"]) == "monēbō monēbis monēbit monēbimus monēbitis monēbunt"
    r = fiil("regō", "regere", "rēxī", "rēctum")
    assert D(r["praes"]) == "regō regis regit regimus regitis regunt" and D(r["impf"]) == "regēbam regēbās regēbat regēbāmus regēbātis regēbant"
    assert D(r["fut"]) == "regam regēs reget regēmus regētis regent" and D(r["epraes"]) == "regor regeris regitur regimur regiminī reguntur"
    c = fiil("capiō", "capere", "cēpī", "captum")
    assert D(c["praes"]) == "capiō capis capit capimus capitis capiunt" and D(c["fut"]) == "capiam capiēs capiet capiēmus capiētis capient"
    a = fiil("audiō", "audīre", "audīvī", "audītum")
    assert D(a["praes"]) == "audiō audīs audit audīmus audītis audiunt" and D(a["impf"]) == "audiēbam audiēbās audiēbat audiēbāmus audiēbātis audiēbant"
    assert D(a["epraes"]) == "audior audīris audītur audīmur audīminī audiuntur"
    s = sum_()
    assert D(s["fut"]) == "erō eris erit erimus eritis erunt" and D(s["perf"]) == "fuī fuistī fuit fuimus fuistis fuērunt"
    p = isim("puella", "puellae", "f")
    assert D(p["s"]) == "puella puellae puellae puellam puellā puella" and D(p["p"]) == "puellae puellārum puellīs puellās puellīs puellae"
    d = isim("dominus", "dominī", "m")
    assert D(d["s"]) == "dominus dominī dominō dominum dominō domine" and D(d["p"]) == "dominī dominōrum dominīs dominōs dominīs dominī"
    assert D(isim("puer", "puerī", "m")["s"]) == "puer puerī puerō puerum puerō puer"
    assert D(isim("liber", "librī", "m")["p"]) == "librī librōrum librīs librōs librīs librī"
    assert duz(isim("fīlius", "fīliī", "m")["s"][5]) == "fīlī"
    assert D(isim("dōnum", "dōnī", "n")["p"]) == "dōna dōnōrum dōnīs dōna dōnīs dōna"
    assert D(isim("rēx", "rēgis", "m")["s"]) == "rēx rēgis rēgī rēgem rēge rēx"
    assert D(isim("mare", "maris", "n", True)["p"]) == "maria marium maribus maria maribus maria"
    assert D(isim("manus", "manūs", "f")["p"]) == "manūs manuum manibus manūs manibus manūs"
    assert D(isim("diēs", "diēī", "m")["s"]) == "diēs diēī diēī diem diē diēs"
    assert D(sifat("fortis", "forte")["m"]["s"]) == "fortis fortis fortī fortem fortī fortis"
    assert D(sifat("celer", "celeris", "celere")["m"]["s"]) == "celer celeris celerī celerem celerī celer" and D(sifat("celer", "celeris", "celere")["f"]["s"]) == "celeris celeris celerī celerem celerī celeris"
    assert D(sifat("ingēns", "ingentis")["n"]["s"]) == "ingēns ingentis ingentī ingēns ingentī ingēns" and D(sifat("omnis", "omne")["n"]["p"]) == "omnia omnium omnibus omnia omnibus omnia"
    assert D(sifat("pulcher", "pulchra", "pulchrum")["f"]["s"]) == "pulchra pulchrae pulchrae pulchram pulchrā pulchra"
    assert duz(sifat("meus", "mea", "meum")["m"]["s"][5]) == "mī" and D(sifat("miser", "misera", "miserum")["m"]["p"]) == "miserī miserōrum miserīs miserōs miserīs miserī"
    assert dizin("s", sifat_duz(sifat("bonus", "bona", "bonum")))["bonam"] == ["acc.sf"]
    assert dizin("i", p)["puellae"] == ["gen.s", "dat.s", "nom.p", "voc.p"]
    ar = isim("arma", "armōrum", "n")
    assert "s" not in ar and D(ar["p"]) == "arma armōrum armīs arma armīs arma" and D(isim("Fundī", "Fundōrum", "m")["p"]) == "Fundī Fundōrum Fundīs Fundōs Fundīs Fundī"
    assert dizin("i", zamir("ego"))["mē"] == ["acc.s", "abl.s"] and None not in dizin("i", zamir("sē"))


if __name__ == "__main__":
    _sina()
    print("latince.py: çekim tabloları doğru")
