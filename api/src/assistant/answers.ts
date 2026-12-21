import { formatMoney } from '../common/money.js';
import type { Language, sizeChart } from '../db/schema.js';

type SizeRow = typeof sizeChart.$inferSelect;

interface Texts {
  fits(row: SizeRow): string;
  sizeInStock(product: string, colors: string[]): string;
  sizeGone(product: string): string;
  need_measures: string;
  too_small: string;
  too_big: string;
  oneProduct(name: string, price: number, sizes: string[]): string;
  found(size: string | null): string;
  notFound(size: string | null): string;
  delivery: string;
  payment(reserveMinutes: number): string;
  returns: string;
  order: string;
  other: string;
}

export const TEXTS: Record<Language, Texts> = {
  uk: {
    fits: (row) =>
      `Радимо розмір ${row.size}: він на зріст ${row.heightMin}–${row.heightMax} см, вагу ${row.weightMin}–${row.weightMax} кг, груди ${row.chestMin}–${row.chestMax} см.`,
    sizeInStock: (product, colors) => `${product} у цьому розмірі є: ${colors.join(', ')}.`,
    sizeGone: (product) => `${product} у цьому розмірі зараз немає.`,
    need_measures:
      'Напишіть зріст і вагу або обхват грудей, і я пораджу розмір. Наприклад: 178 см, 72 кг.',
    too_small: 'За нашою таблицею навіть S буде завеликий. Краще приміряти перед покупкою.',
    too_big: 'За нашою таблицею навіть XL буде замалий. На жаль, більшого розміру немає.',
    oneProduct: (name, price, sizes) =>
      sizes.length > 0
        ? `${name} коштує ${formatMoney(price)}. Зараз є: ${sizes.join(', ')}.`
        : `${name} коштує ${formatMoney(price)}, але зараз усе розпродано.`,
    found: (size) => (size ? `Ось що зараз є в розмірі ${size}:` : 'Ось що зараз є в наявності:'),
    notFound: (size) =>
      size ? `У розмірі ${size} такого зараз немає.` : 'Такого зараз немає в наявності.',
    delivery:
      'Доставляємо Новою Поштою у відділення, поштомати й пункти по всій Україні. Доставку ви оплачуєте Новій Пошті за її тарифом, коли забираєте посилку.',
    payment: (minutes) =>
      `Можна оплатити карткою онлайн або при отриманні. Для оплати карткою тримаємо товар ${minutes} хвилин.`,
    returns:
      'Річ без слідів носіння і з бірками можна повернути або обміняти протягом 14 днів. Шкарпетки поверненню не підлягають.',
    order: 'Статус є в розділі «Мої замовлення». Змінити замовлення я не можу, це робить магазин.',
    other:
      'Я допомагаю з розмірами, наявністю, доставкою, оплатою і поверненням. Про що розповісти?',
  },
  en: {
    fits: (row) =>
      `We suggest size ${row.size}: it is made for a height of ${row.heightMin}–${row.heightMax} cm, a weight of ${row.weightMin}–${row.weightMax} kg and a chest of ${row.chestMin}–${row.chestMax} cm.`,
    sizeInStock: (product, colors) => `${product} is in stock in this size: ${colors.join(', ')}.`,
    sizeGone: (product) => `${product} is sold out in this size.`,
    need_measures:
      'Tell me your height and weight, or your chest measurement, and I will suggest a size. For example: 178 cm, 72 kg.',
    too_small: 'By our size chart even S would be too big. It is better to try it on first.',
    too_big: 'By our size chart even XL would be too small, and we have nothing bigger. Sorry!',
    oneProduct: (name, price, sizes) =>
      sizes.length > 0
        ? `${name} costs ${formatMoney(price)}. In stock now: ${sizes.join(', ')}.`
        : `${name} costs ${formatMoney(price)}, but it is sold out right now.`,
    found: (size) => (size ? `In stock now in size ${size}:` : 'In stock now:'),
    notFound: (size) =>
      size
        ? `Nothing like that in size ${size} right now.`
        : 'Nothing like that in stock right now.',
    delivery:
      'We ship with Nova Poshta to branches, parcel lockers and pickup points across Ukraine. You pay Nova Poshta for delivery at its own rate when you collect the parcel.',
    payment: (minutes) =>
      `You can pay by card online or on delivery. For card payments we hold the items for ${minutes} minutes.`,
    returns:
      'You can return or exchange an unworn item with its tags within 14 days. Socks cannot be returned.',
    order: 'The status is under "My orders". I cannot change an order; the shop does that.',
    other:
      'I can help with sizes, stock, delivery, payment and returns. What would you like to know?',
  },
};
