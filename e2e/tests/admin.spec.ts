import { expect, test } from '@playwright/test';
import { addToCart, chooseBranch, expectSound, orderNumber, signInAsOwner } from './steps.ts';

test('a wrong password is refused', async ({ page }) => {
  await page.goto('/admin');
  await page.getByLabel('Логін').fill('owner');
  await page.getByLabel('Пароль').fill('guess');
  await page.getByRole('button', { name: 'Увійти' }).click();
  await expect(page.getByRole('alert')).toContainText('не підходить');
});

test('the owner ships an order and the customer sees the tracking number', async ({ page }) => {
  await addToCart(page, 'tee-lad', 'L');
  await page.goto('/checkout');
  await chooseBranch(page, 'Він', '1');
  await page.getByText('При отриманні').click();
  await page.getByRole('button', { name: /Замовити/ }).click();
  const number = await orderNumber(page);
  const customerPage = page.url();

  await signInAsOwner(page);
  await page.getByPlaceholder('Номер, телефон або ім’я').fill(number);
  await page.getByRole('link', { name: new RegExp(`№${number}`) }).click();
  expect(await orderNumber(page)).toBe(number);
  await expect(page.getByText('У CRM', { exact: true })).toBeVisible();

  await page.getByLabel('ТТН').fill('123');
  await page.getByRole('button', { name: 'Позначити відправленим' }).click();
  await expect(page.getByRole('alert')).toContainText('Перевірте поля');
  await page.getByLabel('ТТН').fill('20450000000001');
  await page.getByRole('button', { name: 'Позначити відправленим' }).click();
  await expect(page.getByRole('button', { name: 'Покупець отримав' })).toBeVisible();

  await page.goto(customerPage);
  await expect(page.getByRole('status')).toHaveText('В дорозі');
  await expect(page.getByText('20450000000001')).toBeVisible();
});

test('a new price and stock are in the shop at once', async ({ page }, { project }) => {
  // The two screen sizes run at the same time, so each edits its own product.
  const [slug, name] =
    project.name === 'phone'
      ? ['skirt-khvylia', 'Спідниця «Хвиля»']
      : ['cardigan-vechir', 'Кардиган «Вечір»'];
  await signInAsOwner(page);
  await page.getByRole('link', { name: 'Товари' }).click();
  await page.getByRole('link', { name }).click();
  await page.getByLabel('Ціна, грн').fill('1234,50');
  await page.getByRole('button', { name: 'Зберегти' }).first().click();
  await expect(page.getByText('Збережено')).toBeVisible();

  const row = page.getByRole('listitem').filter({ hasText: 'XL' }).first();
  await row.getByRole('textbox').fill('0');
  await row.getByRole('button', { name: 'Зберегти' }).click();
  await expect(row.getByRole('button', { name: 'Зберегти' })).toBeDisabled();

  await page.goto(`/products/${slug}`);
  await expect(page.getByText('1 234,50 ₴')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'XL, розпродано' })).toBeAttached();
});

test('the owner adds a product with its first size', async ({ page }, { project }) => {
  const name = `Жилет ${project.name}`;
  await signInAsOwner(page);
  await page.getByRole('link', { name: 'Товари' }).click();
  await page.getByRole('link', { name: 'Додати товар' }).click();
  await page.getByLabel('Назва українською').fill(name);
  await page.getByLabel('Назва англійською').fill(`Vest ${project.name}`);
  await page.getByLabel('Ціна, грн').fill('990');
  await page.getByLabel('Опис українською').fill('Стьобаний.');
  await page.getByLabel('Опис англійською').fill('Quilted.');
  await page.getByRole('button', { name: 'Зберегти' }).click();

  await page.getByLabel('Розмір', { exact: true }).fill('M');
  await page.getByLabel('Артикул').fill(`VS-${project.name}`);
  await page.getByLabel('Колір українською').fill('Синій');
  await page.getByLabel('Колір англійською').fill('Blue');
  await page.getByRole('button', { name: 'Додати варіант' }).click();
  await expect(page.getByText('M, Синій').first()).toBeVisible();

  await page.goto('/');
  await expect(page.getByRole('link', { name: new RegExp(name) })).toBeVisible();
});

for (const theme of ['light', 'dark'] as const) {
  test(`every admin screen is accessible and fits, ${theme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto('/admin');
    await expect(page.getByLabel('Логін')).toBeVisible();
    await expectSound(page);

    await addToCart(page, 'socks-krok', '36–39');
    await page.goto('/checkout');
    await chooseBranch(page);
    await page.getByText('При отриманні').click();
    await page.getByRole('button', { name: /Замовити/ }).click();
    const number = await orderNumber(page);

    await signInAsOwner(page);
    await expect(page.getByRole('link', { name: new RegExp(`№${number}`) })).toBeVisible();
    await expectSound(page);
    await page.getByRole('link', { name: new RegExp(`№${number}`) }).click();
    await expect(page.getByRole('heading', { name: 'Історія' })).toBeVisible();
    await expectSound(page);
    await page.getByRole('link', { name: 'Товари' }).click();
    await expect(page.getByRole('link', { name: /Футболка «Лад»/ })).toBeVisible();
    await expectSound(page);
    await page.getByRole('link', { name: /Футболка «Лад»/ }).click();
    await expect(page.getByRole('heading', { name: 'Розміри й кольори' })).toBeVisible();
    await expectSound(page);
  });
}
