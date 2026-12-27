import { api, expect, expectAccessible, newProject, newUser, test } from './helpers';

const answers = 'li[data-role=mentor]';

test('explains first, then asks, then helps, and shows the code last', async ({ page }) => {
  await newUser(page, { age: 13 });
  await page.goto('/dashboard');
  await page.getByRole('navigation').getByRole('link', { name: 'Mentor' }).click();
  await expect(page.getByRole('heading', { name: 'Nimadan boshlaymiz?' })).toBeVisible();
  await expect(page.getByText('Men sunʼiy intellektman, xato qilishim mumkin. Bugun yana 20 ta savol.')).toBeVisible();
  await expect(page.getByText('Namuna mentor')).toBeVisible();

  await page.getByRole('button', { name: 'Telegram bot' }).click();
  await expect(page.locator(answers)).toHaveCount(1);
  await expect(page.locator(answers)).toContainText('Savol:');
  await expect(page.locator(answers)).toBeFocused();
  await expect(page.locator(`${answers} pre`)).toHaveCount(0);
  await page.getByRole('button', { name: 'Maslahat ber' }).click();
  await expect(page.locator(answers).nth(1)).toContainText('Maslahat:');
  await page.getByRole('button', { name: 'Kodni koʻrsat' }).click();
  await expect(page.locator(answers).nth(2).locator('pre')).toContainText('getUpdates');
  await expect(page.getByText('Bugun yana 17 ta savol.')).toBeVisible();
  await expectAccessible(page);

  // An answer can be reported. On the way back the conversation is still there.
  await page.locator(answers).nth(2).getByRole('link', { name: 'Shikoyat' }).click();
  await expect(page.getByRole('heading', { name: 'Mentor nimada adashdi?' })).toBeVisible();
  await expectAccessible(page);
  await page.getByText('Notoʻgʻri tushuntirgan').click();
  await page.getByRole('button', { name: 'Yuborish' }).click();
  await expect(page.getByRole('status').getByRole('link')).toBeVisible();
  await page.goBack();
  await expect(page.locator(answers)).toHaveCount(3);

  await page.getByRole('button', { name: 'Suhbatni tozalash' }).click();
  await page.getByRole('button', { name: 'Ha, tozala' }).click();
  await expect(page.getByRole('heading', { name: 'Nimadan boshlaymiz?' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Nimadan boshlaymiz?' })).toBeVisible();
  await expect(page.locator(answers)).toHaveCount(0);
});

test('hides a phone number and sends a child in danger to an adult', async ({ page }) => {
  await newUser(page);
  await page.goto('/mentor');
  const field = page.getByRole('textbox', { name: 'Savoling' });
  await field.fill("Raqamim 90 123-45-67.\nNameError: name 'ism' is not defined");
  await page.getByRole('button', { name: 'Yuborish' }).click();
  await expect(page.locator(answers)).toContainText('Xabaringda shaxsiy narsa bor edi: telefon raqami');
  await expect(page.locator(answers)).toContainText('ism');
  await expect(page.getByText('123-45-67')).toHaveCount(0);

  await field.fill('otam meni har kuni uradi');
  await page.getByRole('button', { name: 'Yuborish' }).click();
  await expect(page.locator(answers).nth(1).getByRole('link', { name: '1246' })).toHaveAttribute('href', 'tel:1246');
  await expectAccessible(page);
  await page.reload();
  await expect(page.locator(answers)).toHaveCount(1);
  await expect(page.getByText('otam meni')).toHaveCount(0);
});

test('explains a failed request of the payment lab', async ({ page }) => {
  await newUser(page);
  const project = await newProject(page);
  const lab = `/projects/${project}/lab`;
  await api(page, `/api${lab}`);
  // Nothing answers at this address, so the check fails.
  await api(page, `/api${lab}`, { mode: 'own', baseUrl: 'http://localhost:8103' }, 'PATCH');
  await api(page, `/api${lab}/check`, { provider: 'payme', checkMode: 'manual', checkOrders: '1,2,3,4', checkPrice: '5000' });
  await page.goto(`${lab}?tab=check`);
  await page.getByRole('link', { name: 'Mentordan soʻrash' }).first().click();

  await expect(page.getByRole('combobox', { name: 'Loyiha' })).toHaveValue(project);
  await expect(page.getByText('Jurnaldagi soʻrov haqida')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Savoling' })).toHaveValue(/Bu soʻrovda nima xato/);
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Yuborish' }).click();
  await expect(page.locator(answers)).toContainText('CheckPerformTransaction');
  await expect(page.getByText('Jurnaldagi soʻrov haqida')).toHaveCount(0);
  await page.reload();
  await expect(page.locator(answers)).toHaveCount(1);
  await expect(page.getByRole('textbox', { name: 'Savoling' })).toHaveValue('');

  // The project page leads here as well, with the project chosen.
  await page.goto(`/projects/${project}`);
  await page.getByRole('link', { name: /^Mentor/ }).first().click();
  await expect(page.getByRole('combobox', { name: 'Loyiha' })).toHaveValue(project);
});

test('gives the question back when the line breaks, and stops at the daily limit', async ({ page }) => {
  await newUser(page);
  await page.goto('/mentor');
  const field = page.getByRole('textbox', { name: 'Savoling' });
  await page.route('**/api/mentor', (route) => route.abort());
  await field.fill('HTML nima?');
  await page.getByRole('button', { name: 'Yuborish' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'internet' })).toBeVisible();
  await expect(field).toHaveValue('HTML nima?');
  await expect(page.locator(answers)).toHaveCount(0);
  await page.unroute('**/api/mentor');

  // The last question of the day.
  await page.route('**/api/mentor', async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    json.data.left = 0;
    await route.fulfill({ response, json });
  });
  await page.getByRole('button', { name: 'Yuborish' }).click();
  await expect(page.getByText('Bugungi savollar tugadi. Ertaga yana 20 ta savol berasan.')).toBeVisible();
  await expect(field).toHaveCount(0);
});
