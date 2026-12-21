import type { products, variants } from '../db/schema.js';

type ProductSeed = Omit<typeof products.$inferInsert, 'id' | 'position'> & {
  options: Omit<typeof variants.$inferInsert, 'id' | 'productId' | 'position'>[];
};

const COLORS = {
  milk: ['Молочний', 'Milk', '#efe8d8'],
  ink: ['Чорнильний', 'Ink', '#27344f'],
  moss: ['Мох', 'Moss', '#6b7b4b'],
  madder: ['Марена', 'Madder', '#a63d40'],
  mustard: ['Гірчичний', 'Mustard', '#d49a2a'],
  sky: ['Небесний', 'Sky', '#8fb3d1'],
  graphite: ['Графіт', 'Graphite', '#4a4d55'],
  rose: ['Шипшина', 'Dog rose', '#d98c96'],
} as const;
type Color = keyof typeof COLORS;

const CLOTHES = ['S', 'M', 'L', 'XL'];
const ONE_SIZE = ['ONE'];

/** One option per size and colour; `stock` goes through the sizes of the first colour, then the next. */
function options(code: string, sizes: string[], stock: Partial<Record<Color, number[]>>) {
  return Object.entries(stock).flatMap(([color, pieces]) => {
    const [colorUk, colorEn, colorHex] = COLORS[color as Color];
    return sizes.map((size, index) => ({
      sku: `${code}-${color.toUpperCase()}-${size}`,
      size,
      colorUk,
      colorEn,
      colorHex,
      stock: pieces[index] ?? 0,
    }));
  });
}

export const DEMO_PRODUCTS: ProductSeed[] = [
  {
    slug: 'hoodie-polonyna',
    nameUk: 'Худі «Полонина»',
    nameEn: 'Polonyna hoodie',
    descriptionUk: 'Щільний футер з начосом, 340 г/м². Каптур на підкладці, кишеня-кенгуру.',
    descriptionEn: 'Heavy brushed fleece, 340 g/m². Lined hood and a kangaroo pocket.',
    category: 'tops',
    garment: 'hoodie',
    price: 1690_00,
    options: options('HD-POL', CLOTHES, {
      moss: [4, 9, 7, 3],
      graphite: [5, 8, 1, 0],
      madder: [2, 6, 5, 2],
    }),
  },
  {
    slug: 'sweater-zymivka',
    nameUk: 'Светр «Зимівка»',
    nameEn: 'Zymivka sweater',
    descriptionUk: 'Пів на пів вовна й бавовна, в’язка в рубчик. Не колеться, прати при 30°.',
    descriptionEn: 'Half wool, half cotton, ribbed knit. Soft on the skin; wash at 30°.',
    category: 'knitwear',
    garment: 'sweater',
    price: 1890_00,
    options: options('SW-ZYM', CLOTHES, { milk: [3, 5, 4, 2], ink: [2, 6, 6, 1] }),
  },
  {
    slug: 'tee-lad',
    nameUk: 'Футболка «Лад»',
    nameEn: 'Lad T-shirt',
    descriptionUk: 'Бавовна 200 г/м², прямий крій. Тримає форму після прання.',
    descriptionEn: 'Cotton, 200 g/m², straight fit. Keeps its shape after washing.',
    category: 'tops',
    garment: 'tee',
    price: 590_00,
    options: options('TS-LAD', CLOTHES, {
      milk: [12, 15, 14, 8],
      ink: [10, 14, 11, 6],
      mustard: [4, 7, 0, 3],
    }),
  },
  {
    slug: 'dress-rosa',
    nameUk: 'Сукня «Роса»',
    nameEn: 'Rosa dress',
    descriptionUk: 'Легкий льон з віскозою, довжина міді, кишені в бокових швах.',
    descriptionEn: 'Light linen and viscose, midi length, pockets in the side seams.',
    category: 'dresses',
    garment: 'dress',
    price: 1950_00,
    options: options('DR-ROS', CLOTHES, { sky: [3, 4, 2, 1], rose: [2, 3, 3, 0] }),
  },
  {
    slug: 'shirt-obriy',
    nameUk: 'Сорочка «Обрій»',
    nameEn: 'Obriy shirt',
    descriptionUk: 'Льон 100 %, комір-стійка, ґудзики з кокоса.',
    descriptionEn: 'Pure linen, band collar, coconut buttons.',
    category: 'tops',
    garment: 'shirt',
    price: 1450_00,
    options: options('SH-OBR', CLOTHES, { sky: [4, 6, 5, 3], milk: [3, 5, 4, 2] }),
  },
  {
    slug: 'trousers-stezhka',
    nameUk: 'Штани «Стежка»',
    nameEn: 'Stezhka trousers',
    descriptionUk: 'Бавовняний твіл, пояс на резинці ззаду, чотири кишені.',
    descriptionEn: 'Cotton twill, elastic at the back of the waist, four pockets.',
    category: 'bottoms',
    garment: 'trousers',
    price: 1390_00,
    options: options('TR-STE', CLOTHES, { graphite: [5, 7, 6, 4], moss: [3, 5, 4, 2] }),
  },
  {
    slug: 'cardigan-vechir',
    nameUk: 'Кардиган «Вечір»',
    nameEn: 'Vechir cardigan',
    descriptionUk: 'М’яка бавовна, великі ґудзики, вільний рукав.',
    descriptionEn: 'Soft cotton, large buttons, relaxed sleeves.',
    category: 'knitwear',
    garment: 'cardigan',
    price: 1750_00,
    options: options('CD-VEC', CLOTHES, { mustard: [2, 4, 3, 1], graphite: [3, 4, 4, 2] }),
  },
  {
    slug: 'skirt-khvylia',
    nameUk: 'Спідниця «Хвиля»',
    nameEn: 'Khvylia skirt',
    descriptionUk: 'Віскоза, вільний крій, резинка на поясі, довжина міді.',
    descriptionEn: 'Viscose, loose fit, elastic waist, midi length.',
    category: 'bottoms',
    garment: 'skirt',
    price: 1190_00,
    options: options('SK-KHV', CLOTHES, { madder: [3, 5, 3, 1], ink: [2, 4, 4, 2] }),
  },
  {
    slug: 'shorts-lypen',
    nameUk: 'Шорти «Липень»',
    nameEn: 'Lypen shorts',
    descriptionUk: 'Льон з бавовною, шнурок на поясі. Остання партія літа.',
    descriptionEn: 'Linen and cotton with a drawstring. The last batch of the summer.',
    category: 'bottoms',
    garment: 'shorts',
    price: 890_00,
    options: options('ST-LYP', CLOTHES, { milk: [0, 0, 0, 0], sky: [0, 0, 0, 0] }),
  },
  {
    slug: 'beanie-tuman',
    nameUk: 'Шапка «Туман»',
    nameEn: 'Tuman beanie',
    descriptionUk: 'Меринос, подвійний відворот. Один розмір, обхват 54–60 см.',
    descriptionEn: 'Merino wool with a double cuff. One size, for a 54–60 cm head.',
    category: 'accessories',
    garment: 'beanie',
    price: 490_00,
    options: options('BN-TUM', ONE_SIZE, { graphite: [14], mustard: [9], madder: [6] }),
  },
  {
    slug: 'scarf-nytka',
    nameUk: 'Шарф «Нитка»',
    nameEn: 'Nytka scarf',
    descriptionUk: 'Вовна з акрилом, 180 × 30 см, китиці на кінцях.',
    descriptionEn: 'Wool and acrylic, 180 × 30 cm, with tassels.',
    category: 'accessories',
    garment: 'scarf',
    price: 690_00,
    options: options('SC-NYT', ONE_SIZE, { madder: [7], milk: [5], ink: [1] }),
  },
  {
    slug: 'socks-krok',
    nameUk: 'Шкарпетки «Крок»',
    nameEn: 'Krok socks',
    descriptionUk: 'Бавовна з еластаном, посилена п’ята. Ціна за дві пари.',
    descriptionEn: 'Cotton with elastane, reinforced heel. The price is for two pairs.',
    category: 'accessories',
    garment: 'socks',
    price: 190_00,
    options: options('SO-KRO', ['36–39', '40–43'], { mustard: [20, 22], moss: [18, 25] }),
  },
];
