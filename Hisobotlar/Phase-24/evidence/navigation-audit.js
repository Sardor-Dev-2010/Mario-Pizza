async (page) => {
  const panels = [
    { panel: 'owner', phone: '+998900000001', password: 'OwnerTest@2026' },
    { panel: 'manager', phone: '+998900000002', password: 'ManagerTest@2026' },
    { panel: 'employee', phone: '+998900000003', password: 'EmployeeTest@2026' },
  ];
  const out = [];
  for (const item of panels) {
    const auth = await page.evaluate(async (item) => {
      const response = await fetch('http://localhost:8000/api/v1/auth/password/login/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone_number: item.phone, password: item.password }),
      });
      if (!response.ok) throw new Error(item.panel + ' login ' + response.status);
      const data = await response.json();
      sessionStorage.setItem('mpwt.access', data.access);
      sessionStorage.setItem('mpwt.refresh', data.refresh);
      return { role: data.user.role, restricted: data.restricted };
    }, item);
    await page.goto('http://localhost:5173/' + item.panel + '/dashboard', { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => undefined);
    const panelPath = '/' + item.panel;
    const links = await page.locator('a[href^="' + panelPath + '"]').evaluateAll((els, prefix) =>
      [...new Set(els.map((e) => ({ href: e.getAttribute('href'), text: (e.textContent || '').trim() })))]
        .filter((x) => x.href && x.href.startsWith(prefix))
    , panelPath);
    out.push({ panel: item.panel, auth, links });
  }
  return out;
}
