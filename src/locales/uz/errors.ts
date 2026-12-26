/** Error texts. The keys are stable codes used by the API. */
const errors = {
  // General
  VALIDATION: "Qizil belgilangan joylarni to'g'rila.",
  FIELD_INVALID: "Bu yerda xato bor. Tekshirib ko'r.",
  BAD_REQUEST: "So'rov noto'g'ri keldi. Sahifani yangilab, qayta urin.",
  UNAUTHENTICATED: "Avval akkauntingga kir.",
  FORBIDDEN: "Bu amal uchun ruxsating yo'q.",
  BAD_ORIGIN: "So'rov boshqa saytdan kelganga o'xshaydi. Sahifani yangilab, qayta urin.",
  NOT_FOUND: "Bunday narsa topilmadi.",
  CONFLICT: "Bu ma'lumot o'zgarib qolgan. Sahifani yangila.",
  RATE_LIMITED: "Juda tez-tez urinding. {minutes} daqiqadan keyin qayta urin.",
  SERVER: "Bizda xatolik chiqdi. Bir ozdan keyin qayta urin.",

  // Account
  NICKNAME_FORMAT: "3–20 ta belgi: lotin harfi, raqam yoki _. Harf bilan boshlansin.",
  NICKNAME_TAKEN: "Bu taxallus band. Boshqasini tanla.",
  NICKNAME_RESERVED: "Bu taxallusni ishlatib bo'lmaydi. Boshqasini tanla.",
  EMAIL_INVALID: "Emailni to'liq yoz. Masalan: ism@gmail.com",
  EMAIL_TAKEN: "Bu email bilan akkaunt bor. Kir yoki parolni tikla.",
  BIRTH_YEAR_INVALID: "Tug'ilgan yilingni 4 ta raqam bilan yoz. Masalan: 2011",
  TOO_YOUNG: "{product} {age} yoshdan boshlab ishlaydi. {age} yoshga to'lganingda qaytib kel.",
  PASSWORD_LENGTH: "Parol 8–128 ta belgidan iborat bo'lsin.",
  PASSWORD_WEAK: "Bu parolni topish juda oson. Boshqasini o'yla.",
  PASSWORD_PERSONAL: "Parol taxallusing yoki emailing bilan bir xil bo'lmasin.",
  PASSWORD_WRONG: "Parol noto'g'ri.",
  WRONG_CREDENTIALS: "Email yoki parol noto'g'ri.",
  ACCOUNT_BLOCKED: "Akkaunting to'xtatilgan.",
  RESET_INVALID: "Bu havola eskirgan yoki ishlatilgan. Yangisini so'ra.",

  // Parent consent. CONSENT_INVALID is read by a parent, so it uses "siz".
  CONSENT_REQUIRED: "Buning uchun ota-onangning ruxsati kerak. Sozlamalardan so'rov yubor.",
  CONSENT_INVALID: "Bu havola ishlamaydi. Farzandingizdan yangi so'rov yuborishini so'rang.",
  PARENT_EMAIL_OWN: "Bu sening emailing. Ota-onangning emailini yoz.",

  // Projects
  PROJECT_NAME: "Loyihaga 1–60 ta belgidan iborat nom ber.",
  PROJECT_LIMIT: "Eng ko'pi bilan {max} ta loyiha ochish mumkin. Keraksizini o'chir.",
  NOTES_LENGTH: "Izoh {max} ta belgidan oshmasin.",

  // Payment Lab
  LAB_NOT_READY: "Avval sinov kalitlarini ol.",
  LAB_ENDPOINT_MISSING: "Avval server manzilini yoz yoki namuna serverni tanla.",
  LAB_BAD_LINK: "To'lov havolasi noto'g'ri tuzilgan.",
  LAB_ACCOUNT_FIELD: "1–32 ta lotin harfi, raqam yoki _ yoz. Masalan: order_id",
  LAB_ORDER_ID: "Buyurtma raqamida lotin harfi, raqam va _ - . : bo'lishi mumkin (64 tagacha).",
  LAB_AMOUNT: "1 dan 10 000 000 so'mgacha butun son yoz.",
  LAB_CHECK_ORDERS: "Kamida 4 ta, ko'pi bilan 10 ta buyurtma raqamini vergul bilan yoz.",
  PAYMENT_CLOSED: "Bu to'lov allaqachon yakunlangan.",

  // Outgoing calls
  URL_INVALID: "Manzil https:// yoki http:// bilan boshlansin. Masalan: https://dokonim.uz",
  ADDRESS_BLOCKED: "Bu manzil ichki tarmoqniki (masalan, localhost). Laboratoriya faqat internetdan ochiladigan manzilga ulanadi.",
  PORT_BLOCKED: "Bu portga ulanib bo'lmaydi. 80, 443 yoki 1024 dan katta port ishlat.",

  // Personal data
  PERSONAL_DATA: "Bu yerda telefon, email, manzil yoki maktab nomini yozma. Bu sening xavfsizliging uchun.",
  TEXT_LENGTH: "Matn {max} ta belgidan oshmasin.",

  // Reports
  REPORT_REASON: "Sababni tanla.",

  // Hosting
  SLUG_FORMAT: "3–30 ta belgi: kichik lotin harfi, raqam yoki chiziqcha. Chiziqcha bosh va oxirida turmasin.",
  SLUG_TAKEN: "Bu manzil band. Boshqasini tanla.",
  SLUG_RESERVED: "Bu manzilni olib bo'lmaydi: u boshqa xizmatga o'xshab qoladi. Boshqasini tanla.",
  SITE_LIMIT: "Eng ko'pi bilan {max} ta sayt joylash mumkin. Birini o'chir.",
  SITE_TAKEN_DOWN: "Bu sayt administrator tomonidan to'xtatilgan.",
  SITE_TOO_BIG: "Sayt fayllari jami {max} MB dan oshmasin. Rasmlarni kichraytir.",
  CODE_LENGTH: "Bitta fayl juda uzun. Uni bir necha faylga bo'l.",
  TAKEDOWN_REASON: "Sababini yoz (3–300 ta belgi). Sayt egasi uni ko'radi.",
  ZIP_INVALID: "Bu ZIP fayl ochilmadi. Uni qaytadan yarat.",
  ZIP_TOO_BIG: "ZIP {max} MB dan katta. Rasmlarni kichraytir.",
  ZIP_BOMB: "Arxiv ichidagi fayllar juda katta: jami {max} MB dan oshmasin.",
  ZIP_TOO_MANY: "Fayllar {max} tadan ko'p.",
  ZIP_PATH: "\"{path}\" nomli fayl xavfli yo'lga ega. Uni arxivdan olib tashla.",
  ZIP_LINK: "\"{path}\" oddiy fayl emas, havola (symlink). Uni arxivdan olib tashla.",
  ZIP_ENCRYPTED: "Arxiv parol bilan yopilgan. Parolsiz arxiv yarat.",
  FILE_TYPE: "\"{path}\" turidagi faylni joylab bo'lmaydi.",
  FILE_CONTENT: "\"{path}\" ichidagi ma'lumot fayl turiga mos emas.",
  FILE_TOO_BIG: "\"{path}\" {max} MB dan katta.",
  NO_INDEX: "index.html topilmadi. Bosh sahifa shu nom bilan bo'lsin.",

  // Mentor
  MENTOR_MESSAGE: "1–1000 ta belgidan iborat savol yoz.",
  MENTOR_LIMIT: "Bugungi savollar tugadi. Ertaga yana {limit} ta savol berasan.",

  // Admin
  ADMIN_SELF: "O'z akkauntingni to'xtata olmaysan.",
  LIMIT_VALUE: "{min} dan {max} gacha butun son yoz.",
  SLUG_INVALID: "Kichik lotin harfi, raqam va chiziqcha ishlat.",
  LINK_INVALID: "https:// bilan boshlanadigan to'liq manzil yoz.",
  SOURCE_NEEDED: "Tekshirilgan deb belgilash uchun o'qilgan rasmiy sahifani yoz.",
  CHECK_DATE_NEEDED: "Rasmiy sahifa o'qilgan kunni yoz. U kelajakda bo'lmasin.",
};

export default errors;
