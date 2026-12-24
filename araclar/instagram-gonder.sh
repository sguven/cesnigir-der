#!/bin/bash
# Instagram görevi kullanır: görselleri/işareti "instagram-kayit" dalına gönderir ve main'e girmesini bekler
# (main'e ekleyen: .github/workflows/instagram-kayit.yml). Değişiklik yoksa sessizce biter.
# Kullanım: bash araclar/instagram-gonder.sh "<commit mesajı>"
# Başarısızsa PUSH_HATASI yazar ve 1 ile çıkar; o zaman kayıt main'de DEĞİLDİR.
cd "$(dirname "$0")/.." || exit 1
git add -A -- images/instagram data/instagram.json data/instagram-performans.json || { echo PUSH_HATASI; exit 1; }
git diff --cached --quiet && exit 0
git -c user.name=Claude -c user.email=noreply@anthropic.com commit -qm "$1" || { echo PUSH_HATASI; exit 1; }
K=$(git rev-parse HEAD)
git push -q -f origin HEAD:refs/heads/instagram-kayit || { echo PUSH_HATASI; exit 1; }
for i in $(seq 1 "${BEKLE:-30}"); do
  sleep 8
  git fetch -q --depth=50 origin main || continue
  if git log -50 --format=%B origin/main | grep -q "cherry picked from commit $K"; then
    git checkout -q -B main origin/main; echo "KAYIT_TAMAM"; exit 0
  fi
done
echo PUSH_HATASI; exit 1
