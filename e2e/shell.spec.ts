import { expect, test } from '@playwright/test';
import { APP_NAME, openDiagnostics, openTab, panel, TABS, tabButton } from './helpers';

test('Today is the first screen, also for an unknown route', async ({ page }) => {
  for (const url of ['/', '/#/nope']) {
    await page.goto(url);
    await expect(panel(page, 'today').getByRole('heading', { name: 'Today' })).toBeVisible();
    await expect(tabButton(page, 'today')).toHaveAttribute('aria-current', 'page');
  }
});

test('the page has the app name as title, and its language and direction', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(APP_NAME);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
});

test('only the open tab can be seen and reached', async ({ page }) => {
  await page.goto('/');
  for (const tab of TABS) {
    await openTab(page, tab);
    for (const other of TABS) await expect(panel(page, other)).toBeVisible({ visible: other === tab });
  }
});

test('a tab keeps its scroll position, and tapping the open tab goes to the top', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 320 });
  await page.goto('/#/paths');
  const paths = panel(page, 'paths');
  await paths.evaluate((element) => element.scrollTo(0, 90));
  await openTab(page, 'history');
  await openTab(page, 'paths');
  expect(await paths.evaluate((element) => element.scrollTop)).toBe(90);
  await tabButton(page, 'paths').click();
  await expect.poll(() => paths.evaluate((element) => element.scrollTop)).toBe(0);
});

test('Profile has no language row with one language', async ({ page }) => {
  await page.goto('/#/profile');
  await expect(panel(page, 'profile').getByText(APP_NAME, { exact: true })).toBeVisible();
  await expect(panel(page, 'profile').getByRole('button', { name: 'Language' })).toHaveCount(0);
});

test('the diagnostics page opens from Profile and goes back', async ({ page }) => {
  await page.goto('/#/profile');
  await page.getByRole('button', { name: 'Open diagnostics' }).click();
  await expect(page.getByRole('heading', { name: 'Diagnostics' })).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page).toHaveURL(/#\/profile$/);
  await expect(page.getByRole('heading', { name: 'Diagnostics' })).toHaveCount(0);
});

test('a page takes the focus, and gives it back to the button that opened it', async ({ page }) => {
  await page.goto('/#/profile');
  const opener = page.getByRole('button', { name: 'Open diagnostics' });
  for (const close of [() => page.getByRole('button', { name: 'Back', exact: true }).click(), () => page.goBack()]) {
    await opener.click();
    await expect(page.getByRole('button', { name: 'Back', exact: true })).toBeFocused();
    await close();
    await expect(opener).toBeFocused();
  }
});

test('a sheet keeps focus inside, closes with Escape or a tap outside, and gives focus back', async ({ page }) => {
  await openDiagnostics(page);
  const row = page.getByRole('button', { name: 'Language' });
  const sheet = page.getByRole('dialog', { name: 'Choose a language' });

  await row.click();
  await expect(sheet).toBeVisible();
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Tab');
    expect(await sheet.evaluate((element) => element.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
  await expect(row).toBeFocused();

  await row.click();
  await expect(sheet).toBeVisible();
  await page.getByTestId('sheet-backdrop').click({ position: { x: 20, y: 20 } });
  await expect(sheet).toHaveCount(0);
});

test('a crash shows the error screen, and Try again brings the app back', async ({ page }) => {
  // The tab bar is the only <nav>: drawing it fails until the switch is off.
  await page.addInitScript(() => {
    const state = window as unknown as { failing: boolean };
    state.failing = true;
    const original = Document.prototype.createElement;
    Document.prototype.createElement = function (this: Document, ...args: Parameters<typeof original>) {
      if (state.failing && args[0] === 'nav') throw new Error('Test crash');
      return original.apply(this, args);
    } as typeof original;
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Something went wrong' })).toBeVisible();
  await page.evaluate(() => {
    (window as unknown as { failing: boolean }).failing = false;
  });
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(panel(page, 'today').getByRole('heading', { name: 'Today' })).toBeVisible();
});
