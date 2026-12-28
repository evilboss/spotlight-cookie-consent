import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const STORAGE_KEY = 'spotlight_cookie_consent';

async function getSignalState(page: Page, name: string) {
  return page.getByRole('img', { name: new RegExp(`^${name}:`) }).getAttribute('aria-label');
}

async function plantCookies(page: Page, names: string[]) {
  await page.evaluate((cookieNames) => {
    cookieNames.forEach((name) => {
      document.cookie = `${name}=test-value; path=/`;
    });
  }, names);
}

async function getCookieNames(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    document.cookie
      .split(';')
      .map((c) => c.split('=')[0]?.trim())
      .filter((n): n is string => Boolean(n))
  );
}

test.describe('Spotlight Cookie Consent flows', () => {
  test('1. Default denied on first visit with no console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto('/');

    const dialog = page.getByRole('dialog', { name: 'Your cookie choices' });
    await expect(dialog).toBeVisible();

    expect(await getSignalState(page, 'analytics_storage')).toBe('analytics_storage: denied');
    expect(await getSignalState(page, 'ad_storage')).toBe('ad_storage: denied');
    expect(await getSignalState(page, 'ad_user_data')).toBe('ad_user_data: denied');
    expect(await getSignalState(page, 'ad_personalization')).toBe('ad_personalization: denied');

    const stored = await page.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEY);
    expect(stored).toBeNull();

    const firstDataLayerEntry = await page.evaluate(() => Array.from(window.dataLayer[0] as ArrayLike<unknown>));
    expect(firstDataLayerEntry[0]).toBe('consent');
    expect(firstDataLayerEntry[1]).toBe('default');
    expect(firstDataLayerEntry[2]).toMatchObject({
      analytics_storage: 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      wait_for_update: 500,
    });

    expect(errors).toEqual([]);
  });

  test('2. Accept all grants signals and restores synchronously on reload', async ({ page }) => {
    await page.goto('/');

    await page.getByRole('button', { name: 'Accept all' }).click();
    await expect(page.getByRole('dialog', { name: 'Your cookie choices' })).toBeHidden();

    expect(await getSignalState(page, 'analytics_storage')).toBe('analytics_storage: granted');
    expect(await getSignalState(page, 'ad_storage')).toBe('ad_storage: granted');
    expect(await getSignalState(page, 'ad_user_data')).toBe('ad_user_data: granted');
    expect(await getSignalState(page, 'ad_personalization')).toBe('ad_personalization: granted');

    const stored = await page.evaluate((key) => JSON.parse(window.localStorage.getItem(key) || '{}'), STORAGE_KEY);
    expect(stored).toMatchObject({ analytics: true, marketing: true });

    await page.reload();

    await expect(page.getByRole('dialog', { name: 'Your cookie choices' })).toBeHidden();
    expect(await getSignalState(page, 'analytics_storage')).toBe('analytics_storage: granted');
    expect(await getSignalState(page, 'ad_storage')).toBe('ad_storage: granted');

    // Synchronous default in index.html must already reflect the saved choice before GTM loads.
    const firstDataLayerEntry = await page.evaluate(() => Array.from(window.dataLayer[0] as ArrayLike<unknown>));
    expect(firstDataLayerEntry[0]).toBe('consent');
    expect(firstDataLayerEntry[1]).toBe('default');
    expect(firstDataLayerEntry[2]).toMatchObject({
      analytics_storage: 'granted',
      ad_storage: 'granted',
      ad_user_data: 'granted',
      ad_personalization: 'granted',
    });
  });

  test('3. Partial save (analytics only) clears marketing cookies and keeps analytics cookies', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Accept all' }).click();
    await plantCookies(page, ['_ga', '_ga_TEST123', '_gcl_au']);

    await page.getByRole('button', { name: 'Cookie settings' }).click();
    const marketingToggle = page.getByLabel('Marketing');
    await expect(marketingToggle).toBeChecked();
    await marketingToggle.uncheck();
    await expect(marketingToggle).not.toBeChecked();
    await page.getByRole('button', { name: 'Save choices' }).click();
    await expect(page.getByRole('dialog', { name: 'Your cookie choices' })).toBeHidden();

    expect(await getSignalState(page, 'analytics_storage')).toBe('analytics_storage: granted');
    expect(await getSignalState(page, 'ad_storage')).toBe('ad_storage: denied');
    expect(await getSignalState(page, 'ad_user_data')).toBe('ad_user_data: denied');
    expect(await getSignalState(page, 'ad_personalization')).toBe('ad_personalization: denied');

    const remaining = await getCookieNames(page);
    expect(remaining).toContain('_ga');
    expect(remaining).toContain('_ga_TEST123');
    expect(remaining).not.toContain('_gcl_au');
  });

  test('4. Reject all denies all signals and deletes analytics + marketing cookies', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Accept all' }).click();
    await plantCookies(page, ['_ga', '_ga_TEST123', '_gcl_au']);

    await page.getByRole('button', { name: 'Cookie settings' }).click();
    await page.getByRole('button', { name: 'Reject all' }).click();

    await expect(page.getByRole('dialog', { name: 'Your cookie choices' })).toBeHidden();
    expect(await getSignalState(page, 'analytics_storage')).toBe('analytics_storage: denied');
    expect(await getSignalState(page, 'ad_storage')).toBe('ad_storage: denied');

    const stored = await page.evaluate((key) => JSON.parse(window.localStorage.getItem(key) || '{}'), STORAGE_KEY);
    expect(stored).toMatchObject({ analytics: false, marketing: false });

    const remaining = await getCookieNames(page);
    expect(remaining).not.toContain('_ga');
    expect(remaining).not.toContain('_ga_TEST123');
    expect(remaining).not.toContain('_gcl_au');
  });

  test('5. Withdraw deletes storage + cookies, resets signals, reopens banner, and persists on reload', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Accept all' }).click();
    await plantCookies(page, ['_ga', '_ga_TEST123', '_gcl_au']);

    await page.getByRole('button', { name: 'Cookie settings' }).click();
    await page.getByRole('button', { name: 'Withdraw consent and delete cookies' }).click();

    await expect(page.getByRole('dialog', { name: 'Your cookie choices' })).toBeVisible();
    expect(await getSignalState(page, 'analytics_storage')).toBe('analytics_storage: denied');
    expect(await getSignalState(page, 'ad_storage')).toBe('ad_storage: denied');

    const stored = await page.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEY);
    expect(stored).toBeNull();

    const remaining = await getCookieNames(page);
    expect(remaining).not.toContain('_ga');
    expect(remaining).not.toContain('_ga_TEST123');
    expect(remaining).not.toContain('_gcl_au');

    await page.reload();
    await expect(page.getByRole('dialog', { name: 'Your cookie choices' })).toBeVisible();
    expect(await getSignalState(page, 'analytics_storage')).toBe('analytics_storage: denied');
  });

  test('6. Push test event records spotlight_demo_event in dataLayer and UI log', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Push test event' }).click();

    await expect(page.locator('.log-table')).toContainText('spotlight_demo_event');
    const hasEvent = await page.evaluate(() =>
      window.dataLayer.some(
        (entry) =>
          typeof entry === 'object' &&
          entry !== null &&
          'event' in entry &&
          (entry as { event: unknown }).event === 'spotlight_demo_event'
      )
    );
    expect(hasEvent).toBe(true);
  });

  test('7. /cookiebot hides custom banner and gates Calendly behind consent', async ({ page }) => {
    await page.goto('/cookiebot');

    await expect(page.getByRole('heading', { name: 'Cookiebot + Calendly Integration' })).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Your cookie choices' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Cookie settings' })).toHaveCount(0);

    await expect(page.getByText('Calendly widget is paused')).toBeVisible();
    await page.getByRole('button', { name: 'Simulate grant all' }).click();

    await expect(page.locator('iframe[title="Calendly Scheduling"]')).toBeVisible();
    await page.getByRole('button', { name: 'Withdraw Cookiebot consent' }).click();
    await expect(page.getByText('Calendly widget is paused')).toBeVisible();
  });

  test('8. Navigation between Custom Consent Lab, Cookiebot + Calendly, and Tag Assistant Setup', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Tag Assistant Setup' }).click();
    await expect(page).toHaveURL(/\/tag-assistant$/);
    await expect(page.getByRole('heading', { name: 'Tag Assistant Setup & Detection' })).toBeVisible();
    await expect(page.getByText('Consent default is first dataLayer entry')).toBeVisible();

    await page.getByRole('link', { name: 'Cookiebot + Calendly' }).click();
    await expect(page).toHaveURL(/\/cookiebot$/);
    await expect(page.getByRole('heading', { name: 'Cookiebot + Calendly Integration' })).toBeVisible();

    await page.getByRole('link', { name: 'Custom Consent Lab' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('dialog', { name: 'Your cookie choices' })).toBeVisible();
  });
});
