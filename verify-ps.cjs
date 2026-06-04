const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const DIR = '/tmp/splitease-ps';
fs.mkdirSync(DIR, { recursive: true });
const ss = (page, name) => page.screenshot({ path: path.join(DIR, `${name}.png`), fullPage: true });

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();

  await page.goto('http://localhost:5174');
  await page.evaluate(() => localStorage.clear());
  await page.reload(); await page.waitForLoadState('networkidle');

  // Setup
  await page.click('button:has-text("New Group")');
  await page.fill('input[placeholder*="Roommates"]', 'Flat');
  for (const n of ['Alice', 'Bob', 'Charlie']) {
    await page.fill('input[placeholder*="Member name"]', n);
    await page.click('button:has-text("Add")'); await page.waitForTimeout(100);
  }
  await page.click('button:has-text("Create Group")');
  await page.waitForURL(/\/group\//);
  await page.click('button:has-text("New Session")');
  await page.fill('input[placeholder*="Grocery"]', 'Dinner');
  await page.click('button:has-text("Advanced")');
  await page.click('button:has-text("Start Session")');
  await page.waitForURL(/\/advanced/);

  const row = page.locator('.card').filter({ hasText: 'Item #1' });

  // Test 1: Expression in total amount field
  await row.locator('input[placeholder*="0.00 or"]').fill('45+32+18.50');
  await page.waitForTimeout(300);
  const exprHint = await page.locator('text=$ 95.50').isVisible();
  console.log('1. Expression "45+32+18.50" shows "= $95.50" hint:', exprHint);
  await ss(page, '01-expr-total');

  // Test 2: Personal + Shared split type button
  await page.locator('button:has-text("Personal + Shared")').first().click();
  await page.waitForTimeout(200);
  const psSelected = await page.locator('button.bg-green-600:has-text("Personal + Shared")').isVisible();
  console.log('2. "Personal + Shared" button selected (green):', psSelected);

  // Test 3: Personal amounts section appears
  const personalSection = await page.locator('text=Personal Amounts').isVisible();
  console.log('3. Personal Amounts section visible:', personalSection);

  // Test 4: Fill Alice personal with expression
  await row.locator('div:has(p:has-text("Alice")) input').first().fill('20.22+10.22');
  await page.waitForTimeout(300);
  const aliceHint = await page.locator('text=$ 30.44').isVisible();
  console.log('4. Alice expression "20.22+10.22" shows "= $30.44" hint:', aliceHint);

  // Fill Bob personal
  await row.locator('div:has(p:has-text("Bob")) input').first().fill('10');
  await page.waitForTimeout(200);

  await ss(page, '02-personal-amounts');

  // Test 5: Shared pool calculation shown
  // Total = 95.50, Personal = 30.44 + 10 = 40.44, Pool = 95.50 - 40.44 = 55.06
  const poolText = await page.locator('text=Pool:').textContent().catch(() => null);
  console.log('5. Pool display text:', poolText?.trim());

  // Test 6: Shared pool section appears (sharedPool > 0)
  const sharedSection = await page.locator('text=Shared Pool').isVisible();
  console.log('6. Shared Pool split section visible:', sharedSection);

  // Test 7: Final totals preview
  const finalTotals = await page.locator('text=Final per person').isVisible();
  console.log('7. Final per person preview visible:', finalTotals);

  await ss(page, '03-full-ps-row');

  // Test 8: Deselect Charlie from shared pool
  await page.locator('.bg-gray-50 button:has-text("Charlie")').first().click();
  await page.waitForTimeout(200);
  await ss(page, '04-charlie-excluded-shared');
  const charlieExcluded = await page.locator('.bg-gray-50 button.bg-white:has-text("Charlie")').isVisible();
  console.log('8. Charlie deselected from shared pool:', charlieExcluded);

  // Test 9: Summary appears (amount > 0)
  const summaryVisible = await page.locator('text=Summary').isVisible();
  console.log('9. Summary section visible:', summaryVisible);

  // Test 10: Expression in BasicSession amount field
  await page.goBack();
  await page.waitForURL(/\/group\//);
  await page.click('button:has-text("New Session")');
  await page.fill('input[placeholder*="Grocery"]', 'Quick');
  await page.click('button:has-text("Basic")');
  await page.click('button:has-text("Start Session")');
  await page.waitForURL(/\/basic/);
  await page.click('button:has-text("Add Expense")');
  await page.waitForSelector('input[placeholder*="45+12"]');
  await page.fill('input[placeholder*="45+12"]', '20+15.50');
  await page.waitForTimeout(300);
  const basicHint = await page.locator('text=$ 35.50').isVisible();
  console.log('10. Basic mode expression "20+15.50" shows "= $35.50" hint:', basicHint);
  await ss(page, '05-basic-expr');

  await browser.close();
  console.log('\nDone. Screenshots at:', DIR);
})().catch(e => { console.error('FATAL:', e.message); process.exit(1); });
