"""Uygulama simgeleri arac/logo.png'den (Buğra'nın seçtiği resim, 25 Ara 2026). python3 arac/simge.py, sonra kur.py damga. (pip: pillow)
Büyük simgelerde resmin tamamı; 64 pikselde yazı okunmadığı için yalnız sağdaki "sus" işareti."""
from pathlib import Path

from PIL import Image, ImageDraw

KOK = Path(__file__).resolve().parent.parent
R = Image.open(KOK / "arac/logo.png").convert("RGB")
SUS = (366, 322, 666, 666)


def ciz(ad, boy, kaynak, oran, yuv):
    n, im = boy * 4, Image.new("RGBA", (boy * 4,) * 2, "white")
    k = n * oran / max(kaynak.size)
    r = kaynak.resize([round(x * k) for x in kaynak.size], Image.LANCZOS)
    im.paste(r, ((n - r.width) // 2, (n - r.height) // 2))
    if yuv:
        m = Image.new("L", (n, n), 0)
        ImageDraw.Draw(m).rounded_rectangle((0, 0, n - 1, n - 1), n * yuv, fill=255)
        im.putalpha(m)
    im.resize((boy, boy), Image.LANCZOS).save(KOK / "simge" / ad)


ciz("64.png", 64, R.crop(SUS), .96, .22)
ciz("192.png", 192, R, .9, .22)
ciz("512.png", 512, R, .9, .22)
ciz("maske-512.png", 512, R, .68, 0)          # Android simgeyi yuvarlak keser: köşeler güvenli alanda kalsın
