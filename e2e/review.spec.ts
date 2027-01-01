import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { loadContent, sha256 } from '../scripts/content/load';
import { itemStates } from '../src/core/content/approval';
import { applyReview, parseReviewFile } from '../src/core/content/review';
import { expectNoOverflow, panel, textsWithoutMarks, useTestLanguage } from './helpers';

/** The build of these tests has nothing approved (playwright.config.ts), so every item is a draft. */
const { content } = loadContent();
const items = itemStates(content, {}, sha256);
const drafts = items.filter((item) => item.key.startsWith('exercise/'));
const nameOf = (key: string) => content.texts.en!.exercises[key.split('/')[1]!]!.name;

const list = (page: Page) => page.locator('[data-item]');
const item = (page: Page, key: string) => page.locator(`[data-item="${key}"]`);
const bar = (page: Page) => page.locator('section:not([inert]) p[data-review]');
const back = (page: Page) => page.getByRole('button', { name: 'Back', exact: true }).click();

async function openReview(page: Page): Promise<void> {
  await page.goto('/#/profile/diagnostics');
  await page.getByRole('button', { name: 'Review content' }).click();
  await expect(list(page)).toHaveCount(items.length);
}

test('approve, ask for a change, restart, share', async ({ page }) => {
  const [first, second] = [drafts[0]!, drafts[1]!];
  await openReview(page);
  await expect(page.getByText(`${items.length} items left to review`)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Share my review' })).toBeDisabled();

  await item(page, first.key).getByRole('button').click();
  await expect(page.getByRole('heading', { level: 1, name: nameOf(first.key) })).toBeVisible();
  await expect(bar(page)).toHaveText('Draft. Not reviewed');
  await page.getByRole('button', { name: 'Approve' }).click();
  await expect(bar(page)).toHaveText('Draft. Approved');
  await back(page);
  await expect(item(page, first.key)).toContainText('Approved');
  await expect(item(page, first.key).getByRole('button')).toBeFocused();

  await item(page, second.key).getByRole('button').click();
  await page.getByRole('button', { name: 'Needs a change' }).click();
  const sheet = page.getByRole('dialog', { name: 'Needs a change' });
  await expect(sheet.getByLabel('What must change?')).toBeFocused();
  await expect(sheet.getByRole('button', { name: 'Save the note' })).toBeDisabled();
  await sheet.getByLabel('What must change?').fill('  Say "slowly".  ');
  await sheet.getByRole('button', { name: 'Save the note' }).click();
  await expect(sheet).toHaveCount(0);
  await expect(bar(page)).toHaveText('Draft. Needs a change');
  await page.getByRole('button', { name: 'Needs a change' }).click();
  await expect(sheet.getByLabel('What must change?'), 'the note can be changed').toHaveValue('Say "slowly".');
  await sheet.getByRole('button', { name: 'Cancel' }).click();
  await expect(sheet).toHaveCount(0);

  await page.reload();
  await expect(bar(page)).toHaveText('Draft. Needs a change');
  await back(page);
  await expect(item(page, first.key)).toHaveAttribute('data-review', 'approved');
  await expect(item(page, second.key)).toHaveAttribute('data-review', 'needs_change');
  await expect(page.getByText(`${items.length - 2} items left to review`)).toBeVisible();

  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Share my review' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^content-review-\d{4}-\d{2}-\d{2}\.json$/);
  await expect(page.getByText('The review file was made.')).toBeVisible();
  const review = parseReviewFile(readFileSync(await download.path(), 'utf8'))!;
  expect(review.answers).toEqual([
    { item: first.key, fingerprint: first.fingerprint, decision: 'approve', note: null },
    { item: second.key, fingerprint: second.fingerprint, decision: 'change', note: 'Say "slowly".' },
  ]);
  // Only in memory: this approves nothing in the repo.
  const applied = applyReview(review, items, {});
  expect([applied.approved, applied.outdated, applied.unknown]).toEqual([[first.key], [], []]);
});

test('an answer to an older text does not count', async ({ page }) => {
  const { key } = drafts[0]!;
  await page.addInitScript((answer) => localStorage.setItem('content_review_v1', JSON.stringify([answer])), { item: key, fingerprint: 'old', decision: 'approve', note: null });
  await openReview(page);
  await expect(item(page, key)).toContainText('Changed since your answer');
});

test('the review stays when all the data is deleted', async ({ page }) => {
  await openReview(page);
  await item(page, drafts[0]!.key).getByRole('button').click();
  await page.getByRole('button', { name: 'Approve' }).click();
  await expect(bar(page)).toHaveText('Draft. Approved');
  await page.goto('/#/profile');
  await page.getByRole('button', { name: 'Delete all my data' }).click();
  await page.getByRole('button', { name: 'Delete everything' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(panel(page, 'profile').getByText('All your data was deleted.')).toBeVisible();
  await page.reload();
  await openReview(page);
  await expect(item(page, drafts[0]!.key)).toHaveAttribute('data-review', 'approved');
});

test('answers that cannot be read are not lost, and Try again brings them back', async ({ page }) => {
  const [first, second] = [drafts[0]!, drafts[1]!];
  const saved = JSON.stringify([{ item: first.key, fingerprint: first.fingerprint, decision: 'approve', note: null }]);
  await page.addInitScript((text) => {
    localStorage.setItem('content_review_v1', text);
    const read = Storage.prototype.getItem;
    Storage.prototype.getItem = function (key) {
      if (key === 'content_review_v1' && !('readable' in window)) throw new Error('no access');
      return read.call(this, key);
    };
  }, saved);
  const message = 'Your earlier answers could not be read. Nothing was deleted.';
  const open = page.locator('section:not([inert])');
  const retry = open.getByRole('button', { name: 'Try again' });

  await openReview(page);
  await expect(open.getByText(message)).toBeVisible();
  await expect(open.getByRole('button', { name: 'Share my review' })).toBeDisabled();
  await expect(page.getByText('left to review')).toHaveCount(0);
  await retry.click();
  await expect(open.getByText(message), 'it still cannot be read').toBeVisible();

  await item(page, second.key).getByRole('button').click();
  await expect(bar(page)).toHaveText(message);
  await expect(open.getByRole('button', { name: 'Approve' })).toBeDisabled();
  await expect(open.getByRole('button', { name: 'Needs a change' })).toBeDisabled();

  await page.evaluate(() => Object.assign(window, { readable: true }));
  await retry.click();
  await expect(bar(page)).toHaveText('Draft. Not reviewed');
  await expect(retry).toHaveCount(0);
  await open.getByRole('button', { name: 'Approve' }).click();
  await expect(bar(page)).toHaveText('Draft. Approved');
  await back(page);
  await expect(item(page, first.key), 'the earlier answer').toHaveAttribute('data-review', 'approved');
  await expect(item(page, second.key)).toHaveAttribute('data-review', 'approved');
  await expect(page.getByRole('button', { name: 'Share my review' })).toBeEnabled();
});

test('damaged answers are copied, and Review content says so', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('content_review_v1', '[{"item":'));
  await openReview(page);
  await expect(page.getByText('Your earlier answers were damaged, so this list started empty. A copy of them was kept.')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('content_review_v1_damaged_1'))).toBe('[{"item":');
});

test('the message about unread answers fits, also in the test language at 200 %', async ({ page }) => {
  await page.addInitScript(() => {
    const read = Storage.prototype.getItem;
    Storage.prototype.getItem = function (key) {
      if (key === 'content_review_v1') throw new Error('no access');
      return read.call(this, key);
    };
  });
  await useTestLanguage(page);
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  for (const address of ['review', `review/${drafts[0]!.key.split('/').slice(0, 2).join('/')}`]) {
    await page.goto(`/#/profile/diagnostics/${address}`);
    await expect(page.locator('section:not([inert]) [data-review="unread"]').first()).toBeVisible();
    await expectNoOverflow(page);
    expect(await textsWithoutMarks(page)).toEqual([]);
  }
});
