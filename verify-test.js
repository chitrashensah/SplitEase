const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const SCREENSHOTS_DIR = '/tmp/splitease-screenshots';
fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });

async function ss(page, name) {
  const file = path.join(SCREENSHOTS_DIR, `${name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  return file;
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  // Step 1: Home page loads
  await page.goto('http://localhost:5174');
  await page.waitForLoadState('networkidle');
  const title = await page.textContent('header');
  const hasNewGroup = await page.locator('text=New Group').isVisible();
  console.log('STEP 1 - Home page');
  console.log('  Header text:', title?.trim().slice(0, 60));
  console.log('  "New Group" button visible:', hasNewGroup);
  await ss(page, '01-home');

  // Step 2: Create group "Roommates" with Alice, Bob, Charlie
  await page.click('text=New Group');
  await page.waitForSelector('input[placeholder*="Roommates"]');
  await page.fill('input[placeholder*="Roommates"]', 'Roommates');
  
  // Add members one by one
  for (const name of ['Alice', 'Bob', 'Charlie']) {
    await page.fill('input[placeholder*="Member name"]', name);
    await page.click('text=Add');
    await page.waitForTimeout(200);
  }
  
  // Check tags appeared
  const memberTags = await page.locator('.rounded-full').allTextContents();
  console.log('\nSTEP 2 - Create Group');
  console.log('  Member tags:', memberTags.filter(t => ['Alice','Bob','Charlie'].some(m => t.includes(m))));
  await ss(page, '02-create-group');
  
  await page.click('button:has-text("Create Group")');
  await page.waitForURL(/\/group\//);
  console.log('  Navigated to group page:', page.url());
  await ss(page, '03-group-detail');

  // Step 3: Create Advanced session "Grocery Run"
  await page.click('text=New Session');
  await page.waitForSelector('input[placeholder*="Grocery"]');
  await page.fill('input[placeholder*="Grocery"]', 'Grocery Run');
  
  // Select Advanced mode (should already be selected)
  const advancedSelected = await page.locator('button:has-text("Advanced")').evaluate(el => el.className.includes('border-green-500'));
  console.log('\nSTEP 3 - New Session');
  console.log('  Advanced mode pre-selected:', advancedSelected);
  
  // Click Advanced explicitly to be sure
  await page.click('button:has-text("Advanced")');
  await ss(page, '04-new-session-form');
  
  await page.click('button:has-text("Start Session")');
  await page.waitForURL(/\/advanced/);
  console.log('  Navigated to advanced session:', page.url());
  await ss(page, '05-advanced-session');

  // Step 4: Add expenses
  // Row 1: Pizza $30, paid by Alice, split with all (all already checked)
  const firstRow = page.locator('.card').filter({ hasText: 'Item #1' });
  await firstRow.locator('input[placeholder="e.g. Pizza, Groceries"]').fill('Pizza');
  await firstRow.locator('input[type="number"]').fill('30');
  // paidBy default is Alice (first member), leave it
  // All members are selected by default
  console.log('\nSTEP 4 - Add expenses');
  console.log('  Pizza row filled');
  
  // Add second row
  await page.click('button:has-text("Add Another Item")');
  await page.waitForTimeout(300);
  
  const secondRow = page.locator('.card').filter({ hasText: 'Item #2' });
  await secondRow.locator('input[placeholder="e.g. Pizza, Groceries"]').fill('Beer');
  await secondRow.locator('input[type="number"]').fill('15');
  
  // Change paidBy to Bob
  await secondRow.locator('select').selectOption({ label: 'Bob' });
  
  // Deselect Alice from split (keep Bob and Charlie)
  await secondRow.locator('button:has-text("Alice")').click();
  await page.waitForTimeout(200);
  
  await ss(page, '06-expenses-filled');
  
  // Step 5: Check summary
  const summaryVisible = await page.locator('text=Summary').isVisible();
  console.log('\nSTEP 5 - Summary');
  console.log('  Summary section visible:', summaryVisible);
  
  // Get balance cards
  await page.waitForTimeout(500);
  const balanceText = await page.locator('.card').last().textContent();
  console.log('  Summary card text (truncated):', balanceText?.trim().slice(0, 300));
  
  // Check for settlement plan
  const settlementVisible = await page.locator('text=Settlement Plan').isVisible();
  console.log('  Settlement Plan visible:', settlementVisible);
  await ss(page, '07-summary');
  
  // Step 6: Export PDF button
  const exportBtn = page.locator('button:has-text("Export PDF")');
  const exportVisible = await exportBtn.isVisible();
  const exportEnabled = await exportBtn.isEnabled();
  console.log('\nSTEP 6 - Export PDF');
  console.log('  Export PDF button visible:', exportVisible);
  console.log('  Export PDF button enabled:', exportEnabled);
  
  // Step 7: Go back and create Basic session
  await page.goBack();
  await page.waitForURL(/\/group\//);
  await page.click('text=New Session');
  await page.waitForSelector('input[placeholder*="Grocery"]');
  await page.fill('input[placeholder*="Grocery"]', 'Quick Lunch');
  await page.click('button:has-text("Basic")');
  await page.waitForTimeout(200);
  await page.click('button:has-text("Start Session")');
  await page.waitForURL(/\/basic/);
  console.log('\nSTEP 7 - Basic session');
  console.log('  Navigated to basic session:', page.url());
  await ss(page, '08-basic-session');
  
  // Add an expense in basic mode
  await page.click('button:has-text("Add Expense")');
  await page.waitForSelector('input[placeholder="e.g. Pizza"]');
  await page.fill('input[placeholder="e.g. Pizza"]', 'Sandwiches');
  await page.locator('input[type="number"]').fill('24');
  await ss(page, '09-basic-form');
  
  await page.click('button:has-text("Add Expense")');
  await page.waitForTimeout(500);
  
  const expenseAdded = await page.locator('text=Sandwiches').isVisible();
  console.log('  Expense "Sandwiches" added and visible:', expenseAdded);
  const basicSummaryVisible = await page.locator('text=Summary').isVisible();
  console.log('  Basic summary visible:', basicSummaryVisible);
  await ss(page, '10-basic-expense-added');

  await browser.close();
  console.log('\nAll screenshots saved to:', SCREENSHOTS_DIR);
  console.log('Done.');
})().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
