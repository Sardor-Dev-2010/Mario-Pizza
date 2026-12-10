async (page) => {
  const panels = [
    {
      panel: 'owner',
      phone: '+998900000001',
      password: 'OwnerTest@2026',
      hrefs: ['/owner/dashboard', '/owner/branches', '/owner/employees', '/owner/managers', '/owner/attendance', '/owner/schedules', '/owner/payroll', '/owner/tasks', '/owner/recruitment', '/owner/face', '/owner/departments', '/owner/day-offs', '/owner/advances', '/owner/bonuses', '/owner/penalties', '/owner/reports', '/owner/audit-logs', '/owner/notifications', '/owner/settings'],
    },
    {
      panel: 'manager',
      phone: '+998900000002',
      password: 'ManagerTest@2026',
      hrefs: ['/manager/dashboard', '/manager/employees', '/manager/attendance', '/manager/schedules', '/manager/tasks', '/manager/payroll', '/manager/bonuses', '/manager/penalties', '/manager/advances', '/manager/day-offs', '/manager/departments', '/manager/recruitment', '/manager/face', '/manager/reports', '/manager/settings'],
    },
    {
      panel: 'employee',
      phone: '+998900000003',
      password: 'EmployeeTest@2026',
      hrefs: ['/employee/dashboard', '/employee/attendance', '/employee/shifts', '/employee/branches', '/employee/productivity', '/employee/notifications', '/employee/compensation/me', '/employee/face', '/employee/tasks/my', '/employee/day-offs', '/employee/advances', '/employee/settings'],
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
    await page.goto('http://localhost:5173/' + item.panel + '/dashboard', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => undefined);
    const clicked = [];
    for (const href of item.hrefs) {
      const link = page.locator('a[href="' + href + '"]').first();
      const exists = await link.count();
      if (!exists) {
        clicked.push({ target: href, found: false, url: page.url() });
        continue;
      }
      await link.click();
      await page.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => undefined);
      clicked.push({ target: href, found: true, url: page.url(), matched: page.url().endsWith(href) });
    }
    out.push({ panel: item.panel, clicked });
  }
  return out;
}
