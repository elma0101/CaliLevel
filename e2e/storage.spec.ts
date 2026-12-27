import { expect, test, type Page } from '@playwright/test';
import { expectNoOverflow, openDiagnostics, openTab, panel, textsWithoutMarks, useTestLanguage } from './helpers';

const history = (page: Page) => panel(page, 'history').getByRole('listitem');

async function saveWorkouts(page: Page, button: 'Save a test workout' | 'Save 1,000 test workouts'): Promise<void> {
  await openDiagnostics(page);
  await page.getByRole('button', { name: button }).click();
  await expect(page.getByText(/test workouts? saved\.$/)).toBeVisible();
}

async function closePage(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Back', exact: true }).click();
}

test('a saved test workout is in History, also after a reload', async ({ page }) => {
  await page.goto('/');
  await openTab(page, 'history');
  await expect(panel(page, 'history').getByText('Your workouts will be listed here.')).toBeVisible();

  await saveWorkouts(page, 'Save a test workout');
  await closePage(page);
  for (let i = 0; i < 2; i++) {
    await openTab(page, 'history');
    await expect(history(page)).toHaveCount(1);
    await expect(history(page)).toContainText('Skills');
    await expect(history(page)).toContainText('3 sets');
    await expect(history(page)).not.toContainText('Not finished');
    await page.reload();
  }
});

test('1,000 workouts: 30 at a time, and deleting the test workouts empties History', async ({ page }) => {
  await saveWorkouts(page, 'Save 1,000 test workouts');
  await expect(page.locator('dl')).toContainText('IndexedDB');
  await expect(page.locator('dl')).toContainText('1,000');
  await closePage(page);
  await openTab(page, 'history');
  await expect(history(page)).toHaveCount(30);
  await page.getByRole('button', { name: 'Show more' }).click();
  await expect(history(page)).toHaveCount(60);
  const days = await history(page).locator('time').evaluateAll((items) => items.map((item) => item.getAttribute('datetime')!));
  expect(days).toEqual([...days].sort().reverse());

  // Coming back keeps the same rows, so the scroll position too.
  await openTab(page, 'today');
  await openTab(page, 'history');
  await expect(history(page)).toHaveCount(60);

  await openDiagnostics(page);
  await page.getByRole('button', { name: 'Delete the test workouts' }).click();
  await expect(page.getByText('The test workouts were deleted.')).toBeVisible();
  await closePage(page);
  await openTab(page, 'history');
  await expect(history(page)).toHaveCount(0);
});

/** Changes the only saved record, as another program or a fault could. */
async function changeRecord(page: Page, changes: object): Promise<void> {
  await page.evaluate(
    (values) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('training');
        open.onsuccess = () => {
          const transaction = open.result.transaction('sessions', 'readwrite');
          const store = transaction.objectStore('sessions');
          store.openCursor().onsuccess = (event) => {
            const cursor = (event.target as IDBRequest<IDBCursorWithValue>).result;
            const record = cursor.value as { body: string };
            const { session, ...rest } = values as { session?: object };
            if (session) record.body = JSON.stringify({ ...JSON.parse(record.body), ...session });
            cursor.update({ ...record, ...rest });
          };
          transaction.oncomplete = () => resolve(open.result.close());
          transaction.onerror = () => reject(transaction.error);
        };
      }),
    changes,
  );
}

test('a damaged workout is counted, and never shown as an empty history', async ({ page }) => {
  await saveWorkouts(page, 'Save a test workout');
  await changeRecord(page, { body: '{' });
  await closePage(page);
  await openTab(page, 'history');
  await expect(panel(page, 'history')).toContainText('1 workout could not be read.');
  await expect(panel(page, 'history')).not.toContainText('Your workouts will be listed here.');
});

test('a workout that was not finished says so, on its own date', async ({ page }) => {
  await saveWorkouts(page, 'Save a test workout');
  await changeRecord(page, { session: { status: 'in_progress', endedAt: null, localDate: '2026-01-31' } });
  await closePage(page);
  await openTab(page, 'history');
  await expect(history(page)).toContainText('Not finished');
  await expect(history(page)).toContainText('Sat, Jan 31, 2026');
});

/** While `window.broken` is true, the browser refuses to open the database. */
async function breakStorage(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const state = window as unknown as { broken: boolean };
    state.broken = true;
    const open = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function (this: IDBFactory, ...args: Parameters<typeof open>) {
      if (state.broken) throw new Error('Test: no access');
      return open.apply(this, args);
    };
  });
}

test('when the store cannot open, an error shows, and Try again works once the cause is gone', async ({ page }) => {
  await breakStorage(page);
  await page.goto('/#/history');
  const title = page.getByRole('heading', { name: 'Your workouts could not be opened' });
  await expect(title).toBeVisible();
  await expect(page.getByText('Nothing was deleted.')).toBeVisible();
  await expect(page.getByRole('navigation')).toHaveCount(0);
  await expectNoOverflow(page);

  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(title).toBeVisible();
  await page.evaluate(() => {
    (window as unknown as { broken: boolean }).broken = false;
  });
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(panel(page, 'history').getByText('Your workouts will be listed here.')).toBeVisible();
});

test('a database from a newer app asks for an update', async ({ page }) => {
  await page.route('**/blank', (route) => route.fulfill({ contentType: 'text/html', body: '' }));
  await page.goto('/blank');
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('training', 99);
        open.onsuccess = () => resolve(open.result.close());
      }),
  );
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Update the app' })).toBeVisible();
});

test('a save that fails is shown', async ({ page }) => {
  await openDiagnostics(page);
  await expect(page.locator('dl')).toBeVisible();
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new Error('disk full');
    };
  });
  await page.getByRole('button', { name: 'Save a test workout' }).click();
  await expect(page.getByText('This did not work: disk full')).toBeVisible();
  await expect(page.locator('dl')).toContainText(/Number of workouts\s*0/);
});

for (const large of [false, true]) {
  test(`test language${large ? ', text at 200 %' : ''}: a full History and Diagnostics are marked and not cut`, async ({ page }) => {
    await saveWorkouts(page, 'Save 1,000 test workouts');
    await useTestLanguage(page);
    if (large) await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    await expectNoOverflow(page);
    expect(await textsWithoutMarks(page)).toEqual([]);
    await page.locator('section header button').click();
    await openTab(page, 'history');
    await expect(history(page)).toHaveCount(30);
    await expectNoOverflow(page);
    expect(await textsWithoutMarks(page)).toEqual([]);
  });
}

test('every button of a full History is at least 48 px high', async ({ page }) => {
  await saveWorkouts(page, 'Save 1,000 test workouts');
  await closePage(page);
  await openTab(page, 'history');
  const box = (await page.getByRole('button', { name: 'Show more' }).boundingBox())!;
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(48);
});
