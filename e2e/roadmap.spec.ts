import { expect, test, type Page } from '@playwright/test';
import { loadContent } from '../scripts/content/load';
import { exerciseIdsOf } from '../src/core/content/types';
import { expectNoOverflow, openTab, panel, textsWithoutMarks, useTestLanguage } from './helpers';

const { content } = loadContent();
const roadmap = content.roadmaps.find(({ id }) => id === 'muscle-up')!;
const texts = content.texts.en!;
const nameOf = (id: string) => texts.exercises[id]!.name;

/** The open page. The ones under it are hidden. */
const top = (page: Page) => page.locator('[data-level] > section:not([inert])');
const title = (page: Page) => top(page).getByRole('heading', { level: 1 });
const back = (page: Page) => page.getByRole('button', { name: 'Back', exact: true }).click();

async function openRoadmap(page: Page): Promise<void> {
  await page.goto('/');
  await openTab(page, 'paths');
  await panel(page, 'paths').getByRole('button', { name: 'Muscle-up' }).click();
  await expect(title(page)).toHaveText('Muscle-up');
}

test('the roadmap: rules, six steps in order with their standard and exercises, then the other parts', async ({ page }) => {
  await openRoadmap(page);
  const { summary, stepRule, setRule, painRule } = texts.roadmaps['muscle-up']!;
  for (const text of [summary, stepRule, setRule, painRule]) await expect(top(page)).toContainText(text);
  await expect(top(page).getByRole('heading', { level: 2 })).toHaveText([
    '1. Base', '2. Build', '3. Control', '4. Assist', '5. Unlock', '6. Own it', 'Warm-up', 'Joint work', 'Rest', 'Pain',
  ]);
  const step = (id: string) => top(page).locator(`[data-step="${id}"]`);
  await expect(step('base')).toContainText('To complete it: 8 reps of strict pull-up and 10 reps of parallel-bar dip');
  await expect(step('base').getByRole('button')).toHaveText(['Strict pull-up4 sets of 5–8 reps', 'Parallel-bar dip4 sets of 6–10 reps', 'Hollow body hold3 sets of 20–30 seconds']);
  await expect(step('control')).toContainText('To complete it: 3 reps of negative muscle-up, each lowered for 5 seconds');
  await expect(step('unlock')).toContainText('To complete it: 1 rep of strict muscle-up');
  await expect(step('unlock')).toContainText(texts.roadmaps['muscle-up']!.steps.unlock!.note!);
  await expect(top(page).getByRole('button', { name: 'Band external rotation' })).toContainText('2 sets of 12–15 reps, each arm');
});

test('every exercise opens, and going back keeps the scroll position and the focus', async ({ page }) => {
  await openRoadmap(page);
  const rows = top(page).locator('li li button, section li button');
  const count = await rows.count();
  expect(count).toBe([...roadmap.warmUp, ...roadmap.jointWork, ...roadmap.steps.flatMap((step) => step.exercises)].length);
  const seen = new Set<string>();
  for (let n = 0; n < count; n++) {
    const row = rows.nth(n);
    await row.evaluate((element) => element.scrollIntoView({ block: 'center' }));
    const scroll = await top(page).evaluate((element) => element.scrollTop);
    const name = (await row.locator('.font-semibold').textContent())!;
    await row.click();
    await expect(title(page)).toHaveText(name);
    await expect(page.getByRole('button', { name: 'Back', exact: true })).toBeFocused();
    seen.add(name);
    // Both ways back: the button of the page, and the browser.
    await (n % 2 ? back(page) : page.goBack());
    await expect(title(page)).toHaveText('Muscle-up');
    await expect(row).toBeFocused();
    expect(await top(page).evaluate((element) => element.scrollTop)).toBe(scroll);
  }
  expect([...seen].sort()).toEqual(exerciseIdsOf(roadmap).map(nameOf).sort());
  await back(page);
  await expect(page).toHaveURL(/#\/paths$/);
  await expect(panel(page, 'paths').getByRole('button', { name: 'Muscle-up' })).toBeFocused();
});

test('the page of an exercise: its parts in order, and nothing that is empty', async ({ page }) => {
  await openRoadmap(page);
  const parts = () => top(page).locator('[data-part]').evaluateAll((all) => all.map((part) => part.getAttribute('data-part')));
  const show = async (id: string) => {
    await page.evaluate((exercise) => (location.hash = `#/paths/muscle-up/${exercise}`), id);
    await expect(title(page)).toHaveText(nameOf(id));
  };
  await show('negative-muscle-up');
  expect(await parts()).toEqual(['safety', 'how', 'cues', 'mistakes', 'versions', 'equipment', 'joints']);
  await expect(top(page).locator('[data-part="safety"]')).toContainText('Never do it on two days in a row.');
  await expect(top(page)).not.toContainText('Each arm');
  const size = (part: string) => top(page).locator(`[data-part="${part}"] li, [data-part="${part}"] p`).first().evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
  expect(await size('cues')).toBeGreaterThanOrEqual(1.5 * (await size('how')));
  await show('hollow-body-hold');
  expect(await parts(), 'no safety, and it loads no joint').toEqual(['how', 'cues', 'mistakes', 'versions', 'equipment']);
  await show('band-external-rotation');
  await expect(top(page)).toContainText('Each arm');
  await expect(top(page).locator('[data-part="joints"]')).toContainText('ShoulderLight load');
});

test('a link to an easier or harder exercise takes the place of the open one: back leads to the roadmap', async ({ page }) => {
  await openRoadmap(page);
  const row = top(page).locator('[data-step="unlock"]').getByRole('button');
  await row.click();
  await expect(title(page)).toHaveText('Strict muscle-up');
  await top(page).evaluate((element) => element.scrollTo(0, 9999));
  const versions = top(page).locator('[data-part="versions"]');
  await expect(versions.getByRole('button'), 'only the easier one is ours').toHaveCount(1);
  await versions.getByRole('button', { name: 'Easier' }).click();
  await expect(title(page)).toHaveText('Band-assisted muscle-up');
  await expect(page).toHaveURL(/#\/paths\/muscle-up\/band-assisted-muscle-up$/);
  expect(await top(page).evaluate((element) => element.scrollTop), 'the new page starts at its top').toBe(0);
  await page.goBack();
  await expect(title(page)).toHaveText('Muscle-up');
  await expect(row).toBeFocused();
});

test('an exercise opened by its address has the roadmap under it; an unknown one leads to Today', async ({ page }) => {
  await page.goto('/#/paths/muscle-up/wrist-rocks');
  await expect(title(page)).toHaveText('Wrist rocks');
  await back(page);
  await expect(title(page)).toHaveText('Muscle-up');
  await expect(page.getByRole('button', { name: 'Back', exact: true })).toBeFocused();
  await back(page);
  await expect(page).toHaveURL(/#\/paths$/);
  await page.goto('/#/paths/muscle-up/nope');
  await expect(panel(page, 'today').getByRole('heading', { name: 'Today' })).toBeVisible();
});

const ADDRESSES = [
  'paths', 'paths/muscle-up', ...exerciseIdsOf(roadmap).map((id) => `paths/muscle-up/${id}`),
  'profile/diagnostics', 'profile/diagnostics/review', 'profile/diagnostics/review/roadmap/muscle-up', 'profile/diagnostics/review/exercise/strict-pull-up',
];

async function forEachPage(page: Page, check: (address: string) => Promise<void>): Promise<void> {
  for (const address of ADDRESSES) {
    await page.evaluate((next) => (location.hash = `#/${next}`), address);
    await expect(page.locator('[data-level]')).toHaveCount(address === 'paths' ? 0 : address.startsWith('paths') ? address.split('/').length - 1 : address.includes('review/') ? 3 : address.split('/').length - 1);
    await check(address);
  }
}

for (const language of ['English', 'test language']) {
  for (const large of [false, true]) {
    test(`${language}${large ? ', text at 200 %' : ''}: nothing is cut on any page${language === 'English' ? '' : ', and every text is marked'}`, async ({ page }) => {
      if (language === 'English') await page.goto('/');
      else await useTestLanguage(page);
      if (large) await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
      await forEachPage(page, async (address) => {
        await expectNoOverflow(page);
        if (language !== 'English') expect(await textsWithoutMarks(page), address).toEqual([]);
      });
      // The sheet of the review, on the last page.
      await top(page).locator('[data-review] + div button').last().click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await expectNoOverflow(page);
      if (language !== 'English') expect(await textsWithoutMarks(page)).toEqual([]);
    });
  }
}

test('every button of the new pages is at least 48 × 48 px', async ({ page }) => {
  await page.goto('/');
  await forEachPage(page, async (address) => {
    const boxes = await page.locator('button:visible, a:visible, textarea:visible').evaluateAll((all) => all.map((element) => element.getBoundingClientRect()).map(({ width, height }) => Math.min(width, height)));
    expect(boxes.length).toBeGreaterThan(0);
    expect(Math.min(...boxes), address).toBeGreaterThanOrEqual(48);
  });
});
