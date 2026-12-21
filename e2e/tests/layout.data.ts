/** Made-up answers of the server with long names, so every screen can be shown in every state. */
const NAME = {
  uk: 'Подовжений двобортний кардиган із мериносової вовни «Надвечір’я на Закарпатті»',
  en: 'Extra-long double-breasted merino wool cardigan “Transcarpathian Evening Light”',
};
const COLOR = {
  uk: 'Приглушений сіро-блакитний меланж',
  en: 'Muted grey-blue melange',
  hex: '#8fb3d1',
};
const PLACE = {
  city: 'Переяслав-Хмельницький, Бориспільський р-н, Київська обл.',
  branch:
    'Поштомат "Нова Пошта" №35017: вул. Академіка Володимира Вернадського, 126, корпус 3, під’їзд №2 (ТІЛЬКИ ДЛЯ МЕШКАНЦІВ)',
};
const PERSON = 'Нечипоренко-Вишневецька Олександра Володимирівна';
const AT = '2026-12-21T14:44:00.000Z';
const ID = '11111111-1111-4111-8111-111111111111';

const card = (index: number, change: object = {}) => ({
  slug: `item-${index}`,
  name: index % 3 === 0 ? NAME : { uk: `Футболка «Лад» ${index}`, en: `Lad T-shirt ${index}` },
  category: ['tops', 'knitwear', 'bottoms', 'dresses', 'accessories'][index % 5],
  garment: ['cardigan', 'tee', 'socks', 'dress', 'trousers', 'hoodie'][index % 6],
  photoUrl: null,
  price: index % 4 === 0 ? 12_345_650 : 59_000,
  ...change,
});

export const shop = { demo: true, assistant: true, reserveMinutes: 30 };

export const products = Array.from({ length: 12 }, (_, index) => ({
  ...card(index),
  colors: ['#8fb3d1', '#a63d40', '#d49a2a', '#27344f', '#6b7b4b', '#efe8d8', '#4a4d55'].slice(
    0,
    (index % 7) + 1,
  ),
  inStock: index !== 5,
}));

const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL'];
export const product = (available: number) => ({
  ...card(0),
  description: {
    uk: 'Щільна в’язка з мериносової вовни, глибокі кишені, ґудзики з горіха. '.repeat(6),
    en: 'A dense merino wool knit with deep pockets and walnut buttons. '.repeat(6),
  },
  variants: [COLOR, { uk: 'Марена', en: 'Madder', hex: '#a63d40' }].flatMap((color, index) =>
    SIZES.map((size) => ({
      id: `${index}${ID.slice(1, -3)}${String(SIZES.indexOf(size)).padStart(3, '0')}`,
      size,
      color,
      available,
    })),
  ),
  sizeChart: SIZES.map((size) => ({
    size,
    heightMin: 158,
    heightMax: 170,
    weightMin: 48,
    weightMax: 60,
    chestMin: 84,
    chestMax: 118,
  })),
});

export const CART_IDS = [ID, ID.replace(/1$/, '2')];
export const cartLines = (available: number) =>
  CART_IDS.map((variantId, index) => ({
    ...card(index * 3),
    variantId,
    size: index === 0 ? 'XL' : 'ONE',
    color: COLOR,
    available,
  }));

export const cities = Array.from({ length: 12 }, (_, index) => ({
  ref: ID.replace(/^1/, String(index % 10)),
  name: 'Переяслав',
  label: PLACE.city,
}));
export const warehouses = Array.from({ length: 12 }, (_, index) => ({
  ref: `${index}`,
  number: String(index),
  name: PLACE.branch,
  type: 'locker',
}));

const items = [0, 1, 2].map((index) => ({
  name: index === 0 ? NAME : card(index).name,
  color: COLOR,
  size: 'XL',
  price: 1_234_550,
  quantity: 10,
}));
export const order = (status: string, change: object = {}) => ({
  id: ID,
  number: 1_000_042,
  status,
  paymentMethod: 'card',
  paid: false,
  total: 123_456_750,
  createdAt: AT,
  items,
  recipientName: PERSON,
  phone: '+380501234567',
  cityName: PLACE.city,
  warehouseName: PLACE.branch,
  trackingNumber: null,
  reservedUntil: status === 'pending_payment' ? AT : null,
  paymentFailed: false,
  paymentInProgress: false,
  history: [{ type: 'created', at: AT }],
  ...change,
});
export const paidHistory = ['created', 'paid', 'accepted', 'shipped', 'completed'].map((type) => ({
  type,
  at: AT,
}));
export const orders = ['pending_payment', 'accepted', 'shipped', 'expired'].map((status) =>
  order(status),
);

export const answer = {
  text: 'Радимо розмір M: він на зріст 168–178 см, вагу 60–74 кг, груди 92–100 см. '.repeat(3),
  products: [card(0), card(1), card(3)],
};

const message = {
  text: `Замовлення №1000042 відправлено Новою Поштою.\nТТН: 20450000000001\n${PLACE.city}, ${PLACE.branch}`,
  at: AT,
  link: { label: 'Відкрити замовлення', url: '/orders/1' },
};
export const activity = (filled: boolean) => ({
  crmFault: filled ? 'lost_answer' : 'none',
  crmOrders: filled
    ? [1, 2, 3].map((id) => ({
        id,
        source_uuid: '1000042',
        receivedAt: AT,
        body: {
          buyer: { full_name: PERSON },
          products: [{ name: NAME.uk, quantity: 10 }],
        },
      }))
    : [],
  crmRequests: filled
    ? Array.from({ length: 20 }, () => ({
        at: AT,
        what: 'POST /order 1000042: saved, answer lost',
      }))
    : [],
  customerChat: filled ? [message, message] : [],
  ownerChat: filled ? [message, { ...message, link: null }] : [],
});

// The owner's admin

const adminItems = items.map((item, index) => ({
  id: String(index),
  sku: 'CARDIGAN-TRANSCARPATHIA-GREYBLUE-XL',
  nameUk: item.name.uk,
  nameEn: item.name.en,
  size: item.size,
  colorUk: COLOR.uk,
  colorEn: COLOR.en,
  price: item.price,
  quantity: item.quantity,
}));
export const adminOrder = (status: string, change: object = {}) => ({
  id: ID,
  number: 1_000_042,
  status,
  paymentMethod: 'card',
  paidAt: AT,
  total: 123_456_750,
  recipientName: PERSON,
  phone: '+380501234567',
  cityName: PLACE.city,
  warehouseName: PLACE.branch,
  comment: 'Зателефонуйте, будь ласка, перед відправленням, бо я можу бути у відрядженні. '.repeat(
    3,
  ),
  trackingNumber: status === 'accepted' ? null : '20450000000001',
  createdAt: AT,
  items: adminItems,
  crm: { state: 'sent', crmOrderId: 5001, attempts: 1, lastError: null },
  history: ['created', 'payment_mismatch', 'paid_too_late', 'accepted', 'sent_to_crm'].map(
    (type, index) => ({
      id: String(index),
      type,
      details: index === 1 ? '123400 / 123456750, ccy 980' : null,
      createdAt: AT,
    }),
  ),
  ...change,
});
export const crmFailure = {
  crm: {
    state: 'failed',
    crmOrderId: null,
    attempts: 12,
    lastError:
      'KeyCRM answered 422: {"message":"The given data was invalid.","errors":{"source_id":["The_selected_source_id_is_invalid_for_this_account"]}}',
  },
};
export const summary = {
  toShip: 1234,
  waitingForPayment: 567,
  crmFailed: 89,
  lowStock: 1011,
  weekRevenue: 1_234_567_850,
};
export const adminOrders = (filled: boolean) => ({
  total: filled ? 4242 : 0,
  items: filled
    ? ['pending_payment', 'accepted', 'shipped', 'completed', 'cancelled', 'expired'].map(
        (status, index) => ({
          ...adminOrder(status),
          id: String(index),
          crm: { state: ['not_needed', 'retrying', 'sent', 'failed'][index % 4] },
        }),
      )
    : [],
});
export const adminProducts = products.map((item, index) => ({
  id: String(index),
  slug: item.slug,
  nameUk: item.name.uk,
  nameEn: item.name.en,
  descriptionUk: product(1).description.uk,
  descriptionEn: product(1).description.en,
  category: item.category,
  garment: item.garment,
  photoUrl: null,
  price: item.price,
  active: index !== 2,
  variants: SIZES.map((size, position) => ({
    id: `${index}-${position}`,
    sku: 'CARDIGAN-TRANSCARPATHIA-GREYBLUE-XL',
    size,
    colorUk: COLOR.uk,
    colorEn: COLOR.en,
    colorHex: COLOR.hex,
    stock: 100_000,
    reserved: position,
  })),
}));
