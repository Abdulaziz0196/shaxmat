#!/usr/bin/env bash
# chess.gegonet.uz ni portsiz (443) ochish. 443-portda Marzban (xray REALITY) turgan serverlar uchun.
# nginx 443 da SNI bo'yicha taqsimlaydi: sayt domeni -> Caddy (127.0.0.1:HTTPS_PORT), qolgan hammasi -> xray (127.0.0.1:443).
# VPN mijozlari sozlamasi o'zgarmaydi (port 443, SNI o'sha). Biror tekshiruv o'tmasa hammasi avtomatik orqaga qaytariladi.
# Ishlatish (SSH uzilsa ham davom etadi):
#   setsid nohup bash port443.sh chess.gegonet.uz > /root/port443.log 2>&1 &
set -uo pipefail
DOMAIN="${1:-}"; [ -n "$DOMAIN" ] || { echo "Domenni yozing: bash port443.sh chess.misol.uz"; exit 1; }
[ "$(id -u)" = 0 ] || { echo "sudo bilan ishga tushiring"; exit 1; }
say(){ printf '\n\033[1;33m== %s\033[0m\n' "$*"; }
XCFG=/var/lib/marzban/xray_config.json
MZ=/opt/marzban
SITE_PORT=$(grep -s '^HTTPS_PORT=' /opt/globalchess/server/.env.web | cut -d= -f2)
[ -n "$SITE_PORT" ] && [ "$SITE_PORT" != 443 ] || { echo "Avval install.sh ni ishga tushiring"; exit 1; }
PUBIP=$(ip -4 route get 1.1.1.1 | awk '{for(i=1;i<=NF;i++) if($i=="src") print $(i+1)}')
[ -n "$PUBIP" ] || { echo "Server IP topilmadi"; exit 1; }
[ -f "$XCFG" ] || { echo "$XCFG topilmadi"; exit 1; }
if grep -q '^\s*stream\s*{' /etc/nginx/nginx.conf && ! grep -q 'globalchess-stream' /etc/nginx/nginx.conf; then
  echo "!! nginx.conf da boshqa stream bloki bor, avtomatik o'zgartirmayman. Skrinshot yuboring:"; grep -n -A5 'stream' /etc/nginx/nginx.conf; exit 1
fi

say "1/5 Zaxira nusxa"
TS=$(date +%s); BK=/root/globalchess-backup-$TS; mkdir -p $BK
cp -a $XCFG $BK/ && cp -a /etc/nginx/nginx.conf $BK/ && cp -a /etc/nginx/conf.d/globalchess.conf $BK/ 2>/dev/null; echo "Zaxira: $BK"

restart_mz(){ if command -v marzban >/dev/null; then marzban restart -n >/dev/null 2>&1 || (cd $MZ && docker compose restart); else (cd $MZ && docker compose restart); fi; }
rollback(){
  say "!! Xato, hammasi avvalgi holatga qaytarilmoqda"
  rm -f /etc/nginx/stream.d/globalchess.conf
  cp -a $BK/nginx.conf /etc/nginx/nginx.conf; [ -f $BK/globalchess.conf ] && cp -a $BK/globalchess.conf /etc/nginx/conf.d/
  systemctl reload nginx || systemctl restart nginx
  python3 - "$XCFG" <<'PY'
import json,sys
p=sys.argv[1]; c=json.load(open(p))
for i in c.get('inbounds',[]):
    if i.get('port') in (443,'443') and i.get('listen')=='127.0.0.1': i.pop('listen')
json.dump(c,open(p,'w'),indent=2)
PY
  restart_mz
  sleep 8; ss -ltnp | grep ':443 '; echo "VPN avvalgidek ishlayapti. Shu ekranning skrinshotini yuboring."; exit 1
}

say "2/5 nginx stream moduli"
ls /usr/lib/nginx/modules/ngx_stream_module.so >/dev/null 2>&1 || { apt-get update -y >/dev/null; apt-get install -y libnginx-mod-stream; }
mkdir -p /etc/nginx/stream.d
cat > /etc/nginx/stream.d/globalchess.conf <<NG
map \$ssl_preread_server_name \$gc_backend {
    $DOMAIN        gc_site;
    default        gc_xray;
}
upstream gc_site { server 127.0.0.1:$SITE_PORT; }
upstream gc_xray { server 127.0.0.1:443; }
server {
    listen $PUBIP:443;
    listen [::]:443 ipv6only=on;
    ssl_preread on;
    proxy_pass \$gc_backend;
    proxy_connect_timeout 10s;
}
NG
grep -q 'globalchess-stream' /etc/nginx/nginx.conf || printf '\n# globalchess-stream\nstream { include /etc/nginx/stream.d/*.conf; }\n' >> /etc/nginx/nginx.conf
# 80-port: sertifikat yangilash Caddy'ga, qolgani https://domen ga
cat > /etc/nginx/conf.d/globalchess.conf <<NG
server {
    listen 80;
    server_name $DOMAIN;
    location /.well-known/acme-challenge/ { proxy_pass http://127.0.0.1:8088; proxy_set_header Host \$host; }
    location / { return 301 https://$DOMAIN\$request_uri; }
}
NG
nginx -t || rollback

say "3/5 VPN (xray) ni ichki manzilga o'tkazish, port 443 o'zgarmaydi"
python3 - "$XCFG" <<'PY' || rollback
import json,sys
p=sys.argv[1]; c=json.load(open(p)); n=0
for i in c.get('inbounds',[]):
    if i.get('port') in (443,'443') and i.get('listen') in (None,'','0.0.0.0','::','127.0.0.1'):
        i['listen']='127.0.0.1'; n+=1
if n!=1: sys.exit("443-portli inbound topilmadi")
json.dump(c,open(p,'w'),indent=2)
print("o'zgartirildi:",n)
PY
restart_mz
for i in $(seq 1 30); do ss -ltn | grep -q '127.0.0.1:443 ' && ! ss -ltn | grep -qE '(\*|0\.0\.0\.0|\[::\]):443 ' && break; sleep 2; done
ss -ltn | grep -q '127.0.0.1:443 ' || rollback

say "4/5 nginx ni 443 da ishga tushirish"
systemctl reload nginx; sleep 2
ss -ltnp | grep -q "$PUBIP:443 .*nginx" || { systemctl restart nginx; sleep 2; }
ss -ltnp | grep -q "$PUBIP:443 .*nginx" || rollback

say "5/5 Tekshirish"
ok=1
curl -s -o /dev/null --max-time 15 --resolve www.microsoft.com:443:$PUBIP https://www.microsoft.com/ && echo "VPN yo'li: OK" || { echo "VPN yo'li: XATO"; ok=0; }
curl -fsS -o /dev/null --max-time 15 --resolve $DOMAIN:443:$PUBIP https://$DOMAIN/auth/v1/health && echo "Sayt: OK" || { echo "Sayt: XATO"; ok=0; }
[ $ok = 1 ] || rollback
say "Tayyor: https://$DOMAIN"
echo "VPN avvalgidek 443-portda ishlayapti. Orqaga qaytarish kerak bo'lsa zaxira: $BK"
