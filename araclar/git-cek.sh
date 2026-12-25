#!/bin/sh
# Otomatik iş akışlarının push öncesi "git pull --rebase"i.
# İki iş aynı anda aynı üretilmiş sayfayı (p/, d/, images/kucuk/ ...) yazınca rebase çakışıp
# iş düşüyordu (12 Aralık 2026: vefat ilanının görseli bu yüzden çizilmedi, eski foto kaldı).
# Çakışma yalnız üretilmiş dosyalardaysa bizim (yeni) hâlimiz alınır; data/ altında çakışma
# varsa (panelden yapılan elle değişiklik) rebase iptal edilir, hiçbir şey ezilmez.
git pull -q --rebase --autostash origin main && exit 0
while [ -d .git/rebase-merge ] || [ -d .git/rebase-apply ]; do
  c=$(git diff --name-only --diff-filter=U)
  if [ -n "$c" ]; then
    if echo "$c" | grep -q '^data/'; then echo "data/ çakışması, iptal: $c"; git rebase --abort; exit 1; fi
    echo "Üretilmiş dosya çakışması, yeni hâli alınıyor: $c"
    echo "$c" | while read -r f; do git checkout --theirs -- "$f" 2>/dev/null && git add -- "$f" || git rm -q -- "$f"; done
  fi
  GIT_EDITOR=true git rebase --continue >/dev/null 2>&1 || { [ -n "$(git diff --name-only --diff-filter=U)" ] || { git rebase --abort; exit 1; }; }
done
exit 0
