const hosting = {
  title: "Saytni joylash",
  tabs: { label: "Sayt bo'limlari", main: "Saytim", editor: "Kod yozish", zip: "ZIP yuklash" },

  start: {
    title: "Saytingni internetga chiqar",
    text: "Avval kod yozasan yoki tayyor saytni yuklaysan. Keyin ko'rib chiqib, bepul manzilda ochasan.",
    write: { title: "Kod yozaman", text: "Telefonda ham bo'ladi. Tayyor namunadan boshlaysan." },
    zip: { title: "ZIP yuklayman", text: "Saytim allaqachon tayyor." },
  },

  live: {
    title: "Sayt internetda",
    address: "Sayt manzili",
    open: "Saytni ochish",
    note: "Google qidiruvida chiqmaydi. Ko'rsatish uchun manzilni do'stlaringga yubor.",
  },
  takenDown: {
    title: "Administrator bu saytni to'xtatgan",
    text: "Sabab: {reason}",
    next: "Xatoni to'g'rilab, qoralama sifatida saqlashing mumkin. Administrator ruxsat bersa, qayta nashr qilasan.",
  },

  draft: {
    title: "Yangi versiya tayyor",
    text: "Uni hozircha faqat sen ko'rasan. Ko'rib chiq, yoqsa nashr qil.",
    offlineTitle: "Sayt hozir internetda emas",
    offlineText: "Fayllar joyida. Istagan payt qayta nashr qilasan.",
    facts: "{files} ta fayl, {size}",
  },

  publish: {
    slug: "Sayt manzilini tanla",
    slugHint: "Kichik lotin harfi, raqam va chiziqcha. Ism-familiya yoki maktab nomini yozma.",
    full: "To'liq manzil",
    submit: "Nashr qilish",
    update: "Yangi versiyani nashr qilish",
    change: "Manzilni o'zgartirish",
    changeText: "Eski manzil ishlamay qoladi.",
    changeSubmit: "O'zgartirish",
    changed: "Manzil o'zgardi",
    done: "Sayt internetda!",
    consentTitle: "Nashr uchun ota-ona ruxsati kerak",
    consentText: "{age} yoshgacha saytni internetga ota-onang ruxsati bilan chiqarasan. Kod yozish va ko'rib chiqish hozir ham ochiq.",
    consentAction: "Ruxsat so'rash",
  },

  findings: {
    title: "Nashrdan oldin qarab chiq",
    missing: "{page} ichida \"{link}\" bor, lekin bunday fayl yo'q.",
    similar: "{page} ichida \"{link}\" yozilgan, fayl nomi esa \"{similar}\". Katta-kichik harflar bir xil bo'lsin.",
    warnings: {
      password: "Saytda parol maydoni bor. Bu mashq bo'lsa, \"haqiqiy parol yozmang\" deb yozib qo'y. Birovning parolini yig'ish taqiqlangan.",
      card: "Saytda karta yoki SMS kod so'ralyapti. Odamlardan karta ma'lumotini so'rama: bunday sayt to'xtatiladi.",
      secret: "Kodda maxfiy kalit yoki bot tokeni bor. Saytdagi kodni hamma o'qiy oladi. Uni olib tashla va yangisini ol.",
      phone: "Saytda telefon raqami bor. O'zingning yoki do'stingning raqamini internetga chiqarma.",
    },
  },

  versions: {
    title: "Versiyalar",
    number: "{number}-versiya",
    now: "Hozir internetda",
    last: "Oxirgi nashr",
    zip: "ZIP",
    editor: "Muharrir",
    download: "ZIP qilib olish",
    back: "Shunga qaytish",
    backConfirm: { title: "{number}-versiyaga qaytamizmi?", text: "Internetda shu versiya ko'rinadi. Hozirgisi ham ro'yxatda qoladi.", action: "Ha, qayt" },
    backDone: "Sayt {number}-versiyaga qaytdi",
    hint: "Oxirgi {count} ta nashr saqlanadi.",
  },

  preview: {
    open: "Ko'rib chiqish",
    title: "Sayt ko'rinishi",
    newTab: "To'liq ekranda ochish",
    hint: "Havola 1 soat ishlaydi. Uni faqat o'zing ishongan odamga ber.",
  },

  unpublish: {
    label: "Internetdan olish",
    title: "Sayt internetdan olinsinmi?",
    text: "Manzilni ochganlar saytni ko'rmaydi. Fayllar o'chmaydi, istagan payt qayta nashr qilasan.",
    action: "Ha, ol",
    done: "Sayt internetdan olindi",
  },
  remove: {
    label: "Saytni o'chirish",
    title: "Sayt o'chirilsinmi?",
    text: "Hamma versiya va fayllar o'chadi, manzil bo'shaydi. Qaytarib bo'lmaydi.",
    action: "Ha, o'chir",
    done: "Sayt o'chirildi",
  },

  zip: {
    title: "Tayyor saytni yukla",
    choose: "ZIP fayl",
    hint: "Eng ko'pi {zip} MB va {files} ta fayl. Bosh sahifa nomi index.html bo'lsin.",
    replace: "Yangi ZIP qoralama bo'lib turadi. Internetdagi sayt nashr qilguningcha o'zgarmaydi.",
    submit: "Yuklash",
    progress: "Yuklanish",
    checking: "Fayllar tekshirilyapti",
    missing: "Avval ZIP faylni tanla.",
    doneTitle: "{files} ta fayl tayyor",
    skipped: "Bu fayllar olinmadi:",
    skippedText: "Bu yerda HTML, CSS, JavaScript, rasm va shrift ishlaydi. Python, PHP yoki Node.js kodi hozircha ishlamaydi.",
    skippedAction: "Bot va server haqida",
    next: "Ko'rish va nashr qilish",
    photos: "Rasm ichidagi joylashuv (GPS) ma'lumotini o'zimiz olib tashlaymiz.",
    how: {
      title: "ZIP qanday qilinadi?",
      items: [
        "Windows: papkani o'ng tugma bilan bos, \"Compress to ZIP file\"ni tanla.",
        "Mac: papkani o'ng tugma bilan bos, \"Compress\"ni tanla.",
        "Telefon: fayllar ilovasida papkani belgilab, \"Compress\" yoki \"Arxivlash\"ni tanla.",
      ],
    },
  },

  editor: {
    help: "Kodni o'zgartir, saqla va natijani ko'r. Xato qilishdan qo'rqma: internetdagi sayt nashr qilguningcha o'zgarmaydi.",
    files: "Fayllar",
    newFile: "Yangi fayl",
    fileName: "Fayl nomi",
    fileNameHint: "Masalan: haqimda.html yoki oyin.js",
    fileNameWrong: "Lotin harfi, raqam va chiziqcha ishlat. Oxiri .html, .css yoki .js bo'lsin.",
    fileNameTaken: "Bunday fayl bor.",
    create: "Ochish",
    removeFile: "Faylni olib tashlash",
    removeTitle: "{file} olib tashlansinmi?",
    removeText: "Saqlaganingdan keyin fayl saytdan yo'qoladi.",
    removeAction: "Ha, olib tashla",
    symbols: "Tez belgilar",
    indent: "Tab",
    submit: "Saqlash va ko'rish",
    saved: "Saqlandi. Hozircha faqat sen ko'rasan.",
    unsaved: "Saqlanmagan o'zgarish bor. U shu telefonda turibdi.",
    restored: "Oxirgi safar saqlanmagan kodingni qaytardik.",
    restoredUndo: "Saqlangan holiga qaytish",
    next: "Nashr qilishga o'tish",
    picture: "Rasm qo'shish",
    pictureDone: "Rasm qo'shildi. Uni sahifada ko'rsatadigan kod:",
    pictureInsert: "Kursor turgan joyga qo'yish",
    pictureProblem: "Bu rasm ochilmadi. Boshqasini tanla.",
    pictureCode: { raw: '<img src="{path}" alt="Rasm" width="100%">' },
    others: "Saytdagi boshqa fayllar",
    newPage: {
      raw: `<!doctype html>
<html lang="uz">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Yangi sahifa</title>
    <link rel="stylesheet" href="style.css">
  </head>
  <body>
    <main>
      <h1>Yangi sahifa</h1>
      <p><a href="index.html">Bosh sahifa</a></p>
    </main>
  </body>
</html>
`,
    },
  },

  /** /server */
  server: {
    title: "Bot va server",
    soon: "Tez orada",
    lead: "Python yoki Node.js kodingni shu yerda ishga tushirish hali tayyor emas.",
    planTitle: "Nima rejalashtirilgan",
    plan: [
      "Telegram bot kompyutering o'chiq bo'lsa ham ishlaydi",
      "Sayt uchun Python va Node.js server",
      "Kalit va tokenlar yashirin saqlanadi",
      "Karta so'ralmaydi",
    ],
    whyTitle: "Nega hozir emas?",
    why: "Boshqalarning kodini ishga tushirish xavfli bo'lishi mumkin. Avval har bir loyihani boshqasidan ajratadigan himoyani quramiz.",
    nowTitle: "Hozir nima qilsa bo'ladi",
    now: {
      local: { title: "O'z kompyuteringda ishga tushir", text: "Laboratoriyada tayyor bot va do'kon kodi bor. Loyihangni och." },
      catalog: { title: "Bepul xizmat top", text: "Katalogda yosh va karta sharti ochiq yozilgan." },
      site: { title: "Oddiy sayt joyla", text: "HTML, CSS va JavaScript shu yerda hozir ham ishlaydi." },
    },
  },

  /** Shown on the sites host to anybody who opens an address. */
  public: {
    report: "Shikoyat",
    noSite: { title: "Bunday sayt yo'q", text: "Manzil xato yozilgan yoki egasi saytni yopgan." },
    noPage: { title: "Bu sahifa yo'q", text: "Sayt ishlayapti, lekin bunday sahifa topilmadi." },
    takenDown: { title: "Bu sayt to'xtatilgan", text: "Administrator uni qoidalarga zid deb topgan." },
    previewOver: { title: "Ko'rish vaqti tugadi", text: "Bu havola 1 soat ishlaydi. Yangisini loyihangdagi sayt sahifasidan och." },
  },
};

export default hosting;
