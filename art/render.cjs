// Renders art/hydra.svg to public/cats/hydra.jpg (needs Playwright's Chromium).
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
  await p.goto('file://' + path.resolve(__dirname, 'hydra.svg'));
  await p.waitForTimeout(300);
  await p.screenshot({ path: path.resolve(__dirname, '../public/cats/hydra.jpg'), type: 'jpeg', quality: 88 });
  await b.close();
})();
