/*
Do'kon bot: Telegramda sinov to'lovini qabul qiladi.

Kerak:            Node.js 20 yoki yangisi. Boshqa hech narsa o'rnatilmaydi.
Ishga tushirish:  node bot.mjs

Kod uch qismdan iborat:
  1. SOZLAMALAR  kalitlar va bot tokeni
  2. TO'LOV      Payme va Click uslubidagi so'rovlarga javob. Uni o'z loyihangga ko'chirsang bo'ladi
  3. BOT         mahsulotlar va xabarlar. Shu yerini o'zingnikiga almashtir
*/

import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';

// ============================================================
//  1. SOZLAMALAR
// ============================================================

// Kalitlar laboratoriyadan olingan. Kodni GitHub'ga qo'yishdan oldin ularni alohida faylga ko'chir.
const LAB_URL = '__LAB_URL__';
const MERCHANT_ID = '__MERCHANT_ID__';
const PAYME_KEY = '__PAYME_KEY__';
const ACCOUNT_FIELD = '__ACCOUNT_FIELD__';
const CLICK_SERVICE_ID = '__CLICK_SERVICE_ID__';
const CLICK_MERCHANT_ID = '__CLICK_MERCHANT_ID__';
const CLICK_SECRET = '__CLICK_SECRET__';

// @BotFather bergan tokenni qo'shtirnoq ichiga yoz. Uni hech kimga ko'rsatma.
const BOT_TOKEN = '';
const TELEGRAM_API = 'https://api.telegram.org';

const PORT = Number(process.env.PORT ?? 8000);
const DATA_FILE = process.env.DATA_FILE ?? 'bot.json';

// >>> TO'LOV
// ============================================================
//  2. TO'LOV (saytda ham, botda ham bir xil)
// ============================================================

// ---------- Baza: buyurtma va to'lovlar bitta JSON faylda ----------

const db = existsSync(DATA_FILE) ? JSON.parse(readFileSync(DATA_FILE, 'utf8')) : { orders: {}, payments: [] };

function save() {
  // Avval yangi fayl, keyin almashtirish: yozish yarmida uzilsa ham baza buzilmaydi.
  writeFileSync(`${DATA_FILE}.tmp`, JSON.stringify(db, null, 2));
  renameSync(`${DATA_FILE}.tmp`, DATA_FILE);
}

function newOrder(title, price, extra = {}) {
  const orderId = randomBytes(4).toString('hex'); // taxmin qilib bo'lmaydigan raqam
  db.orders[orderId] = { title, price, status: 'new', ...extra };
  save();
  return orderId;
}

function findOrder(orderId) {
  // "Integratsiyamni tekshir" KC-TEST- bilan boshlanadigan, 1 000 so'mlik buyurtma so'raydi.
  // Haqiqiy do'konda shu qatorni o'chirib tashla.
  if (orderId.startsWith('KC-TEST-')) db.orders[orderId] ??= { title: 'Sinov', price: 1000, status: 'new' };

  return Object.hasOwn(db.orders, orderId) ? db.orders[orderId] : undefined;
}

const findPayment = (system, externalId) =>
  db.payments.find((payment) => payment.system === system && payment.external_id === externalId);

function openPayment(system, externalId, orderId, theirTime) {
  const payment = {
    id: db.payments.length + 1,
    system,
    external_id: externalId,
    order_id: orderId,
    amount: db.orders[orderId].price * 100, // tiyinda
    time: theirTime,
    state: 1,
    reason: null,
    create_time: Date.now(),
    perform_time: 0,
    cancel_time: 0,
  };
  db.payments.push(payment);
  db.orders[orderId].status = 'waiting';
  save();
  return payment;
}

function finishPayment(payment) {
  payment.state = 2;
  payment.perform_time = Date.now();
  db.orders[payment.order_id].status = 'paid';
  save();
  orderPaid(payment.order_id); // 3-qismda: mahsulotni berish
}

function cancelPayment(payment, reason) {
  const order = db.orders[payment.order_id];
  if (payment.state === 2) {
    payment.state = -2; // to'langan pul qaytarildi
    order.status = 'cancelled';
  } else {
    payment.state = -1;
    if (order.status === 'waiting') order.status = 'new'; // buyurtma bo'shadi, qayta to'lasa bo'ladi
  }
  payment.reason = reason;
  payment.cancel_time = Date.now();
  save();
}

// Ikki matnni xavfsiz solishtirish: javob vaqti kalit haqida hech narsa aytib qo'ymaydi.
const hash = (text) => createHash('sha256').update(text).digest();
const isSame = (a, b) => timingSafeEqual(hash(a), hash(b));

// ---------- Payme uslubi: JSON keladi, JSON qaytadi ----------

const PAYME_LIFETIME = 12 * 60 * 60 * 1000; // to'lov 12 soatda yakunlanmasa, kuchini yo'qotadi

class PaymeError extends Error {
  constructor(code, text, data = null) {
    super(text);
    this.code = code;
    this.data = data;
  }
}

function paymeOrder(params) {
  const orderId = String(params.account?.[ACCOUNT_FIELD] ?? '');
  const order = findOrder(orderId);
  if (!order) throw new PaymeError(-31050, 'Buyurtma topilmadi', ACCOUNT_FIELD);
  if (order.status !== 'new') throw new PaymeError(-31051, "Buyurtma band yoki to'langan", ACCOUNT_FIELD);
  // so'm emas, tiyin keladi
  if (params.amount !== order.price * 100) throw new PaymeError(-31001, "Summa noto'g'ri");
  return orderId;
}

function paymePayment(params) {
  const payment = findPayment('payme', params.id);
  if (!payment) throw new PaymeError(-31003, 'Tranzaksiya topilmadi');
  return payment;
}

function refuseIfOld(payment) {
  if (Date.now() - payment.create_time > PAYME_LIFETIME) {
    cancelPayment(payment, 4);
    throw new PaymeError(-31008, "Tranzaksiya vaqti o'tgan");
  }
}

const paymeMethods = {
  // 1-qadam: shu buyurtmani to'lasa bo'ladimi?
  CheckPerformTransaction(params) {
    paymeOrder(params);
    return { allow: true };
  },

  // 2-qadam: tranzaksiya ochiladi, buyurtma band bo'ladi
  CreateTransaction(params) {
    let payment = findPayment('payme', params.id);
    if (!payment) {
      const orderId = paymeOrder(params);
      if (Date.now() - params.time > PAYME_LIFETIME) throw new PaymeError(-31008, "Tranzaksiya vaqti o'tgan");
      payment = openPayment('payme', params.id, orderId, params.time);
    } else if (payment.state === 1) {
      refuseIfOld(payment);
    } else {
      throw new PaymeError(-31008, 'Tranzaksiya yopilgan');
    }
    return { create_time: payment.create_time, transaction: String(payment.id), state: payment.state };
  },

  // 3-qadam: pul o'tdi
  PerformTransaction(params) {
    const payment = paymePayment(params);
    if (payment.state === 1) {
      refuseIfOld(payment);
      if (db.orders[payment.order_id].status === 'paid') {
        throw new PaymeError(-31008, "Buyurtma boshqa yo'l bilan to'langan");
      }
      finishPayment(payment);
    } else if (payment.state !== 2) {
      throw new PaymeError(-31008, 'Tranzaksiya bekor qilingan');
    }
    // Takror so'rovda ham birinchi javobning o'zi qaytadi.
    return { transaction: String(payment.id), perform_time: payment.perform_time, state: payment.state };
  },

  // To'lov bekor qilindi yoki pul qaytarildi
  CancelTransaction(params) {
    const payment = paymePayment(params);
    if (payment.state > 0) cancelPayment(payment, params.reason ?? null);
    return { transaction: String(payment.id), cancel_time: payment.cancel_time, state: payment.state };
  },

  CheckTransaction(params) {
    const { id, create_time, perform_time, cancel_time, state, reason } = paymePayment(params);
    return { create_time, perform_time, cancel_time, transaction: String(id), state, reason };
  },

  GetStatement({ from, to }) {
    const found = db.payments.filter(({ system, time }) => system === 'payme' && time >= from && time <= to);
    return {
      transactions: found
        .sort((a, b) => a.time - b.time)
        .map(({ id, external_id, order_id, time, amount, create_time, perform_time, cancel_time, state, reason }) => ({
          id: external_id,
          time,
          amount,
          account: { [ACCOUNT_FIELD]: order_id },
          create_time,
          perform_time,
          cancel_time,
          transaction: String(id),
          state,
          reason,
        })),
    };
  },
};

function answerPayme(authorization, body) {
  let id = null;
  try {
    // Birinchi ish: so'rov haqiqatan to'lov tizimidanmi?
    const right = `Basic ${Buffer.from(`Paycom:${PAYME_KEY}`).toString('base64')}`;
    if (!isSame(authorization, right)) throw new PaymeError(-32504, "Kalit noto'g'ri");

    let request;
    try {
      request = JSON.parse(body);
    } catch {
      throw new PaymeError(-32700, 'JSON buzilgan');
    }
    id = request?.id ?? null;
    if (!Object.hasOwn(paymeMethods, request?.method)) throw new PaymeError(-32601, 'Metod topilmadi');

    const result = paymeMethods[request.method](request.params ?? {});
    return { jsonrpc: '2.0', id, result };
  } catch (error) {
    const known = error instanceof PaymeError;
    if (!known) console.error(error); // xatoni terminalda ko'rasan
    const code = known ? error.code : -32400;
    const text = known ? error.message : 'Serverda xato';
    return { jsonrpc: '2.0', id, error: { code, message: { uz: text, ru: text, en: text }, data: error.data ?? null } };
  }
}

// ---------- Click uslubi: forma keladi, JSON qaytadi ----------

/** So'rovdagi qiymatlar va maxfiy kalitdan yasalgan imzo. Tartibi muhim. */
function clickSign(form) {
  let text = form.click_trans_id + form.service_id + CLICK_SECRET + form.merchant_trans_id;
  if (form.action === '1') text += form.merchant_prepare_id;
  text += form.amount + form.action + form.sign_time;
  return createHash('md5').update(text).digest('hex');
}

function answerClick(body) {
  const form = Object.fromEntries(new URLSearchParams(body));
  const reply = (error, note, extra = {}) => ({
    click_trans_id: form.click_trans_id,
    merchant_trans_id: form.merchant_trans_id,
    ...extra,
    error,
    error_note: note,
  });

  const needed = ['click_trans_id', 'service_id', 'merchant_trans_id', 'amount', 'action', 'error'];
  needed.push('sign_time', 'sign_string');
  if (form.action === '1') needed.push('merchant_prepare_id');
  if (needed.some((name) => !form[name])) return reply(-8, "So'rovda maydon yetishmaydi");
  if (!isSame(form.sign_string, clickSign(form))) return reply(-1, "Imzo noto'g'ri");
  if (form.action !== '0' && form.action !== '1') return reply(-3, "Bunday amal yo'q");

  const order = findOrder(form.merchant_trans_id);
  if (!order) return reply(-5, 'Buyurtma topilmadi');
  const amountIsRight = Math.abs(Number(form.amount) - order.price) < 0.01; // so'mda keladi
  let payment = findPayment('click', form.click_trans_id);

  // 1-qadam, Prepare: shu buyurtmani to'lasa bo'ladimi?
  if (form.action === '0') {
    if (order.status === 'paid') return reply(-4, "Buyurtma to'langan");
    if (!amountIsRight) return reply(-2, "Summa noto'g'ri");
    if (order.status === 'cancelled') return reply(-9, 'Buyurtma bekor qilingan');
    payment ??= openPayment('click', form.click_trans_id, form.merchant_trans_id, Date.now());
    if (payment.state !== 1) return reply(-9, "To'lov bekor qilingan");
    return reply(0, 'Success', { merchant_prepare_id: payment.id });
  }

  // 2-qadam, Complete: pul o'tdimi?
  if (!payment || String(payment.id) !== form.merchant_prepare_id) return reply(-6, 'Tranzaksiya topilmadi');
  if (payment.state === 2) return reply(-4, "Buyurtma to'langan");
  if (!amountIsRight) return reply(-2, "Summa noto'g'ri");
  if (payment.state < 0) return reply(-9, "To'lov bekor qilingan");
  if (Number(form.error) < 0) {
    cancelPayment(payment, 3); // kartadan pul yechilmadi
    return reply(-9, "To'lov bekor qilindi");
  }
  if (order.status === 'paid') return reply(-4, "Buyurtma boshqa yo'l bilan to'langan");
  finishPayment(payment);
  return reply(0, 'Success', { merchant_prepare_id: payment.id, merchant_confirm_id: payment.id });
}

// ---------- To'lov havolalari ----------

function paymeLink(orderId, returnUrl) {
  const amount = db.orders[orderId].price * 100; // tiyinda
  const text = `m=${MERCHANT_ID};ac.${ACCOUNT_FIELD}=${orderId};a=${amount};l=uz;c=${returnUrl}`;
  return `${LAB_URL}/pay/payme/${Buffer.from(text).toString('base64')}`;
}

function clickLink(orderId, returnUrl) {
  const query = new URLSearchParams({
    service_id: CLICK_SERVICE_ID,
    merchant_id: CLICK_MERCHANT_ID,
    amount: db.orders[orderId].price.toFixed(2), // so'mda
    transaction_param: orderId,
    return_url: returnUrl,
  });
  return `${LAB_URL}/pay/click?${query}`;
}

// ---------- To'lov tizimi murojaat qiladigan manzillar ----------

async function readBody(request) {
  const parts = [];
  let size = 0;
  for await (const part of request) {
    size += part.length;
    if (size > 100_000) throw new Error("So'rov juda katta");
    parts.push(part);
  }
  return Buffer.concat(parts).toString('utf8');
}

function send(response, status, kind, text, headers = {}) {
  response.writeHead(status, { 'content-type': `${kind}; charset=utf-8`, ...headers });
  response.end(text);
}

/** Server yasaydi. To'lovga aloqador bo'lmagan so'rovlar `others` ga boradi. */
function startServer(others) {
  const server = createServer(async (request, response) => {
    try {
      const body = await readBody(request);
      // Xato bo'lsa ham HTTP 200 qaytadi: xatoning o'zi JSON ichida.
      const sendJson = (data) => send(response, 200, 'application/json', JSON.stringify(data));
      const isPost = request.method === 'POST';
      console.log(request.method, request.url);
      if (isPost && request.url === '/payme') sendJson(answerPayme(request.headers.authorization ?? '', body));
      else if (isPost && ['/click/prepare', '/click/complete'].includes(request.url)) sendJson(answerClick(body));
      else others(request, response, body);
    } catch (error) {
      console.error(error);
      if (!response.headersSent) send(response, 500, 'text/plain', 'Serverda xato');
    }
  });
  server.listen(PORT, '127.0.0.1');
}

// <<< TO'LOV

// ============================================================
//  3. BOT
// ============================================================

const PRODUCTS = [
  { title: 'Python darslari (PDF)', price: 25000 },
  { title: "Stikerlar to'plami", price: 12000 },
  { title: "O'yin uchun musiqa", price: 40000 },
];

const som = (price) => `${String(price).replace(/\B(?=(\d{3})+$)/g, ' ')} so'm`;

/** Telegram'ga bitta so'rov yuboradi va javobini qaytaradi. */
async function telegram(method, params = {}) {
  const response = await fetch(`${TELEGRAM_API}/bot${BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(params),
    signal: AbortSignal.timeout(70_000),
  });
  const answer = await response.json();
  if (!answer.ok) throw new Error(`Telegram: ${answer.description}`);
  return answer.result;
}

/** Pul kelganda bir marta chaqiriladi. Mahsulotni shu yerda berasan. */
function orderPaid(orderId) {
  const order = db.orders[orderId];
  if (!order.chat_id) return; // bu tekshiruv uchun ochilgan sinov buyurtmasi
  const text = `To'lov qabul qilindi! Mahsuloting: ${order.title}`;
  // Javobini kutmaymiz: to'lov tizimi Telegram sababli kutib qolmasin.
  telegram('sendMessage', { chat_id: order.chat_id, text }).catch(console.error);
}

async function showProducts(chatId) {
  const buttons = PRODUCTS.map((product, number) => [
    { text: `${product.title}: ${som(product.price)}`, callback_data: `buy:${number}` },
  ]);
  await telegram('sendMessage', { chat_id: chatId, text: 'Salom! Nima olasan?', reply_markup: { inline_keyboard: buttons } });
}

async function buy(chatId, product) {
  const orderId = newOrder(product.title, product.price, { chat_id: chatId });
  const back = `https://t.me/${botName}`;
  const links = [
    ["Payme uslubida to'lash", paymeLink(orderId, back)],
    ["Click uslubida to'lash", clickLink(orderId, back)],
  ];
  const text = `${product.title}, ${som(product.price)}. Buyurtma: ${orderId}`;
  if (LAB_URL.startsWith('https://')) {
    const buttons = links.map(([title, url]) => [{ text: title, url }]);
    await telegram('sendMessage', { chat_id: chatId, text, reply_markup: { inline_keyboard: buttons } });
  } else {
    // Telegram tugmaga localhost manzilini qo'ydirmaydi, shuning uchun oddiy matn yuboramiz.
    const lines = links.map(([title, url]) => `${title}:\n${url}`);
    await telegram('sendMessage', { chat_id: chatId, text: [text, ...lines].join('\n\n') });
  }
}

async function handle(update) {
  if (update.callback_query) {
    const { id, data = '', message } = update.callback_query;
    await telegram('answerCallbackQuery', { callback_query_id: id });
    const product = data.startsWith('buy:') && PRODUCTS[Number(data.slice(4))];
    if (product) await buy(message.chat.id, product);
  } else if (update.message) {
    await showProducts(update.message.chat.id);
  }
}

async function listenTelegram() {
  let offset = 0;
  while (true) {
    try {
      // Yangi xabar kelguncha 50 soniyagacha kutadi.
      for (const update of await telegram('getUpdates', { offset, timeout: 50 })) {
        offset = update.update_id + 1;
        await handle(update);
      }
    } catch (error) {
      console.error(error);
      await new Promise((done) => setTimeout(done, 3000)); // internet uzilgan bo'lsa, qayta urinamiz
    }
  }
}

if (!BOT_TOKEN) {
  console.log("Avval @BotFather'dan token ol va uni BOT_TOKEN ga yoz.");
  process.exit(1);
}
const botName = (await telegram('getMe')).username;
startServer((_request, response) => send(response, 404, 'text/plain', "Bunday sahifa yo'q"));
console.log(`Bot ishlayapti: https://t.me/${botName}`);
console.log(`To'lov serveri: http://localhost:${PORT}  (to'xtatish: Ctrl+C)`);
listenTelegram();
