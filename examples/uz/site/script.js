// Bu fayl sahifani jonlantiradi: tugma necha marta bosilganini sanaydi.
const tugma = document.querySelector('#tugma');
const natija = document.querySelector('#natija');
let son = 0;

tugma.addEventListener('click', () => {
  son = son + 1;
  natija.textContent = son + ' marta bosding';
});
