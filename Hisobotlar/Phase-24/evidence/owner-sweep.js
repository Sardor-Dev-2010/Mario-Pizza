async (page) => {
  const base = 'http://localhost:5173/owner/';
  const routes = [
    'dashboard', 'branches', 'departments', 'day-offs', 'advances', 'bonuses', 'penalties',
    'employees', 'managers', 'attendance', 'approvals', 'shifts', 'schedules', 'productivity',
    'compensation', 'payroll', 'compensation/salaries', 'compensation/adjustments',
    'compensation/payroll', 'tasks', 'tasks/dashboard', 'analytics', 'analytics/departments',
    'analytics/day-offs', 'analytics/advances', 'analytics/workforce', 'analytics/attendance',
    'analytics/productivity', 'analytics/tasks', 'analytics/compensation',
    'analytics/branches', 'reports', 'notifications', 'audit-logs', 'recruitment', 'face',
    'settings',
  ];
  const results = [];
  for (const route of routes) {
    const consoleErrors = [];
    const badResponses = [];
    const onConsole = (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); };
    const onResponse = (r) => { if (r.status() >= 400) badResponses.push(r.status() + ' ' + r.url()); };
    page.on('console', onConsole);
    page.on('response', onResponse);
    await page.goto(base + route, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle', { timeout: 4000 }).catch(() => undefined);
    const body = (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 900);
    const headings = await page.locator('h1,h2').allTextContents();
    results.push({
      route: route,
      url: page.url(),
      headings: headings.slice(0, 4),
      tables: await page.locator('table').count(),
      buttons: await page.locator('button').count(),
      loading: /Yuklanmoqda|Loading/i.test(body),
      errorText: (body.match(/(Xatolik|Noma'lum|failed|error|topilmadi|mavjud emas)[^.]{0,90}/gi) || []).slice(0, 3),
      consoleErrors: consoleErrors.slice(0, 3),
      badResponses: badResponses.slice(0, 5),
      bodySample: body.slice(0, 180),
    });
    page.off('console', onConsole);
    page.off('response', onResponse);
  }
  const evidence = '/home/SardorDev2010/Desktop/Mario-Pizza/Hisobotlar/Phase-24/evidence/';
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(base + 'dashboard', { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => undefined);
  await page.screenshot({ path: evidence + 'owner-dashboard-1440.png', fullPage: false });
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.screenshot({ path: evidence + 'owner-dashboard-768.png', fullPage: false });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.screenshot({ path: evidence + 'owner-dashboard-375.png', fullPage: false });
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const route of ['employees', 'payroll', 'analytics', 'reports', 'face', 'audit-logs', 'settings']) {
    await page.goto(base + route, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle', { timeout: 4000 }).catch(() => undefined);
    await page.screenshot({ path: evidence + 'owner-' + route.replace(/\//g, '-') + '-1440.png', fullPage: false });
  }
  return results;
}
