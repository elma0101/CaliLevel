import { expect, test } from '@playwright/test';
import { loadContent, sha256 } from '../scripts/content/load';
import { itemStates } from '../src/core/content/approval';
import { openDiagnostics } from './helpers';

test('a test build has every exercise and roadmap, and marks the drafts', async ({ page }) => {
  const { content, approvals } = loadContent();
  await openDiagnostics(page);
  const items = itemStates(content, approvals, sha256);
  expect(items.length).toBeGreaterThan(0);
  await expect(page.locator('[data-item]')).toHaveCount(items.length);
  for (const { key, state } of items) {
    const row = page.locator(`[data-item="${key}"]`);
    await expect(row).toHaveAttribute('data-state', state);
    await expect(row).toContainText(state === 'approved' ? 'Approved' : 'Draft:');
  }
  await expect(page.locator('[data-item="exercise/strict-pull-up/en"]')).toContainText('Strict pull-up');
});
