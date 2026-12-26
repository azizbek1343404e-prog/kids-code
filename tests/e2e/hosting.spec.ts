import type { Page } from '@playwright/test';
import { phonePhoto } from '../helpers/pictures';
import { makeZip } from '../helpers/zip';
import { api, bornFor, expect, freshName, linkFromMail, newAdmin, newProject, newUser, PASSWORD, test } from './helpers';

const SITES = 'sites.localhost:3100';
const page1 = (text: string) => ({ name: 'mening-saytim/index.html', data: `<!doctype html><html><body><h1>${text}</h1><script src="app.js"></script></body></html>` });
const zipFile = (entries: Parameters<typeof makeZip>[0]) => ({ name: 'sayt.zip', mimeType: 'application/zip', buffer: makeZip(entries) });

/** Opens a site the way a visitor does and returns the status of the answer. */
async function visit(page: Page, slug: string, path = '/'): Promise<number> {
  return (await page.goto(`http://${slug}.${SITES}${path}`))?.status() ?? 0;
}

async function publishZip(page: Page, project: string, entries: Parameters<typeof makeZip>[0], slug?: string): Promise<void> {
  await page.goto(`/projects/${project}/site?tab=zip`);
  await page.getByLabel('ZIP fayl').setInputFiles(zipFile(entries));
  await page.getByRole('button', { name: 'Yuklash', exact: true }).click();
  await page.getByRole('link', { name: 'Koʻrish va nashr qilish' }).click();
  await expect(page.getByRole('heading', { name: 'Yangi versiya tayyor' })).toBeVisible();
  if (slug) await page.getByLabel('Sayt manzilini tanla').fill(slug);
  await page.getByRole('button', { name: slug ? 'Nashr qilish' : 'Yangi versiyani nashr qilish' }).click();
  await expect(page.getByText('Sayt internetda!')).toBeVisible();
}

test('a teenager writes a page on a phone and puts it on the internet', async ({ page }) => {
  await newUser(page, { age: 17 });
  await page.goto(`/projects/${await newProject(page, "Kitob do'koni")}`);
  await page.getByRole('link', { name: /Saytni joylash/ }).click();
  await page.getByRole('link', { name: /Kod yozaman/ }).click();

  // The first page is ready. One word is changed with the keys under the text field.
  const code = page.getByRole('textbox', { name: 'index.html' });
  await expect(code).toHaveValue(/<h1>Salom!<\/h1>/);
  await code.fill('<!doctype html><html><head><link rel="stylesheet" href="style.css"></head><body><h1>Mening doʻkonim</h1><button id="tugma">Bos</button><p id="natija"></p><script src="script.js"></script></body></html');
  await code.press('End');
  await page.getByRole('button', { name: '>', exact: true }).click();
  await expect(code).toHaveValue(/<\/html>$/);

  // A closed tab loses nothing.
  await expect(page.getByText('Saqlanmagan oʻzgarish bor')).toBeVisible();
  await page.waitForTimeout(600);
  await page.reload();
  await expect(page.getByText('Oxirgi safar saqlanmagan kodingni qaytardik.')).toBeVisible();
  await expect(code).toHaveValue(/Mening doʻkonim/);

  await page.getByRole('button', { name: 'Saqlash va koʻrish' }).click();
  const preview = page.frameLocator('iframe[title="Sayt koʻrinishi"]');
  await expect(preview.getByRole('heading', { name: 'Mening doʻkonim' })).toBeVisible();
  await preview.getByRole('button', { name: 'Bos' }).click();
  await expect(preview.getByText('1 marta bosding')).toBeVisible();

  const slug = freshName('sayt');
  await page.getByRole('link', { name: 'Nashr qilishga oʻtish' }).click();
  await expect(page.getByLabel('Sayt manzilini tanla')).toHaveValue('kitob-dokoni');
  await page.getByLabel('Sayt manzilini tanla').fill('payme-bonus');
  await page.getByRole('button', { name: 'Nashr qilish' }).click();
  await expect(page.getByText('u boshqa xizmatga oʻxshab qoladi')).toBeVisible();
  await page.getByLabel('Sayt manzilini tanla').fill(slug);
  await page.getByRole('button', { name: 'Nashr qilish' }).click();
  await expect(page.getByText(`http://${slug}.${SITES}`)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Saytni ochish' })).toHaveAttribute('href', `http://${slug}.${SITES}`);
});

test('photos from the phone get smaller and find their way into the page', async ({ page }) => {
  await newUser(page, { age: 15 });
  await page.goto(`/projects/${await newProject(page)}/site?tab=editor`);
  const code = page.getByRole('textbox', { name: 'index.html' });
  await code.fill('<body></body>');
  const add = async (name: string, mimeType: string, buffer: Buffer) => {
    await page.locator('input[type="file"]').setInputFiles({ name, mimeType, buffer });
    await expect(page.getByText('Rasm qoʻshildi.')).toBeVisible();
    await expect(page.getByText(`src="${name.toLowerCase().replace(' ', '-').replace('.png', '.jpg')}"`)).toBeVisible();
    await code.press('Control+Home');
    await page.getByRole('button', { name: 'Kursor turgan joyga qoʻyish' }).click();
  };
  await add('IMG 2027.jpg', 'image/jpeg', phonePhoto());
  // Noise cannot be packed well, so this picture is as heavy as a real photo.
  const heavy = await page.evaluate(async () => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 2400, height: 600 });
    const context = canvas.getContext('2d');
    const image = context?.createImageData(2400, 600);
    if (!image) return '';
    for (let i = 0; i < image.data.length; i += 1) image.data[i] = i % 4 === 3 ? 255 : Math.random() * 256;
    context?.putImageData(image, 0, 0);
    return canvas.toDataURL('image/png').split(',')[1] ?? '';
  });
  expect(heavy.length).toBeGreaterThan(3_000_000);
  await add('katta rasm.png', 'image/png', Buffer.from(heavy, 'base64'));

  await page.getByRole('button', { name: 'Saqlash va koʻrish' }).click();
  const pictures = page.frameLocator('iframe').locator('img');
  await expect(pictures).toHaveCount(2);
  await expect.poll(() => pictures.evaluateAll((all) => all.map((image) => (image as HTMLImageElement).naturalWidth))).toEqual([1600, 8]);
});

test('a user site cannot reach the platform', async ({ page }) => {
  const { nickname } = await newUser(page);
  const project = await newProject(page);
  const slug = freshName('sayt');
  await publishZip(page, project, [page1('Begona sayt'), { name: 'mening-saytim/app.js', data: 'window.cookies = document.cookie;' }], slug);
  expect((await page.context().cookies()).map((cookie) => cookie.name)).toContain('kc_session');

  // The browser is signed in on the platform, and still tells the site nothing.
  const sent = page.waitForRequest((request) => request.url() === `http://${slug}.${SITES}/`);
  expect(await visit(page, slug)).toBe(200);
  expect((await (await sent).allHeaders()).cookie).toBeUndefined();
  expect(await page.evaluate(() => (window as unknown as { cookies: string }).cookies)).toBe('');
  // It can neither read our answers nor act for the person.
  const stolen = await page.evaluate(async () => {
    const send = (path: string, init: RequestInit) => fetch(`http://localhost:3100${path}`, { credentials: 'include', ...init }).then((answer) => answer.text(), () => 'blocked');
    return [await send('/dashboard', {}), await send('/api/projects', { method: 'POST', body: '{"name":"Oʻgʻri"}', headers: { 'content-type': 'application/json', 'x-kc': '1' } })];
  });
  expect(stolen).toEqual(['blocked', 'blocked']);

  // No platform page or file exists on this host.
  for (const path of ['/login', '/dashboard', '/admin', '/api/auth/login', '/hosted/_', '/_next/static/chunks/main.js']) expect(await visit(page, slug, path), path).toBe(404);
  expect(await visit(page, 'yoq-sayt')).toBe(404);
  expect((await page.goto(`http://${SITES}/`))?.status()).toBe(404);
  // And no user file on ours.
  expect((await page.goto(`/hosted/${slug}/index.html`))?.status()).toBe(404);
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: `Salom, ${nickname}!` })).toBeVisible();
  await expect(page.getByText('Oʻgʻri')).toHaveCount(0);
});

test('a site is replaced, goes back to the version before, and is deleted', async ({ page }) => {
  await newUser(page);
  const project = await newProject(page);
  const slug = freshName('sayt');
  await publishZip(page, project, [page1('Birinchi')], slug);
  await publishZip(page, project, [page1('Ikkinchi')]);
  expect(await visit(page, slug)).toBe(200);
  await expect(page.getByRole('heading', { name: 'Ikkinchi' })).toBeVisible();

  await page.goto(`/projects/${project}/site`);
  await page.getByRole('button', { name: 'Shunga qaytish' }).click();
  await page.getByRole('button', { name: 'Ha, qayt' }).click();
  await expect(page.getByText('Sayt 1-versiyaga qaytdi')).toBeVisible();
  await visit(page, slug);
  await expect(page.getByRole('heading', { name: 'Birinchi' })).toBeVisible();

  // A visitor can report the page. The report opens on the platform.
  const popup = page.waitForEvent('popup');
  await page.getByRole('link', { name: 'Shikoyat' }).click();
  const report = await popup;
  await expect(report.getByText(slug)).toBeVisible();
  await report.close();

  await page.goto(`/projects/${project}/site`);
  await page.getByRole('button', { name: 'Saytni oʻchirish' }).click();
  await page.getByRole('button', { name: 'Ha, oʻchir' }).click();
  await expect(page.getByRole('heading', { name: 'Saytingni internetga chiqar' })).toBeVisible();
  expect(await visit(page, slug)).toBe(404);
});

test('a dangerous ZIP is explained in simple words', async ({ page }) => {
  await newUser(page);
  await page.goto(`/projects/${await newProject(page)}/site?tab=zip`);
  const send = async (entries: Parameters<typeof makeZip>[0]) => {
    await page.getByLabel('ZIP fayl').setInputFiles(zipFile(entries));
    await page.getByRole('button', { name: 'Yuklash', exact: true }).click();
  };
  await page.getByRole('button', { name: 'Yuklash', exact: true }).click();
  await expect(page.getByText('Avval ZIP faylni tanla.')).toBeVisible();
  await send([page1('x'), { name: '../../etc/passwd', data: 'x' }]);
  await expect(page.getByText('nomli fayl xavfli yoʻlga ega')).toBeVisible();
  await send([{ name: 'bosh.html', data: 'x' }]);
  await expect(page.getByText('index.html topilmadi')).toBeVisible();
  await send([page1('Tayyor'), { name: 'mening-saytim/bot.py', data: 'print(1)' }]);
  await expect(page.getByText('1 ta fayl tayyor')).toBeVisible();
  await expect(page.getByText('mening-saytim/bot.py')).toBeVisible();
});

test('a parent decides whether a child under 16 may publish', async ({ page, browser }) => {
  const nickname = freshName();
  await api(page, '/api/auth/signup', { nickname, email: `${nickname}@example.com`, birthYear: bornFor(13), password: PASSWORD });
  const project = await newProject(page);
  await page.goto(`/projects/${project}/site?tab=zip`);
  await page.getByLabel('ZIP fayl').setInputFiles(zipFile([page1('Bolaning sayti')]));
  await page.getByRole('button', { name: 'Yuklash', exact: true }).click();
  await page.getByRole('link', { name: 'Koʻrish va nashr qilish' }).click();
  await expect(page.getByText('Nashr uchun ota-ona ruxsati kerak')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nashr qilish' })).toHaveCount(0);

  const parent = `ona-${nickname}@example.com`;
  await api(page, '/api/consent', { parentEmail: parent });
  const mail = await browser.newPage();
  await mail.goto(await linkFromMail(parent));
  await mail.getByRole('button', { name: 'Roziman' }).click();
  await expect(mail.getByRole('button', { name: 'Rozilikni qaytarib olish' })).toBeVisible();

  const slug = freshName('sayt');
  await page.reload();
  await page.getByLabel('Sayt manzilini tanla').fill(slug);
  await page.getByRole('button', { name: 'Nashr qilish' }).click();
  await expect(page.getByText('Sayt internetda!')).toBeVisible();
  expect(await visit(page, slug)).toBe(200);

  // Taking the permission back closes the site at once.
  await mail.getByRole('button', { name: 'Rozilikni qaytarib olish' }).click();
  await expect.poll(() => visit(page, slug)).toBe(404);
  await mail.close();
});

test('an administrator stops a site and the owner learns why', async ({ page, browser }) => {
  await newUser(page);
  const project = await newProject(page);
  const slug = freshName('sayt');
  await publishZip(page, project, [{ name: 'index.html', data: '<body><h1>Yutuq!</h1><input type="password"></body>' }], slug);

  const admin = await browser.newPage();
  await newAdmin(admin);
  await admin.goto(`/admin/sites?q=${slug}`);
  // Nobody reported it: the platform itself noticed the password field.
  await expect(admin.getByText('Ochiq shikoyat: 1')).toBeVisible();
  await admin.getByRole('button', { name: 'Toʻxtatish' }).click();
  await admin.getByLabel('Sababi').fill('Sahifa odamlardan parol soʻrayapti.');
  await admin.getByRole('dialog').getByRole('button', { name: 'Toʻxtatish' }).click();
  await expect(admin.getByText('Bunday sayt yoʻq.')).toBeVisible();

  expect(await visit(page, slug)).toBe(410);
  await expect(page.getByRole('heading', { name: 'Bu sayt toʻxtatilgan' })).toBeVisible();
  await page.goto(`/projects/${project}/site`);
  await expect(page.getByText('Sahifa odamlardan parol soʻrayapti.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nashr qilish' })).toHaveCount(0);

  await admin.goto(`/admin/sites?status=taken_down&q=${slug}`);
  await admin.getByRole('button', { name: 'Ruxsat berish' }).click();
  await admin.getByRole('button', { name: 'Ruxsat ber', exact: true }).click();
  await expect(admin.getByText('Bunday sayt yoʻq.')).toBeVisible();
  await admin.close();
  await page.reload();
  await page.getByRole('button', { name: 'Nashr qilish' }).click();
  await expect(page.getByText('Sayt internetda!')).toBeVisible();
  expect(await visit(page, slug)).toBe(200);
});
