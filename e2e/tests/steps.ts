import AxeBuilder from '@axe-core/playwright';
import { type BrowserContext, type Page, expect } from '@playwright/test';

/** Picks a colour or a size: the radio button itself is hidden behind its label. */
export async function choose(page: Page, name: string) {
  await page.getByRole('radio', { name, exact: true }).check({ force: true });
}

/** Puts one item into the cart from its page. */
export async function addToCart(page: Page, slug: string, size?: string) {
  await page.goto(`/products/${slug}`);
  if (size) await choose(page, size);
  await page.getByRole('button', { name: 'Додати в кошик' }).click();
  await expect(page.getByRole('link', { name: /Перейти в кошик/ })).toBeVisible();
}

/** Fills in the delivery part of the checkout; the demo fills in the person. */
export async function chooseBranch(page: Page, city = 'Льв', branch = '2') {
  await page.getByRole('combobox', { name: 'Місто' }).fill(city);
  await page.getByRole('option').first().click();
  await page.getByRole('combobox', { name: 'Відділення або поштомат' }).fill(branch);
  await page.getByRole('option', { name: `№${branch}:` }).click();
}

let ownerCookies: Awaited<ReturnType<BrowserContext['cookies']>> = [];

/** Signs in through the form once; the shop allows only ten logins a minute. */
export async function signInAsOwner(page: Page) {
  await page.context().addCookies(ownerCookies);
  await page.goto('/admin');
  const search = page.getByPlaceholder('Номер, телефон або ім’я');
  if (ownerCookies.length === 0) {
    await page.getByLabel('Логін').fill('owner');
    await page.getByLabel('Пароль').fill('demo');
    await page.getByRole('button', { name: 'Увійти' }).click();
    await expect(search).toBeVisible();
    ownerCookies = await page.context().cookies();
  }
  await expect(search).toBeVisible();
}

/** The number from the "Замовлення №1001" heading. */
export async function orderNumber(page: Page): Promise<string> {
  const heading = page.getByRole('heading', { name: /Замовлення №\d+/ });
  await expect(heading).toBeVisible();
  return /\d+/.exec(await heading.innerText())![0];
}

/** No accessibility problems and nothing wider than the screen. */
export async function expectSound(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`)).toEqual([]);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}
