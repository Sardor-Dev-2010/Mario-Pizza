async (page) => {
  const base = 'http://localhost:5174';
  const results = [];

  async function login(phone, password, landing) {
    await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(950);
    if (!page.url().includes('/login')) {
      await page.evaluate(() => { sessionStorage.clear(); localStorage.clear(); });
      await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(500);
    }
    await page.getByLabel('Telefon raqami').fill(phone);
    await page.getByLabel('Parol', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Kirish', exact: true }).click();
    await page.waitForURL('**' + landing + '**', { timeout: 20000 });
  }

  async function measure(label, panel, route, viewport) {
    const d = page.locator('dialog[open]').first();
    if (!(await d.count())) {
      results.push({ panel, route, label, viewport, dialog: 0 });
      return;
    }
    const geo = await d.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return {
        top: Math.round(r.top), bottom: Math.round(r.bottom),
        height: Math.round(r.height), innerHeight: window.innerHeight,
        contentScrollHeight: el.scrollHeight, clientHeight: el.clientHeight,
        bodyScrollTop: Math.round(document.body.scrollTop || document.documentElement.scrollTop),
      };
    });
    const offTop = geo.top < 0;
    const offBottom = geo.bottom > geo.innerHeight + 2;
    const scrollableInside = geo.contentScrollHeight > geo.clientHeight + 2;
    results.push({
      panel, route, label, viewport, dialog: 1,
      offTop, offBottom, scrollableInside, geo,
    });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
    const afterEscape = await page.locator('dialog[open]').count();
    // Re-open to prove the page still works after closing the dialog.
    let reopened = false;
    const btn = page.locator('main').getByRole('button', { name: label, exact: true }).first();
    if (await btn.count()) {
      await btn.click();
      await page.waitForTimeout(250);
      reopened = (await page.locator('dialog[open]').count()) > 0;
      if (reopened) { await page.keyboard.press('Escape'); await page.waitForTimeout(200); }
    }
    results[results.length - 1].afterEscape = afterEscape;
    results[results.length - 1].reopened = reopened;
  }

  async function sweep(panel, phone, password, routes) {
    await login(phone, password, '/' + panel);
    for (const viewport of ['phone', 'desktop']) {
      await page.setViewportSize(
        viewport === 'phone' ? { width: 375, height: 812 } : { width: 1440, height: 900 },
      );
      for (const [route, labels] of Object.entries(routes)) {
        await page.goto(`${base}/${panel}/${route}`, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(900);
        for (const label of labels) {
          const btn = page.locator('main').getByRole('button', { name: label, exact: true }).first();
          if (!(await btn.count())) continue;
          try {
            await btn.click({ timeout: 3000 });
            await page.waitForTimeout(400);
            await measure(label, panel, route, viewport);
          } catch (e) {
            results.push({ panel, route, label, viewport, error: String(e).slice(0, 140) });
          }
        }
      }
    }
  }

  await sweep('owner', '900000001', 'OwnerTest@2026', {
    employees: ['Xodim qo‘shish'],
    branches: ['Yangi filial', 'Ko‘rish'],
    departments: ['Yangi bo‘lim'],
    'day-offs': ['Yangi so‘rov'],
    bonuses: ['Yangi bonus'],
    advances: ['Yangi avans'],
    payroll: ['Yangi davr', 'Yangi avans'],
    tasks: ['Yangi vazifa'],
    schedules: ['Smena qo‘shish'],
  });
  await sweep('manager', '900000002', 'ManagerTest@2026', {
    employees: ['Xodim qo‘shish'],
    branches: ['Yangi filial', 'Ko‘rish'],
    departments: ['Yangi bo‘lim'],
    'day-offs': ['Yangi so‘rov'],
    bonuses: ['Yangi bonus'],
    advances: ['Yangi avans'],
    payroll: ['Yangi davr'],
    tasks: ['Yangi vazifa'],
    schedules: ['Smena qo‘shish'],
    recruitment: ['Yangi nomzod'],
  });
  await sweep('employee', '900000003', 'EmployeeTest@2026', {
    'day-offs': ['Yangi so‘rov'],
    advances: ['Yangi avans'],
  });

  return results;
}
