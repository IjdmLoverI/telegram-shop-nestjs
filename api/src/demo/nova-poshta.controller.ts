import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import data from './nova-poshta.json' with { type: 'json' };

interface Call {
  calledMethod: string;
  methodProperties: Record<string, string | undefined>;
}

/** Stand-in for the Nova Poshta API with a few real cities and branches. */
@Controller('demo-services/nova-poshta')
export class DemoNovaPoshtaController {
  @Post()
  @HttpCode(200)
  call(@Body() { calledMethod, methodProperties: query }: Call) {
    if (calledMethod === 'searchSettlements') {
      const start = query.CityName?.toLowerCase() ?? '';
      const Addresses = data.settlements.filter((city) =>
        city.MainDescription.toLowerCase().startsWith(start),
      );
      return answer([{ TotalCount: Addresses.length, Addresses }]);
    }
    const text = query.FindByString?.toLowerCase();
    return answer(
      data.warehouses.filter(
        (warehouse) =>
          (!query.Ref || warehouse.Ref === query.Ref) &&
          (!query.CityRef || warehouse.CityRef === query.CityRef) &&
          (!query.WarehouseId || warehouse.Number === query.WarehouseId) &&
          (!text || warehouse.Description.toLowerCase().includes(text)),
      ),
    );
  }
}

function answer(found: unknown[]) {
  return { success: true, data: found, errors: [], warnings: [] };
}
