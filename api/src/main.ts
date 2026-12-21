import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { createApp } from './app.js';
import { Config } from './config.js';

const app = await createApp();
const config = app.get(Config);
await app.listen(config.port, '0.0.0.0');

const logger = new Logger('Shop');
logger.log(`Shop: ${config.publicUrl}`);
logger.log(
  `Admin: ${config.publicUrl}/admin${config.demo ? ' (login "owner", password "demo")' : ''}`,
);
if (config.demo) logger.log(`What the outside services got: ${config.publicUrl}/demo`);
