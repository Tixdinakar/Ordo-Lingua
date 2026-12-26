#!/usr/bin/env python3
"""Metin madalyonlarının şekilleri: js/ekran/okuma.js › SEKIL'deki işaretleri Noto Emoji'den ayıklayıp yazi/simge.woff2'yi yazar.
   npm pack @fontsource/noto-emoji && tar xzf *.tgz ; pip install fonttools brotli
   python3 arac/simge-yazi.py <package/files/noto-emoji-emoji-500-normal.woff2>"""
import re, sys
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

KOK = Path(__file__).resolve().parent.parent
blok = re.search(r"const SEKIL = \{(.*?)\n\};", (KOK / "js/ekran/okuma.js").read_text(), re.S).group(1)
kod = {ord(c) for d in re.findall(r': "([^"]+)"', blok) for c in d} | {0x1F4DC}
f = TTFont(sys.argv[1])
eksik = [chr(k) for k in kod if k not in f.getBestCmap()]
if eksik: sys.exit("yazı yüzünde yok: " + " ".join(eksik))
o = subset.Options(); o.layout_features = []
s = subset.Subsetter(o); s.populate(unicodes=kod); s.subset(f)
f.flavor = "woff2"; f.save(KOK / "yazi/simge.woff2"); print(len(kod), "şekil")
