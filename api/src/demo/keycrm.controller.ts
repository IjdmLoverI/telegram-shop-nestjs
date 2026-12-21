import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Post,
  Req,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { Request } from 'express';
import { DemoState } from './demo-state.js';

/**
 * Stand-in for KeyCRM. Like the real one, it does not refuse a second order with the same number:
 * a duplicate would show up on the demo page.
 */
@Controller('demo-services/keycrm')
export class DemoKeyCrmController {
  constructor(@Inject(DemoState) private readonly state: DemoState) {}

  @Get('order')
  find(@Req() request: Request) {
    const number = new URL(request.url, 'http://demo').searchParams.get('filter[source_uuid]');
    this.state.noteCrmRequest(`GET /order?source_uuid=${number}`);
    return {
      data: this.state.crmOrders
        .filter((order) => order.source_uuid === number)
        .map(({ id, source_uuid }) => ({ id, source_uuid })),
    };
  }

  @Post('order')
  create(@Body() body: Record<string, unknown>, @Req() request: Request) {
    if (!body.source_id || !body.buyer) throw new BadRequestException();
    const fault = this.state.crmFault;
    this.state.crmFault = 'none';
    if (fault === 'down') {
      this.state.noteCrmRequest(`POST /order ${String(body.source_uuid)}: 503, CRM is down`);
      throw new ServiceUnavailableException();
    }
    const order = this.state.addCrmOrder(body);
    if (fault === 'lost_answer') {
      this.state.noteCrmRequest(`POST /order ${order.source_uuid}: saved, answer lost`);
      request.socket.destroy();
      return undefined;
    }
    this.state.noteCrmRequest(`POST /order ${order.source_uuid}: 201`);
    return { id: order.id, source_uuid: order.source_uuid };
  }
}
