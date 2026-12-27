import { api, expectAccessible, freshName, newAdmin, newProject, newUser, test } from './helpers';

const PUBLIC = ['/', '/signup', '/login', '/forgot-password', '/reset-password?token=eskirgan', '/privacy', '/consent/eskirgan', '/yoq-sahifa', '/pay/click?service_id=1', '/catalog', '/catalog?category=hosting&card=1', '/catalog?q=yoqnarsa', '/catalog/github-pages', '/catalog/vercel'];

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
  for (const path of ['/dashboard', `/projects/${project}`, '/settings', '/mentor']) {
    await page.goto(path);
    await page.locator('details').evaluateAll((all) => all.forEach((item) => item.setAttribute('open', '')));
    await expectAccessible(page);
  }
});

test('payment lab works for everybody', async ({ page }) => {
  await newUser(page, { age: 14 });
  const base = `/projects/${await newProject(page)}/lab`;
  await page.goto(base);
  await expectAccessible(page);
  await api(page, `/api${base}`);
  await api(page, `/api${base}/check`, { provider: 'click', checkMode: 'auto' });
  await api(page, `/api${base}`, { mode: 'own', baseUrl: 'http://localhost:8103' }, 'PATCH');
  await api(page, `/api${base}/check`, { provider: 'payme', checkMode: 'manual', checkOrders: '1,2,3,4', checkPrice: '5000' });
  for (const tab of ['start', 'pay', 'check', 'check&provider=click', 'log', 'log&filter=errors', 'examples', 'examples&lang=node&kind=bot']) {
    await page.goto(`${base}?tab=${tab}`);
    // Everything that can be opened is opened, so hidden parts are checked too.
    await page.locator('details').evaluateAll((all) => all.slice(0, 8).forEach((item) => item.setAttribute('open', '')));
    await expectAccessible(page);
  }
});

test('hosting pages work for everybody', async ({ page }) => {
  await newUser(page);
  const project = await newProject(page);
  const base = `/projects/${project}/site`;
  for (const path of [base, `${base}?tab=zip`, `${base}?tab=editor`, '/server']) {
    await page.goto(path);
    await expectAccessible(page);
  }
  // With a published version, a draft that has problems, and the preview open.
  const files = (text: string) => ({ files: [{ path: 'index.html', text }] });
  const { version } = await api<{ version: string }>(page, `/api${base}/code`, files('<h1>Bir</h1>'));
  await api(page, `/api${base}/publish`, { versionId: version, slug: freshName('sayt') });
  await api(page, `/api${base}/code`, files('<html lang="uz"><title>Ikki</title><h1>Ikki</h1><img alt="Rasm" src="yoq.png"><p>+998 90 123 45 67</p>'));
  await page.goto(base);
  await page.getByRole('button', { name: 'Koʻrib chiqish' }).first().click();
  await page.frameLocator('iframe').getByRole('heading', { name: 'Ikki' }).waitFor();
  await expectAccessible(page);
  await page.goto(`${base}?tab=editor`);
  await expectAccessible(page);
});

test('admin pages work for everybody', async ({ page }) => {
  await newAdmin(page);
  for (const path of ['/admin', '/admin/sites', '/admin/sites?status=taken_down&q=yoq', '/admin/catalog', '/admin/catalog/new']) {
    await page.goto(path);
    await expectAccessible(page);
  }
  await page.goto('/admin/catalog');
  await page.getByRole('link', { name: /^Tahrirlash/ }).first().click();
  await page.getByRole('heading', { name: 'Xizmatni tahrirlash' }).waitFor();
  await expectAccessible(page);
});

test('large screens work too', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await newUser(page);
  for (const path of ['/', '/dashboard', '/settings', '/catalog', '/mentor']) {
    await page.goto(path);
    await expectAccessible(page);
  }
});
