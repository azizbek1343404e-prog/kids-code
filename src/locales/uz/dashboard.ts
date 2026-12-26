const dashboard = {
  title: "Asosiy",
  hello: "Salom, {nickname}!",
  next: {
    label: "Keyingi qadam",
    project: { title: "Birinchi loyihangni och", text: "Loyiha: sayting, bot yoki do'koning uchun alohida joy.", action: "Loyiha ochish" },
    keys: { title: "Sinov kalitlarini ol", text: "\"{project}\" uchun to'lov kalitlari bir bosishda tayyor bo'ladi.", action: "Laboratoriyaga" },
    payment: { title: "Birinchi sinov to'lovini qil", text: "Namuna server tayyor. O'rnatish kerak emas.", action: "To'lovni sinash" },
    site: { title: "Birinchi saytingni joyla", text: "Kodni telefonda yoz yoki ZIP yukla.", action: "Saytni boshlash" },
    lesson: { title: "Darsni davom ettir", text: "Navbatdagi dars: {lesson}", action: "Darsni ochish" },
    done: { title: "Hamma bosqichni o'tding!", text: "Endi portfolioyingni to'ldir va o'z loyihangni kattalashtir.", action: "Portfolioga" },
  },
  projects: "Loyihalarim",
  newProject: "Yangi loyiha",
  empty: { title: "Hali loyiha yo'q", text: "Birinchisini ochsang, to'lov laboratoriyasi va sayt joylash shu yerda paydo bo'ladi." },
  chips: { lab: "To'lov", site: "Sayt", labReady: "kalit bor", siteLive: "ishlayapti", siteDraft: "qoralama", none: "boshlanmagan" },
  progress: { title: "Yo'lim", text: "{done} / {total} qadam", open: "Yo'lni ochish" },
  badges: { title: "Nishonlarim", empty: "Birinchi nishon birinchi loyiha bilan keladi." },
  consent: {
    title: "Ota-onangdan ruxsat so'ra",
    text: "{age} yoshgacha sayt va portfolioni ommaga ochish uchun ota-ona ruxsati kerak. Qolgan hammasi hozirdan ochiq.",
    pending: "So'rov {email} manziliga yuborilgan. Javobini kutyapmiz.",
    action: "Ruxsat so'rash",
  },
};

export default dashboard;
