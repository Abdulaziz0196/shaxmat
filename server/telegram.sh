#!/usr/bin/env bash
# Telegram bildirishnomalarini yoqish. Ishlatish: bash server/telegram.sh   (token so'raladi)
# O'chirish: bash server/telegram.sh off
set -euo pipefail
cd /opt/globalchess/server
DOMAIN=$(grep '^SITE_ADDRESS=' .env.web | cut -d= -f2 | cut -d: -f1)
if [ "${1:-}" = off ]; then sed -i '/^TELEGRAM_BOT_TOKEN=/d' .env; bash install.sh "$DOMAIN"; echo "Telegram bot o'chirildi"; exit 0; fi
read -rsp "BotFather bergan tokenni qo'ying va Enter bosing: " TOKEN; echo
TOKEN=$(echo "$TOKEN" | tr -d '[:space:]')
[[ "$TOKEN" =~ ^[0-9]{6,12}:[A-Za-z0-9_-]{30,}$ ]] || { echo "Token noto'g'ri ko'rinadi. U 123456789:AA... ko'rinishida bo'ladi"; exit 1; }
if command -v curl >/dev/null; then
  R=$(curl -s --max-time 15 "https://api.telegram.org/bot$TOKEN/getMe" || true)
  echo "$R" | grep -q '"ok":true' || { echo "Telegram tokenni qabul qilmadi: $R"; exit 1; }
  echo "Bot topildi: @$(echo "$R" | sed -E 's/.*"username":"([^"]+)".*/\1/')"
fi
sed -i '/^TELEGRAM_BOT_TOKEN=/d' .env; echo "TELEGRAM_BOT_TOKEN=$TOKEN" >> .env; chmod 600 .env
bash install.sh "$DOMAIN"
echo "Tayyor! Saytda Sozlamalar → Telegram bo'limidan hisobingizni ulang."
