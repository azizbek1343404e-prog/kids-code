import { expectAccessible, newProject, newUser, test } from './helpers';

const PUBLIC = ['/', '/signup', '/login', '/forgot-password', '/reset-password?token=eskirgan', '/privacy', '/consent/eskirgan', '/yoq-sahifa'];

test('public pages work for everybody', async ({ page }) => {
  for (const path of PUBLIC) {
    await page.goto(path);
    await expectAccessible(page);
  }
});

test('member pages work for everybody', async ({ page }) => {
  await newUser(page, { age: 14 });
  await page.goto('/dashboard');
  await expectAccessible(page);
  const project = await newProject(page);
  for (const path of ['/dashboard', `/projects/${project}`, '/settings']) {
    await page.goto(path);
    await expectAccessible(page);
  }
});

test('large screens work too', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await newUser(page);
  for (const path of ['/', '/dashboard', '/settings']) {
    await page.goto(path);
    await expectAccessible(page);
  }
});
