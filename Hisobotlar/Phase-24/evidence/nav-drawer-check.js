async (page) => {
  const base = 'http://localhost:5174';
  const out = {};

  async function login(phone, password, landing) {
    await page.evaluate(() => { sessionStorage.clear(); localStorage.clear(); });
    await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(900);
    if (!page.url().includes('/login')) return;
    await page.getByLabel('Telefon raqami').fill(phone);
    await page.getByLabel('Parol', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Kirish', exact: true }).click();
    await page.waitForURL('**' + landing + '**', { timeout: 20000 });
  }

  async function checkPanel(panel, phone, password) {
    await login(phone, password, '/' + panel);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(base + '/' + panel + '/dashboard', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1200);
    const item = {
      bottomNavCount: await page.locator('nav[aria-label*="mobil"], nav[aria-label="Mobil menyu"]').count(),
      menuButton: await page.getByRole('button', { name: 'Menyuni ochish' }).count(),
    };
    await page.getByRole('button', { name: 'Menyuni ochish' }).click();
    await page.waitForTimeout(350);
    item.dialog = await page.getByRole('dialog').count();
    item.sections = await page.getByRole('dialog').locator('nav p').allTextContents();
    item.links = await page.getByRole('dialog').locator('nav a').count();
    item.onlineLink = await page.getByRole('dialog').getByRole('link', { name: 'Onlayn kuzatuv' }).count();
    if (panel !== 'employee') {
      await page.getByRole('dialog').getByRole('link', { name: 'Onlayn kuzatuv' }).click();
      await page.waitForTimeout(1800);
      item.onlineUrl = page.url();
      item.onlineH1 = ((await page.locator('h1').first().textContent({ timeout: 4000 }).catch(() => '')) || '').trim();
      await page.screenshot({ path: '/home/SardorDev2010/Desktop/Mario-Pizza/Hisobotlar/Phase-24/evidence/final-sweep/' + panel + '-online-phone-after-nav.png' });
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.waitForTimeout(600);
      await page.screenshot({ path: '/home/SardorDev2010/Desktop/Mario-Pizza/Hisobotlar/Phase-24/evidence/final-sweep/' + panel + '-online-desktop-after-nav.png' });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    return item;
  }

  out.owner = await checkPanel('owner', '900000001', 'OwnerTest@2026');
  out.manager = await checkPanel('manager', '900000002', 'ManagerTest@2026');
  out.employee = await checkPanel('employee', '900000003', 'EmployeeTest@2026');
  return out;
}
