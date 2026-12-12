/* O'zbekcha shaxmat darslari. Qadam: t = matn, fen = pozitsiya, sol = yurishlar (UCI, sizniki va raqibniki navbatma-navbat). sol bo'lmasa, faqat ko'rsatish. */
window.SHX_LESSONS=[
{id:'l1',ic:'♞',title:'Donalar qanday yuradi',sub:"Boshlang'ich: har bir dona",steps:[
 {t:"Shaxmat taxtasi 8×8, 64 katak. Oq doim birinchi yuradi. Har tomonda 16 dona bor: shoh, farzin, 2 ladya, 2 fil, 2 ot va 8 piyoda.",fen:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'},
 {t:"Ladya to'g'ri chiziq bo'ylab (gorizontal va vertikal) istalgancha yuradi. Ladya bilan qora otni oling.",fen:'7k/8/8/3n4/8/8/8/3R2K1 w - - 0 1',sol:['d1d5']},
 {t:"Fil faqat diagonal bo'ylab yuradi va doim bir xil rangdagi kataklarda qoladi. Fil bilan qora ladyani oling.",fen:'7k/8/8/8/5r2/8/8/2B3K1 w - - 0 1',sol:['c1f4']},
 {t:"Ot \"G\" harfi shaklida yuradi (2 katak + 1 katak yonga) va donalar ustidan sakray oladi. Ot bilan qora filni oling.",fen:'7k/8/8/8/8/2b5/PPP5/1N4K1 w - - 0 1',sol:['b1c3']},
 {t:"Farzin eng kuchli dona: ladya va fil kabi har tomonga yuradi. Farzin bilan qora otni oling.",fen:'7k/8/8/4n3/8/8/8/Q5K1 w - - 0 1',sol:['a1e5']},
 {t:"Piyoda oldinga 1 katak yuradi (birinchi yurishda 2 katak ham mumkin), lekin donani diagonal bo'yicha oladi. Piyoda bilan otni oling.",fen:'7k/8/8/8/3n4/4P3/8/6K1 w - - 0 1',sol:['e3d4']},
 {t:"Shoh har tomonga faqat 1 katak yuradi. Shohni yo'qotish mumkin emas! Shoh bilan himoyasiz piyodani oling.",fen:'7k/8/8/8/8/8/6p1/6K1 w - - 0 1',sol:['g1g2']}]},
{id:'l2',ic:'♚',title:'Shox va mot',sub:"O'yin qanday yutiladi",steps:[
 {t:"Shox — shohga hujum. Shohni darhol qutqarish shart: qochish, to'sish yoki hujum qilgan donani olish. Hech biri mumkin bo'lmasa, bu MOT va o'yin tugaydi.",fen:'4k3/8/8/8/8/8/8/4R1K1 b - - 0 1'},
 {t:"Orqa qator moti: qora shoh o'z piyodalari orqasida qamalib qolgan. Ladya bilan mot qiling.",fen:'6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1',sol:['a1a8']},
 {t:"Farzin va shoh birga ishlaydi: shoh qochish kataklarini yopadi, farzin shox beradi. Mot qiling.",fen:'k7/8/1K6/8/8/8/8/6Q1 w - - 0 1',sol:['g1g8']},
 {t:"\"Qo'zichoq moti\": f7 nuqta boshida faqat shoh himoyasida, shuning uchun kuchsiz. Farzin bilan f7 ni olib mot qiling (fil yordam beradi).",fen:'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',sol:['h5f7']},
 {t:"\"Bo'g'ilgan mot\": shohni o'z donalari o'rab olgan, ot esa ular ustidan sakraydi. Ot bilan mot qiling.",fen:'6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1',sol:['g5f7']}]},
{id:'l3',ic:'♜',title:'Maxsus yurishlar',sub:'Rokirovka, aylanish, pat',steps:[
 {t:"Rokirovka: shoh ladya tomonga 2 katak yuradi, ladya esa shoh ustidan o'tib yoniga turadi. Shart: ikkalasi hali yurmagan, orada dona yo'q, shoh shox ostida emas. Qisqa rokirovka qiling (shohni g1 ga suring).",fen:'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1',sol:['e1g1']},
 {t:"Uzun rokirovka: shohni c1 ga suring, ladya d1 ga o'tadi.",fen:'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1',sol:['e1c1']},
 {t:"Piyoda oxirgi qatorga yetsa, istalgan donaga aylanadi (odatda farzinga). Piyodani b8 ga surib farzin oling.",fen:'7k/1P6/8/8/8/8/8/6K1 w - - 0 1',sol:['b7b8q']},
 {t:"O'tayotganda olish: raqib piyodasi 2 katak yurib yoningizga kelsa, darhol keyingi yurishda uni 1 katak yurgandek olish mumkin. Qora d7-d5 yurdi. e5 piyoda bilan d6 ga olib oling.",fen:'7k/8/8/3pP3/8/8/8/6K1 w - d6 0 1',sol:['e5d6']},
 {t:"Pat: navbat qoraniki, shoh shox ostida emas, lekin yurishga joy yo'q. Bu DURANG! Yutayotganda raqib shohiga doim bitta bo'sh katak qoldiring.",fen:'k7/2Q5/1K6/8/8/8/8/8 b - - 0 1'}]},
{id:'l4',ic:'⚔',title:'Taktika asoslari',sub:'Vilka, bog\'lash, ochiq hujum',steps:[
 {t:"Vilka: bitta dona bir vaqtda ikki donaga hujum qiladi. Ot bilan shoh va farzinga vilka qiling, keyin farzinni oling.",fen:'q3k3/8/8/1N6/8/8/8/6K1 w - - 0 1',sol:['b5c7','e8e7','c7a8']},
 {t:"Bog'lash: dona orqasidagi shohni ochib qo'yolmagani uchun qimirlay olmaydi. Ladya bilan qora farzinni shohga bog'lang, keyin uni oling.",fen:'4k3/8/8/4q3/8/8/3K4/R7 w - - 0 1',sol:['a1e1','e8d7','e1e5']},
 {t:"Ochiq hujum: fil yo'ldan chiqib ladyaning shoxini ochadi va o'zi farzinga hujum qiladi. Raqib shohni qutqarguncha farzinni olasiz.",fen:'4k3/8/8/7q/4B3/8/8/4R1K1 w - - 0 1',sol:['e4f3','e8d7','f3h5']},
 {t:"Sixish (rentgen): shohga shox bering, shoh qochgach orqasidagi farzinni oling.",fen:'4q3/8/8/4k3/8/8/8/R5K1 w - - 0 1',sol:['a1e1','e5d4','e1e8']}]},
{id:'l5',ic:'♙',title:'Debyut tamoyillari',sub:"O'yinni to'g'ri boshlash",steps:[
 {t:"Debyutning 3 oltin qoidasi: 1) markazni egallang (e4, d4, e5, d5), 2) ot va fillarni tez chiqaring, 3) rokirovka qilib shohni yashiring.",fen:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'},
 {t:"Markazni egallang: e2 piyodani e4 ga suring.",fen:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',sol:['e2e4']},
 {t:"Qora ham markazga e5 bilan javob berdi. Otni f3 ga chiqaring: u rivojlanadi va e5 piyodaga hujum qiladi.",fen:'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2',sol:['g1f3']},
 {t:"Qora piyodani ot bilan himoya qildi. Filni c4 ga chiqaring (Italyan partiyasi): u kuchsiz f7 nuqtaga qaraydi.",fen:'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',sol:['f1c4']},
 {t:"Shoh va ladya orasi bo'shadi. Endi rokirovka qilib shohni xavfsiz joyga yashiring.",fen:'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',sol:['e1g1']},
 {t:"Yangi boshlovchilarning xatolari: farzinni juda erta chiqarish, bitta donani qayta-qayta yurish, chetdagi piyodalarni behuda surish va shohni markazda qoldirish.",fen:'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 b kq - 5 4'}]},
{id:'l6',ic:'♛',title:'Endshpil: mot berish',sub:'Kam dona bilan yutish',steps:[
 {t:"Ikki ladya \"narvon\" usuli: bir ladya qatorni yopadi, ikkinchisi mot beradi. Avval ladyani a7 ga qo'yib 7-qatorni yoping.",fen:'6k1/8/8/8/8/8/R7/1R4K1 w - - 0 1',sol:['a2a7','g8f8','b1b8']},
 {t:"Ladya va shoh: shohlar bir-biriga qarama-qarshi turganda ladya chetdan mot beradi. Mot qiling.",fen:'3k4/8/3K4/8/8/8/8/7R w - - 0 1',sol:['h1h8']},
 {t:"Farzin va shoh: farzin shohni chetga qisadi, o'z shohingiz yaqinlashadi. Mot qiling, lekin pat qilib qo'ymang!",fen:'k7/8/1K6/8/8/8/8/2Q5 w - - 0 1',sol:['c1c8']},
 {t:"Tabriklaymiz! Endi masalalar bo'limida o'rganganlaringizni mustahkamlang va kompyuter bilan o'ynab ko'ring.",fen:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'}]}
];
