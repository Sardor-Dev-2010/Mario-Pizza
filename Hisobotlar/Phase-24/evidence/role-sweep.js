async (page) => {
  const panels = [
    {
      panel: 'manager',
      phone: '+998900000002',
      password: 'ManagerTest@2026',
      routes: ['dashboard', 'attendance', 'approvals', 'shifts', 'schedules', 'employees', 'branches', 'departments', 'day-offs', 'productivity', 'compensation', 'payroll', 'bonuses', 'penalties', 'advances', 'recruitment', 'face', 'compensation/adjustments', 'compensation/payroll', 'tasks', 'tasks/dashboard', 'analytics', 'analytics/departments', 'analytics/day-offs', 'analytics/advances', 'analytics/branches', 'reports', 'notifications', 'settings'],
    },
    {
      panel: 'employee',
      phone: '+998900000003',
      password: 'EmployeeTest@2026',
      routes: ['dashboard', 'attendance', 'shifts', 'tasks', 'day-offs', 'advances', 'face', 'tasks/my', 'productivity', 'compensation', 'compensation/me', 'branches', 'profile', 'settings', 'notifications'],
    },
  ];
  const out = [];
  for (const item of panels) {
    await page.evaluate(async (item) => {
      const response = await fetch('http://localhost:8000/api/v1/auth/password/login/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone_number: item.phone, password: item.password }),
      });
      const data = await response.json();
      sessionStorage.setItem('mpwt.access', data.access);
      sessionStorage.setItem('mpwt.refresh', data.refresh);
    }, item);
    const rows = [];
    for (const route of item.routes) {
      const consoleErrors = [];
      const badResponses = [];
      const onConsole = (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); };
      const onResponse = (r) => { if (r.status() >= 400) badResponses.push(r.status() + ' ' + r.url()); };
      page.on('console', onConsole);
      page.on('response', onResponse);
      await page.goto('http://localhost:5173/' + item.panel + '/' + route, { waitUntil: 'domcontentloaded' });
      await page.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => undefined);
      rows.push({
        route: route,
        url: page.url(),
        headings: (await page.locator('h1,h2').allTextContents()).slice(0, 3),
        consoleErrors: [...new Set(consoleErrors)].slice(0, 3),
        badResponses: [...new Set(badResponses)].slice(0, 4),
      });
      page.off('console', onConsole);
      page.off('response', onResponse);
    }
    out.push({ panel: item.panel, rows });
  }
  return out;
}
