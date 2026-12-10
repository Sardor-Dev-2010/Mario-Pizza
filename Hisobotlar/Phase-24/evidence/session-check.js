async (page) => {
  const base = 'http://localhost:5174';
  const out = {};
  await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Telefon raqami').fill('900000001');
  await page.getByLabel('Parol', { exact: true }).fill('OwnerTest@2026');
  await page.getByRole('button', { name: 'Kirish', exact: true }).click();
  await page.waitForURL('**/owner/dashboard', { timeout: 20000 });
  out.afterLogin = { url: page.url(), sessionKeys: await page.evaluate(() => Object.keys(sessionStorage)) };
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => undefined);
  out.afterReload = { url: page.url(), heading: (await page.locator('h1').first().textContent() || '').trim(), sessionKeys: await page.evaluate(() => Object.keys(sessionStorage)) };
  return out;
}
