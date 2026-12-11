async (page) => {
  const base = 'http://localhost:5174';
  const results = [];
  const consoleErrors = [];

  await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(950);
  if (!page.url().includes('/login')) {
    await page.evaluate(() => { sessionStorage.clear(); localStorage.clear(); });
    await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(500);
  }
  await page.getByLabel('Telefon raqami').fill('900000001');
  await page.getByLabel('Parol', { exact: true }).fill('OwnerTest@2026');
  await page.getByRole('button', { name: 'Kirish', exact: true }).click();
  await page.waitForURL('**/owner/dashboard', { timeout: 20000 });
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 160)); });

  const cases = [
    ['employees', 'Xodim qo‘shish'],
    ['tasks', 'Yangi vazifa'],
    ['compensation/adjustments', 'Yangi tuzatish'],
    ['compensation/salaries', 'Yangi shartnoma'],
    ['departments', 'Yangi bo‘lim'],
    ['advances', 'Yangi avans'],
  ];

  for (const viewport of ['phone', 'desktop']) {
    await page.setViewportSize(
      viewport === 'phone' ? { width: 375, height: 812 } : { width: 1440, height: 900 },
    );
    for (const [route, label] of cases) {
      await page.goto(`${base}/owner/${route}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(900);
      const trigger = page.locator('main').getByRole('button', { name: label, exact: true }).first();
      if (!(await trigger.count())) continue;
      await trigger.click();
      await page.waitForTimeout(350);
      const dialog = page.locator('dialog[open]').first();
      if (!(await dialog.count())) { results.push({ route, label, viewport, dialog: 0 }); continue; }

      const initialFocus = await page.evaluate(() => ({
        insideDialog: Boolean(document.activeElement?.closest('dialog[open]')),
        label: document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent?.trim().slice(0, 40),
      }));
      const geo = await dialog.evaluate((el) => {
        const r = el.getBoundingClientRect();
        el.scrollTop = el.scrollHeight;
        const buttons = Array.from(el.querySelectorAll('button'));
        const last = buttons[buttons.length - 1];
        const lr = last?.getBoundingClientRect();
        return {
          top: Math.round(r.top), bottom: Math.round(r.bottom), vh: window.innerHeight,
          maxHeight: getComputedStyle(el).maxHeight, overflowY: getComputedStyle(el).overflowY,
          scrolledTo: Math.round(el.scrollTop), scrollHeight: el.scrollHeight, clientHeight: el.clientHeight,
          lastButtonText: last?.textContent?.trim().slice(0, 40) || '',
          lastButtonVisible: Boolean(lr && lr.top >= 0 && lr.bottom <= window.innerHeight + 2),
        };
      });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(250);
      const after = await page.evaluate(() => ({
        dialogs: document.querySelectorAll('dialog[open]').length,
        focusLabel: document.activeElement?.textContent?.trim().slice(0, 40) || document.activeElement?.getAttribute('aria-label'),
      }));
      let reopened = false;
      if (await trigger.count()) {
        await trigger.click();
        await page.waitForTimeout(250);
        reopened = (await page.locator('dialog[open]').count()) > 0;
        if (reopened) await page.keyboard.press('Escape');
      }
      results.push({
        route, label, viewport, dialog: 1, initialFocus, geo, after,
        focusRestored: after.focusLabel === label,
        reopened,
      });
    }
  }
  return { results, consoleErrors: consoleErrors.slice(0, 6) };
}
