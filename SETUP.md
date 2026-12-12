# Sozlash qo'llanmasi (Supabase, bepul)

Sayt GitHub Pages'da turadi, hisoblar, o'yinlar va reyting esa bepul Supabase serverida saqlanadi. Hammasi telefondan ham bajariladi.

## 1. Loyiha oching
1. https://supabase.com ga kiring (**Sign in with GitHub** eng oson).
2. **New project** ni bosing. Nom: `shaxmat`. Database password: o'ylab toping va saqlab qo'ying. Region: sizga yaqin (masalan Frankfurt). **Create** ni bosing va 1-2 daqiqa kuting.

## 2. Email tasdiqlashni o'chiring
Sayt foydalanuvchi nomi va parol bilan ishlaydi (email so'ramaydi), shuning uchun:
**Authentication → Sign In / Providers → Email → "Confirm email"** ni **o'chiring** va Save bosing.

## 3. Bazani yarating
**SQL Editor → New query** ga `supabase/schema.sql` faylining hammasini nusxalab qo'ying va **Run** ni bosing. "Success" chiqishi kerak. Fayl xavfsiz, uni qayta ishga tushirsa ham bo'ladi.

## 4. Saytni serverga ulang
**Project Settings → API** (yoki yuqoridagi **Connect** tugmasi) sahifasidan ikki qiymatni oling:
- **Project URL** (`https://xxxx.supabase.co`)
- **anon public** (yoki **Publishable**) kalit

Bu ikkisi ommaviy qiymat, saytning ichida ochiq turadi, xavfsizlikni SQL qoidalari ta'minlaydi. Ularni `config.js` fayliga yozing. **Hech qachon `service_role` kalitini yoki database parolini hech kimga yubormang va saytga qo'ymang.**

## 5. Birinchi bo'lib o'zingiz ro'yxatdan o'ting
Saytda **Abdulaziz** nomi bilan hisob oching. Birinchi bo'lib shu nom bilan kirgan odam avtomatik **admin** bo'ladi, shuning uchun saytni boshqalarga ko'rsatishdan oldin buni qiling. Admin paneli yuqoridagi menyuda "Admin" bo'lib chiqadi.

Keyinroq boshqa odamni admin qilish uchun Admin panelidagi "Admin qilish" tugmasidan foydalaning.

## Eslatmalar
- Parolni tiklash yo'q (foydalanuvchilar email kiritmaydi). Parolni unutgan odam yangi hisob ochadi, admin eskisini panelda bloklashi mumkin.
- Bepul Supabase loyihasi 1 hafta hech kim kirmasa "pauza"ga tushadi, Dashboard'dan bir tugma bilan qayta yoqiladi.
- O'yin natijalari (mat, durang) ikkala o'yinchining brauzeri tomonidan tekshiriladi. Shubhali o'yinlar avtomatik "shikoyat"ga tushadi, admin "Bekor qilish" tugmasi bilan reytingni qaytaradi.
- Maslahatchi (dvigatel tavsiyalari) faqat admin uchun, faqat mashq, do'stona va tugagan o'yinlarni ko'rishda ishlaydi. Reytingli o'yinlarda hamma uchun o'chiq.

## O'z VPS'ingizga o'rnatish (Supabase'siz)

Ubuntu VPS'da (Docker bo'lmasa o'zi o'rnatadi) bitta buyruq:

```
git clone https://github.com/Abdulaziz0196/shaxmat.git /opt/globalchess 2>/dev/null; sudo bash /opt/globalchess/server/install.sh chess.sizningdomen.uz
```

Skript baza (PostgreSQL), API (PostgREST), kirish serveri va HTTPS (Caddy)ni Docker'da ishga tushiradi, maxfiy kalitlarni o'zi yaratadi. 80-portda nginx bo'lsa unga tegmaydi, 443 band bo'lsa sayt 8443-portda ochiladi. Barcha kutubxona va shriftlar saytning o'zida, chet el CDN'lariga murojaat yo'q. Yangilash uchun shu buyruqni qayta ishga tushiring.
