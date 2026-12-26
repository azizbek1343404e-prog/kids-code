import { bornFor, expect, freshName, linkFromMail, newUser, PASSWORD, test } from './helpers';

test('a new user signs up on a phone and manages a project', async ({ page }) => {
  const nickname = freshName();
  await page.goto('/');
  await page.getByRole('link', { name: 'Bepul boshlash' }).first().click();
  await page.getByLabel('Taxallus').fill(nickname);
  await page.getByLabel('Email').fill('xato');
  await page.getByLabel('Tugʻilgan yil').fill(bornFor(14));
  await page.getByLabel('Parol', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Akkaunt ochish' }).click();

  // A mistake is explained next to the field, which gets the cursor. Everything typed stays.
  const email = page.getByLabel('Email');
  await expect(page.getByText('Emailni toʻliq yoz')).toBeVisible();
  await expect(email).toBeFocused();
  await expect(email).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel('Taxallus')).toHaveValue(nickname);
  await email.fill(`${nickname}@example.com`);
  await page.getByRole('button', { name: 'Akkaunt ochish' }).click();

  await expect(page.getByRole('heading', { name: `Salom, ${nickname}!` })).toBeVisible();
  await page.getByRole('button', { name: 'Loyiha ochish' }).click();
  await page.getByLabel('Loyiha nomi').fill('Kitob doʻkoni');
  await page.getByRole('button', { name: 'Ochish', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Kitob doʻkoni' })).toBeVisible();

  await page.getByRole('button', { name: 'Nomini oʻzgartirish' }).click();
  await page.getByLabel('Loyiha nomi').fill('Oʻyin doʻkoni');
  await page.getByRole('button', { name: 'Saqlash' }).first().click();
  await expect(page.getByRole('heading', { name: 'Oʻyin doʻkoni' })).toBeVisible();

  await page.getByRole('button', { name: 'Loyihani oʻchirish' }).click();
  await page.getByRole('button', { name: 'Ha, oʻchir' }).click();
  await expect(page.getByText('Hali loyiha yoʻq')).toBeVisible();
});

test('guests are asked to sign in and then continue where they wanted to go', async ({ page }) => {
  const { email } = await newUser(page);
  await page.context().clearCookies();
  await page.goto('/settings');
  await expect(page).toHaveURL(/\/login\?next=%2Fsettings/);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Parol', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Kirish' }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await page.getByRole('button', { name: 'Chiqish', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Bepul boshlash' }).first()).toBeVisible();
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login/);
});

test('a forgotten password is replaced through the email link', async ({ page }) => {
  const { email, nickname } = await newUser(page);
  await page.context().clearCookies();
  await page.goto('/login');
  await page.getByRole('link', { name: 'Parolni unutdim' }).click();
  // The login page has a field called "Email" too, so wait for the new page before typing.
  await expect(page.getByRole('heading', { name: 'Parolni tiklash' })).toBeVisible();
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Havola yuborish' }).click();
  await expect(page.getByRole('status')).toBeVisible();
  await page.goto(await linkFromMail(email));
  await page.getByLabel('Yangi parol').fill('butunlay-yangi-1');
  await page.getByRole('button', { name: 'Parolni saqlash' }).click();
  await expect(page.getByRole('heading', { name: `Salom, ${nickname}!` })).toBeVisible();
});

test('a parent agrees by email and can change their mind', async ({ page, browser }) => {
  const { nickname } = await newUser(page, { age: 14 });
  const parent = `ona-${nickname}@example.com`;
  await page.goto('/settings');
  await page.getByLabel('Ota-onangning emaili').fill(parent);
  await page.getByRole('button', { name: 'Soʻrov yuborish' }).click();
  await expect(page.getByText('Javob kutilyapti')).toBeVisible();

  // The parent opens the link on another device, without any account.
  const context = await browser.newContext({ viewport: { width: 360, height: 780 } });
  const parentPage = await context.newPage();
  await parentPage.goto(await linkFromMail(parent));
  await expect(parentPage.getByText(nickname).first()).toBeVisible();
  await parentPage.getByRole('button', { name: 'Roziman', exact: true }).click();
  await expect(parentPage.getByRole('status')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Ruxsat berilgan').first()).toBeVisible();

  await parentPage.getByRole('button', { name: 'Rozilikni qaytarib olish' }).click();
  await expect(parentPage.getByRole('button', { name: 'Rozilikni qaytarib olish' })).toBeHidden();
  await page.reload();
  await expect(page.getByText('Ruxsat berilgan')).toHaveCount(0);
  await context.close();
});
