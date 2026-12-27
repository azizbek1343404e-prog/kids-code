/**
 * Ready lessons of the sample mentor. One lesson is told in three steps:
 *   1. `explain` and one `question`   2. `hint`, which begins with the answer   3. `code`, shown exactly as written
 * `words` lead to a lesson: small letters, no apostrophes, separated by commas. * stands for any ending,
 * and ? marks a word that also has other meanings, so it counts only when nothing better was said.
 * Every piece of Python and JavaScript is checked by tests/unit/mentor-lessons.test.ts.
 */
export type Lesson = { explain: string; question: string; hint: string; lang: string; code: string };
export type Topic = Lesson & { title: string; words: string };

const topics = {
  start: {
    title: "Nimadan boshlayman?",
    words: "nimadan boshla*, qayerdan boshla*, qanday boshla*, boshlamoqchi*, boshlash uchun*, dasturchi bol*, organmoqchi*, organishni*, organsam*, roadmap, yol xarita*",
    explain: "Dasturlashni o'rganishning eng tez yo'li: kichkina narsa yasash. Avval bitta sahifali sayt, keyin Telegram bot, keyin API. \"Yo'l\" bo'limida shu tartibda beshta bosqich bor.",
    question: "Senga qaysi biri qiziqroq: ko'rinadigan narsa (sayt) yoki gaplashadigan narsa (bot)?",
    hint: "Saytni tanlasang, HTML'dan boshla: natijani darrov ko'rasan. Botni tanlasang, Python'dan boshla. Birinchi kunning maqsadi bitta: ekranda o'zing yozgan gapni ko'rish.",
    lang: 'html',
    code: `<!doctype html>
<html lang="uz">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width">
    <title>Mening birinchi saytim</title>
  </head>
  <body>
    <h1>Salom, dunyo!</h1>
    <p>Buni o'zim yozdim.</p>
  </body>
</html>`,
  },
  idea: {
    title: "Loyiha g'oyasi",
    words: "goya*, loyiha goyasi, nima yasa*, qanday loyiha*, loyiha topib*",
    explain: "Yaxshi g'oya ko'pincha kundalik bezovtalikdan chiqadi. Masalan: dars jadvalini aytadigan bot, o'qigan kitoblaring ro'yxati, ingliz tilidan so'z yodlatadigan sayt, kichik do'kon.",
    question: "O'tgan hafta qaysi ishni qo'lda, qayta-qayta qilding?",
    hint: "O'sha ishni bitta tugmaga sig'dirib ko'r. Eng kichik variantidan boshla: bitta sahifa yoki botning bitta buyrug'i. Qolganini keyin qo'shasan.",
    lang: 'text',
    code: `Loyiha:             so'z yodlatadigan bot
Kim uchun:          7-sinf o'quvchisi
Bitta asosiy ishi:  so'z berib, tarjimasini so'raydi
1-qadam:            bot /start buyrug'iga javob beradi
2-qadam:            10 ta so'zdan bittasini tanlaydi
3-qadam:            javobni tekshiradi
Tayyor degani:      do'stim yordamsiz ishlata oldi`,
  },
  html: {
    title: "HTML va birinchi sayt",
    words: "html*, teg, teglar*, h1, div, sarlavha*, rasm qoy*, rasm chiq*, rasm qosh*, havola*, link*, sahifa*, sayt*, veb*, website",
    explain: "Sayt uch qismdan iborat: HTML nima borligini aytadi, CSS u qanday ko'rinishini, JavaScript nima qilishini. HTML'da hamma narsa teglar ichida turadi: `<h1>` sarlavha, `<p>` matn, `<img>` rasm, `<a>` havola.",
    question: "Sahifangning eng tepasida nima turadi: sarlavhami yoki rasm?",
    hint: "Ko'pincha `<h1>`: u sahifa nima haqida ekanini aytadi va bitta bo'ladi. Ochilgan teg yopilishi kerak: `<p>` va `</p>`. Rasm chiqmasa, fayl nomini harfma-harf solishtir, katta-kichik harf ham farq qiladi.",
    lang: 'html',
    code: `<h1>Sevimli kitoblarim</h1>
<p>Bu yil o'qiganlarim:</p>
<ul>
  <li>Sariq devni minib</li>
  <li>Robinzon Kruzo</li>
</ul>
<img src="rasm.jpg" alt="Kitob javoni" width="300">
<a href="haqida.html">Loyiha haqida</a>`,
  },
  css: {
    title: "CSS va ko'rinish",
    words: "css*, rang*, shrift*, font, dizayn*, style*, flex*, grid, markaz*, ortaga*, margin, padding, chiroyli*",
    explain: "CSS sahifaning ko'rinishini boshqaradi. Qoida uch bo'lakdan iborat: kimga, nimani, qanday. `h1 { color: tomato; }` degani: hamma h1 qizg'ish bo'lsin.",
    question: "Ko'rinishi o'zgaradigan elementning `class` nomi bormi?",
    hint: "Yo'q bo'lsa, HTML'da `class=\"karta\"` deb nom ber, CSS'da esa nuqta bilan yoz: `.karta`. O'rtaga qo'yish uchun `max-width` va `margin: 0 auto` yetadi, yonma-yon qo'yish uchun `display: flex`.",
    lang: 'css',
    code: `body {
  max-width: 600px;
  margin: 0 auto;
  padding: 16px;
  font-family: sans-serif;
}

.karta {
  display: flex;
  gap: 12px;
  padding: 16px;
  border-radius: 12px;
  background: #eef6ff;
}`,
  },
  js: {
    title: "JavaScript va tugmalar",
    words: "javascript*, js, onclick, addeventlistener, dom, tugma*, knopka*, bosilganda*, hisoblagich*, interaktiv*",
    explain: "JavaScript sahifani jonlantiradi. Tartibi doim bir xil: elementni topasan, unga quloq solasan, hodisa bo'lganda biror narsani o'zgartirasan.",
    question: "Tugma bosilganda ekranda aynan nima o'zgarishi kerak?",
    hint: "Uch qadam: `document.querySelector` bilan top, `addEventListener` bilan bosilishini kut, `textContent` bilan yozuvni o'zgartir. Skriptni sahifaning oxiriga qo'y, aks holda u tugmadan oldin ishlab, uni topolmaydi.",
    lang: 'html',
    code: `<button id="qosh">Bos</button>
<p>Bosildi: <span id="son">0</span> marta</p>

<script>
  let son = 0;
  const tugma = document.querySelector('#qosh');
  tugma.addEventListener('click', () => {
    son = son + 1;
    document.querySelector('#son').textContent = son;
  });
</script>`,
  },
  responsive: {
    title: "Telefonga moslash",
    words: "responsive, moslash*, viewport, media query, telefonda buzil*, telefonda sigma*, telefonda xunuk*, ekranga sig*, kichik ekran*, mobil versiya*",
    explain: "Sayt kompyuterda chiroyli, telefonda buzilsa, sabab ko'pincha ikkita: `viewport` qatori yo'q yoki biror narsaning eni piksel bilan qattiq yozilgan.",
    question: "Sahifangning `<head>` qismida `viewport` so'zi bormi?",
    hint: "Yo'q bo'lsa, birinchi ish shu. Keyin `width: 800px` kabi qiymatlarni `max-width` ga almashtir va rasmlarga `max-width: 100%` ber, shunda ular ekrandan chiqib ketmaydi.",
    lang: 'html',
    code: `<meta name="viewport" content="width=device-width, initial-scale=1">

<style>
  img { max-width: 100%; height: auto; }
  .sahifa { max-width: 800px; margin: 0 auto; padding: 16px; }

  /* Keng ekranda ikki ustun */
  @media (min-width: 700px) {
    .sahifa { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  }
</style>`,
  },
  phone: {
    title: "Telefonda dasturlash",
    words: "telefonda kod*, telefonda dastur*, telefonda yoz*, telefonda qil*, telefonda yasa*, telefonda organ*, telefondan kod*, kompyuterim yoq*, kompyutersiz*, noutbukim yoq*",
    explain: "Telefonda ham haqiqiy loyiha yasasa bo'ladi. Sayt uchun shu yerdagi muharrir yetadi: loyihangni och, \"Sayt\" bo'limiga kir, kodni yoz va ommaga och. To'lovni sinash uchun namuna server tayyor turibdi.",
    question: "Hozir nima yasamoqchisan: sayt, bot yoki do'kon?",
    hint: "Saytdan boshla, unga serverning keragi yo'q. Bot uchun kod doim ishlab turadigan joy kerak: \"Katalog\"dan yoshingga mos, karta so'ramaydigan xizmatni tanla. Muharrirda `<` va `{` kabi belgilar klaviatura ustida turadi.",
    lang: 'html',
    code: `<!doctype html>
<html lang="uz">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Telefonda yozdim</title>

<h1>Telefonda yozilgan sayt</h1>
<button onclick="this.textContent = 'Ishladi!'">Bos</button>
</html>`,
  },
  app: {
    title: "Telefon ilovasi",
    words: "ilova*, android*, iphone ilova*, apk, mobil ilova*, play market*, app store, kotlin, flutter, prilojeni*",
    explain: "Ilova yasashning eng oson yo'li: veb-ilova. Bu oddiy sayt, uni telefon ekraniga belgi qilib qo'ysa, ilovadek ochiladi. Do'konlarga chiqadigan ilovalar uchun keyinroq Kotlin yoki Flutter o'rganasan.",
    question: "Ilovang kamera yoki bildirishnoma kabi telefon imkoniyatlarini ishlatadimi?",
    hint: "Ishlatmasa, veb-ilova yetadi va uni bugunoq yasay olasan. Saytingga `manifest.json` fayli qo'shiladi, unda ilova nomi va belgisi yoziladi. Keyin brauzer menyusidan bosh ekranga qo'shasan.",
    lang: 'html',
    code: `<!-- index.html faylida, <head> ichida -->
<link rel="manifest" href="manifest.json">

<!-- manifest.json faylining ichi:
{
  "name": "So'z yodlash",
  "short_name": "So'zlar",
  "start_url": ".",
  "display": "standalone",
  "background_color": "#0b0f14",
  "icons": [{ "src": "belgi.png", "sizes": "192x192", "type": "image/png" }]
}
-->`,
  },
  python: {
    title: "Python asoslari",
    words: "python*, piton*, print?, input?, ozgaruvchi*, pip",
    explain: "Python'da kod yuqoridan pastga, qatorma-qator ishlaydi. `print()` ekranga chiqaradi, `input()` savol berib, javobni qaytaradi. O'zgaruvchi esa nomli quti: ichiga qiymat solib qo'yasan.",
    question: "`input()` dan kelgan 5 ga 1 ni qo'shsang, nima chiqadi deb o'ylaysan?",
    hint: "Xato chiqadi, chunki `input()` doim matn qaytaradi. Hisoblash uchun uni songa aylantir: `int(input())`. Matn ichiga qiymat qo'yish uchun oldiga `f` yoziladi va qiymat jingalak qavsga olinadi.",
    lang: 'python',
    code: `ism = input("Taxallusing nima? ")
son = int(input("Bitta son yoz: "))

print(f"Salom, {ism}!")
print(f"{son} ning ikki barobari: {son * 2}")`,
  },
  condition: {
    title: "Shartlar: if va else",
    words: "if, else, elif, shart*, if else",
    explain: "Shart dasturga tanlashni o'rgatadi: shunday bo'lsa, buni qil, aks holda boshqasini. Taqqoslash belgisi ikkita tenglik: `==`. Bitta `=` esa qiymat beradi.",
    question: "Shart bajarilmasa, dasturing nima qilishi kerak?",
    hint: "O'shani `else` ichiga yoz. Bir nechta holat bo'lsa, `elif` qo'sh va eng qattiq shartdan boshla: avval 90 dan yuqori, keyin 70 dan yuqori. Teskarisi bo'lsa, birinchi shart hammasini ushlab qoladi.",
    lang: 'python',
    code: `ball = int(input("Nechta ball olding? "))

if ball >= 90:
    print("Zo'r natija!")
elif ball >= 70:
    print("Yaxshi, yana ozgina qoldi.")
else:
    print("Mavzuni takrorlab, yana urinib ko'r.")`,
  },
  loop: {
    title: "Sikllar: for va while",
    words: "sikl*, for, while, loop*, takrorlan*, takrorlash*, cheksiz*",
    explain: "Sikl bir ishni ko'p marta bajaradi. `for` ro'yxatdagi har bir narsa uchun bir martadan ishlaydi, `while` esa shart to'g'ri turgan paytda aylanaveradi.",
    question: "Necha marta takrorlanishini oldindan bilasanmi?",
    hint: "Bilsang, `for` va `range()` ishlat. Bilmasang, `while`. Dastur cheksiz aylanib qolsa, sikl ichida shartdagi o'zgaruvchi hech qachon o'zgarmayapti: uni yangilaydigan qatorni tekshir.",
    lang: 'python',
    code: `for son in range(1, 6):
    print(son, "x 7 =", son * 7)

qoldi = 3
while qoldi > 0:
    print("Qoldi:", qoldi)
    qoldi = qoldi - 1   # shu qator bo'lmasa, sikl to'xtamaydi`,
  },
  function: {
    title: "Funksiyalar",
    words: "funksiya*, function*, funktsiya*, def, return, parametr*, argument*",
    explain: "Funksiya nomli retseptga o'xshaydi: bir marta yozasan, keyin nomini chaqirib ishlatasan. Qavs ichidagi qiymatlar uning masalliqlari, `return` esa tayyor natija.",
    question: "Funksiyang natijani ekranga chiqarsinmi yoki qaytarsinmi?",
    hint: "Ko'pincha qaytargani yaxshi: natijani keyin istagan joyda ishlatasan. Ekranga `None` chiqib qolsa, `return` esdan chiqqan. Bitta funksiya bitta ish qilsin va nomi shu ishni aytsin.",
    lang: 'python',
    code: `def narx_hisobla(dona, narx, chegirma=0):
    jami = dona * narx
    return jami - jami * chegirma // 100

print(narx_hisobla(3, 12000))       # 36000
print(narx_hisobla(3, 12000, 10))   # 32400`,
  },
  list: {
    title: "Ro'yxatlar",
    words: "royxat, list, massiv*, array*, append, indeks*",
    explain: "Ro'yxat bir nechta qiymatni tartib bilan saqlaydi. Sanash 0 dan boshlanadi: birinchi element `mevalar[0]`. Yangi narsa qo'shish Python'da `append`, JavaScript'da `push`.",
    question: "Uchta element bo'lsa, oxirgisining raqami nechchi bo'ladi?",
    hint: "2, chunki sanash 0 dan boshlanadi. Ko'p xatolar shundan chiqadi. Python'da oxirgisini olish uchun `mevalar[-1]` yozsa bo'ladi. Hammasini birma-bir ko'rish uchun `for` ishlat.",
    lang: 'python',
    code: `mevalar = ["olma", "anor", "uzum"]
mevalar.append("shaftoli")

print(mevalar[0])     # olma
print(mevalar[-1])    # shaftoli
print(len(mevalar))   # 4

for meva in mevalar:
    print("-", meva)`,
  },
  form: {
    title: "Formalar",
    words: "forma, form, royxatdan ot*, login*, kirish sahifa*, submit, registratsiya*",
    explain: "Forma foydalanuvchidan ma'lumot oladi. Har bir maydonning `name` nomi bo'ladi, ma'lumot serverga aynan shu nom bilan boradi. Brauzerdagi tekshiruv qulaylik uchun, haqiqiy tekshiruv esa serverda.",
    question: "Foydalanuvchidan aynan nimalarni so'ramoqchisan va ularning hammasi kerakmi?",
    hint: "Keraksizini so'rama: kam maydon ham qulay, ham xavfsiz. Boshida `required` va `maxlength` qo'y. Parol so'rasang, uni bazaga ochiq yozma: argon2 yoki bcrypt bilan xesh qilib saqla.",
    lang: 'html',
    code: `<form id="forma">
  <label>Taxallus <input name="nick" required maxlength="20"></label>
  <button>Yuborish</button>
</form>
<p id="javob"></p>

<script>
  document.querySelector('#forma').addEventListener('submit', (hodisa) => {
    hodisa.preventDefault();   // sahifa yangilanib ketmaydi
    const malumot = new FormData(hodisa.target);
    document.querySelector('#javob').textContent = 'Salom, ' + malumot.get('nick');
  });
</script>`,
  },
  api: {
    title: "API nima?",
    words: "api*, fetch, requests, axios, endpoint*, sorov yubor*, ob havo*, valyuta*",
    explain: "API dasturlar gaplashadigan eshik. Sen manzilga so'rov yuborasan, u javobni odatda JSON ko'rinishida qaytaradi. Oshxonaga buyurtma bergandek: menyudan tanlaysan, qanday pishirilishini bilishing shart emas.",
    question: "Qaysi ma'lumotni olmoqchisan: ob-havo, valyuta kursi yoki boshqa narsa?",
    hint: "Kalit so'ramaydigan API'dan boshla, masalan Open-Meteo ob-havosi. Avval manzilni brauzerda ochib, javobni ko'zing bilan ko'r. Keyin kodda ol va javob kelmay qolgan holatni ham yoz.",
    lang: 'js',
    code: `const manzil = 'https://api.open-meteo.com/v1/forecast?latitude=41.31&longitude=69.28&current=temperature_2m';

const javob = await fetch(manzil);
if (!javob.ok) throw new Error('Server javobi: ' + javob.status);

const malumot = await javob.json();
console.log('Toshkentda hozir', malumot.current.temperature_2m, 'daraja');`,
  },
  json: {
    title: "JSON",
    words: "json*",
    explain: "JSON ma'lumotni matn qilib yozish usuli. Jingalak qavs ichida nom va qiymat turadi: `{\"narx\": 25000}`. Nomlar doim qo'shtirnoqda bo'ladi, oxirgi qiymatdan keyin vergul qo'yilmaydi.",
    question: "Kodingda JSON'ni o'qiyapsanmi yoki yozyapsanmi?",
    hint: "O'qish: JavaScript'da `JSON.parse`, Python'da `json.loads`. Yozish: `JSON.stringify` va `json.dumps`. Xato chiqsa, o'qishdan oldin matnning o'zini ekranga chiqar: ko'pincha u JSON emas, xato sahifasi bo'ladi.",
    lang: 'js',
    code: `const matn = '{"nomi": "Kitob", "narx": 25000}';

const kitob = JSON.parse(matn);       // matndan obyektga
console.log(kitob.narx);              // 25000

kitob.narx = 30000;
console.log(JSON.stringify(kitob));   // obyektdan matnga`,
  },
  async: {
    title: "async va await",
    words: "async*, await*, promise*, asinxron*, object promise",
    explain: "Internetdan javob darrov kelmaydi. `fetch` senga javobning o'zini emas, \"keyin beraman\" degan va'dani (Promise) qaytaradi. `await` o'sha va'da bajarilishini kutadi.",
    question: "Ekranga `[object Promise]` yoki `undefined` chiqyaptimi?",
    hint: "Demak, `await` esdan chiqqan. U `fetch` oldida ham, `.json()` oldida ham kerak. `await` ishlatilgan funksiyaning oldiga `async` yoziladi, uni chaqirgan joyda ham kutish kerak.",
    lang: 'js',
    code: `async function kitoblarniOl() {
  const javob = await fetch('/api/kitoblar');
  return await javob.json();
}

try {
  const kitoblar = await kitoblarniOl();
  console.log(kitoblar.length, 'ta kitob keldi');
} catch (xato) {
  console.log('Olib bo\\'lmadi:', xato.message);
}`,
  },
  http: {
    title: "HTTP javob kodlari",
    words: "http*, status kod*, status code, javob kod*, get va post, post va get",
    explain: "Har bir javobda raqam bor. 2 bilan boshlansa, hammasi joyida. 4 bilan boshlansa, so'rovda xato bor. 5 bilan boshlansa, xato serverning ichida.",
    question: "Sen so'rov yuboryapsanmi yoki kelgan so'rovga javob qaytaryapsanmi?",
    hint: "Yuborayotgan bo'lsang, 4 bilan boshlangan kodda manzil, kalit va maydonlarni tekshir. Javob qaytarayotgan bo'lsang, 5 bilan boshlangan kodda terminaldagi oxirgi qatorni o'qi: dasturing o'sha yerda yiqilgan.",
    lang: 'js',
    code: `const javob = await fetch('/api/kitoblar');

if (javob.status === 404) {
  console.log("Bunday manzil yo'q");
} else if (!javob.ok) {
  console.log('Xato kodi:', javob.status, await javob.text());
} else {
  console.log(await javob.json());
}`,
  },
  bot: {
    title: "Telegram bot",
    words: "bot, telegram*, botfather, telebot, aiogram, token* ol*",
    explain: "Telegram bot oddiy dastur: Telegram'dan yangi xabarlarni so'raydi va javob yuboradi. Uning kaliti @BotFather bergan token. Bot faqat dasturing ishlab turgan paytda javob beradi.",
    question: "Botingga `/start` yozilsa, u nima deb javob bersin?",
    hint: "Avval shu bitta javobni ishlatib ko'r, yangi buyruqlarni keyin qo'shasan. Tartibi: `getUpdates` bilan xabarlarni ol, ichidan `chat` raqamini top, `sendMessage` bilan javob yubor. Tokenni kod ichida ochiq qoldirma.",
    lang: 'python',
    code: `import json, os, urllib.request

MANZIL = "https://api.telegram.org/bot" + os.environ["BOT_TOKEN"] + "/"

def chaqir(metod, **malumot):
    sorov = urllib.request.Request(MANZIL + metod, json.dumps(malumot).encode(), {"Content-Type": "application/json"})
    with urllib.request.urlopen(sorov, timeout=40) as javob:
        return json.load(javob)["result"]

keyingi = 0
while True:
    for yangilik in chaqir("getUpdates", offset=keyingi, timeout=30):
        keyingi = yangilik["update_id"] + 1
        xabar = yangilik.get("message", {})
        if "text" in xabar:
            chaqir("sendMessage", chat_id=xabar["chat"]["id"], text="Sen yozding: " + xabar["text"])`,
  },
  token: {
    title: "Token va kalitni saqlash",
    words: "token*, env, maxfiy*, kalit* yashir*, kalit* saqla*, api key, api kalit*, parol* saqla*, parol* yashir*",
    explain: "Token va kalit dasturingning paroli. Kimda bo'lsa, o'sha sening nomingdan ish qila oladi. Shuning uchun ular kodda emas, alohida `.env` faylida turadi.",
    question: "Tokening GitHub'ga yoki biror chatga tushib qolmaganmi?",
    hint: "Tushib qolgan bo'lsa, xabarni o'chirish yetmaydi: darrov yangi kalit ol. Botlar uchun buni @BotFather qiladi. Keyin `.env` faylini `.gitignore` ga qo'sh, kodda esa kalitning faqat nomini yoz.",
    lang: 'python',
    code: `import os

# Kalit kodda emas, muhit o'zgaruvchisida turadi.
# Terminalda bir marta:  export BOT_TOKEN=...      (Windows'da: set BOT_TOKEN=...)
token = os.environ.get("BOT_TOKEN")

if not token:
    raise SystemExit("BOT_TOKEN topilmadi")

print("Token bor, uzunligi:", len(token))`,
  },
  webhook: {
    title: "Webhook va polling",
    words: "webhook*, vebxuk*, polling*, getupdates, setwebhook",
    explain: "Yangilikni bilishning ikki yo'li bor. Polling: dasturing har safar \"yangilik bormi?\" deb so'raydi. Webhook: yangilik bo'lganda tizimning o'zi serveringga so'rov yuboradi.",
    question: "Dasturingning internetdan ochiladigan `https://` manzili bormi?",
    hint: "Yo'q bo'lsa, polling'dan boshla, u o'z kompyuteringda ham ishlaydi. Bor bo'lsa, webhook tezroq. To'lov tizimlari ham webhook'ka o'xshab ishlaydi: serveringga o'zi murojaat qiladi.",
    lang: 'python',
    code: `import json
from http.server import BaseHTTPRequestHandler, HTTPServer

class Qabul(BaseHTTPRequestHandler):
    def do_POST(self):
        uzunlik = int(self.headers.get("Content-Length", 0))
        xabar = json.loads(self.rfile.read(uzunlik))
        print("Yangilik keldi:", xabar)
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b"ok")

HTTPServer(("127.0.0.1", 8000), Qabul).serve_forever()`,
  },
  server: {
    title: "Server nima?",
    words: "server*, localhost, port, express*, flask*, fastapi*, django*, node, nodejs, backend*, bekend*",
    explain: "Server so'rov kutib turadigan dastur. So'rov kelsa, manziliga qarab javob qaytaradi. `localhost` degani shu kompyuterning o'zi, port esa eshik raqami.",
    question: "Serveringni faqat o'zing ko'rsang bo'ladimi yoki boshqalar ham ochishi kerakmi?",
    hint: "O'zing uchun `localhost` yetadi. Boshqalar uchun internetdagi manzil kerak: vaqtincha tunnel, doimiy bo'lsa hosting. Avval bitta manzil oddiy matn qaytarsin, qolganini keyin qo'shasan.",
    lang: 'js',
    code: `// server.mjs fayli, ishga tushirish: node server.mjs
import { createServer } from 'node:http';

createServer((sorov, javob) => {
  javob.setHeader('content-type', 'text/plain; charset=utf-8');
  if (sorov.url === '/salom') {
    javob.end('Salom!');
  } else {
    javob.statusCode = 404;
    javob.end("Bunday sahifa yo'q");
  }
}).listen(8000, () => console.log('http://localhost:8000/salom'));`,
  },
  database: {
    title: "Ma'lumotlar bazasi",
    words: "baza, malumotlar baza*, sql*, database*, postgres*, mysql*, mongo*, jadvalga yoz*, malumot* saqla*, select?, insert?",
    explain: "Dastur yopilsa, o'zgaruvchilar yo'qoladi. Baza ma'lumotni jadval ko'rinishida saqlaydi: ustunlar nima saqlanishini aytadi, har bir qator bitta yozuv.",
    question: "Nimani saqlamoqchisan va har bir yozuvda qaysi ustunlar bo'ladi?",
    hint: "SQLite'dan boshla: o'rnatish kerak emas, bitta fayl. To'rtta buyruq yetadi: `INSERT` qo'shadi, `SELECT` o'qiydi, `UPDATE` o'zgartiradi, `DELETE` o'chiradi. Foydalanuvchi yozgan matnni so'rovga yopishtirma, `?` belgisi orqali ber.",
    lang: 'python',
    code: `import sqlite3

baza = sqlite3.connect("kitoblar.db")
baza.execute("CREATE TABLE IF NOT EXISTS kitob (id INTEGER PRIMARY KEY, nomi TEXT, narx INTEGER)")

nomi = input("Kitob nomi: ")
baza.execute("INSERT INTO kitob (nomi, narx) VALUES (?, ?)", (nomi, 25000))
baza.commit()

for qator in baza.execute("SELECT id, nomi, narx FROM kitob ORDER BY id"):
    print(qator)`,
  },
  git: {
    title: "Git va GitHub",
    words: "git, github*, gitlab*, commit*, git pull, git push, pull request*, push?, branch*, repo, repozitoriy*, versiya* nazorat*",
    explain: "Git kodingning saqlash nuqtalari. Har bir `commit` bitta nuqta: kod buzilib qolsa, orqaga qaytasan. GitHub esa shu tarixni internetda saqlaydigan joy.",
    question: "Kodingni oxirgi marta qachon saqlab qo'ygansan?",
    hint: "Kichik-kichik saqla: har bir ishlaydigan o'zgarishdan keyin bitta `commit`, xabarida nima o'zgargani. GitHub 13 yoshdan ochiladi, git'ning o'zi esa hisobsiz, kompyuteringda ishlaydi.",
    lang: 'terminal',
    code: `git init
git add .
git commit -m "Birinchi ishlaydigan versiya"

# keyin har safar:
git status
git add .
git commit -m "Tugma qo'shildi"
git log --oneline`,
  },
  hosting: {
    title: "Saytni internetga chiqarish",
    words: "hosting*, xosting*, joyla*, domen*, domain, internetga chiqar*, internetga qoy*, ommaga*, deploy*, publish",
    explain: "Saytni boshqalar ochishi uchun u doim yoniq turgan kompyuterda bo'lishi kerak, buni hosting deyishadi. HTML, CSS va JavaScript'dan iborat saytni shu yerning o'zida bepul joylaysan.",
    question: "Sayting faqat fayllardan iboratmi yoki serverda ishlaydigan kodi ham bormi?",
    hint: "Faqat fayl bo'lsa, loyihangni och, \"Sayt\" bo'limiga ZIP yukla, ko'rib chiq va ommaga och. Asosiy fayl `index.html` deb nomlansin. Python yoki Node serveri bo'lsa, \"Katalog\"dan hosting tanla.",
    lang: 'text',
    code: `saytim/
  index.html      <- sayt shu fayldan ochiladi
  style.css
  app.js
  rasmlar/
    belgi.png`,
  },
  payment: {
    title: "Onlayn to'lov",
    words: "tolov*, payme, click?, click orqali, click uslub*, click ula*, click integratsiya*, click merchant*, payment*, merchant*, integratsiya*, pul qabul*, dokon*, uzcard, humo",
    explain: "Onlayn to'lovda pul saytingdan o'tmaydi. Xaridor to'lov tizimining sahifasida to'laydi, tizim esa serveringga ikki narsa aytadi: avval \"buyurtma bormi?\", keyin \"pul tushdi\".",
    question: "\"Pul tushdi\" degan so'rov haqiqatan to'lov tizimidan kelganini qayerdan bilasan?",
    hint: "Kalitdan. Payme uslubida kalit `Authorization` sarlavhasida keladi, Click uslubida `sign_string` imzosi tekshiriladi. Avval kalitni, keyin buyurtma va summani tekshir, shundan keyingina \"to'landi\" deb belgila.",
    lang: 'js',
    code: `// Do'kon serveri har bir so'rovni shu tartibda tekshiradi
function tekshir(sorov, buyurtmalar) {
  if (!sorov.kalitTogri) return "kalit noto'g'ri";

  const buyurtma = buyurtmalar.get(sorov.buyurtma);
  if (!buyurtma) return 'buyurtma topilmadi';
  if (buyurtma.holat !== 'kutilmoqda') return "buyurtma to'langan yoki yopilgan";
  if (buyurtma.tiyin !== sorov.tiyin) return "summa noto'g'ri";
  return 'mumkin';
}

const buyurtmalar = new Map([['1001', { holat: 'kutilmoqda', tiyin: 2500000 }]]);
console.log(tekshir({ kalitTogri: true, buyurtma: '1001', tiyin: 2500000 }, buyurtmalar));

// To'liq ishlaydigan namuna: loyihang -> To'lov laboratoriyasi -> Kod`,
  },
  tiyin: {
    title: "So'm va tiyin",
    words: "tiyin*, notogri summa*, summa* notogri, tolov* summa*, amount?, summa*?",
    explain: "1 so'm 100 tiyin. Payme uslubida summa tiyinda keladi: 25 000 so'mlik buyurtma uchun `2500000`. Click uslubida esa so'mda: `25000.00`.",
    question: "Bazangda narx qaysi birlikda saqlanadi?",
    hint: "Bitta birlikni tanla va hamma joyda shuni ishlat. Eng qulayi butun sondagi tiyin: kasr ham, yaxlitlash xatosi ham bo'lmaydi. Solishtirishdan oldin ikkala tomonni bir xil birlikka keltir.",
    lang: 'js',
    code: `const narxSom = 25000;
const narxTiyin = narxSom * 100;   // 2500000

// Payme uslubi: summa tiyinda, son holida
const paymeTogri = (amount) => amount === narxTiyin;

// Click uslubi: summa so'mda, matn holida
const clickTogri = (amount) => Math.round(Number(amount) * 100) === narxTiyin;

console.log(paymeTogri(2500000), clickTogri('25000.00'));   // true true`,
  },
  paymeKey: {
    title: "Payme uslubida kalit",
    words: "payme* kalit*, authorization, paycom, basic auth*, kalit* notogri, kalit* tekshir*, avtorizatsiya*, base64, basic?",
    explain: "Payme uslubidagi har bir so'rovda `Authorization` sarlavhasi bo'ladi. \"Basic\" so'zidan keyingi qism `Paycom:KALIT` matnining base64 ko'rinishi. base64 shifr emas, shunchaki boshqacha yozuv.",
    question: "Sarlavha umuman kelmasa, serveringga nima bo'ladi?",
    hint: "U yiqilmasligi kerak: `-32504` xatosini HTTP 200 bilan qaytarsin. Kelgan matnni o'zing yasagan matn bilan solishtir. Laboratoriyada kalitni yangilagan bo'lsang, koddagisini ham almashtir.",
    lang: 'js',
    code: `import { timingSafeEqual } from 'node:crypto';

function kalitTogri(sarlavha, kalit) {
  const kutilgan = Buffer.from('Basic ' + Buffer.from('Paycom:' + kalit).toString('base64'));
  const kelgan = Buffer.from(sarlavha ?? '');
  return kelgan.length === kutilgan.length && timingSafeEqual(kelgan, kutilgan);
}

const sarlavha = 'Basic ' + Buffer.from('Paycom:sinov').toString('base64');
console.log(kalitTogri(sarlavha, 'sinov'), kalitTogri(undefined, 'sinov'));   // true false`,
  },
  clickSign: {
    title: "Click uslubida imzo",
    words: "imzo*, sign string, md5, signature, prepare, complete?, sign?",
    explain: "Click uslubidagi har bir so'rovda `sign_string` keladi. Bu bir nechta maydon va maxfiy kalitdan hisoblangan md5 izi. Kalitni bilmagan odam to'g'ri iz yasay olmaydi.",
    question: "Imzoni hisoblashdan oldin summani songa aylantirib yubormayapsanmi?",
    hint: "Kelgan matnning o'zini ishlat: `1000.00` va `1000` ikki xil iz beradi. Maydonlar tartibi ham muhim. Complete so'rovida `merchant_trans_id` dan keyin `merchant_prepare_id` ham qo'shiladi.",
    lang: 'js',
    code: `import { createHash } from 'node:crypto';

const md5 = (matn) => createHash('md5').update(matn).digest('hex');

// s: so'rovdan kelgan maydonlar, hammasi matn holida
export function imzoTogri(s, kalit) {
  const raqam = s.action === '1' ? s.merchant_prepare_id : '';
  const kutilgan = md5(
    s.click_trans_id + s.service_id + kalit + s.merchant_trans_id + raqam + s.amount + s.action + s.sign_time,
  );
  return kutilgan === s.sign_string;
}`,
  },
  repeat: {
    title: "Takror kelgan so'rov",
    words: "takror sorov*, takroriy*, dublikat*, sorov* qayta kel*, sorov* ikki marta*, tolov* ikki marta*, ikki marta tola*, ikki marta kel*, idempotent*",
    explain: "Internet uzilsa, to'lov tizimi javobingni ko'rmaydi va xuddi shu so'rovni qayta yuboradi. Server uni yangi to'lov deb o'ylamasligi kerak.",
    question: "So'rov takror ekanini qaysi maydondan bilsa bo'ladi?",
    hint: "Tranzaksiya raqamidan: Payme uslubida `id`, Click uslubida `click_trans_id`. Avval bazadan shu raqamni qidir. Topilsa, hech narsani o'zgartirma, saqlangan javobni qaytar.",
    lang: 'js',
    code: `const tranzaksiyalar = new Map();   // haqiqiy loyihada bu bazadagi jadval

function ochish(id, tiyin) {
  const eski = tranzaksiyalar.get(id);
  if (eski) return eski;            // takror so'rov: eski javobning o'zi

  const yangi = { transaction: String(tranzaksiyalar.size + 1), create_time: Date.now(), state: 1, tiyin };
  tranzaksiyalar.set(id, yangi);
  return yangi;
}

console.log(ochish('abc', 2500000) === ochish('abc', 2500000));   // true`,
  },
  game: {
    title: "O'yin yasash",
    words: "oyin*, game*, pygame, canvas, unity, roblox*, minecraft*",
    explain: "O'yin juda tez aylanadigan sikl: holatni o'zgartiradi, ekranni chizadi, tugmani tekshiradi. Birinchi o'yining matnli bo'lsa ham bo'ladi, asosiysi qoidalari ishlasin.",
    question: "O'yinchi qachon yutadi va qachon yutqazadi?",
    hint: "\"Sonni top\" o'yinidan boshla: kompyuter son o'ylaydi, sen topasan. Unda tasodifiy son, sikl va shart bor, katta o'yinlar ham shulardan quriladi.",
    lang: 'python',
    code: `import random

sir = random.randint(1, 100)
urinish = 0

while True:
    taxmin = int(input("1 dan 100 gacha son: "))
    urinish = urinish + 1
    if taxmin < sir:
        print("Kattaroq")
    elif taxmin > sir:
        print("Kichikroq")
    else:
        print(f"Topding! Urinishlar soni: {urinish}")
        break`,
  },
  ai: {
    title: "Sun'iy intellektni ulash",
    words: "suniy intellekt*, ai, chatgpt, gpt*, gemini, claude, openai, neyrotarmoq*, ollama",
    explain: "Sun'iy intellektni loyihangga API orqali ulaysan: savolni matn qilib yuborasan, javob ham matn bo'lib keladi. U ishonch bilan xato gapirishi mumkin, shuning uchun javobini tekshirish sening ishing.",
    question: "Javob noto'g'ri chiqsa, loyihangga nima bo'ladi?",
    hint: "Muhim qarorni unga topshirma, kalitni esa faqat serverda saqla. Xizmatlarning yosh qoidasi har xil: \"Katalog\"da yoshing bo'yicha filtrla. O'z kompyuteringda ishlaydigan Ollama kalit ham, hisob ham so'ramaydi.",
    lang: 'python',
    code: `import json, urllib.request

# Avval terminalda:  ollama run llama3.2
savol = {"model": "llama3.2", "prompt": "HTML nima? Bitta gap bilan ayt.", "stream": False}
sorov = urllib.request.Request(
    "http://localhost:11434/api/generate",
    json.dumps(savol).encode(),
    {"Content-Type": "application/json"},
)
with urllib.request.urlopen(sorov, timeout=120) as javob:
    print(json.load(javob)["response"])`,
  },
  debug: {
    title: "Xatoni topish",
    words: "ishlama*, xato*, error*, bug, buzil*, tiqilib*, chiqmayapti*, ochilmayapti*, tushunmayapman*",
    explain: "Xatoni to'rt qadamda topasan: xato matnini oxirigacha o'qi, u ko'rsatgan qatorni och, o'sha yerdagi qiymatni ekranga chiqar, bitta narsani o'zgartirib qayta sina.",
    question: "Xato matnida aynan nima yozilgan? To'liq nusxalab, shu yerga tashla.",
    hint: "Xato matni bo'lmasa, kodni yarmidan bo'lib tekshir: o'rtasiga `print(\"shu yergacha keldi\")` qo'y. Chiqsa, xato pastroqda, chiqmasa yuqoriroqda. Shunday qilib joyini tez topasan.",
    lang: 'python',
    code: `narx = "25000"
print("narx:", narx, type(narx))   # qiymati va turini ko'ramiz

jami = int(narx) * 2               # matn emas, son kerak edi
print("jami:", jami)`,
  },
} satisfies Record<string, Topic>;

/** Lessons for pasted error messages. {name} is what the message was about. Patterns: src/features/mentor/errors.ts. */
const errors = {
  name: {
    explain: "Python `{name}` degan nomni tanimayapti. Yo u hali yaratilmagan, yo yozilishida farq bor.",
    question: "`{name}` yuqoriroqdagi qatorda yaratilganmi va harflari aynan shundaymi?",
    hint: "Katta-kichik harf ham farq qiladi: `Ism` va `ism` ikkita boshqa nom. Bu matn bo'lishi kerak bo'lsa, qo'shtirnoqqa ol. Kutubxona bo'lsa, fayl boshida `import` borligini tekshir.",
    lang: 'python',
    code: `ism = "Dilnoza"   # avval yaratamiz
print(ism)        # keyin ishlatamiz`,
  },
  indent: {
    explain: "Python qator boshidagi bo'sh joylarga qarab qaysi kod nimaning ichida ekanini biladi. Shu qatorda bo'sh joy ortiqcha, kam yoki aralash.",
    question: "Undan oldingi qator `:` belgisi bilan tugaganmi?",
    hint: "Tugagan bo'lsa, keyingi qator 4 ta bo'sh joy ichkaridan boshlanadi. Tugamagan bo'lsa, yuqoridagi qator bilan bir chiziqda turadi. Tab va bo'sh joyni aralashtirma: hammasini o'chirib, 4 ta bo'sh joy qo'y.",
    lang: 'python',
    code: `yosh = 15

if yosh >= 13:
    print("Ichkarida: 4 ta bo'sh joy")

print("Tashqarida: bo'sh joysiz")`,
  },
  pySyntax: {
    explain: "Python bu qatorni o'qiy olmadi: belgi yetishmaydi yoki ortiqcha. Xatoning o'zi ko'rsatilgan qatorda yoki undan bitta yuqorida bo'ladi.",
    question: "Shu qatorda ochilgan hamma qavs va qo'shtirnoq yopilganmi?",
    hint: "Uch narsani tekshir: qavslar juft-juftmi, `if`, `for` va `def` qatorining oxirida `:` bormi, taqqoslashda ikkita tenglik `==` yozilganmi. Ko'rinmasa, yuqoridagi qatorga ham qara.",
    lang: 'python',
    code: `ball = 80

if ball == 80:                 # ikkita tenglik va oxirida ikki nuqta
    print("Ball:", str(ball))   # har bir qavs yopilgan`,
  },
  mixed: {
    explain: "Matn bilan sonni qo'shmoqchi bo'lyapsan. Python bunda nima qilishni bilmaydi: qo'shib hisoblasinmi yoki yonma-yon yozsinmi?",
    question: "Senga hisob kerakmi yoki ekranda yonma-yon turishi yetadimi?",
    hint: "Hisob kerak bo'lsa, matnni `int()` bilan songa aylantir. Yonma-yon chiqarish uchun f-matn ishlat yoki `print` ichida vergul bilan ajrat.",
    lang: 'python',
    code: `yosh = "14"

print(int(yosh) + 1)               # 15, hisob
print(f"Yoshing: {yosh}")          # yonma-yon
print("Yoshing:", yosh)            # bu ham bo'ladi`,
  },
  number: {
    explain: "Songa aylantirmoqchi bo'lgan matning son emas. Unda harf, bo'sh joy, vergul bor yoki u umuman bo'sh.",
    question: "Aylantirishdan oldin shu qiymatni ekranga chiqarsang, nima ko'rinadi?",
    hint: "`print(repr(qiymat))` bilan qara, shunda ko'rinmas belgilar ham chiqadi. Foydalanuvchi istalgan narsani yozishi mumkin, shuning uchun `try` ichida aylantir va xato bo'lsa qayta so'ra.",
    lang: 'python',
    code: `while True:
    matn = input("Yoshing: ")
    try:
        yosh = int(matn)
        break
    except ValueError:
        print("Faqat raqam yoz, masalan 14")

print("Kelasi yil:", yosh + 1)`,
  },
  index: {
    explain: "Ro'yxatda yo'q raqamdagi elementni so'rading. Sanash 0 dan boshlanadi, shuning uchun 3 ta elementning oxirgisi 2-raqamda turadi.",
    question: "Shu qatordan oldin `print(len(...))` yozsang, nechta element chiqadi?",
    hint: "Ro'yxat bo'sh bo'lib qolgan bo'lishi ham mumkin. Raqam bilan yurish o'rniga `for narsa in royxat` yoz, shunda chegaradan chiqib ketmaysan. Oxirgi element uchun `[-1]` ishlat.",
    lang: 'python',
    code: `ballar = [5, 4, 5]

for ball in ballar:       # raqamsiz, xavfsiz
    print(ball)

if ballar:                # bo'sh emasligini tekshiramiz
    print("Oxirgisi:", ballar[-1])`,
  },
  key: {
    explain: "Lug'atda `{name}` degan kalit yo'q. Kalit boshqacha yozilgan yoki bu safar ma'lumot kelmagan.",
    question: "Lug'atning o'zini ekranga chiqarsang, ichida qaysi kalitlar bor?",
    hint: "`print(malumot.keys())` bilan ko'r. Kalit ba'zan bo'lmasligi mumkin bo'lsa, `malumot.get(...)` ishlat: u xato chiqarmaydi, `None` yoki sen aytgan qiymatni qaytaradi.",
    lang: 'python',
    code: `kitob = {"nomi": "Sariq devni minib"}

print(kitob["nomi"])                   # bor kalit
print(kitob.get("narx", "narxi yo'q"))  # yo'q bo'lsa, xato chiqmaydi`,
  },
  none: {
    explain: "Qiymat o'rnida hech narsa yo'q (`None`), kod esa undan foydalanmoqchi. Demak, undan oldingi qadam natija bermagan.",
    question: "Bu qiymatni qaysi funksiya bergan va uning oxirida `return` bormi?",
    hint: "Qidiruv hech narsa topmasa ham `None` qaytadi. Ishlatishdan oldin tekshir: `if natija is None`. `append` va `sort` ham `None` qaytaradi, natijasini o'zgaruvchiga yozma.",
    lang: 'python',
    code: `def top(kitoblar, nomi):
    for kitob in kitoblar:
        if kitob == nomi:
            return kitob
    # topilmasa, funksiya None qaytaradi

natija = top(["Alpomish"], "Kecha va kunduz")
if natija is None:
    print("Topilmadi")
else:
    print(natija.upper())`,
  },
  attribute: {
    explain: "Bu narsada `{name}` degan xususiyat yoki amal yo'q. Yo nomi xato yozilgan, yo o'zgaruvchida sen kutgan narsa emas, boshqasi turibdi.",
    question: "`print(type(...))` shu o'zgaruvchi uchun nima deydi?",
    hint: "Masalan, matnda `append` yo'q, u ro'yxatniki. Faylingni kutubxona nomi bilan atagan bo'lsang (`random.py`), Python sening faylingni ochadi: nomini o'zgartir.",
    lang: 'python',
    code: `ismlar = "Ali"            # matn, append yo'q
ismlar = ["Ali"]          # ro'yxat
ismlar.append("Vali")
print(type(ismlar), ismlar)`,
  },
  module: {
    explain: "Python `{name}` kutubxonasini topmadi. U o'rnatilmagan yoki boshqa Python'ga o'rnatilgan.",
    question: "Uni o'rnatgan buyrug'ing xatosiz tugaganmi?",
    hint: "Terminalda aynan shu Python bilan o'rnat: `python -m pip install` va kutubxona nomi. Nomi ba'zan farq qiladi: `telebot` uchun `pyTelegramBotAPI` o'rnatiladi. O'z faylingni kutubxona nomi bilan atama.",
    lang: 'terminal',
    code: `python -m pip install requests
python -c "import requests; print(requests.__version__)"`,
  },
  nodeModule: {
    explain: "Node `{name}` modulini topmadi. U o'rnatilmagan yoki manzili xato yozilgan.",
    question: "Bu tayyor kutubxonami yoki o'zing yozgan faylmi?",
    hint: "Kutubxona bo'lsa, loyiha papkasida `npm install` va uning nomini yoz. O'z fayling bo'lsa, manzil `./` bilan boshlanadi va oxirida `.js` yoki `.mjs` turadi.",
    lang: 'terminal',
    code: `npm init -y            # package.json bo'lmasa, bir marta
npm install express
node server.mjs`,
  },
  file: {
    explain: "Dastur `{name}` faylini topmadi. U boshqa papkada yoki nomi boshqacha yozilgan.",
    question: "Terminal hozir qaysi papkada ochilgan?",
    hint: "Dastur faylni terminal turgan papkadan qidiradi, kod turgan papkadan emas. `ls` (Windows'da `dir`) bilan fayl ko'rinadimi, tekshir. Katta-kichik harf va kengaytma ham mos kelsin.",
    lang: 'python',
    code: `from pathlib import Path

papka = Path(__file__).parent        # kod turgan papka
fayl = papka / "malumot.txt"

if fayl.exists():
    print(fayl.read_text(encoding="utf-8"))
else:
    print("Fayl yo'q:", fayl)`,
  },
  zero: {
    explain: "Sonni nolga bo'lib bo'lmaydi. Bo'luvchi shu paytda 0 bo'lib qolgan.",
    question: "Bo'luvchi qayerdan keladi va u qachon 0 bo'lishi mumkin?",
    hint: "Ko'pincha ro'yxat bo'sh bo'lganda o'rtacha hisoblanadi. Bo'lishdan oldin tekshir va shu holat uchun alohida javob yoz.",
    lang: 'python',
    code: `ballar = []

if ballar:
    print("O'rtacha:", sum(ballar) / len(ballar))
else:
    print("Hali ball yo'q")`,
  },
  portBusy: {
    explain: "Bu port band: xuddi shu eshikda boshqa dastur turibdi. Odatda bu sening oldingi, yopilmay qolgan serveringning o'zi.",
    question: "Boshqa terminal oynasida server hali ishlab turmaganmi?",
    hint: "O'sha oynani topib, `Ctrl` va `C` ni bos. Topilmasa, serverni boshqa portda och, masalan 8001 da. Unda brauzerdagi va laboratoriyadagi manzilni ham o'zgartir.",
    lang: 'js',
    code: `import { createServer } from 'node:http';

const port = Number(process.env.PORT ?? 8001);   // boshqa port
createServer((sorov, javob) => javob.end('Salom!')).listen(port, () => console.log('Port:', port));`,
  },
  notDefined: {
    explain: "JavaScript `{name}` degan nomni tanimayapti. U yaratilmagan, boshqa blok ichida qolgan yoki harfi farq qiladi.",
    question: "`{name}` qayerda yaratilgan: shu funksiyaning ichidami yoki boshqasinikidami?",
    hint: "`let` va `const` faqat o'zi turgan jingalak qavs ichida ko'rinadi. Kerak bo'lsa, tashqariga chiqar. Boshqa fayldan kelsa, o'sha fayl oldinroq ulanganini yoki `import` borligini tekshir.",
    lang: 'js',
    code: `let jami = 0;                 // tashqarida yaratamiz

for (const narx of [12000, 8000]) {
  jami = jami + narx;         // ichkarida o'zgartiramiz
}

console.log(jami);            // 20000`,
  },
  undefinedRead: {
    explain: "`{name}` ni o'qimoqchi bo'lding, lekin nuqtadan oldingi narsaning o'zi yo'q (`undefined` yoki `null`).",
    question: "Nuqtadan oldingi o'zgaruvchini `console.log` qilsang, nima chiqadi?",
    hint: "Uch sabab ko'p uchraydi: element topilmagan (`querySelector` null qaytargan), ma'lumot hali kelmagan (`await` yo'q), maydon nomi boshqacha. Yo'q bo'lishi mumkin bo'lsa, `?.` belgisi xatoning oldini oladi.",
    lang: 'js',
    code: `const javob = { foydalanuvchi: { nick: 'dilshod' } };

console.log(javob.foydalanuvchi?.nick);        // dilshod
console.log(javob.buyurtma?.narx ?? "yo'q");   // xato emas, "yo'q"`,
  },
  notFunction: {
    explain: "`{name}` funksiya emas, sen esa uni qavs bilan chaqiryapsan.",
    question: "`console.log(typeof {name})` nima deydi?",
    hint: "Nomini tekshir: `addEventlistener` emas, `addEventListener`. Bitta nom bilan ham o'zgaruvchi, ham funksiya yaratgan bo'lsang, biri ikkinchisini yopib qo'yadi. Massiv amallari (`map`, `push`) faqat massivda bor.",
    lang: 'js',
    code: `const matn = 'olma,anor';
const mevalar = matn.split(',');          // endi bu massiv

console.log(Array.isArray(mevalar));      // true
console.log(mevalar.map((m) => m + '!')); // map ishlaydi`,
  },
  constant: {
    explain: "`const` bilan yaratilgan o'zgaruvchiga yangi qiymat berib bo'lmaydi.",
    question: "Bu qiymat dastur davomida o'zgarishi kerakmi?",
    hint: "Kerak bo'lsa, `const` ni `let` ga almashtir. Kerak bo'lmasa, yangi nom bilan alohida o'zgaruvchi yarat.",
    lang: 'js',
    code: `const narx = 25000;    // o'zgarmaydi
let jami = 0;          // o'zgaradi

jami = jami + narx;
console.log(jami);`,
  },
  badJson: {
    explain: "JSON kutilgan joyga boshqa narsa keldi. Ko'pincha bu bo'sh javob yoki `<` bilan boshlanadigan HTML xato sahifasi.",
    question: "Kelgan matnning o'zini ekranga chiqarsang, u nima bilan boshlanadi?",
    hint: "`<` bilan boshlansa, manzil noto'g'ri yoki server xato sahifasini qaytargan: avval javob kodini tekshir. `{` bilan boshlansa, JSON'ning o'zida xato bor: ortiqcha vergul yoki bittalik tirnoq.",
    lang: 'js',
    code: `const javob = await fetch('/api/kitoblar');
const matn = await javob.text();          // avval matn qilib olamiz

console.log(javob.status, matn.slice(0, 100));

const malumot = javob.ok ? JSON.parse(matn) : null;
console.log(malumot);`,
  },
  jsSyntax: {
    explain: "Brauzer yoki Node bu kodni o'qiy olmadi: qavs, qo'shtirnoq yoki vergul yetishmaydi yoki ortiqcha.",
    question: "Xato ko'rsatgan qatordan yuqorida ochilib, yopilmay qolgan qavs bormi?",
    hint: "Ochilgan har bir `{`, `(` va `[` ning jufti bo'lsin. Matn ichida `'` belgisi bo'lsa (masalan, yo'q), matnni qo'shtirnoqqa ol. JavaScript faylida `<script>` tegi yozilmaydi.",
    lang: 'js',
    code: `const xabar = "Bunday kitob yo'q";   // ichida ' bor, shuning uchun "..."

function salom(ism) {
  console.log('Salom, ' + ism);
}                                     // har bir { ning jufti bor

salom('Dilnoza');
console.log(xabar);`,
  },
  modules: {
    explain: "JavaScript'da faylni ulashning ikki usuli bor: eskisi `require`, yangisi `import`. Faylingda ikkalasi aralashib ketgan.",
    question: "Loyihangda `package.json` bormi va unda `\"type\"` qatori yozilganmi?",
    hint: "Eng osoni: fayl nomini `.mjs` qil va hamma joyda `import` ishlat. Brauzerda esa skriptni `type=\"module\"` bilan ula.",
    lang: 'js',
    code: `// dastur.mjs
import { readFile } from 'node:fs/promises';

const matn = await readFile('dastur.mjs', 'utf8');
console.log(matn.length);`,
  },
  refused: {
    explain: "Manzil to'g'ri, lekin o'sha portda hech kim javob bermadi. Server ishlamayapti yoki boshqa portda turibdi.",
    question: "Serverning terminalida hozir nima yozilgan: ishlab turibdimi yoki xato bilan to'xtaganmi?",
    hint: "Serverni qayta ishga tushir va chiqargan port raqamini manzildagisi bilan solishtir. Laboratoriya boshqa kompyuterda bo'lsa, `localhost` unga ko'rinmaydi: tunnel yoki namuna server kerak.",
    lang: 'terminal',
    code: `# 1-terminal: server ishlab tursin
node server.mjs

# 2-terminal: javob beryaptimi?
curl -i http://localhost:8000/salom`,
  },
  cors: {
    explain: "Brauzer boshqa saytdan kelgan javobni sahifangga bermadi. Bu himoya: ruxsatni o'sha serverning o'zi, maxsus sarlavha bilan beradi.",
    question: "So'rov yuborayotgan server senikimi yoki birovnikimi?",
    hint: "Seniki bo'lsa, javobga `Access-Control-Allow-Origin` sarlavhasini qo'sh va faqat o'z saytingni yoz. Birovniki bo'lsa, so'rovni sahifadan emas, o'z serveringdan yubor. Sahifani faylni bosib emas, server orqali och.",
    lang: 'js',
    code: `import { createServer } from 'node:http';

createServer((sorov, javob) => {
  javob.setHeader('Access-Control-Allow-Origin', 'https://mening-saytim.uz');
  javob.setHeader('Content-Type', 'application/json');
  javob.end(JSON.stringify({ xabar: 'Salom' }));
}).listen(8000);`,
  },
  network: {
    explain: "So'rov serverga yetib bormadi. Internet yo'q, manzil xato yoki brauzer uni to'sib qo'ygan.",
    question: "Shu manzilni brauzerning alohida oynasida ochsang, nima ko'rinadi?",
    hint: "Ochilmasa, manzilni harfma-harf tekshir. Ochilsa, sabab ko'pincha boshqa saytdan so'rash qoidasi (CORS) yoki `https` sahifadan `http` manzilga so'rov. Xatoni ushlab, foydalanuvchiga tushunarli gap ko'rsat.",
    lang: 'js',
    code: `try {
  const javob = await fetch('https://api.open-meteo.com/v1/forecast?latitude=41.31&longitude=69.28&current=temperature_2m');
  console.log(await javob.json());
} catch (xato) {
  console.log('Internet yoki manzilni tekshir:', xato.message);
}`,
  },
  botTwice: {
    explain: "Bitta token bilan ikkita bot dasturi ishlab turibdi. Telegram yangiliklarni faqat bittasiga beradi, shuning uchun ular bir-birini uzib qo'yyapti.",
    question: "Bot yana qayerda ishlab turibdi: boshqa terminal, telefon yoki hostingda emasmi?",
    hint: "Ortiqchasini to'xtat. Avval webhook o'rnatgan bo'lsang, uni o'chir: webhook va `getUpdates` birga ishlamaydi. Do'sting ham shu token bilan ishlayotgan bo'lsa, unga alohida bot och.",
    lang: 'python',
    code: `import os, urllib.request

# Webhook'ni o'chiradi, shundan keyin getUpdates ishlaydi
manzil = "https://api.telegram.org/bot" + os.environ["BOT_TOKEN"] + "/deleteWebhook"
with urllib.request.urlopen(manzil, timeout=20) as javob:
    print(javob.read().decode())`,
  },
  botToken: {
    explain: "Telegram tokeningni tanimadi. U to'liq nusxalanmagan, eskirgan yoki o'rnida boshqa narsa turibdi.",
    question: "Tokenda ikki nuqta (`:`) bormi va boshi-oxirida bo'sh joy qolmaganmi?",
    hint: "@BotFather'da botingni tanlab, tokenni qaytadan nusxala. Token kimgadir ko'rinib qolgan bo'lsa, yangisini ol. Menga tokenning o'zini yozma, shart emas.",
    lang: 'python',
    code: `import os

token = os.environ.get("BOT_TOKEN", "").strip()
print("Ikki nuqta bormi:", ":" in token)
print("Uzunligi:", len(token))   # o'zini emas, uzunligini chiqaramiz`,
  },
  gitRepo: {
    explain: "Terminal turgan papkada git tarixi yo'q. Yo boshqa papkadasan, yo hali `git init` qilinmagan.",
    question: "`pwd` (Windows'da `cd`) hozir qaysi papkani ko'rsatyapti?",
    hint: "Loyihang papkasiga o't: `cd` va papka nomi. Loyiha yangi bo'lsa, o'sha yerda bir marta `git init` qil.",
    lang: 'terminal',
    code: `cd loyiham
git init
git status`,
  },
  gitConflict: {
    explain: "Bitta joyni ikki kishi (yoki sen ikki kompyuterda) har xil o'zgartirgan. Git qaysi biri to'g'riligini bilmay, sendan so'rayapti.",
    question: "Faylda `<<<<<<<` va `>>>>>>>` belgilari orasida nima turibdi?",
    hint: "Yuqoridagisi sening o'zgarishing, `=======` dan pastdagisi ikkinchisi. Keraklisini qoldir yoki ikkalasini birlashtir, belgilarni o'chir. Keyin kodni ishga tushirib ko'r va saqla.",
    lang: 'terminal',
    code: `git status              # qaysi fayllarda to'qnashuv bor
# fayllarni tuzatib bo'lgach:
git add .
git commit -m "Ikki o'zgarish birlashtirildi"`,
  },
  gitRejected: {
    explain: "GitHub'da senda yo'q o'zgarish bor. Git uni o'chirib yubormaslik uchun yuborishni to'xtatdi.",
    question: "Loyihani boshqa kompyuterdan yoki GitHub saytining o'zidan o'zgartirganmisan?",
    hint: "Avval o'sha o'zgarishni o'zingga ol, keyin yubor. `--force` ishlatma: u boshqalarning ishini o'chirib yuborishi mumkin.",
    lang: 'terminal',
    code: `git pull --rebase
git push`,
  },
  noTable: {
    explain: "Bazada `{name}` jadvali yo'q. U hali yaratilmagan yoki dastur boshqa baza faylini ochyapti.",
    question: "Jadvalni yaratadigan kod birinchi so'rovdan oldin ishlayaptimi?",
    hint: "SQLite yo'q faylni jimgina yangidan yaratadi, shuning uchun manzil xato bo'lsa, bo'sh baza ochiladi. Fayl qayerdaligini tekshir va dastur boshida `CREATE TABLE IF NOT EXISTS` ishlat.",
    lang: 'python',
    code: `import os, sqlite3

fayl = "kitoblar.db"
print("Baza fayli:", os.path.abspath(fayl))

baza = sqlite3.connect(fayl)
baza.execute("CREATE TABLE IF NOT EXISTS kitob (id INTEGER PRIMARY KEY, nomi TEXT)")
print(baza.execute("SELECT count(*) FROM kitob").fetchone())`,
  },
  sqlSyntax: {
    explain: "Baza so'rovni o'qiy olmadi. Xato matnidagi so'z adashgan joydan keyin turadi: undan oldingi qismga qara.",
    question: "So'rovga qiymatlarni qanday qo'shyapsan: matnni yopishtiribmi yoki `?` belgisi bilanmi?",
    hint: "Yopishtirsang, matn ichidagi `'` so'rovni buzadi, yomon niyatli odam esa bazangni o'chirib yuborishi mumkin. `?` qo'y va qiymatlarni alohida ber.",
    lang: 'python',
    code: `import sqlite3

baza = sqlite3.connect(":memory:")
baza.execute("CREATE TABLE kitob (nomi TEXT)")

nomi = "O'tkan kunlar"                                   # ichida ' bor
baza.execute("INSERT INTO kitob (nomi) VALUES (?)", (nomi,))
print(baza.execute("SELECT nomi FROM kitob WHERE nomi = ?", (nomi,)).fetchone())`,
  },
} satisfies Record<string, Lesson>;

/** What an HTTP status means and where to look. The question depends on whose mistake it is. */
const http = {
  400: { explain: "`400` degani: so'rovning o'zi noto'g'ri. Maydon yetishmaydi yoki JSON buzilgan.", hint: "Yuborayotgan ma'lumotingni yuborishdan oldin ekranga chiqar va xizmat hujjatidagi namuna bilan solishtir." },
  401: { explain: "`401` degani: server seni tanimadi. Kalit yo'q yoki noto'g'ri.", hint: "`Authorization` sarlavhasini tekshir: Bearer yoki Basic so'zidan keyin bitta bo'sh joy bormi, kalit to'liq nusxalanganmi?" },
  403: { explain: "`403` degani: server seni tanidi, lekin bu ishga ruxsat bermadi.", hint: "Kalitingning huquqlarini va xizmatning qoidalarini tekshir. Ba'zi amallar faqat hisob egasiga ochiq bo'ladi." },
  404: { explain: "`404` degani: bunday manzil topilmadi.", hint: "Manzilni harfma-harf solishtir: katta-kichik harf, ortiqcha `/`, tushib qolgan harf. O'z serveringda shu manzil uchun kod yozilganmi?" },
  405: { explain: "`405` degani: manzil bor, lekin usul noto'g'ri. Masalan, POST kerak joyga GET yuborilgan.", hint: "Manzilni brauzerda ochsang, u doim GET yuboradi. `fetch` ichida `method: 'POST'` yozilganini tekshir." },
  413: { explain: "`413` degani: yuborgan narsang juda katta.", hint: "Rasmni kichraytir yoki serverdagi chegarani ko'r. Katta faylni bo'laklab yuborsa ham bo'ladi." },
  429: { explain: "`429` degani: juda tez-tez so'rov yubording, server sendan kutishni so'rayapti.", hint: "So'rovlar orasida kut. Bir marta olingan javobni saqlab, qayta ishlat, har safar yangidan so'rama." },
  500: { explain: "`500` degani: server ishlayotgan paytda dasturning ichida xato bo'ldi.", hint: "Serverning terminalini och. Oxirgi qatorda xato nomi, undan yuqorida fayl va qator raqami turadi. O'sha matnni menga tashlasang, tushuntiraman." },
  502: { explain: "`502` degani: oradagi server (tunnel yoki proksi) dasturingdan javob ololmadi.", hint: "Dasturing ishlab turibdimi va port raqami to'g'rimi, shuni tekshir. Dastur yiqilgan bo'lsa, terminalda xatosi turadi." },
  503: { explain: "`503` degani: server hozir javob berolmayapti. U band yoki uxlab yotibdi.", hint: "Bepul hostinglarda dastur uxlab qoladi, birinchi so'rov uni uyg'otadi. Bir daqiqadan keyin qayta urinib ko'r." },
  504: { explain: "`504` degani: javobni uzoq kutib, sabri tugadi.", hint: "Qaysi ish uzoq ketayotganini top: katta sikl, sekin API yoki bazaga og'ir so'rov. Shu joyning oldiga va keyiniga vaqtni chiqarib ko'r." },
} satisfies Record<number, { explain: string; hint: string }>;

const httpQuestions = {
  client: "So'rovni qaysi manzilga va qaysi usulda (GET yoki POST) yuboryapsan?",
  server: "Server terminalida oxirgi qatorda nima yozilgan?",
};

/** Stands in for {name} when the message did not say it. */
const noName = "bu nom";

const lessons = { topics, errors, http, httpQuestions, noName };

export default lessons;
