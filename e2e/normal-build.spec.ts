/** A normal build in which nothing is approved (see playwright.config.ts). */
import { expect, test } from '@playwright/test';
import { NORMAL_BUILD_URL } from '../playwright.config';
import { loadContent } from '../scripts/content/load';
import { panel, tabButton } from './helpers';

test('Paths looks as before: three descriptions and nothing to open', async ({ page }) => {
  await page.goto(`${NORMAL_BUILD_URL}/#/paths`);
  const paths = panel(page, 'paths');
  await expect(paths.getByRole('listitem')).toHaveText([
    'SkillsMuscle-up, handstand and front lever.',
    'EnduranceCircuits that build staying power.',
    'WeightedPull-up and dip strength with added weight.',
  ]);
  await expect(paths.getByRole('button')).toHaveCount(0);
  await expect(paths.getByRole('listitem').first().locator('> *')).toHaveCount(2);
});

test('the addresses of the roadmap, the exercises and the review lead to Today', async ({ page }) => {
  const { content } = loadContent();
  const { id } = content.roadmaps[0]!;
  for (const address of [`paths/${id}`, `paths/${id}/${content.exercises[0]!.id}`, 'profile/diagnostics', 'profile/diagnostics/review']) {
    await page.goto(`${NORMAL_BUILD_URL}/#/${address}`);
    await expect(tabButton(page, 'today')).toHaveAttribute('aria-current', 'page');
    await expect(panel(page, 'today').getByRole('heading', { name: 'Today' })).toBeVisible();
    await expect(page.locator('[data-level]')).toHaveCount(0);
    await page.goto('about:blank');
  }
});
