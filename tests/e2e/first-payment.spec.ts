import { bornFor, expect, expectAccessible, freshName, newProject, newUser, PASSWORD, test } from './helpers';

test('a 14-year-old with a phone signs up and makes the first test payment', async ({ page }) => {
  const nickname = freshName();
  await page.goto('/signup');
  await page.getByLabel('Taxallus').fill(nickname);
  await page.getByLabel('Email').fill(`${nickname}@example.com`);
  await page.getByLabel('Tugʻilgan yil').fill(bornFor(14));
  await page.getByLabel('Parol', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Akkaunt ochish' }).click();

  // Every screen offers exactly one next step.
  await page.getByRole('button', { name: 'Loyiha ochish' }).click();
  await page.getByLabel('Loyiha nomi').fill('Kitob doʻkoni');
  await page.getByRole('button', { name: 'Ochish', exact: true }).click();
  await page.getByRole('link', { name: /Toʻlov laboratoriyasi/ }).click();
  await page.getByRole('button', { name: 'Sinov kalitlarini ol' }).click();
  await expect(page.getByText('Sinov muhiti, rasmiy emas')).toBeVisible();
  await page.getByRole('link', { name: 'Birinchi toʻlovni qilish' }).click();
  await page.getByRole('button', { name: 'Toʻlov sahifasini ochish' }).click();

  await expect(page).toHaveURL(/\/pay\/payme\//);
  await expect(page.getByTestId('amount')).toHaveText('25 000 soʻm');
  await expect(page.getByText('Sinov muhiti, rasmiy emas')).toBeVisible();
  // There is no place where somebody could type a real card number.
  await expect(page.locator('input:not([type=radio])')).toHaveCount(0);
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Toʻlash' }).click();
  await expect(page.getByRole('heading', { name: 'Toʻlandi!' })).toBeFocused();
  await expect(page.getByRole('listitem').filter({ hasText: 'Sinov puli doʻkonga oʻtdi' })).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('link', { name: 'Laboratoriyaga qaytish' }).click();
  await expect(page.getByText('Buyurtma 1001')).toBeVisible();
  await expect(page.getByText('Toʻlandi', { exact: true })).toBeVisible();
});

test('other cards show other endings, and the shop frees the order', async ({ page }) => {
  await newUser(page);
  const project = await newProject(page);
  await page.goto(`/projects/${project}/lab`);
  await page.getByRole('button', { name: 'Sinov kalitlarini ol' }).click();
  await page.getByRole('link', { name: 'Toʻlov', exact: true }).click();
  await page.getByText('Click uslubi').click();
  await page.getByLabel('Summa, soʻm').fill('12 500');
  await page.getByRole('button', { name: 'Toʻlov sahifasini ochish' }).click();
  await expect(page).toHaveURL(/\/pay\/click\?/);
  await expect(page.getByTestId('amount')).toHaveText('12 500 soʻm');
  for (const [card, ending] of [['Mablagʻ yetarli emas', 'Toʻlov oʻtmadi'], ['Muddati oʻtgan karta', 'Toʻlov oʻtmadi'], ['Xaridor bekor qildi', 'Toʻlov bekor qilindi'], ['Vaqt tugadi', 'Muddati oʻtdi']] as const) {
    await page.getByText(card, { exact: true }).click();
    await page.getByRole('button', { name: 'Toʻlash' }).click();
    await expect(page.getByRole('heading', { name: ending })).toBeVisible();
    await page.getByRole('button', { name: 'Boshqa karta bilan sinash' }).click();
  }
  await page.getByText('Pul yetarli').click();
  await page.getByRole('button', { name: 'Toʻlash' }).click();
  await expect(page.getByRole('heading', { name: 'Toʻlandi!' })).toBeVisible();

  // A guest can open the link too, but sees no way into the project.
  const link = page.url();
  await page.context().clearCookies();
  await page.goto(link);
  await page.getByRole('button', { name: 'Toʻlash' }).click();
  await expect(page.getByRole('heading', { name: 'Doʻkon serveri xato javob berdi' })).toBeVisible();
  await expect(page.getByText(/-4 xatosi: buyurtma toʻlangan/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Soʻrovlarni koʻrish' })).toHaveCount(0);
});
