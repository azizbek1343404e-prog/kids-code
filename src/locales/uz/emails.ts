/** Emails are plain text: they open on any phone and cannot hide a different link. */
const emails = {
  reset: {
    subject: "{product}: parolni tiklash",
    text: "Salom, {nickname}!\n\nYangi parol qo'yish uchun shu havolani och:\n{link}\n\nHavola 60 daqiqa ishlaydi va faqat bir marta ochiladi.\nBu so'rovni sen yubormagan bo'lsang, hech narsa qilma: paroling o'zgarmaydi.",
  },
  consent: {
    subject: "{product}: farzandingiz ruxsatingizni so'rayapti",
    text: "Assalomu alaykum!\n\n\"{nickname}\" taxallusli foydalanuvchi {product} saytida dasturlashni o'rganyapti va sizni ota-onasi yoki vasiysi deb ko'rsatdi.\n\nUnga saytini va portfoliosini ommaga ochish hamda tashqi sun'iy intellekt yordamchisidan foydalanish uchun sizning roziligingiz kerak.\n\nBatafsil o'qish va qaror qilish uchun havola:\n{link}\n\nRozi bo'lmasangiz, hech narsa ochilmaydi. Rozilikni keyin ham shu havola orqali qaytarib olishingiz mumkin, shuning uchun xatni saqlab qo'ying.\n\nBu bola sizga tanish bo'lmasa, xatga e'tibor bermang.",
  },
};

export default emails;
