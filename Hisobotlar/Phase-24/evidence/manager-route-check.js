async (page) => {
  const base = 'http://localhost:5174';
  await page.evaluate(() => { sessionStorage.clear(); localStorage.clear(); });
  await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(900);
  await page.getByLabel('Telefon raqami').fill('900000002');
  await page.getByLabel('Parol', { exact: true }).fill('ManagerTest@2026');
  await page.getByRole('button', { name: 'Kirish', exact: true }).click();
  await page.waitForURL('**/manager/dashboard', { timeout: 20000 });
  const afterLogin = page.url();
  const results = [];
  for (const route of ['attendance', 'compensation', 'payroll', 'analytics/productivity', 'online']) {
    await page.goto(base + '/manager/' + route, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2200);
    results.push({ route, url: page.url(), h1: (await page.locator('h1').first().textContent() || '').trim() });
  }
  return { afterLogin, results };
}
