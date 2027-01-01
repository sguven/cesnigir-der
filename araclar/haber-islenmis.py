#!/usr/bin/env python3
"""Haber görevinin incelediği haberleri hatırlar: aynı haber ertesi gün tekrar araştırılmasın
(Serhat, 5 Aralık 2026: "boşu boşuna fazladan arama yapmayalım").

Görev, çalışmasının sonunda incelediği adayları (eklediği ve elediği) bir JSON dosyasına yazar:
  [{"link": "...", "baslik": "...", "sonuc": "eklendi" | "elendi", "neden": "tarih yok"}, ...]
ve depo klasöründe şunu çalıştırır:
  python3 araclar/haber-islenmis.py /tmp/kararlar.json

Araç kayıtları "haber-islenmis" dalındaki islenmis.json'a ekler (10 günden eskileri siler) ve dalı gönderir.
main dalına ve sitenin dosyalarına dokunmaz. Haber adayları taraması (araclar/haber-tara.py) bu dosyadaki
haberleri bir daha listeye koymaz.
"""
import json
import subprocess
import sys
from datetime import datetime, timedelta, timezone

DAL = "haber-islenmis"
SAKLA_GUN = 10
TR = timezone(timedelta(hours=3))


def git(*a, girdi=None):
    return subprocess.run(["git", *a], input=girdi, capture_output=True, text=True, check=True).stdout.strip()


def main():
    yeni = json.load(open(sys.argv[1], encoding="utf-8"))
    eski = []
    try:
        git("fetch", "-q", "--depth=1", "origin", DAL)
        eski = json.loads(git("show", "FETCH_HEAD:islenmis.json")).get("kayitlar", [])
    except subprocess.CalledProcessError:
        pass  # dal henüz yok
    simdi = datetime.now(TR)
    sinir = (simdi - timedelta(days=SAKLA_GUN)).isoformat(timespec="minutes")
    kayit = {x["link"]: x for x in eski if x.get("tarih", "") >= sinir}
    for x in yeni:
        if x.get("link"):
            kayit[x["link"]] = {"link": x["link"], "baslik": x.get("baslik", ""), "sonuc": x.get("sonuc", "elendi"),
                                "neden": x.get("neden", ""), "tarih": simdi.isoformat(timespec="minutes")}
    icerik = json.dumps({"aciklama": "Haber görevinin incelediği haberler (araclar/haber-islenmis.py). "
                                     f"{SAKLA_GUN} günden eskiler silinir.",
                         "kayitlar": sorted(kayit.values(), key=lambda x: x["tarih"], reverse=True)},
                        ensure_ascii=False, indent=1) + "\n"
    # main'e ve çalışma klasörüne dokunmadan tek dosyalık bir commit yaz
    blob = git("hash-object", "-w", "--stdin", girdi=icerik)
    agac = git("mktree", girdi=f"100644 blob {blob}\tislenmis.json\n")
    commit = git("-c", "user.name=Haber görevi", "-c", "user.email=noreply@anthropic.com",
                 "commit-tree", agac, "-m", f"İşlenen haberler {simdi:%Y-%m-%d %H:%M}")
    git("push", "-q", "-f", "origin", f"{commit}:refs/heads/{DAL}")
    print(f"{len(yeni)} karar eklendi, toplam {len(kayit)} kayıt -> {DAL} dalı")


if __name__ == "__main__":
    main()
