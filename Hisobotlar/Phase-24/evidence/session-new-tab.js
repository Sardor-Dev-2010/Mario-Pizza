async (page) => {
  const context = page.context();
  const out = {};
  const base = 'http://localhost:5174';

  // Login first.
  await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Telefon raqami').fill('900000001');
  await page.getByLabel('Parol', { exact: true }).fill('OwnerTest@2026');
  await page.getByRole('button', { name: 'Kirish', exact: true }).click();
  await page.waitForURL('**/owner/dashboard', { timeout: 20000 });
  out.login = { url: page.url() };

  // Fresh tab in same context (new sessionStorage, shared localStorage).
  const fresh = await context.newPage();
  await fresh.goto(base + '/owner/dashboard', { waitUntil: 'domcontentloaded' });
  await fresh.waitForTimeout(3500);
  out.freshTab = { url: fresh.url(), h1: (await fresh.locator('h1').first().textContent() || '').trim() };
  await fresh.close();

  // Same tab: reload must keep session.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  out.reload = { url: page.url(), h1: (await page.locator('h1').first().textContent() || '').trim() };

  // Fresh tab landing on /login while session exists.
  const fresh2 = await context.newPage();
  await fresh2.goto(base + '/login', { waitUntil: 'domcontentloaded' });
  await fresh2.waitForTimeout(2500);
  out.freshLoginTab = { url: fresh2.url(), h1: (await fresh2.locator('h1').first().textContent() || '').trim() };
  await fresh2.close();
  return out;
}
