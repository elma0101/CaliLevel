import { expect, type Page } from '@playwright/test';
import { APP_NAME } from '../capacitor.config';
import { TABS, type Tab } from '../src/core/routes';
import { TEST_LANGUAGE } from '../src/features/diagnostics/testLanguage';

export { APP_NAME, TABS };

export const panel = (page: Page, tab: Tab) => page.locator(`[data-tab="${tab}"]`);
export const tabButton = (page: Page, tab: Tab) => page.getByRole('navigation').getByRole('button').nth(TABS.indexOf(tab));

export async function openTab(page: Page, tab: Tab): Promise<void> {
  await tabButton(page, tab).click();
  await expect(tabButton(page, tab)).toHaveAttribute('aria-current', 'page');
  await expect(panel(page, tab).getByRole('heading', { level: 1 })).toBeVisible();
}

export async function openDiagnostics(page: Page): Promise<void> {
  await page.goto('/#/profile/diagnostics');
  await expect(page.locator('section[aria-label] > div > header')).toBeVisible();
}

export async function useTestLanguage(page: Page): Promise<void> {
  await openDiagnostics(page);
  await page.getByRole('button', { name: 'Language' }).click();
  await page.locator(`[data-language="${TEST_LANGUAGE.code}"]`).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

/** Nothing scrolls sideways, sticks out of the screen or is cut. */
export async function expectNoOverflow(page: Page): Promise<void> {
  const problems = await page.evaluate(() => {
    const found: string[] = [];
    const width = document.documentElement.clientWidth;
    for (const element of document.querySelectorAll<HTMLElement>('body, body *')) {
      if (element.closest('svg') || !element.checkVisibility({ visibilityProperty: true })) continue;
      const name = `<${element.tagName.toLowerCase()}> "${element.textContent?.slice(0, 40)}"`;
      if (element.scrollWidth > element.clientWidth + 1 && element.clientWidth > 0) found.push(`${name} is wider than its box`);
      const box = element.getBoundingClientRect();
      if (box.left < -1 || box.right > width + 1) found.push(`${name} sticks out of the screen`);
    }
    return found;
  });
  expect(problems).toEqual([]);
}

/** Every visible text and accessibility label that does not come from the language files. Dates (<time>) come from Intl, and names marked translate="no" stay as they are. */
export async function textsWithoutMarks(page: Page): Promise<string[]> {
  const texts = await page.evaluate(() => {
    const found: string[] = [];
    const visible = (element: Element) => element.checkVisibility({ visibilityProperty: true });
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.parentElement && !node.parentElement.closest('script, style, time, [translate="no"]') && visible(node.parentElement)) found.push(node.textContent ?? '');
    }
    for (const element of document.querySelectorAll('[aria-label], [title], [placeholder], [alt]')) {
      if (!visible(element)) continue;
      for (const name of ['aria-label', 'title', 'placeholder', 'alt']) found.push(element.getAttribute(name) ?? '');
    }
    return found;
  });
  return texts
    .map((text) => text.trim())
    .filter((text) => text !== '' && text !== APP_NAME && /\p{L}/u.test(text) && !/^⟦.*⟧$/su.test(text));
}
