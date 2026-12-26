"""Türkçe çekim: Latince biçimlerin karşılığını kurar ('cantābāmus' -> 'şarkı söylüyorduk', 'puellam' -> 'kızı').

Bütün diller Türkçeden öğrenildiği için dilden bağımsızdır; Rusça ve İtalyancada da aynısı kullanılır.
"""

INCE, KALIN = "eiöü", "aıouâ"
UNLU = INCE + KALIN
SERT = "fstkçşhp"
SAHIS = ["1s", "2s", "3s", "1p", "2p", "3p"]
ZAMIR = {"1s": "ben", "2s": "sen", "3s": "o", "1p": "biz", "2p": "siz", "3p": "onlar"}
# t'si yumuşayan fiiller. "etmek"le birleşenler tek tek yazılır: seyrediyor, ama öğretiyor, iletiyor, üretiyor (-t eki yumuşamaz)
YUMUSAR_FIIL = {"et", "git", "tat", "güt", "dit", "seyret", "affet", "hisset", "kaybet", "reddet", "zannet", "hallet", "emret", "sabret",
                "keşfet", "bahset", "kastet", "zikret", "küfret", "devret", "terk et", "fethet", "mahvet", "farzet", "hükmet", "kahret", "vadet", "naklet"}
# İki heceli ama son ünsüzü yumuşamayan ya da hece düşen isimler: {kök: ünlüyle başlayan ekten önceki gövde}
GOVDE = {"su": "suy", "cüret": "cüret", "hasım": "hasm", "ücret": "ücret", "fiyat": "fiyat", "gayret": "gayret", "vakit": "vakt", "tablet": "tablet", "saat": "saat", "genç": "genc", "kavim": "kavm", "karın": "karn", "sanat": "sanat", "akıl": "akl", "kâtip": "kâtib", "oğul": "oğl", "şehir": "şehr", "burun": "burn", "ağız": "ağz", "boyun": "boyn", "beyin": "beyn",
         "nehir": "nehr", "zehir": "zehr", "şiir": "şiir", "zafer": "zafer", "millet": "millet", "işaret": "işaret", "ganimet": "ganimet", "hareket": "hareket", "ticaret": "ticaret", "cesaret": "cesaret", "ziyaret": "ziyaret", "eyalet": "eyalet", "alet": "alet", "devlet": "devlet", "hayat": "hayat",
         "cumhuriyet": "cumhuriyet", "adalet": "adalet", "hak": "hakk", "at": "at", "ok": "ok", "et": "et", "ot": "ot",
         "yurt": "yurd", "dert": "derd", "kurt": "kurd", "gök": "göğ", "çok": "çoğ", "renk": "reng"}


# Latince edat -> Türkçede hangi ek: in silvā ormanda, cum fīliā kızıyla, ad oppidum şehre, ex oppidō şehirden
# Bazıları Türkçede ek değil ayrı kelimedir: (hâl, kelime). in + accusativus: ormanın içine (ya da ormana)
EDAT = {"in+abl": [("loc", "")], "in+acc": [("gen", "içine"), ("dat", "")], "cum+abl": [("ile", "")], "ad+acc": [("dat", ""), ("gen", "yanında")],
        "ex+abl": [("den", ""), ("gen", "içinden"), ("den", "dışarı")], "sine+abl": [("siz", "")], "ab+abl": [("den", ""), ("nom", "tarafından"), ("gen", "tarafından")],
        "per+acc": [("gen", "içinden"), ("nom", "boyunca")], "contra+acc": [("dat", "karşı")], "post+acc": [("den", "sonra")], "supra+acc": [("gen", "üstünde")],
        "ante+acc": [("gen", "önünde"), ("den", "önce")], "inter+acc": [("gen", "arasında")], "trans+acc": [("gen", "ötesinde"), ("gen", "ötesine")], "apud+acc": [("gen", "yanında")], "prope+acc": [("gen", "yakınında")], "circum+acc": [("gen", "çevresinde")], "propter+acc": [("nom", "yüzünden")], "sub+abl": [("gen", "altında")], "de+abl": [("nom", "hakkında"), ("den", "")]}


YERLES = {"colloco", "scribo"}        # in + ablativus alır ama Türkçede -e: ovaya yerleştiriyor, tablete yazıyor
SAATI = {"hora"}                      # edatsız ablativus zaman bildirir: prīmā hōrā, ilk saatte


def edat_hal(e, h, edilgen_=False):
    """(yer kodu, ardından gelen kelime): in + acc -> ('gen', 'içine'); edat yoksa ('', ''). Edilgen fiilin yanında ab: tarafından"""
    if e == "ab" and edilgen_:
        return "nom", "tarafından"
    return EDAT.get(f"{e}+{h}", [("", "")])[0]


def yer_bicim(x, yer, soz=""):
    """x: isim() ya da zamir() dizisi, nom gen dat acc abl voc -> cümledeki karşılık: ormana, ormanın içine, sensiz"""
    ile, _, den = x[4].partition(" / ")
    b = {"loc": x[0] + ("t" if x[0][-1] in SERT else "d") + iki(x[0]), "ile": ile, "den": den, "dat": x[2], "gen": x[1].strip("()"), "siz": siz(x[0]), "nom": x[0]}[yer]
    return b + (" " + soz if soz else "")


INCELEN = ("harf", "saat")            # sondaki ünlü kalın ama ek ince gelir: harfler, saati


def son_unlu(s):
    if s.lower().endswith(INCELEN):
        return "e"
    for c in reversed(s.lower()):
        if c in UNLU:
            return c
    return "e"


def iki(s, ince="e", kalin="a"):
    return ince if son_unlu(s) in INCE else kalin


def dort(s):
    return {"a": "ı", "â": "ı", "ı": "ı", "e": "i", "i": "i", "o": "u", "u": "u", "ö": "ü", "ü": "ü"}[son_unlu(s)]


def bol(mastar):
    """'şarkı söylemek' -> ('şarkı ', 'söyle')"""
    on, _, son = mastar.rpartition(" ")
    if not son.endswith(("mek", "mak")):
        raise ValueError(f"mastar değil: {mastar}")
    return (on + " " if on else ""), son[:-3]


def _yor(g, olumsuz):
    if olumsuz:
        return g + "m" + dort(g) + "yor"
    if g in ("de", "ye"):
        return g[0] + "iyor"
    if g[-1] in "ae":
        k = g[:-1]
        return k + dort(k) + "yor" if any(c in UNLU for c in k) else k + "iyor"
    if g[-1] in UNLU:
        return g + "yor"
    if g in YUMUSAR_FIIL:
        g = g[:-1] + "d"
    return g + dort(g) + "yor"


def fiil(mastar, zaman, sahis, olumsuz=False, duz=False):
    if mastar == "sahip olmak" and not duz:
        return sahip(zaman, sahis, olumsuz)
    on, g = bol(mastar)
    i = SAHIS.index(sahis)
    if zaman == "praes":
        b = _yor(g, olumsuz) + ["um", "sun", "", "uz", "sunuz", "lar"][i]
    elif zaman == "impf":
        b = _yor(g, olumsuz)
        b = b + "lardı" if i == 5 else b + "du" + ["m", "n", "", "k", "nuz"][i]
    elif zaman == "fut":
        if olumsuz:
            h = g + "m" + iki(g) + "y"
        elif g in ("de", "ye"):
            h = g[0] + "iy"
        elif g[-1] in UNLU:
            h = g + "y"
        else:
            h = (g[:-1] + "d") if g in YUMUSAR_FIIL else g
        a = iki(h)
        y = {"e": "i", "a": "ı"}[a]
        b = h + a + "c" + a + [f"ğ{y}m", f"ks{y}n", "k", f"ğ{y}z", f"ks{y}n{y}z", f"kl{a}r"][i]
    elif zaman == "perf":
        h = g + ("m" + iki(g) if olumsuz else "")
        u = dort(h)
        b = h + ("t" if h[-1] in SERT else "d") + u + ["m", "n", "", "k", f"n{u}z", "l" + iki(h) + "r"][i]
    elif zaman == "plup":
        h = g + ("m" + iki(g) if olumsuz else "")
        u = dort(h)
        m = h + "m" + u + "ş"
        b = m + "l" + iki(m) + "rd" + dort("a" if iki(m) == "a" else "e") if i == 5 else m + "t" + u + ["m", "n", "", "k", f"n{u}z"][i]
    elif zaman == "futp":
        h = g + ("m" + iki(g) if olumsuz else "")
        b = h + "m" + dort(h) + "ş " + ["olacağım", "olacaksın", "olacak", "olacağız", "olacaksınız", "olacaklar"][i]
    else:
        raise ValueError(zaman)
    return on + b


# sum, esse: şimdiki zamanda Türkçesi yalnız ektir. fuī "bulundum"dur, "oldum" (değişip olmak) değil.
def siz(ad):
    """kılıç -> kılıçsız, sen -> sensiz, su -> susuz"""
    return ad + "s" + dort(ad) + "z"


EDILGEN = {"çağırmak": "çağrılmak", "öğrenmek": "öğrenilmek", "ayırmak": "ayrılmak", "emretmek": "emredilmek", "demek": "denmek", "yemek": "yenmek", "istemek": "istenmek"}


def edilgen(mastar):
    """sevmek -> sevilmek, terk etmek -> terk edilmek, korumak -> korunmak, bulmak -> bulunmak"""
    on, g = bol(mastar)
    if (b := on + g + "m" + iki(g) + "k") in EDILGEN or (g + "m" + iki(g) + "k") in EDILGEN:
        return on + EDILGEN[g + "m" + iki(g) + "k"]
    if g in YUMUSAR_FIIL:
        g = g[:-1] + "d"
    g += "n" if g[-1] in UNLU else dort(g) + ("n" if g[-1] == "l" else "l")
    return on + g + "m" + iki(g) + "k"


def ilgi(mastar, zaman, sahis, ozne, olumsuz=False):
    """İlgi cümlesinin fiili. ozne: zamir özne mi (koşan) değil mi (gördüğüm). Türkçe şimdiki ile geçmişi ayırmaz: koşan, gördüğüm.
    Döner: [ilk karşılık, öbürleri…]"""
    on, g = bol(mastar)
    y = g[:-1] + "d" if g in YUMUSAR_FIIL else {"de": "di", "ye": "yi"}.get(g, g)
    if olumsuz:
        g = y = g + "m" + iki(g)
    gel = y + ("y" if y[-1] in UNLU else "") + iki(y) + "c" + iki(y)
    if ozne:
        if zaman in ("fut", "futp"):
            return [on + gel + "k", on + gel + "k olan"]
        m = [on + y + ("y" if y[-1] in UNLU else "") + iki(y) + "n"]
        return m + ([on + g + "m" + dort(g) + "ş olan"] if zaman in ("perf", "plup") else [])
    k = gel + "ğ" if zaman in ("fut", "futp") else g + ("t" if g[-1] in SERT else "d") + dort(g) + "ğ"
    u = dort(k)
    ek = {"1s": u + "m", "2s": u + "n", "3s": u, "1p": u + "m" + u + "z", "2p": u + "n" + u + "z"}
    return [on + k + ek[sahis]] if sahis != "3p" else [on + k[:-1] + "kl" + iki(k) + "r" + dort(iki(k)), on + k + u]


def olmak(zaman, sahis):
    i = SAHIS.index(sahis)
    if zaman == "praes":
        return ["-im", "-sin", "-dir", "-iz", "-siniz", "-dirler"][i]
    if zaman == "impf":
        return ["idim", "idin", "idi", "idik", "idiniz", "idiler"][i]
    return fiil("olmak" if zaman == "fut" else "bulunmak", zaman, sahis)


def sahip(zaman, sahis, olumsuz=False):
    """habeō: 'sahibim, sahiptim, sahip olacağım'. Cümlede çoğu zaman 'var' diye çevrilir."""
    i = SAHIS.index(sahis)
    if zaman == "praes":
        return "sahip değil" + ["im", "sin", "", "iz", "siniz", "ler"][i] if olumsuz else ["sahibim", "sahipsin", "sahip", "sahibiz", "sahipsiniz", "sahipler"][i]
    if zaman == "impf":
        return ("sahip değildi" if olumsuz else "sahipti") + ["m", "n", "", "k", "niz", "ler"][i]
    return fiil("sahip olmak", zaman, sahis, olumsuz, True)


# şahıs zamirleri: nom gen dat acc, ile, -den
ZAMIRLER = {
    # genetivus ayraç içinde: meī sahiplik bildirmez, “benim atım” için meus denir
    "ego": ["ben", "(benim)", "bana", "beni", "benimle", "benden"], "tū": ["sen", "(senin)", "sana", "seni", "seninle", "senden"],
    "nōs": ["biz", "(bizim)", "bize", "bizi", "bizimle", "bizden"], "vōs": ["siz", "(sizin)", "size", "sizi", "sizinle", "sizden"],
    "sē": [None, "(kendinin)", "kendine", "kendini", "kendiyle", "kendinden"],
}


# tek başına duran işaret zamiri: nom gen dat acc, ile, -den; loc: in eā, siz: sine eō
ISARET = {"is": {"s": ["o", "onun", "ona", "onu", "onunla", "ondan"], "p": ["onlar", "onların", "onlara", "onları", "onlarla", "onlardan"]},
          "hic": {"s": ["bu", "bunun", "buna", "bunu", "bununla", "bundan"], "p": ["bunlar", "bunların", "bunlara", "bunları", "bunlarla", "bunlardan"]},
          "quī": {"s": ["ki o", "ki onun", "ki ona", "ki onu", "ki onunla", "ki ondan"], "p": ["ki onlar", "ki onların", "ki onlara", "ki onları", "ki onlarla", "ki onlardan"]},
          "ille": {"s": ["şu", "şunun", "şuna", "şunu", "şununla", "şundan"], "p": ["şunlar", "şunların", "şunlara", "şunları", "şunlarla", "şunlardan"]}}


def isaret(l, h, sayi, yer="", soz=""):
    """yer: edattan gelen hâl (loc | ile | dat | den | siz | gen | nom), soz: ardından gelen kelime (ona karşı)"""
    if soz:
        return isaret(l, h, sayi, ("gen" if sayi == "s" else "nom") if soz == "tarafından" else yer) + " " + soz
    z = ISARET[l][sayi]
    if yer == "loc":
        return z[2][:-1] + "da" if sayi == "s" else z[0] + "da"
    if yer == "siz":
        return z[2][:-1] + "suz" if sayi == "s" else z[0] + "sız"
    return z[{"nom": 0, "gen": 1, "dat": 2, "acc": 3, "ile": 4, "abl": 4, "den": 5}[yer or h]]


def zamir(l):
    z = ZAMIRLER[l]
    return [*z[:4], f"{z[4]} / {z[5]}"]


def isim(ad, hal, sayi="s", govde=None):
    """hal: nom gen dat acc abl voc. Latince ablativus 'kızla / kızdan' diye çift gösterilir."""
    if ad.split()[-1] != ad:                       # 'demir mızrak' gibi: yalnız son kelime çekilir
        on, _, son = ad.rpartition(" ")
        return on + " " + isim(son, hal, sayi, govde).replace(" / ", f" / {on} ")
    if ad == "gözyaşı":                              # bileşik kelime: sonundaki ı zaten iyelik eki, çoğulu araya girer
        k = "gözyaşları" if sayi == "p" else ad
        return {"nom": k, "voc": "ey " + k, "acc": k + "nı", "gen": k + "nın", "dat": k + "na", "abl": f"{k}yla / {k}ndan"}[hal]
    k = ad + "l" + iki(ad) + "r" if sayi == "p" else ad
    if sayi == "p" or k[-1] in UNLU and k not in GOVDE:
        g = k
    elif govde or k.lower() in GOVDE:
        g = govde or GOVDE[k.lower()]
    elif k[-1] in "pçtk" and sum(c in UNLU for c in k) > 1:
        g = k[:-1] + {"p": "b", "ç": "c", "t": "d", "k": "ğ"}[k[-1]]
    else:
        g = k
    unlu = g[-1] in UNLU
    d, a = dort(k), iki(k)
    if hal == "nom":
        return k
    if hal == "voc":
        return "ey " + k
    if hal == "acc":
        return g + ("y" if unlu else "") + d
    if hal == "gen":
        return g + ("n" if unlu else "") + d + "n"
    if hal == "dat":
        return g + ("y" if unlu else "") + a
    if hal == "abl":
        ile = k + ("y" if k[-1] in UNLU else "") + "l" + a
        return ile + " / " + k + ("t" if k[-1] in SERT else "d") + a + "n"
    raise ValueError(hal)


def _sina():
    F = lambda m, z: [fiil(m, z, s) for s in SAHIS]
    assert F("şarkı söylemek", "praes") == ["şarkı söylüyorum", "şarkı söylüyorsun", "şarkı söylüyor", "şarkı söylüyoruz", "şarkı söylüyorsunuz", "şarkı söylüyorlar"]
    assert F("dans etmek", "praes")[3] == "dans ediyoruz" and F("dans etmek", "perf")[0] == "dans ettim" and F("dans etmek", "fut")[0] == "dans edeceğim"
    assert F("çağırmak", "impf") == ["çağırıyordum", "çağırıyordun", "çağırıyordu", "çağırıyorduk", "çağırıyordunuz", "çağırıyorlardı"]
    assert F("övmek", "fut") == ["öveceğim", "öveceksin", "övecek", "öveceğiz", "öveceksiniz", "övecekler"]
    assert F("sormak", "perf") == ["sordum", "sordun", "sordu", "sorduk", "sordunuz", "sordular"]
    assert F("yaralamak", "praes")[2] == "yaralıyor" and F("yaralamak", "fut")[5] == "yaralayacaklar" and F("yaralamak", "perf")[4] == "yaraladınız"
    assert F("uçmak", "perf")[2] == "uçtu" and F("uçmak", "plup") == ["uçmuştum", "uçmuştun", "uçmuştu", "uçmuştuk", "uçmuştunuz", "uçmuşlardı"]
    assert F("söylemek", "plup")[5] == "söylemişlerdi" and F("savaşmak", "futp")[3] == "savaşmış olacağız"
    assert fiil("söylemek", "praes", "1s", True) == "söylemiyorum" and fiil("sormak", "praes", "3s", True) == "sormuyor"
    assert fiil("savaşmak", "fut", "1p", True) == "savaşmayacağız" and fiil("övmek", "perf", "3p", True) == "övmediler"
    assert fiil("demek", "praes", "3s") == "diyor" and fiil("yemek", "fut", "3s") == "yiyecek"
    assert fiil("okumak", "praes", "1s") == "okuyorum" and fiil("beklemek", "praes", "1s") == "bekliyorum" and fiil("yürümek", "perf", "3s") == "yürüdü"
    assert F("seyretmek", "praes")[2] == "seyrediyor" and F("seyretmek", "fut")[0] == "seyredeceğim" and F("seyretmek", "perf")[0] == "seyrettim"
    assert F("öğretmek", "praes")[2] == "öğretiyor" and F("öğretmek", "fut")[0] == "öğreteceğim"
    assert F("sahip olmak", "praes") == ["sahibim", "sahipsin", "sahip", "sahibiz", "sahipsiniz", "sahipler"] and F("sahip olmak", "impf")[3] == "sahiptik"
    assert F("sahip olmak", "fut")[0] == "sahip olacağım" and F("sahip olmak", "perf")[2] == "sahip oldu" and fiil("sahip olmak", "praes", "1p", True) == "sahip değiliz"
    assert [olmak(z, "1p") for z in ("praes", "impf", "fut", "perf", "plup", "futp")] == ["-iz", "idik", "olacağız", "bulunduk", "bulunmuştuk", "bulunmuş olacağız"]
    assert F("gülmek", "perf")[2] == "güldü" and F("susmak", "impf")[0] == "susuyordum" and F("korkmak", "perf")[2] == "korktu" and F("cevap vermek", "fut")[0] == "cevap vereceğim"
    assert [edilgen(x) for x in ("sevmek", "övmek", "çağırmak", "terk etmek", "korumak", "beklemek", "bulmak", "görmek", "söylemek", "ele geçirmek", "seyretmek", "özgür bırakmak", "okumak", "yazmak", "almak", "cezalandırmak")] == \
        ["sevilmek", "övülmek", "çağrılmak", "terk edilmek", "korunmak", "beklenmek", "bulunmak", "görülmek", "söylenmek", "ele geçirilmek", "seyredilmek", "özgür bırakılmak", "okunmak", "yazılmak", "alınmak", "cezalandırılmak"]
    I = lambda a, s="s": [isim(a, h, s) for h in ("nom", "gen", "dat", "acc", "abl")]
    assert I("kız") == ["kız", "kızın", "kıza", "kızı", "kızla / kızdan"]
    assert I("kraliçe") == ["kraliçe", "kraliçenin", "kraliçeye", "kraliçeyi", "kraliçeyle / kraliçeden"]
    assert I("mızrak") == ["mızrak", "mızrağın", "mızrağa", "mızrağı", "mızrakla / mızraktan"]
    assert I("ok") == ["ok", "okun", "oka", "oku", "okla / oktan"] and I("mektup")[3] == "mektubu"
    assert I("su") == ["su", "suyun", "suya", "suyu", "suyla / sudan"]
    assert I("şehir") == ["şehir", "şehrin", "şehre", "şehri", "şehirle / şehirden"] and I("şehir", "p")[3] == "şehirleri"
    assert I("oğul")[:4] == ["oğul", "oğlun", "oğla", "oğlu"] and I("oğul", "p")[2] == "oğullara" and I("kılıç")[3] == "kılıcı" and I("at")[1] == "atın" and I("bıçak")[2] == "bıçağa"
    assert I("orman", "p") == ["ormanlar", "ormanların", "ormanlara", "ormanları", "ormanlarla / ormanlardan"]
    S = lambda a, e, h, s="s": [yer_bicim([isim(a, x, s) for x in ("nom", "gen", "dat", "acc", "abl", "voc")], *y) for y in EDAT[f"{e}+{h}"]]
    G = lambda m, z="praes", s="3s", o=True, n=False: ilgi(m, z, s, o, n)[0]
    assert [G(m) for m in ("koşmak", "şarkı söylemek", "terk etmek", "demek", "okumak", "gitmek", "ders vermek", "öğretmek", "olmak", "yemek")] == ["koşan", "şarkı söyleyen", "terk eden", "diyen", "okuyan", "giden", "ders veren", "öğreten", "olan", "yiyen"]
    assert G("gelmek", "fut") == "gelecek" and G("uyumak", n=True) == "uyumayan" and G("gülmek", n=True) == "gülmeyen" and ilgi("gelmek", "perf", "3s", True)[1] == "gelmiş olan"
    D = lambda m, z="praes", n=False: [ilgi(m, z, s, False, n)[0] for s in SAHIS]
    assert D("görmek") == ["gördüğüm", "gördüğün", "gördüğü", "gördüğümüz", "gördüğünüz", "gördükleri"] and D("terk etmek", "perf")[0] == "terk ettiğim" and D("korkmak")[5] == "korktukları"
    assert D("okumak", "fut") == ["okuyacağım", "okuyacağın", "okuyacağı", "okuyacağımız", "okuyacağınız", "okuyacakları"] and D("sevmek", n=True)[0] == "sevmediğim" and D("söylemek")[2] == "söylediği" and D("satın almak")[3] == "satın aldığımız"
    assert I("sağ el", "p")[4] == "sağ ellerle / sağ ellerden" and I("kâtip")[3] == "kâtibi"
    assert S("orman", "in", "acc") == ["ormanın içine", "ormana"] and S("orman", "in", "abl") == ["ormanda"] and S("savaş", "post", "acc") == ["savaştan sonra"] and S("kılıç", "sine", "abl") == ["kılıçsız"]
    assert isaret("is", "abl", "s", "loc") == "onda" and isaret("is", "abl", "s", "siz") == "onsuz" and isaret("hic", "abl", "p", "siz") == "bunlarsız" and isaret("ille", "abl", "s", "loc") == "şunda"
    assert isaret("is", "acc", "s", *edat_hal("contra", "acc")) == "ona karşı" and isaret("is", "abl", "p", "den") == "onlardan" and isaret("is", "gen", "p") == "onların"


if __name__ == "__main__":
    _sina()
    print("turkce.py: ekler doğru")
