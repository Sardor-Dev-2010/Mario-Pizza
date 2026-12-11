async (page) => {
  const base = 'http://localhost:5174';
  const out = {};
  await page.evaluate(() => { sessionStorage.clear(); localStorage.clear(); });
  await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(900);
  if (page.url().includes('/login')) {
    await page.getByLabel('Telefon raqami').fill('900000001');
    await page.getByLabel('Parol', { exact: true }).fill('OwnerTest@2026');
    await page.getByRole('button', { name: 'Kirish', exact: true }).click();
    await page.waitForURL('**/owner/dashboard', { timeout: 20000 });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 180)); });

  await page.goto(base + '/owner/online', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  out.online = { h1: (await page.locator('h1').first().textContent() || '').trim(), text: (await page.locator('main').innerText()).slice(0, 900), rows: await page.locator('table tbody tr').count() };

  await page.goto(base + '/owner/employees?search=Aziz', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  const searchInput = page.locator('input').filter({ has: page.locator('nothing') });
  out.search = {
    url: page.url(),
    searchValue: await page.locator('input[placeholder*="Xodim"], input[aria-label*="qidir"]').first().inputValue().catch(() => '(not found)'),
    rows: await page.locator('table tbody tr').count(),
    body: (await page.locator('main').innerText()).slice(0, 500),
  };
  out.consoleErrors = errors.slice(0, 5);
  return out;
}
