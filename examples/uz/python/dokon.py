"""
Raqamli do'kon: sinov to'lovini qabul qiladigan sayt.

Kerak:            Python 3.9 yoki yangisi. Boshqa hech narsa o'rnatilmaydi.
Ishga tushirish:  python dokon.py   (Mac va Linuxda python3 dokon.py)
Keyin och:        http://localhost:8000

Kod uch qismdan iborat:
  1. SOZLAMALAR  kalitlar
  2. TO'LOV      Payme va Click uslubidagi so'rovlarga javob. Uni o'z loyihangga ko'chirsang bo'ladi
  3. DO'KON      mahsulotlar va sahifalar. Shu yerini o'zingnikiga almashtir
"""

import base64
import hashlib
import hmac
import html
import json
import os
import secrets
import threading
import time
import traceback
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qsl, urlencode

# ============================================================
#  1. SOZLAMALAR
# ============================================================

# Kalitlar laboratoriyadan olingan. Kodni GitHub'ga qo'yishdan oldin ularni alohida faylga ko'chir.
LAB_URL = "__LAB_URL__"
MERCHANT_ID = "__MERCHANT_ID__"
PAYME_KEY = "__PAYME_KEY__"
ACCOUNT_FIELD = "__ACCOUNT_FIELD__"
CLICK_SERVICE_ID = "__CLICK_SERVICE_ID__"
CLICK_MERCHANT_ID = "__CLICK_MERCHANT_ID__"
CLICK_SECRET = "__CLICK_SECRET__"

PORT = int(os.environ.get("PORT", "8000"))
DATA_FILE = os.environ.get("DATA_FILE", "dokon.json")

# >>> TO'LOV
# ============================================================
#  2. TO'LOV (saytda ham, botda ham bir xil)
# ============================================================

# ---------- Baza: buyurtma va to'lovlar bitta JSON faylda ----------

lock = threading.RLock()  # ikki so'rov birga kelsa, navbat bilan ishlaydi


def load():
    if not os.path.exists(DATA_FILE):
        return {"orders": {}, "payments": []}
    with open(DATA_FILE, encoding="utf-8") as file:
        return json.load(file)


def save():
    # Avval yangi fayl, keyin almashtirish: yozish yarmida uzilsa ham baza buzilmaydi.
    with open(DATA_FILE + ".tmp", "w", encoding="utf-8") as file:
        json.dump(db, file, ensure_ascii=False, indent=2)
    os.replace(DATA_FILE + ".tmp", DATA_FILE)


db = load()


def now_ms():
    return int(time.time() * 1000)


def new_order(title, price, **extra):
    order_id = secrets.token_hex(4)  # taxmin qilib bo'lmaydigan raqam
    with lock:
        db["orders"][order_id] = {"title": title, "price": price, "status": "new", **extra}
        save()
    return order_id


def find_order(order_id):
    # "Integratsiyamni tekshir" KC-TEST- bilan boshlanadigan, 1 000 so'mlik buyurtma so'raydi.
    # Haqiqiy do'konda shu ikki qatorni o'chirib tashla.
    if order_id.startswith("KC-TEST-") and order_id not in db["orders"]:
        db["orders"][order_id] = {"title": "Sinov", "price": 1000, "status": "new"}

    return db["orders"].get(order_id)


def find_payment(system, external_id):
    for payment in db["payments"]:
        if payment["system"] == system and payment["external_id"] == external_id:
            return payment
    return None


def open_payment(system, external_id, order_id, their_time):
    payment = {
        "id": len(db["payments"]) + 1,
        "system": system,
        "external_id": external_id,
        "order_id": order_id,
        "amount": db["orders"][order_id]["price"] * 100,  # tiyinda
        "time": their_time,
        "state": 1,
        "reason": None,
        "create_time": now_ms(),
        "perform_time": 0,
        "cancel_time": 0,
    }
    db["payments"].append(payment)
    db["orders"][order_id]["status"] = "waiting"
    save()
    return payment


def finish_payment(payment):
    payment["state"] = 2
    payment["perform_time"] = now_ms()
    db["orders"][payment["order_id"]]["status"] = "paid"
    save()
    order_paid(payment["order_id"])  # 3-qismda: mahsulotni berish


def cancel_payment(payment, reason):
    order = db["orders"][payment["order_id"]]
    if payment["state"] == 2:
        payment["state"] = -2  # to'langan pul qaytarildi
        order["status"] = "cancelled"
    else:
        payment["state"] = -1
        if order["status"] == "waiting":
            order["status"] = "new"  # buyurtma bo'shadi, qayta to'lasa bo'ladi
    payment["reason"] = reason
    payment["cancel_time"] = now_ms()
    save()


# ---------- Payme uslubi: JSON keladi, JSON qaytadi ----------

PAYME_LIFETIME = 12 * 60 * 60 * 1000  # to'lov 12 soatda yakunlanmasa, kuchini yo'qotadi


class PaymeError(Exception):
    def __init__(self, code, text, data=None):
        super().__init__(text)
        self.code = code
        self.data = data


def payme_order(params):
    order_id = str((params.get("account") or {}).get(ACCOUNT_FIELD, ""))
    order = find_order(order_id)
    if order is None:
        raise PaymeError(-31050, "Buyurtma topilmadi", ACCOUNT_FIELD)
    if order["status"] != "new":
        raise PaymeError(-31051, "Buyurtma band yoki to'langan", ACCOUNT_FIELD)
    if params.get("amount") != order["price"] * 100:  # so'm emas, tiyin keladi
        raise PaymeError(-31001, "Summa noto'g'ri")
    return order_id


def payme_payment(params):
    payment = find_payment("payme", params.get("id"))
    if payment is None:
        raise PaymeError(-31003, "Tranzaksiya topilmadi")
    return payment


def refuse_if_old(payment):
    if now_ms() - payment["create_time"] > PAYME_LIFETIME:
        cancel_payment(payment, 4)
        raise PaymeError(-31008, "Tranzaksiya vaqti o'tgan")


def payme_method(method, params):
    # 1-qadam: shu buyurtmani to'lasa bo'ladimi?
    if method == "CheckPerformTransaction":
        payme_order(params)
        return {"allow": True}

    # 2-qadam: tranzaksiya ochiladi, buyurtma band bo'ladi
    if method == "CreateTransaction":
        payment = find_payment("payme", params.get("id"))
        if payment is None:
            order_id = payme_order(params)
            if now_ms() - params["time"] > PAYME_LIFETIME:
                raise PaymeError(-31008, "Tranzaksiya vaqti o'tgan")
            payment = open_payment("payme", params["id"], order_id, params["time"])
        elif payment["state"] == 1:
            refuse_if_old(payment)
        else:
            raise PaymeError(-31008, "Tranzaksiya yopilgan")
        return {
            "create_time": payment["create_time"],
            "transaction": str(payment["id"]),
            "state": payment["state"],
        }

    # 3-qadam: pul o'tdi
    if method == "PerformTransaction":
        payment = payme_payment(params)
        if payment["state"] == 1:
            refuse_if_old(payment)
            if db["orders"][payment["order_id"]]["status"] == "paid":
                raise PaymeError(-31008, "Buyurtma boshqa yo'l bilan to'langan")
            finish_payment(payment)
        elif payment["state"] != 2:
            raise PaymeError(-31008, "Tranzaksiya bekor qilingan")
        # Takror so'rovda ham birinchi javobning o'zi qaytadi.
        return {
            "transaction": str(payment["id"]),
            "perform_time": payment["perform_time"],
            "state": payment["state"],
        }

    # To'lov bekor qilindi yoki pul qaytarildi
    if method == "CancelTransaction":
        payment = payme_payment(params)
        if payment["state"] > 0:
            cancel_payment(payment, params.get("reason"))
        return {
            "transaction": str(payment["id"]),
            "cancel_time": payment["cancel_time"],
            "state": payment["state"],
        }

    if method == "CheckTransaction":
        payment = payme_payment(params)
        return {
            "create_time": payment["create_time"],
            "perform_time": payment["perform_time"],
            "cancel_time": payment["cancel_time"],
            "transaction": str(payment["id"]),
            "state": payment["state"],
            "reason": payment["reason"],
        }

    if method == "GetStatement":
        found = [
            payment
            for payment in db["payments"]
            if payment["system"] == "payme" and params["from"] <= payment["time"] <= params["to"]
        ]
        return {
            "transactions": [
                {
                    "id": payment["external_id"],
                    "time": payment["time"],
                    "amount": payment["amount"],
                    "account": {ACCOUNT_FIELD: payment["order_id"]},
                    "create_time": payment["create_time"],
                    "perform_time": payment["perform_time"],
                    "cancel_time": payment["cancel_time"],
                    "transaction": str(payment["id"]),
                    "state": payment["state"],
                    "reason": payment["reason"],
                }
                for payment in sorted(found, key=lambda payment: payment["time"])
            ]
        }

    raise PaymeError(-32601, "Metod topilmadi")


def answer_payme(authorization, body):
    request_id = None
    try:
        # Birinchi ish: so'rov haqiqatan to'lov tizimidanmi?
        right = "Basic " + base64.b64encode(f"Paycom:{PAYME_KEY}".encode()).decode()
        if not hmac.compare_digest(authorization.encode(), right.encode()):
            raise PaymeError(-32504, "Kalit noto'g'ri")

        try:
            request = json.loads(body)
            request_id = request.get("id")
            method, params = request["method"], request.get("params") or {}
        except (ValueError, KeyError, AttributeError):
            raise PaymeError(-32700, "JSON buzilgan")

        with lock:
            result = payme_method(method, params)
        return {"jsonrpc": "2.0", "id": request_id, "result": result}

    except PaymeError as error:
        code, text, data = error.code, str(error), error.data
    except Exception:
        traceback.print_exc()  # xatoni terminalda ko'rasan
        code, text, data = -32400, "Serverda xato", None

    message = {"uz": text, "ru": text, "en": text}
    return {"jsonrpc": "2.0", "id": request_id, "error": {"code": code, "message": message, "data": data}}


# ---------- Click uslubi: forma keladi, JSON qaytadi ----------


def click_sign(form):
    """So'rovdagi qiymatlar va maxfiy kalitdan yasalgan imzo. Tartibi muhim."""
    text = form["click_trans_id"] + form["service_id"] + CLICK_SECRET + form["merchant_trans_id"]
    if form["action"] == "1":
        text += form["merchant_prepare_id"]
    text += form["amount"] + form["action"] + form["sign_time"]
    return hashlib.md5(text.encode()).hexdigest()


def answer_click(body):
    form = dict(parse_qsl(body))

    def reply(error, note, **extra):
        return {
            "click_trans_id": form.get("click_trans_id"),
            "merchant_trans_id": form.get("merchant_trans_id"),
            **extra,
            "error": error,
            "error_note": note,
        }

    needed = ["click_trans_id", "service_id", "merchant_trans_id", "amount", "action", "error"]
    needed += ["sign_time", "sign_string"]
    if form.get("action") == "1":
        needed.append("merchant_prepare_id")
    if any(name not in form for name in needed):
        return reply(-8, "So'rovda maydon yetishmaydi")
    if not hmac.compare_digest(form["sign_string"].encode(), click_sign(form).encode()):
        return reply(-1, "Imzo noto'g'ri")
    if form["action"] not in ("0", "1"):
        return reply(-3, "Bunday amal yo'q")

    with lock:
        order = find_order(form["merchant_trans_id"])
        if order is None:
            return reply(-5, "Buyurtma topilmadi")
        amount_is_right = abs(float(form["amount"]) - order["price"]) < 0.01  # so'mda keladi

        # 1-qadam, Prepare: shu buyurtmani to'lasa bo'ladimi?
        if form["action"] == "0":
            if order["status"] == "paid":
                return reply(-4, "Buyurtma to'langan")
            if not amount_is_right:
                return reply(-2, "Summa noto'g'ri")
            if order["status"] == "cancelled":
                return reply(-9, "Buyurtma bekor qilingan")
            payment = find_payment("click", form["click_trans_id"])
            if payment is None:
                payment = open_payment("click", form["click_trans_id"], form["merchant_trans_id"], now_ms())
            elif payment["state"] != 1:
                return reply(-9, "To'lov bekor qilingan")
            return reply(0, "Success", merchant_prepare_id=payment["id"])

        # 2-qadam, Complete: pul o'tdimi?
        payment = find_payment("click", form["click_trans_id"])
        if payment is None or str(payment["id"]) != form["merchant_prepare_id"]:
            return reply(-6, "Tranzaksiya topilmadi")
        if payment["state"] == 2:
            return reply(-4, "Buyurtma to'langan")
        if not amount_is_right:
            return reply(-2, "Summa noto'g'ri")
        if payment["state"] < 0:
            return reply(-9, "To'lov bekor qilingan")
        if int(form["error"]) < 0:  # kartadan pul yechilmadi
            cancel_payment(payment, 3)
            return reply(-9, "To'lov bekor qilindi")
        if order["status"] == "paid":
            return reply(-4, "Buyurtma boshqa yo'l bilan to'langan")
        finish_payment(payment)
        return reply(0, "Success", merchant_prepare_id=payment["id"], merchant_confirm_id=payment["id"])


# ---------- To'lov havolalari ----------


def payme_link(order_id, return_url):
    amount = db["orders"][order_id]["price"] * 100  # tiyinda
    text = f"m={MERCHANT_ID};ac.{ACCOUNT_FIELD}={order_id};a={amount};l=uz;c={return_url}"
    return f"{LAB_URL}/pay/payme/" + base64.b64encode(text.encode()).decode()


def click_link(order_id, return_url):
    query = {
        "service_id": CLICK_SERVICE_ID,
        "merchant_id": CLICK_MERCHANT_ID,
        "amount": f"{db['orders'][order_id]['price']:.2f}",  # so'mda
        "transaction_param": order_id,
        "return_url": return_url,
    }
    return f"{LAB_URL}/pay/click?" + urlencode(query)


# ---------- To'lov tizimi murojaat qiladigan manzillar ----------


class PaymentHandler(BaseHTTPRequestHandler):
    def do_POST(self):
        size = min(int(self.headers.get("Content-Length") or 0), 100_000)
        body = self.rfile.read(size).decode("utf-8", "replace")
        if self.path == "/payme":
            self.send_json(answer_payme(self.headers.get("Authorization") or "", body))
        elif self.path in ("/click/prepare", "/click/complete"):
            self.send_json(answer_click(body))
        else:
            self.other_post(body)

    def other_post(self, body):
        self.send(404, "text/plain", "Bunday sahifa yo'q")

    def send_json(self, data):
        # Xato bo'lsa ham HTTP 200 qaytadi: xatoning o'zi JSON ichida.
        self.send(200, "application/json", json.dumps(data, ensure_ascii=False))

    def send(self, status, kind, text, **headers):
        data = text.encode()
        self.send_response(status)
        self.send_header("Content-Type", f"{kind}; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        for name, value in headers.items():
            self.send_header(name, value)
        self.end_headers()
        self.wfile.write(data)


# <<< TO'LOV

# ============================================================
#  3. DO'KON
# ============================================================

PRODUCTS = [
    {"title": "Python darslari (PDF)", "price": 25000},
    {"title": "Stikerlar to'plami", "price": 12000},
    {"title": "O'yin uchun musiqa", "price": 40000},
]

STATUS = {
    "new": "To'lov kutilmoqda",
    "waiting": "To'lov boshlangan",
    "paid": "To'landi",
    "cancelled": "Pul qaytarildi",
}

STYLE = """
body { margin: 0; background: #0b1016; color: #eef3f8; font: 18px/1.5 system-ui, sans-serif }
main { max-width: 34rem; margin: auto; padding: 1.5rem 1rem }
section { border: 1px solid #2b3947; border-radius: 1rem; padding: 1rem; margin: 1rem 0 }
button, .button { display: block; box-sizing: border-box; width: 100%; margin-top: .75rem;
  padding: .85rem; border: 0; border-radius: .75rem; background: #c8ff4d; color: #0b1016;
  font: inherit; font-weight: 700; text-align: center; text-decoration: none }
a { color: #c8ff4d }
"""


def som(price):
    return f"{price:,} so'm".replace(",", " ")


def order_paid(order_id):
    """Pul kelganda bir marta chaqiriladi. Mahsulotni shu yerda berasan."""
    print(f"Buyurtma {order_id} to'landi: {db['orders'][order_id]['title']}")


class Shop(PaymentHandler):
    def do_GET(self):
        if self.path == "/":
            self.products_page()
        elif self.path.startswith("/order/"):
            self.order_page(self.path.split("/")[2].split("?")[0])
        else:
            self.send(404, "text/plain", "Bunday sahifa yo'q")

    def other_post(self, body):
        number = dict(parse_qsl(body)).get("product", "")
        if self.path != "/buy" or not number.isdigit() or int(number) >= len(PRODUCTS):
            self.send(404, "text/plain", "Bunday mahsulot yo'q")
            return
        # Narxni brauzerdan emas, o'zimizdagi ro'yxatdan olamiz: uni hech kim o'zgartira olmaydi.
        product = PRODUCTS[int(number)]
        order_id = new_order(product["title"], product["price"])
        self.send(303, "text/plain", "", Location=f"/order/{order_id}")

    def products_page(self):
        cards = ""
        for number, product in enumerate(PRODUCTS):
            cards += f"""<section>
              <h2>{html.escape(product["title"])}</h2>
              <p>{som(product["price"])}</p>
              <form method="post" action="/buy">
                <input type="hidden" name="product" value="{number}">
                <button>Sotib olish</button>
              </form>
            </section>"""
        self.page("Raqamli do'kon", cards)

    def order_page(self, order_id):
        order = db["orders"].get(order_id)
        if order is None:
            self.send(404, "text/plain", "Bunday buyurtma yo'q")
            return
        content = f"""<section>
          <h2>{html.escape(order["title"])}</h2>
          <p>{som(order["price"])}</p>
          <p><b>{STATUS[order["status"]]}</b></p>
        </section>"""
        if order["status"] in ("new", "waiting"):
            back = f"{self.my_address()}/order/{order_id}"
            content += f"""
              <a class="button" href="{html.escape(payme_link(order_id, back))}">Payme uslubida to'lash</a>
              <a class="button" href="{html.escape(click_link(order_id, back))}">Click uslubida to'lash</a>"""
        if order["status"] == "paid":
            content += "<p>Rahmat! Mahsulotingni shu yerda berasan.</p>"
        self.page("Buyurtma", content + '<p><a href="/">Do\'konga qaytish</a></p>')

    def my_address(self):
        scheme = self.headers.get("X-Forwarded-Proto", "http").split(",")[0]
        return f"{scheme}://{self.headers.get('Host', f'localhost:{PORT}')}"

    def page(self, title, content):
        self.send(200, "text/html", f"""<!doctype html>
<html lang="uz">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)}</title>
<style>{STYLE}</style>
<main><h1>{html.escape(title)}</h1>{content}</main>
</html>""")


if __name__ == "__main__":
    print(f"Do'kon ishlayapti: http://localhost:{PORT}  (to'xtatish: Ctrl+C)", flush=True)
    try:
        ThreadingHTTPServer(("127.0.0.1", PORT), Shop).serve_forever()
    except KeyboardInterrupt:
        print("Do'kon yopildi")
