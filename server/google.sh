#!/usr/bin/env bash
# Google bilan kirishni yoqish. Ishlatish: bash google.sh 1234-abc.apps.googleusercontent.com
set -euo pipefail
ID="${1:-}"; [[ "$ID" =~ ^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$ ]] || { echo "Client ID noto'g'ri. U ...apps.googleusercontent.com bilan tugaydi"; exit 1; }
cd /opt/globalchess/server
sed -i '/^GOOGLE_CLIENT_ID=/d' .env; echo "GOOGLE_CLIENT_ID=$ID" >> .env
DOMAIN=$(grep '^SITE_ADDRESS=' .env.web | cut -d= -f2 | cut -d: -f1)
bash install.sh "$DOMAIN"
