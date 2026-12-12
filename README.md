# Shaxmat: Claude bilan va akang bilan

Brauzerda ishlaydigan shaxmat o'yini. Hech narsa o'rnatish shart emas, `index.html` ni ochish kifoya.

## Imkoniyatlar

- **Claude bilan o'yin.** Raqib Stockfish dvigateli bilan o'ynaydi (Oson, O'rta, Kuchli, Maksimal). Claude API kalitini kiritsangiz, Claude Opus yurishni o'zi tanlaydi va o'zbekcha izoh yozadi.
- **Maslahatchi.** Har yurishingizga baho, "Maslahat ber" tugmasi, doskada strelkalar va pozitsiya bahosi chizig'i.
- **Onlayn o'yin.** "Akam bilan onlayn" bo'limidagi havolani yuboring: ikkinchi odam ochishi bilan o'yin boshlanadi (WebRTC, PeerJS orqali). Maslahatlar faqat havolani yaratgan odamga ko'rinadi.
- Shaxmatning barcha qoidalari: rokirovka, yo'lda olish, piyodani aylantirish, shox, mat, pat, durang.

## Ishlatilgan kutubxonalar

- [chess.js](https://github.com/jhlywa/chess.js) 0.10.3 (qoidalar)
- [stockfish.js](https://github.com/niklasf/stockfish.js) 10.0.2 (dvigatel, GPL)
- [PeerJS](https://peerjs.com/) 1.5.5 (onlayn ulanish)

Claude API kaliti faqat sizning brauzeringizda (localStorage) saqlanadi va to'g'ridan-to'g'ri `api.anthropic.com` ga yuboriladi.
