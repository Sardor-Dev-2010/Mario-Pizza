async (page) => {
  const base = 'http://localhost:5174';
  const out = {};
  const logout = page.locator('header button[aria-label="Chiqish"], header button:has-text("Chiqish")').first();
  out.logoutFound = await logout.count();
  if (out.logoutFound) {
    await logout.click();
    await page.waitForURL('**/login', { timeout: 10000 }).catch(() => undefined);
  }
  out.afterLogout = { url: page.url(), sessionKeys: await page.evaluate(() => Object.keys(sessionStorage)) };
  await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Telefon raqami').fill('900000001');
  await page.getByLabel('Parol', { exact: true }).fill('OwnerTest@2026');
  await page.getByRole('button', { name: 'Kirish', exact: true }).click();
  await page.waitForURL('**/owner/dashboard', { timeout: 20000 }).catch(() => undefined);
  out.afterSecondLogin = { url: page.url(), sessionKeys: await page.evaluate(() => Object.keys(sessionStorage)) };
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => undefined);
  out.afterSettle = { url: page.url(), heading: (await page.locator('h1').first().textContent() || '').trim() };
  return out;
}
