async (page) => {
  const base = 'http://localhost:5174';
  await page.evaluate(() => { sessionStorage.clear(); localStorage.clear(); });
  await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(900);
  if (page.url().includes('/login')) {
    await page.getByLabel('Telefon raqami').fill('900000001');
    await page.getByLabel('Parol', { exact: true }).fill('OwnerTest@2026');
    await page.getByRole('button', { name: 'Kirish', exact: true }).click();
    await page.waitForURL('**/owner/dashboard', { timeout: 20000 });
  }
  const out = {};
  await page.goto(base + '/owner/attendance', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2200);
  out.attendance = { url: page.url(), h1: (await page.locator('h1').first().textContent() || '').trim() };
  await page.goto(base + '/owner/managers', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2200);
  out.managers = {
    url: page.url(),
    h1: (await page.locator('h1').first().textContent() || '').trim(),
    roleValue: await page.evaluate(() => {
      const select = document.querySelector('select[id*="role"], select[aria-label*="Rol"]');
      return select ? (select).value : '(no role select)';
    }),
    body: (await page.locator('main').innerText()).slice(0, 600),
  };
  return out;
}
