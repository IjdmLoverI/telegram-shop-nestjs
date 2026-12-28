import { afterEach, expect, test, vi } from 'vitest';
import type { Config } from '../../src/config.js';
import { NovaPoshta } from '../../src/delivery/nova-poshta.js';

afterEach(() => vi.unstubAllGlobals());

const REF = '1ec09d88-e1c2-11e3-8c4a-0050568002cf';
const BRANCH = {
  Ref: REF,
  CityRef: '8d5a980d-391c-11dd-90d9-001a92567626',
  Number: '1',
  Description: 'Відділення №1',
  CategoryOfWarehouse: 'Branch',
  WarehouseStatus: 'Working',
};

test('an unexpected answer means "unavailable" and is not remembered', async () => {
  const answers = [[{ Ref: REF }], [BRANCH]];
  const fetch = vi.fn(() =>
    Promise.resolve(new Response(JSON.stringify({ success: true, data: answers.shift() }))),
  );
  vi.stubGlobal('fetch', fetch);
  const delivery = new NovaPoshta({ novaPoshta: { url: 'http://np.test', key: '' } } as Config);

  await expect(delivery.warehouse(REF)).rejects.toMatchObject({ code: 'delivery_unavailable' });
  expect(await delivery.warehouse(REF)).toMatchObject({ ref: REF, name: 'Відділення №1' });
  await delivery.warehouse(REF);
  expect(fetch).toHaveBeenCalledTimes(2);
});
