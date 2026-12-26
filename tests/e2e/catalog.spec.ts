import { expect, freshName, newAdmin, newUser, PASSWORD, test } from './helpers';

test('a guest finds a service that needs no card, then signs in to save it', async ({ page }) => {
  const { email } = await newUser(page, { age: 14 });
  await page.context().clearCookies();
  await page.goto('/catalog');
  await page.getByRole('link', { name: /^Hosting/ }).click();
  await expect(page).toHaveURL(/category=hosting/);
  await page.getByRole('link', { name: 'Kartasiz', exact: true }).click();
  await expect(page).toHaveURL(/category=hosting&card=1/);
  await expect(page.getByRole('link', { name: 'Kartasiz', exact: true })).toHaveAttribute('aria-current', 'true');
  await page.getByLabel('Xizmat qidirish').fill('github sayt');
  await page.getByRole('button', { name: 'Topish' }).click();
  // The search keeps the filters.
  await expect(page).toHaveURL(/q=github(\+|%20)sayt&category=hosting&card=1/);
  await page.getByRole('link', { name: /^GitHub Pages/ }).click();

  await expect(page.getByRole('heading', { name: 'GitHub Pages' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Rasmiy saytga oʻtish' })).toHaveAttribute('rel', /noopener/);
  await page.getByRole('link', { name: 'Saqlash uchun kir' }).click();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Parol', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Kirish' }).click();

  await expect(page.getByText('Ha. Yosh sharti senga toʻgʻri keladi.')).toBeVisible();
  await page.getByRole('button', { name: 'Saqlash' }).click();
  await expect(page.getByRole('button', { name: 'Saqlangandan olish' })).toBeVisible();
  await page.goto('/catalog');
  await page.getByRole('link', { name: 'Saqlangan', exact: true }).click();
  await expect(page.getByText('1 ta xizmat')).toBeVisible();
  await expect(page.getByRole('link', { name: /^GitHub Pages/ })).toBeVisible();
});

test('a child sees the age rule and a service that suits the age', async ({ page }) => {
  await newUser(page, { age: 14 });
  await page.goto('/catalog/azure-students');
  await expect(page.getByText('Bu xizmat 18 yoshdan.')).toBeVisible();
  await page.getByRole('link', { name: /^GitHub Student Developer Pack/ }).click();
  await expect(page.getByText('Ha. Yosh sharti senga toʻgʻri keladi.')).toBeVisible();

  // The same page for a younger child leads to something without an account rule.
  await page.context().clearCookies();
  await newUser(page, { age: 12 });
  await page.goto('/catalog/github-pages');
  await expect(page.getByText('Bu xizmat 13 yoshdan.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Senga mos muqobil' })).toBeVisible();
});

test('outdated information is reported and an administrator corrects it', async ({ page, browser }) => {
  await page.goto('/catalog/ollama');
  await page.getByRole('link', { name: 'Maʼlumot eskirgan' }).click();
  await page.getByRole('button', { name: 'Yuborish' }).click();
  await expect(page.getByText('Sababni tanla.')).toBeVisible();
  await page.getByText('Limit yoki narx oʻzgargan').click();
  await page.getByLabel('Batafsil').fill('Yangi reja chiqdi');
  await page.getByRole('button', { name: 'Yuborish' }).click();
  await expect(page.getByText('Rahmat, xabaring yetib keldi')).toBeVisible();

  const context = await browser.newContext({ baseURL: 'http://localhost:3100' });
  const admin = await context.newPage();
  await newAdmin(admin);
  const name = `Sinov ${freshName()}`;
  const slug = freshName('sinov-');
  await admin.goto('/admin/catalog');
  await admin.getByRole('link', { name: 'Yangi xizmat' }).click();
  await admin.getByLabel('Nomi', { exact: true }).fill(name);
  await admin.getByLabel('Manzildagi nomi').fill(slug);
  await admin.getByLabel('Holati').selectOption({ label: 'Tekshirilgan' });
  await admin.getByLabel('Rasmiy sayt').fill('https://example.com/');
  await admin.getByLabel('Qisqa tavsif').fill('Sinov uchun xizmat');
  await admin.getByLabel('Nima beradi').fill('1 GB joy');
  await admin.getByRole('button', { name: 'Qoʻshish' }).click();
  // "Verified" needs the page it was read on.
  await expect(admin.getByLabel('Oʻqilgan sahifa')).toHaveAttribute('aria-invalid', 'true');
  await admin.getByLabel('Oʻqilgan sahifa').fill('https://example.com/pricing');
  await admin.getByLabel('Tekshirilgan kun').fill('2026-12-01');
  await admin.getByRole('button', { name: 'Qoʻshish' }).click();
  await expect(admin.getByText('Xizmat qoʻshildi')).toBeVisible();
  await page.goto(`/catalog/${slug}`);
  await expect(page.getByText('1 GB joy')).toBeVisible();

  await admin.getByRole('link', { name: `Tahrirlash: ${name}` }).click();
  await admin.getByText('Katalogda yashirish').click();
  await admin.getByRole('button', { name: 'Saqlash' }).click();
  await expect(admin.getByText('Oʻzgarishlar saqlandi')).toBeVisible();
  await page.reload();
  await expect(page.getByText('1 GB joy')).toBeHidden();
  await context.close();
});

test('admin pages look missing to everybody else', async ({ page }) => {
  await newUser(page);
  const response = await page.goto('/admin/catalog');
  expect(response?.status()).toBe(404);
});
