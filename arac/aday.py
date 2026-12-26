#!/usr/bin/env python3
"""Kelime paketleri için aday listesi: kursta olmayan kelimeler sıklık sırasıyla, sözlükteki çekim örneğine göre gruplu.

  KAYNAK=/home/claude/kaynak python3 arac/aday.py [kaç kelime, varsayılan 1000]

Puan: De bello Gallico'da 10.000 kelimede kaç kez + 0,6 × öteki klasik metinlerde (UD PROIEL, Perseus) kaç kez + Familia Romana'nın dizininde varsa 1,2.
Dizine yalnız “bu kelime orada var mı” diye bakılır (fr.txt depoda değildir, olmasa da çalışır). Sonunda - olan kelime dizinde yok.
"""
import collections
import json
import os
import re
import sys
import unicodedata
from pathlib import Path

KOK = Path(__file__).resolve().parent.parent
KAY = Path(os.environ.get("KAYNAK", "/home/claude/kaynak"))
KAC = int(sys.argv[1]) if len(sys.argv) > 1 else 1000


def sade(s):
    s = "".join(c for c in unicodedata.normalize("NFD", s.lower()) if not unicodedata.combining(c))
    return re.sub("[^a-z]", "", s.replace("v", "u").replace("j", "i"))


bizde = {"a", "ab", "e", "ex", "is", "hic", "qui", "tu", "copia", "castrum", "armum", "quis", "uoster", "greekexpression", "expression", "calendar"}
for p in (KOK / "veri/la").glob("la[0-9]*.json"):
    bizde |= {sade(w["l"]) for w in json.loads(p.read_text())["kelime"] if not w.get("oz")}

bg, oteki, tur = collections.Counter(), collections.Counter(), {}
for p in [*(KAY / "UD_Latin-PROIEL").glob("*.conllu"), *(KAY / "UD_Latin-Perseus").glob("*.conllu")]:
    kaynak = ""
    for s in p.read_text(encoding="utf-8").split("\n"):
        if s.startswith("# source"):
            kaynak = s
        c = s.split("\t")
        if len(c) == 10 and c[0].isdigit() and c[3] not in ("PROPN", "PUNCT", "NUM", "X") and not re.search("Vulg|Testament|Opus agr|Jerome", kaynak):
            k = sade(re.sub(r"#?\d+", "", c[2]))
            (bg if "Gallic" in kaynak else oteki)[k] += 1
            tur.setdefault(k, c[3])
fr = next((x for x in (KAY / "fr.txt", KAY.parent / "fr/fr.txt") if x.exists()), None)
dizin = {sade(x) for x in re.findall(r"[A-Za-z-]{2,}", fr.read_text().rpartition("INDEX VOCABVLORVM")[2])} if fr else set()
model = {}
for s in (KAY / "pyc/pycollatinus/data/lemmes.la").read_text(encoding="utf-8").split("\n"):
    if "=" in s and s[0] != "!":
        x = s.split("|")
        model.setdefault(sade(x[0].split("=")[0]), x[1])

nb, no = sum(bg.values()), sum(oteki.values())
EK = [("$", ""), ("o$", "are"), ("eo$", "ere"), ("o$", "ere"), ("io$", "ire"), ("io$", "ere"), ("or$", "ari"), ("or$", "i"), ("eor$", "eri"), ("ior$", "iri")]
L = []
for k in (set(bg) | set(oteki)) - bizde:
    var = any(re.sub(a, b, k) in dizin for a, b in EK)
    L.append((bg[k] * 1e4 / nb + .6 * oteki[k] * 1e4 / no + 1.2 * var, k + ("" if var else "-"), model.get(k, tur[k].lower())))
L.sort(reverse=True)
G = collections.defaultdict(list)
for _, k, m in L[:KAC]:
    G[m].append(k)
print(f"De bello Gallico'nun tanıdık kısmı (özel ad ve sayı hariç): %{100 * sum(v for k, v in bg.items() if k in bizde) / nb:.0f}")
for m, x in sorted(G.items(), key=lambda t: -len(t[1])):
    print(f"\n{m} ({len(x)}): {' '.join(x)}")
