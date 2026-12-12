#!/usr/bin/env bash
# Global Chess'ni VPS'ga o'rnatish.
# Ishlatish:  sudo bash install.sh chess.gegonet.uz
# Qayta ishga tushirsa yangilaydi (ma'lumotlar saqlanib qoladi).
set -euo pipefail
DOMAIN="${1:-}"
[ -n "$DOMAIN" ] || { echo "Domenni yozing: sudo bash install.sh chess.misol.uz"; exit 1; }
[ "$(id -u)" = 0 ] || { echo "sudo bilan ishga tushiring"; exit 1; }
DIR=/opt/globalchess
REPO=https://github.com/Abdulaziz0196/shaxmat.git
say(){ printf '\n\033[1;33m== %s\033[0m\n' "$*"; }

say "1/6 Kerakli dasturlar"
command -v git >/dev/null || { apt-get update -y && apt-get install -y git; }
command -v openssl >/dev/null || apt-get install -y openssl
command -v curl >/dev/null || apt-get install -y curl
if ! command -v docker >/dev/null; then curl -fsSL https://get.docker.com | sh; fi
docker compose version >/dev/null 2>&1 || apt-get install -y docker-compose-plugin

say "2/6 Kodni yuklab olish"
if [ -d "$DIR/.git" ]; then git -C "$DIR" pull --ff-only; else git clone --depth 1 "$REPO" "$DIR"; fi
cd "$DIR/server"

say "3/6 Maxfiy kalitlar"
b64url(){ openssl base64 -A | tr '+/' '-_' | tr -d '='; }
if [ ! -f .env ]; then
  JWT_SECRET=$(openssl rand -hex 32)
  cat > .env <<ENV
POSTGRES_PASSWORD=$(openssl rand -hex 24)
AUTHENTICATOR_PASSWORD=$(openssl rand -hex 24)
JWT_SECRET=$JWT_SECRET
ENV
  chmod 600 .env
fi
. ./.env
# ovozli chat (TURN) uchun maxfiy kalit va bo'sh port
grep -q '^TURN_SECRET=' .env || echo "TURN_SECRET=$(openssl rand -hex 24)" >> .env
. ./.env
TURN_PORT=3478; if ss -lnu 2>/dev/null | grep -q ':3478 ' || ss -lnt 2>/dev/null | grep -q ':3478 '; then docker ps --format '{{.Names}}' | grep -q 'turn' || TURN_PORT=3479; fi
HDR=$(printf '{"alg":"HS256","typ":"JWT"}' | b64url)
PAY=$(printf '{"role":"anon","iss":"globalchess","iat":1765500000,"exp":4102444800}' | b64url)
SIG=$(printf '%s.%s' "$HDR" "$PAY" | openssl dgst -sha256 -hmac "$JWT_SECRET" -binary | b64url)
mkdir -p config
GCID="${GOOGLE_CLIENT_ID:-}"
printf 'window.SHX_CONFIG={url:location.origin,anonKey:"%s.%s.%s",googleClientId:"%s"};\n' "$HDR" "$PAY" "$SIG" "$GCID" > config/config.js

say "4/6 Portlar"
ours(){ docker ps --filter name=server-web-1 --format '{{.Ports}}' 2>/dev/null | grep -q ":$1->"; }
listening(){ ss -ltnH "sport = :$1" 2>/dev/null | grep -q . && ! ours "$1"; }
HTTPS_PORT=443
if listening 443; then
  HTTPS_PORT=""
  for p in 8443 2053 2083 2087 2096 9443 10443 18443; do listening $p || { HTTPS_PORT=$p; break; }; done
  [ -n "$HTTPS_PORT" ] || { echo "Bo'sh port topilmadi"; exit 1; }
fi
if listening 80; then HTTP_BIND=127.0.0.1:8088; NGINX_PROXY=1; else HTTP_BIND=80; NGINX_PROXY=0; fi
if [ $HTTPS_PORT = 443 ]; then SITE="$DOMAIN"; URL="https://$DOMAIN"; else SITE="$DOMAIN:$HTTPS_PORT"; URL="https://$DOMAIN:$HTTPS_PORT"; echo "443-port band (masalan VPN), sayt $HTTPS_PORT-portda ochiladi."; fi
printf 'SITE_ADDRESS=%s\nHTTP_BIND=%s\nHTTPS_BIND=%s\nHTTPS_PORT=%s\nTURN_PORT=%s\n' "$SITE" "$HTTP_BIND" "$HTTPS_PORT" "$HTTPS_PORT" "$TURN_PORT" > .env.web
cat .env .env.web > .env.all
ROUTER=0; [ -f /etc/nginx/stream.d/globalchess.conf ] && ROUTER=1 && URL="https://$DOMAIN"
if [ $NGINX_PROXY = 1 ] && [ $ROUTER = 0 ]; then
  if command -v nginx >/dev/null && [ -d /etc/nginx/conf.d ]; then
    cat > /etc/nginx/conf.d/globalchess.conf <<NG
# Global Chess: sertifikat olish va https ga yo'naltirish uchun
server {
    listen 80;
    server_name $DOMAIN;
    location / {
        proxy_pass http://127.0.0.1:8088;
        proxy_set_header Host \$host;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    }
}
NG
    nginx -t && systemctl reload nginx
  else
    echo "!! 80-portni boshqa dastur egallagan, sertifikat olish uchun $DOMAIN ni 127.0.0.1:8088 ga yo'naltiring."
  fi
fi
if command -v ufw >/dev/null && ufw status | grep -q "Status: active"; then ufw allow $HTTPS_PORT/tcp; ufw allow 80/tcp; ufw allow $TURN_PORT; ufw allow 49160:49200/udp; fi

say "5/6 Ishga tushirish"
docker compose --env-file .env.all up -d
docker compose --env-file .env.all restart auth web
for i in $(seq 1 30); do docker compose --env-file .env.all exec -T db pg_isready -U postgres >/dev/null 2>&1 && break; sleep 2; done
echo "Ma'lumotlar bazasi yangilanmoqda..."
docker compose --env-file .env.all exec -T db psql -v ON_ERROR_STOP=1 -U postgres -d chess -q -f /schema/schema.sql 2>&1 | grep -v NOTICE || true
for i in $(seq 1 60); do
  docker compose --env-file .env.all exec -T auth wget -qO- http://127.0.0.1:9999/health >/dev/null 2>&1 && break; sleep 3
done

say "6/6 Tekshirish"
sleep 5
curl -fsS -o /dev/null --max-time 20 "$URL/auth/v1/health" && echo "HTTPS ishlayapti" || echo "!! HTTPS hali tayyor emas. 1-2 daqiqa kuting. Ochilmasa: DNS (A yozuv) shu VPS IP siga qaraganini va hosting firewall da $HTTPS_PORT-port ochiqligini tekshiring."
say "Tayyor: $URL"
echo "Birinchi bo'lib 'Abdulaziz' nomi bilan ro'yxatdan o'ting, admin bo'lasiz."
echo "Zaxira nusxa: docker compose -f $DIR/server/docker-compose.yml exec -T db pg_dump -U postgres chess > chess-\$(date +%F).sql"
