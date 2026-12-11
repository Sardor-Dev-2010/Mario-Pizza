async (page) => {
  const baseUrl = 'http://localhost:5174';
  const evidence = '/home/SardorDev2010/Desktop/Mario-Pizza/Hisobotlar/Phase-24/evidence/final-sweep/';

  async function login(phone, password, landing) {
    await page.evaluate(() => { sessionStorage.clear(); localStorage.clear(); });
    await page.goto(baseUrl + '/login', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(900);
    if (!page.url().includes('/login')) return; // a session was restored
    await page.getByLabel('Telefon raqami').fill(phone);
    await page.getByLabel('Parol', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Kirish', exact: true }).click();
    await page.waitForURL('**' + landing + '**', { timeout: 20000 });
  }

  async function sweep(panel, routes) {
    const results = [];
    for (const route of routes) {
      const consoleErrors = [];
      const badResponses = [];
      const onConsole = (m) => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 200)); };
      const onResponse = (r) => { if (r.status() >= 400) badResponses.push(r.status() + ' ' + r.url().slice(0, 160)); };
      page.on('console', onConsole);
      page.on('response', onResponse);

      await page.goto(baseUrl + '/' + panel + '/' + route, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(2200);

      let h1 = '';
      try { h1 = ((await page.locator('h1').first().textContent({ timeout: 4000 })) || '').trim(); } catch { h1 = '(no h1)'; }
      console.error('SWEEP', panel, route);
      const errorAlerts = await page.locator('[role="alert"]').allTextContents();
      const body = (await page.locator('body').innerText({ timeout: 4000 }).catch(() => '')).replace(/\s+/g, ' ');

      for (const viewport of [{ width: 1440, height: 900, tag: 'desktop' }, { width: 375, height: 812, tag: 'phone' }]) {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.waitForTimeout(400);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        const scrollHeight = await page.evaluate(() => document.documentElement.scrollHeight);
        const menuButton = await page.getByRole('button', { name: 'Menyuni ochish' }).count();
        const bottomNav = await page.locator('nav[aria-label*="mobil"], nav[aria-label="Mobil menyu"]').count();
        const shot = `${panel}-${route.replace(/\//g, '_')}-${viewport.tag}.png`.replace(/[^a-zA-Z0-9_.-]/g, '_');
        await page.screenshot({ path: evidence + shot, fullPage: false });
        results.push({
          panel, route, viewport: viewport.tag, screenshot: shot,
          url: page.url(), h1,
          horizontalOverflowPx: overflow > 4 ? overflow : 0,
          scrollHeight,
          menuButton,
          bottomNav,
          errorAlerts: errorAlerts.slice(0, 3).map((t) => t.slice(0, 150)),
          consoleErrors: [...consoleErrors].slice(0, 3),
          badResponses: [...badResponses].slice(0, 4),
          stuckLoading: /Yuklanmoqda/.test(body.slice(0, 1200)),
        });
      }
      page.off('console', onConsole);
      page.off('response', onResponse);
    }
    return results;
  }

  const ownerRoutes = ['dashboard','online','branches','employees','managers','attendance','schedules','payroll','advances','tasks','recruitment','face','departments','day-offs','bonuses','penalties','reports','audit-logs','notifications','settings','compensation','compensation/salaries','compensation/adjustments','compensation/payroll','compensation/payroll','analytics','analytics/workforce','analytics/attendance','analytics/compensation','analytics/advances','analytics/branches','analytics/tasks','analytics/productivity','analytics/departments','analytics/day-offs','approvals','shifts','productivity','tasks/dashboard'];
  const managerRoutes = ['dashboard','online','attendance','approvals','schedules','employees','branches','departments','day-offs','productivity','payroll','advances','bonuses','penalties','tasks','tasks/dashboard','reports','notifications','settings','face','recruitment','compensation','compensation/adjustments','compensation/payroll','analytics','analytics/advances','analytics/branches','analytics/departments','analytics/day-offs','shifts','attendance'];
  const employeeRoutes = ['home','attendance','schedules','tasks','tasks/my','day-offs','advances','face','productivity','compensation','payroll','notifications','settings','shifts','tasks/dashboard','attendance','my'];

  const output = [];

  await page.setViewportSize({ width: 1440, height: 900 });
  await login('900000001', 'OwnerTest@2026', '/owner');
  output.push(...(await sweep('owner', [...new Set(ownerRoutes)])));

  // logout
  await page.evaluate(() => { sessionStorage.clear(); localStorage.removeItem('mpwt.refresh.persisted'); });
  await page.goto(baseUrl + '/login', { waitUntil: 'domcontentloaded' });
  await login('900000002', 'ManagerTest@2026', '/manager');
  output.push(...(await sweep('manager', [...new Set(managerRoutes)])));

  await page.evaluate(() => { sessionStorage.clear(); localStorage.removeItem('mpwt.refresh.persisted'); });
  await page.goto(baseUrl + '/login', { waitUntil: 'domcontentloaded' });
  await login('900000003', 'EmployeeTest@2026', '/employee');
  output.push(...(await sweep('employee', [...new Set(employeeRoutes)])));

  return output;
}
