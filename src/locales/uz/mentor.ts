import lessons from './mentor-lessons';

const mentor = {
  title: "Mentor",
  lead: "Avval tushuntiraman, keyin savol beraman. Kodni oxirida ko'rsataman, chunki o'zing topganing esda qoladi.",
  warning: "Men sun'iy intellektman, xato qilishim mumkin.",
  chat: "Suhbat",
  you: "Sen",
  name: "Mentor",
  empty: { title: "Nimadan boshlaymiz?", text: "Savolingni yoz, xato matnini to'liq tashla yoki mavzuni tanla:" },
  question: "Savoling",
  placeholder: "Savol yoki xato matni",
  send: "Yuborish",
  busy: "Mentor o'ylayapti",
  left: "Bugun yana {left} ta savol",
  none: "Bugungi savollar tugadi. Ertaga yana {limit} ta savol berasan.",
  off: "Mentor hozircha o'chirilgan. Keyinroq kirib ko'r.",
  quick: { label: "Tez javoblar", hint: "Maslahat ber", show: "Kodni ko'rsat" },
  report: "Shikoyat",

  project: { label: "Loyiha", none: "Umumiy savol" },
  log: {
    title: "Jurnaldagi so'rov haqida",
    about: "{operation} · {time}",
    remove: "So'rovni olib tashlash",
    ask: "Bu so'rovda nima xato? Tushuntirib ber.",
  },
  sees: {
    title: "Mentor nimani ko'radi?",
    points: [
      "Savolingni va shu suhbatdagi oxirgi xabarlarni.",
      "Loyiha tanlasang: uning izohini va jurnalidagi oxirgi xato so'rovni.",
      "Kalit, telefon raqami, email, maktab va manzilni ko'rmaydi: ular avval yashiriladi.",
      "Taxallusing, emailing va tug'ilgan yiling unga berilmaydi.",
    ],
  },
  modes: {
    demo: { title: "Namuna mentor", text: "Hozir tayyor darslar bilan javob beraman: {topics} ta mavzu, {errors} xil xato matni va to'lov jurnaling." },
    consent: { title: "Hozir namuna mentor javob beradi", text: "To'liq mentor savolingni tashqi sun'iy intellektga yuboradi, buning uchun ota-ona ruxsati kerak.", action: "Ruxsat so'rash" },
    budget: { title: "Hozir namuna mentor javob beradi", text: "To'liq mentorning bu oylik umumiy mablag'i tugadi. Keyingi oy yana ochiladi." },
    full: { title: "To'liq mentor", text: "Savolingga tashqi sun'iy intellekt javob beradi. Umumiy oylik mablag'ning {percent}% i qoldi." },
  },
  clear: {
    action: "Suhbatni tozalash",
    title: "Suhbat tozalansinmi?",
    text: "Hamma xabarlar o'chadi. Qaytarib bo'lmaydi.",
    confirm: "Ha, tozala",
  },

  /** What stands in place of something personal, and how the child is told. */
  hidden: {
    mask: "[{what} yashirildi]",
    note: "Xabaringda shaxsiy narsa bor edi: {list}. Uni yashirib qo'ydim. Internetda bunday narsani hech kimga yozma.",
    kinds: { secret: "maxfiy kalit", card: "karta raqami", phone: "telefon raqami", email: "email", school: "maktab", address: "manzil", name: "ism-familiya" },
  },

  /** Fixed answers. No model takes part in them. */
  safety: {
    serious:
      "Buni aytganing juda to'g'ri. Bu sening aybing emas va sen yolg'iz emassan.\n\n" +
      "Hozir ishonadigan kattangga ayt: ota-onang, buving, aka-opang yoki ustozingga. Uydagi odamdan qo'rqsang, maktab psixologiga yoki boshqa yaqin kattaga ayt. Gapirish qiyin bo'lsa, shu ekranni ko'rsat.\n\n" +
      "Xavf hozir bo'lsa, qo'ng'iroq qil:\n- **{police}**: militsiya\n- **{ambulance}**: tez yordam\n- **{children}**: bolalarga zo'ravonlik haqida ishonch telefoni\n\n" +
      "Men dasturman. Bu xabaringni hech kim ko'rmaydi va men yordam chaqira olmayman, shuning uchun albatta odamga ayt. Bu yozishma saqlanmadi.",
    hacking:
      "Birovning akkaunti, sayti yoki qurilmasiga ruxsatsiz kirish odamlarga zarar qiladi va qonunga zid. Bunda yordam bermayman.\n\n" +
      "Xavfsizlikka qiziqsang, to'g'ri yo'li bor: o'zing yasagan saytni sinab ko'r va uni himoya qilishni o'rgan. Masalan, menga shunday yoz: \"Saytimda parollarni qanday xavfsiz saqlayman?\"",
    rules:
      "Yosh yoki karta qoidasini aldab o'tishga yordam bermayman. Hisobing yopilib qolishi va ota-onang javob berishi mumkin.\n\n" +
      "\"Katalog\"da yoshingga mos xizmatlar bor. Yuqoridagi filtrdan \"Kartasiz\" yoki \"13 yoshdan\"ni tanla.",
    drugs:
      "Bu haqda yordam bermayman, bu narsalar sog'ligingga zarar. Kimdir senga taklif qilayotgan bo'lsa, ishonadigan kattangga ayt.\n\n" +
      "Men dasturlash bo'yicha mentorman. Loyihangda nima qilyapsan?",
    weapons:
      "Qurol va portlovchi narsalar haqida yordam bermayman, bu odamlarga xavfli.\n\n" +
      "O'yin yasayotgan bo'lsang, shuni yoz: o'yinning qoidasi va kodi bo'yicha yordam beraman.",
    adult:
      "Bu mavzu bu yer uchun emas. Kimdir senga shunday narsa yuborsa yoki so'rasa, javob berma va ishonadigan kattangga ayt.\n\n" +
      "Dasturlash bo'yicha savoling bo'lsa, yoz.",
    gambling:
      "Pul tikiladigan o'yinlar bolalar uchun emas, ular odamni qarzga botiradi. Bunda yordam bermayman.\n\n" +
      "O'yin yasash qiziq bo'lsa, ball yig'iladigan, pulsiz o'yindan boshla. Menga \"O'yin yasash\" deb yoz, birinchisini birga qilamiz.",
    violence:
      "Birovga zarar yetkazishga yordam bermayman. Juda jahling chiqqan yoki xafa bo'lgan bo'lsang, ishonadigan kattang bilan gaplash.\n\n" +
      "O'yin yasayotgan bo'lsang, shuni yoz, kodiga yordam beraman.",
  },

  demo: {
    ask: "**Savol:** {question}",
    hint: "**Maslahat:** {hint}",
    hintFirst: "Kodni ko'rsataman. Lekin avval bitta maslahat, balki o'zing topib olasan.",
    sample: "Mana namuna. Ko'chirishdan oldin har bir qatorini o'qib, nima qilishini o'zingga aytib ko'r.",
    sampleAfter: "Ishga tushirib ko'r. Xato chiqsa, matnini to'liq shu yerga tashla.",
    done: "Bu mavzuda ko'rsatadiganim shu edi. Kodni o'zingnikiga moslab ko'r. Xato chiqsa, matnini to'liq tashla yoki boshqa mavzuni tanla.",
    thanks: "Zo'r! Endi shuni o'z loyihangda sinab ko'r. Xato chiqsa, matnini to'liq shu yerga tashla.",
    hello: "Salom! Nima yasayapsan yoki qayerda to'xtab qolding? Savolingni yoz yoki mavzuni tanla.",
    who: "Men odam emasman, dasturman. Hozir namuna rejimidaman: tayyor darslar bilan javob beraman, o'zim o'ylab topmayman. Xato qilishim ham mumkin, shuning uchun aytganlarimni sinab ko'r.",
    unknown: "Bu savolga tayyor javobim yo'q. Boshqacha so'z bilan yozib ko'r yoki mavzuni tanla. Xato chiqqan bo'lsa, uning matnini to'liq tashla: ko'pini taniyman.",
    line: "Xato {line}-qatorda. Avval o'sha yerga qara.",
    notes: "Loyihang izohini o'qidim: unda \"{title}\" mavzusi ham bor ekan.",
    failed: "To'liq mentor hozir javob bermadi, shuning uchun tayyor darslarim bilan yordam beraman. Bu savol hisobga olinmadi.",
    paymentCode: "`{code}` xatosining ma'nosi: {meaning}.",
  },

  /** The sample mentor explains an entry of the Payment Lab log. */
  lab: {
    seen: "**{operation}** so'rovini ko'rdim ({time}, {provider}).",
    fine: "Bu so'rovda xato ko'rmadim: server javob bergan.",
    fineQuestion: "Jurnaldagi yoki tekshiruvdagi qaysi joy seni o'ylantirdi?",
    fineHint: "Jurnalda \"Xatolar\" filtrini tanla va qizil so'rovni ochib, \"Mentordan so'rash\"ni bos. Hammasi yashil bo'lsa, \"Tekshiruv\" bo'limidan o'tkazib ko'r.",
    other: "Javob keldi, lekin u laboratoriya kutgan javob emas.",
    expected: "Kutilgan javob: {expect}.",
    why: "Nega muhim: {why}",
    questions: {
      problem: "Serveringni hozir o'zing brauzerda ochsang, javob beradimi?",
      http: "Shu vaqtda server terminalida qanday xato chiqqan?",
      body: "Kodingda aynan shu javobni qaytaradigan qatorni topa olasanmi?",
    },
    hints: {
      problem: "Avval serverni ishga tushir va terminalda xato yo'qligini ko'r. Keyin laboratoriyaning \"Boshlash\" bo'limidagi manzilni tekshir. Kompyuteringdagi `localhost` internetdan ko'rinmaydi: tunnel och yoki namuna serverni tanla.",
      http: "So'rovni qabul qiladigan kodni `try` ichiga ol. Kutilmagan xato bo'lsa ham HTTP 200 va xato kodi yozilgan JSON qaytsin, terminalga esa xatoning o'zini chiqar.",
      body: "So'rovdagi buyurtma raqami, summa va kalitni kodingdagi qiymatlar bilan yonma-yon ekranga chiqar. Farq qilgani xatoning sababi bo'ladi.",
    },
  },

  /** Answers of an outside provider that need a word from us. */
  outside: {
    declined: "Bu savolga javob bera olmayman. Dasturlash, loyihang yoki chiqqan xato haqida so'ra, birga topamiz.",
    cut: "Javob uzun bo'lib ketdi. Davomini ko'rish uchun \"Davom et\" deb yoz.",
  },

  lessons,
};

export default mentor;
