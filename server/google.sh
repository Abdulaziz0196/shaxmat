#!/usr/bin/env bash
# Google bilan kirishni yoqish. Ishlatish: bash google.sh 1234-abc.apps.googleusercontent.com
set -euo pipefail
ID="${1:-}"
cd /opt/globalchess/server
if [ "$ID" = off ]; then sed -i '/^GOOGLE_CLIENT_ID=/d' .env; bash install.sh "$(grep '^SITE_ADDRESS=' .env.web | cut -d= -f2 | cut -d: -f1)"; echo "Google tugmasi o'chirildi"; exit 0; fi
case "$ID" in 123456789-*) echo "Bu namuna kod. Google Cloud'dan olingan haqiqiy Client ID ni yozing"; exit 1;; esac
[[ "$ID" =~ ^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$ ]] || { echo "Client ID noto'g'ri. U ...apps.googleusercontent.com bilan tugaydi"; exit 1; }
sed -i '/^GOOGLE_CLIENT_ID=/d' .env; echo "GOOGLE_CLIENT_ID=$ID" >> .env
DOMAIN=$(grep '^SITE_ADDRESS=' .env.web | cut -d= -f2 | cut -d: -f1)
bash install.sh "$DOMAIN"
