#!/bin/bash
# "instagram-kayit" dalına gelen tek commit'i denetleyip main'e ekler (.github/workflows/instagram-kayit.yml).
# İzinli: images/instagram/*.jpg, data/instagram.json, data/instagram-performans.json (yalnız ekleme/değişiklik).
# Kullanım: main'in güncel kopyasında  bash araclar/instagram-kayit.sh <commit>
set -euo pipefail
K=$(git rev-parse --verify "$1^{commit}")
red() { echo "::error::Reddedildi: $1"; exit 1; }

[ "$(git rev-list --parents -n1 "$K" | wc -w)" = 2 ] || red "tek ebeveynli commit değil"
git merge-base --is-ancestor "$K^" origin/main || red "commit main'in üzerine kurulmamış"

n=0
while IFS= read -r -d '' ozet && IFS= read -r -d '' yol; do
  n=$((n + 1))
  read -r _ mod _ _ durum <<< "$ozet"
  case "$durum" in A|M) ;; *) red "silme/ad değiştirme: $yol" ;; esac
  [ "$mod" = 100644 ] || red "olağan dosya değil: $yol"
  [[ "$yol" =~ ^images/instagram/[A-Za-z0-9._-]+\.jpg$ || "$yol" = data/instagram.json || "$yol" = data/instagram-performans.json ]] \
    || red "izinli olmayan dosya: $yol"
  case "$yol" in *.jpg)
    [ "$(git cat-file blob "$K:$yol" | head -c 2 | od -An -tx1 | tr -d ' \n')" = ffd8 ] || red "JPEG değil: $yol"
    [ "$(git cat-file -s "$K:$yol")" -le 5000000 ] || red "5 MB'tan büyük: $yol" ;;
  esac
done < <(git diff-tree -r -z --no-renames --no-commit-id "$K")
[ "$n" -gt 0 ] || red "boş commit"

for i in 1 2 3 4; do
  git fetch -q --depth=50 origin main
  git reset -q --hard origin/main
  # -x: mesaja kaynak commit'i yazar; görev, kaydın main'e girdiğini bundan anlar.
  git cherry-pick -x "$K" > /dev/null || { git cherry-pick --abort; red "main ile çakışıyor"; }
  node -e '
    var fs = require("fs"), cp = require("child_process");
    var yeni = JSON.parse(fs.readFileSync("data/instagram.json", "utf8"));
    JSON.parse(fs.readFileSync("data/instagram-performans.json", "utf8"));
    var eski = JSON.parse(cp.execSync("git show origin/main:data/instagram.json", { maxBuffer: 1 << 26 }));
    Object.keys(eski.paylasilan).forEach(function (k) { if (!(yeni.paylasilan || {})[k]) throw new Error("paylaşıldı işareti kaybolmuş: " + k); });
  ' || red "data/instagram.json geçersiz"
  git push -q origin HEAD:main && { echo "main'e eklendi"; exit 0; }
  echo "Push denemesi $i başarısız, tekrar deneniyor"; sleep 4
done
red "push edilemedi"
