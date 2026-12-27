import { expect, test } from '@playwright/test';
import { expectNoOverflow, openDiagnostics, openTab, TABS, textsWithoutMarks, useTestLanguage } from './helpers';

const TEXT_200 = 'html { font-size: 200% !important; }';

for (const large of [false, true]) {
  const size = large ? 'text at 200 %' : 'normal text';

  test(`English, ${size}: nothing is cut on any tab`, async ({ page }) => {
    await page.goto('/');
    if (large) await page.addStyleTag({ content: TEXT_200 });
    for (const tab of TABS) {
      await openTab(page, tab);
      await expectNoOverflow(page);
    }
  });

  test(`test language, ${size}: nothing is cut and every text is marked`, async ({ page }) => {
    await useTestLanguage(page);
    if (large) await page.addStyleTag({ content: TEXT_200 });
    await expectNoOverflow(page);
    expect(await textsWithoutMarks(page)).toEqual([]);
    await page.locator('section header button').click();
    for (const tab of TABS) {
      await openTab(page, tab);
      await expectNoOverflow(page);
      expect(await textsWithoutMarks(page)).toEqual([]);
    }
  });
}

test('the check for marks finds a text written in the code', async ({ page }) => {
  await useTestLanguage(page);
  await page.evaluate(() => document.querySelector('section header')!.append('Forgotten text'));
  expect(await textsWithoutMarks(page)).toEqual(['Forgotten text']);
});

test('every button is at least 48 × 48 px', async ({ page }) => {
  const check = async () => {
    for (const button of await page.locator('button:visible, a:visible').all()) {
      const box = (await button.boundingBox())!;
      expect(Math.min(box.width, box.height), (await button.textContent()) ?? '').toBeGreaterThanOrEqual(48);
    }
  };
  await page.goto('/');
  for (const tab of TABS) {
    await openTab(page, tab);
    await check();
  }
  await openDiagnostics(page);
  await check();
  await page.getByRole('button', { name: 'Language' }).click();
  await check();
});
