#!/usr/bin/env python3
"""Belirsiz biçimlerin etiketini bulur: "Puellae cantant." -> "Puellae cantant. {puellae=nom.p}"

  python3 arac/etiket.py            bulduklarını yaz
  python3 arac/etiket.py -y         dosyalara da işle

Derleyicinin "belirsiz" dediği her cümlede bütün okunuşları dener; dilbilgisi kuralları ve Türkçe çeviriyle (dogrula.py) uyuşan
tek okunuş kalırsa onu yazar. Birden çok kalırsa ya da hiç kalmazsa bildirir: ya etiketi elle yaz ya cümle hatalıdır.
"""
import itertools
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import dogrula as D          # noqa: E402
import kur                   # noqa: E402

asil, YAZ, KAL = kur.cumle, {}, []


def dene(yer, s, dizin, bilinen):
    """(cümle, hatalar): hata listesi eski hâline döner"""
    n = len(kur.HATA)
    c = asil(yer, s, dizin, bilinen)
    h = [x[len(yer) + 2:] for x in kur.HATA[n:]]
    del kur.HATA[n:]
    return c, h


def sorunlar(c):
    for w in kur.W.values():
        if "tb" not in w:
            t = (w.get("tr") or {}).get("s") if w["t"] == "i" else None
            w["tb"] = D.parantezsiz(t[0] if t and t[0] else w["a"][0])
    return D.uyum(kur.W, c) + [x for n, t in enumerate(c["tr"]) for x in D.turkce_denet(kur.W, c, t, not n)]


def cumle(yer, s, dizin, bilinen):
    c, h = dene(yer, s, dizin, bilinen)
    if c or not h or not all("belirsiz" in x for x in h):
        return asil(yer, s, dizin, bilinen)
    aday = [(m[1].lower(), sorted({x.split(" ", 1)[1] for x in m[2].split(", ")})) for m in (re.match(r"“(.+?)” belirsiz \((.*?)\)", x) for x in h)]
    aday = [*dict(aday).items()]
    m = re.match(r"^(.*?)\s*\{(.*)\}$", s)
    on, eski = (m[1], m[2] + "; ") if m else (s, "")
    ol, en = [], None
    for sec in itertools.islice(itertools.product(*(e for _, e in aday)), 4000):
        t = on + " {" + eski + "; ".join(f"{b}={e}" for (b, _), e in zip(aday, sec)) + "}"
        c, h = dene(yer, t, dizin, bilinen)
        if not c:
            continue
        so = sorunlar(c)
        if not so:
            ol.append((t, c))
        elif en is None or len(so) < len(en[1]):
            en = (t, so)
    if len(ol) > 1:                                    # aynı yazılan nominativus/vocativus gibi önemsiz fark: çevirisi en çok tutan
        KAL.append(f"{yer}: birden çok okunuş: " + " | ".join(t[len(on):] for t, _ in ol[:4]) + f"  ·  {on}")
    elif not ol:
        KAL.append(f"{yer}: uyan okunuş yok: {on}" + (f"\n        en yakını {en[0][len(on):]}: {'; '.join(en[1][:3])}" if en else ""))
    if not ol:
        return None
    if len(ol) == 1:
        YAZ[s] = ol[0][0]
    return ol[0][1]


if __name__ == "__main__":
    kur.cumle = cumle
    kur.kurs("la")
    for h in kur.HATA:
        print("hata ·", h)
    for x in KAL:
        print("elle ·", x)
    print(f"{len(YAZ)} cümlenin etiketi bulundu")
    if "-y" in sys.argv:
        for p in sorted((kur.ICERIK / "la").glob("[0-9]*.yaml")):
            t = y = p.read_text()
            for a, b in YAZ.items():
                y = y.replace(f'"{a}"', f'"{b}"')
            if y != t:
                p.write_text(y)
