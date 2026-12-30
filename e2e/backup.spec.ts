import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { expectNoOverflow, openDiagnostics, openTab, panel, textsWithoutMarks, useTestLanguage } from './helpers';
import { makeSession } from '../tests/sessions';

const status = (page: Page) => panel(page, 'profile').getByRole('status');
const historyRows = (page: Page) => panel(page, 'history').getByRole('listitem');
const row = (page: Page, name: string) => panel(page, 'profile').getByRole('button', { name });
const sheetButton = (page: Page, name: string) => page.getByRole('dialog').getByRole('button', { name });

const backupText = (changes: object = {}) =>
  JSON.stringify({ app: 'calisthenics-app', format: 1, exportedAt: '2026-12-27T10:00:00.000Z', settings: { language: 'en', lastBackupDate: '2020-01-01' }, sessions: [], ...changes });

async function choose(page: Page, content: string | Buffer): Promise<void> {
  await page.locator('input[type="file"]').setInputFiles({ name: 'file.json', mimeType: 'application/json', buffer: Buffer.from(content) });
}

async function saveTestWorkout(page: Page): Promise<void> {
  await openDiagnostics(page);
  await page.getByRole('button', { name: 'Save a test workout' }).click();
  await expect(page.getByText('1 test workout saved.')).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
}

test('export, delete all data, import: everything is back', async ({ page }) => {
  await saveTestWorkout(page);
  await expect(panel(page, 'profile')).toContainText('None yet');
  const downloading = page.waitForEvent('download');
  await row(page, 'Export a backup').click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^training-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const text = readFileSync(await download.path(), 'utf8');
  expect(JSON.parse(text)).toMatchObject({ app: 'calisthenics-app', format: 1, sessions: [{ sourceId: 'diagnostics' }] });
  await expect(status(page)).toHaveText('The backup file was made.');
  await expect(panel(page, 'profile')).not.toContainText('None yet');

  await row(page, 'Delete all my data').click();
  await expect(page.getByRole('dialog')).toContainText('It cannot be undone.');
  await sheetButton(page, 'Delete everything').click();
  await expect(status(page)).toHaveText('All your data was deleted.');
  await expect(panel(page, 'profile')).toContainText('None yet');
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
  await openTab(page, 'history');
  await expect(historyRows(page)).toHaveCount(0);

  await openTab(page, 'profile');
  await choose(page, text);
  await expect(page.getByRole('dialog')).toContainText('The file holds 1 workout.');
  await expect(page.getByRole('dialog').locator('time')).toHaveCount(2);
  await sheetButton(page, 'Import').click();
  await expect(status(page)).toHaveText('1 workout added.');
  await expect(status(page)).toBeInViewport({ ratio: 1 });
  await expect(panel(page, 'profile'), 'the date of the backup is not imported').toContainText('None yet');
  await openTab(page, 'history');
  await expect(historyRows(page)).toHaveCount(1);

  await openTab(page, 'profile');
  await choose(page, text);
  await sheetButton(page, 'Import').click();
  await expect(status(page)).toHaveText('Everything in this file is already on your phone.');
  await page.reload();
  await openTab(page, 'history');
  await expect(historyRows(page)).toHaveCount(1);
});

test('cancelling an import or a deletion changes nothing', async ({ page }) => {
  await saveTestWorkout(page);
  await choose(page, backupText({ sessions: [makeSession(1)] }));
  await sheetButton(page, 'Cancel').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await row(page, 'Delete all my data').click();
  await sheetButton(page, 'Cancel').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await openTab(page, 'history');
  await expect(historyRows(page)).toHaveCount(1);
});

test('the deletion offers an export first', async ({ page }) => {
  await saveTestWorkout(page);
  await row(page, 'Delete all my data').click();
  const downloading = page.waitForEvent('download');
  await sheetButton(page, 'Export a backup first').click();
  await downloading;
  await expect(page.getByRole('dialog')).toContainText('The backup file was made.');
  await expect(sheetButton(page, 'Delete everything')).toBeEnabled();
});

test('each bad file has a clear message, and changes nothing', async ({ page }) => {
  await saveTestWorkout(page);
  const cases: [string | Buffer, string][] = [
    ['hello', 'This is not a backup file'],
    [backupText({ format: 2 }), 'comes from a newer version'],
    [backupText({ sessions: [makeSession(1), { ...makeSession(2), localDate: 'x' }] }), 'A workout in this file is damaged'],
    [Buffer.alloc(20 * 1024 * 1024 + 1, ' '), 'larger than 20 MB'],
  ];
  for (const [content, message] of cases) {
    await choose(page, content);
    await expect(status(page)).toContainText(message);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  await openTab(page, 'history');
  await expect(historyRows(page)).toHaveCount(1);
});

test('an export that fails is shown, and does not count as a backup', async ({ page }) => {
  await page.goto('/#/profile');
  await page.evaluate(() => {
    URL.createObjectURL = () => {
      throw new Error('Test: no space');
    };
  });
  await row(page, 'Export a backup').click();
  await expect(status(page)).toHaveText('The backup could not be made. Try again.');
  await expect(status(page)).toBeInViewport({ ratio: 1 });
  await expect(panel(page, 'profile')).toContainText('None yet');
});

test('the chosen language is kept after a restart', async ({ page }) => {
  await useTestLanguage(page);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.evaluate(() => localStorage.setItem('app_settings_v1', '{"language":"xx"}'));
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

for (const large of [false, true]) {
  test(`test language${large ? ', text at 200 %' : ''}: the sheets are marked and not cut`, async ({ page }) => {
    await useTestLanguage(page);
    if (large) await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    await page.locator('section header button').click();
    await choose(page, backupText({ settings: { language: 'en-XB' }, sessions: [makeSession(1), makeSession(2)] }));
    await expect(page.getByRole('dialog')).toBeVisible();
    await expectNoOverflow(page);
    expect(await textsWithoutMarks(page)).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await panel(page, 'profile').getByRole('button').last().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expectNoOverflow(page);
    expect(await textsWithoutMarks(page)).toEqual([]);
    for (const button of await page.getByRole('dialog').getByRole('button').all()) {
      expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(48);
    }
  });
}
