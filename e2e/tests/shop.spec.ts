import { expect, test } from '@playwright/test';
import { addToCart, choose, chooseBranch, expectSound, orderNumber } from './steps.ts';

test.beforeEach(({ page }) => {
  // A script error is a failure even when the page still looks fine.
  page.on('pageerror', (error) => {
    throw error;
  });
});

test('a customer buys by card and sees the order paid and in the CRM once', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Трикотаж' }).click();
  await page.getByRole('link', { name: /Светр «Зимівка»/ }).click();
  await page.getByRole('button', { name: 'Додати в кошик' }).click();
  await expect(page.getByRole('alert')).toHaveText('Оберіть розмір');
  await choose(page, 'Чорнильний');
  await choose(page, 'L');
  await page.getByRole('button', { name: 'Додати в кошик' }).click();
  await page.getByRole('link', { name: /Перейти в кошик/ }).click();
  await expect(page.getByTestId('total')).toHaveText('1 890 ₴');
  await page.getByRole('button', { name: 'Оформити замовлення' }).click();

  await chooseBranch(page);
  await page.getByRole('button', { name: /Оплатити 1 890/ }).click();
  await expect(page.getByText('Це не monobank')).toBeVisible();
  await page.getByRole('button', { name: /Оплатити/ }).click();

  const number = await orderNumber(page);
  await expect(page.getByRole('status')).toHaveText('Збираємо');
  await expect(page.getByText('Оплачено карткою')).toBeVisible();

  await page.goto('/demo');
  await expect(page.getByText(`Замовлення №${number} на 1 890 ₴ вже збираємо`)).toBeVisible();
  const inCrm = page.locator('section', { hasText: 'Замовлення в CRM' }).getByText(`№${number}`);
  await expect(inCrm).toHaveCount(1);
});

test('a declined card can be tried again, and an unpaid order can be cancelled', async ({
  page,
}) => {
  await addToCart(page, 'beanie-tuman');
  await page.goto('/checkout');
  await chooseBranch(page, 'Киї', '1');
  await page.getByRole('button', { name: /Оплатити 490/ }).click();
  await page.getByRole('button', { name: /Відхилити/ }).click();

  await expect(page.getByText('Банк відхилив оплату')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Спробувати оплатити ще раз' })).toBeVisible();
  await page.getByRole('button', { name: 'Скасувати замовлення' }).click();
  await page.getByRole('button', { name: 'Так, скасувати' }).click();
  await expect(page.getByRole('status')).toHaveText('Скасовано');
});

test('cash on delivery needs no payment page', async ({ page }) => {
  await addToCart(page, 'socks-krok', '40–43');
  await page.goto('/checkout');
  await chooseBranch(page, 'Ужг', '1');
  await page.getByText('При отриманні').click();
  await page.getByRole('button', { name: /Замовити на 190/ }).click();
  await expect(page.getByRole('status')).toHaveText('Збираємо');
  await page.getByRole('link', { name: 'Мої замовлення' }).click();
  await expect(page.getByRole('link', { name: /Шкарпетки «Крок»/ })).toBeVisible();
});

test('the checkout says what is missing and moves there', async ({ page }) => {
  await addToCart(page, 'beanie-tuman');
  await page.goto('/checkout');
  await page.getByLabel('Телефон').fill('123');
  await page.getByRole('button', { name: /Оплатити/ }).click();
  await expect(page.getByLabel('Телефон')).toBeFocused();
  await expect(page.getByText('Номер має бути українським')).toBeVisible();
  await expect(page.getByText('Оберіть місто зі списку')).toBeVisible();
});

test('a city can be chosen with the keyboard alone', async ({ page }) => {
  await addToCart(page, 'beanie-tuman');
  await page.goto('/checkout');
  const city = page.getByRole('combobox', { name: 'Місто' });
  await city.pressSequentially('Одес');
  await expect(page.getByRole('option')).toHaveCount(1);
  await city.press('Enter');
  await expect(city).toHaveValue(/Одеса/);
});

test('the assistant suggests a size and shows products from the shop', async ({ page }) => {
  await page.goto('/products/tee-lad');
  await page.getByRole('button', { name: 'Запитати' }).click();
  const chat = page.getByRole('dialog');
  await chat.getByRole('button', { name: /Зріст 175/ }).click();
  await expect(chat.getByText(/Радимо розмір M/)).toBeVisible();
  await chat.getByLabel('Ваше запитання').fill('Які светри є?');
  await chat.getByRole('button', { name: 'Надіслати' }).click();
  await chat.getByRole('link', { name: /Светр «Зимівка».*1 890/ }).click();
  await expect(page.getByRole('heading', { name: 'Светр «Зимівка»' })).toBeVisible();
});

test('the shop speaks English and remembers it', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByRole('heading', { name: 'Everyday clothes' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Lad T-shirt' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('sold-out and unknown products do not lead to a dead end', async ({ page }) => {
  await page.goto('/products/shorts-lypen');
  await expect(page.getByRole('button', { name: 'Додати в кошик' })).toBeDisabled();
  await page.goto('/products/nothing');
  await page.getByRole('link', { name: 'До каталогу' }).click();
  await expect(page.getByRole('heading', { name: 'Одяг на кожен день' })).toBeVisible();
});

for (const theme of ['light', 'dark'] as const) {
  test(`every screen is accessible and fits, ${theme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Шарф «Нитка»' })).toBeVisible();
    await expectSound(page);
    await addToCart(page, 'hoodie-polonyna', 'M');
    await expectSound(page);
    await page.goto('/cart');
    await expect(page.getByTestId('total')).toBeVisible();
    await expectSound(page);
    await page.goto('/checkout');
    await chooseBranch(page);
    await expectSound(page);
    await page.getByText('При отриманні').click();
    await page.getByRole('button', { name: /Замовити/ }).click();
    await orderNumber(page);
    await expectSound(page);
    await page.goto('/demo');
    await expect(page.getByText('/start')).toBeVisible();
    await expectSound(page);
  });
}
