import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { api, expect, newProject, newUser, test } from './helpers';

const folder = mkdtempSync(path.join(tmpdir(), 'kc-e2e-'));
const programs: ChildProcess[] = [];
test.afterAll(() => {
  for (const program of programs) program.kill('SIGKILL');
  rmSync(folder, { recursive: true, force: true });
});

/** Saves the code and starts it the way the page explains. */
async function run(command: string, file: string, code: string, port: number): Promise<void> {
  writeFileSync(path.join(folder, file), code);
  programs.push(spawn(command, [file], { cwd: folder, stdio: 'ignore', env: { ...process.env, PORT: String(port), DATA_FILE: `${port}.json` } }));
  await expect.poll(() => fetch(`http://127.0.0.1:${port}/`).then((answer) => answer.status, () => 0)).toBe(200);
}

for (const { language, tab, command, file, port, button } of [
  { language: 'Python', tab: 'Python', command: 'python3', file: 'dokon.py', port: 8101, button: 'Payme uslubida' },
  { language: 'Node.js', tab: 'Node.js', command: process.execPath, file: 'dokon.mjs', port: 8102, button: 'Click uslubida' },
]) {
  test(`copied ${language} code sells something and passes the check`, async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'reads the clipboard');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await newUser(page, { age: 14 });
    const project = await newProject(page, 'Raqamli dokon');
    await page.goto(`/projects/${project}/lab`);
    await page.getByRole('button', { name: 'Sinov kalitlarini ol' }).click();

    // Copy the code from the page and run it.
    await page.getByRole('link', { name: 'Kod', exact: true }).click();
    await page.getByRole('link', { name: tab, exact: true }).click();
    await expect(page.getByText(file, { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Kodni nusxalash' }).click();
    const code = await page.evaluate(() => navigator.clipboard.readText());
    await run(command, file, code, port);
    const download = page.waitForEvent('download');
    await page.getByRole('link', { name: 'Faylni yuklab olish' }).click();
    expect(readFileSync(await (await download).path(), 'utf8')).toBe(code);

    // Tell the lab where the server is.
    await page.getByRole('link', { name: 'Serverni ulash' }).click();
    await page.getByRole('radio', { name: /Oʻz serverim/ }).check();
    await page.getByLabel('Server manzili').fill('http://169.254.169.254');
    await page.getByRole('button', { name: 'Saqlash' }).click();
    await expect(page.getByText(/ichki tarmoq/).first()).toBeVisible();
    await page.getByLabel('Server manzili').fill(`http://localhost:${port}`);
    await page.getByRole('button', { name: 'Saqlash' }).click();
    await expect(page.getByText('Server saqlandi')).toBeVisible();

    // Buy something in the shop and pay.
    await page.goto(`http://localhost:${port}`);
    await page.getByRole('button', { name: 'Sotib olish' }).first().click();
    await page.getByRole('link', { name: new RegExp(button) }).click();
    await expect(page.getByTestId('amount')).toHaveText('25 000 soʻm');
    await page.getByRole('button', { name: 'Toʻlash' }).click();
    await expect(page.getByRole('heading', { name: 'Toʻlandi!' })).toBeVisible();
    await expect(page.getByText(`localhost:${port} sayti ochiladi`)).toBeVisible();
    await page.getByRole('link', { name: 'Doʻkonga qaytish' }).click();
    await expect(page).toHaveURL(new RegExp(`localhost:${port}/order/`));
    await expect(page.getByText("To'landi")).toBeVisible();

    // The checker agrees that the code is right.
    await page.goto(`/projects/${project}/lab?tab=check`);
    for (const provider of ['Payme uslubi', 'Click uslubi']) {
      await page.getByRole('link', { name: provider }).click();
      await page.getByRole('button', { name: 'Tekshirishni boshlash' }).click();
      await expect(page.getByText('Ajoyib! Serveringda xato topilmadi.')).toBeVisible();
    }

    // After new keys the old code is refused, and the lab explains why.
    await page.goto(`/projects/${project}/lab`);
    await page.getByRole('button', { name: 'Maxfiy kalitlarni yangilash' }).click();
    await page.getByRole('button', { name: 'Ha, yangila' }).click();
    await expect(page.getByText('Yangi kalitlar tayyor')).toBeVisible();
    await page.goto(`/projects/${project}/lab?tab=check`);
    await page.getByRole('button', { name: 'Qayta tekshirish' }).click();
    await expect(page.getByText('Tuzatish kerak: ')).toBeVisible();
    await expect(page.getByText(/-32504 xatosi: kalit notoʻgʻri/).first()).toBeVisible();
    await page.getByRole('link', { name: 'Soʻrovni koʻrish' }).first().click();
    await expect(page.locator('details[open] pre').first()).toBeVisible();
    await page.getByRole('button', { name: 'Qayta yuborish' }).first().click();
    await expect(page.getByText('Soʻrov qayta yuborildi')).toBeVisible();
  });
}

test('a server that is switched off is explained, not a crash', async ({ page }) => {
  await newUser(page);
  const project = await newProject(page);
  await page.goto('/dashboard');
  await api(page, `/api/projects/${project}/lab`);
  await api(page, `/api/projects/${project}/lab`, { mode: 'own', baseUrl: 'http://localhost:8104' }, 'PATCH');
  await page.goto(`/projects/${project}/lab?tab=check`);
  await page.getByRole('button', { name: 'Tekshirishni boshlash' }).click();
  await expect(page.getByText('0 / 25 sinov oʻtdi')).toBeVisible();
  await expect(page.getByText('Serverga ulanib boʻlmadi. U ishlayaptimi?')).toBeVisible();
  await page.getByText('Hali tekshirilmadi: 24').click();
  await page.goto(`/projects/${project}/lab?tab=log&filter=errors`);
  await expect(page.getByText('Javob kelmadi').first()).toBeVisible();
});
