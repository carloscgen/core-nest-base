import { writeFileSync } from 'node:fs';
import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { applyRoutingConfig } from './infrastructure/http/routing.config';
import { buildSwaggerDocument } from './infrastructure/http/swagger.config';

async function generate(): Promise<void> {
  const app = await NestFactory.create(AppModule, { logger: false });

  applyRoutingConfig(app, app.get(ConfigService));

  writeFileSync(
    'openapi.json',
    JSON.stringify(buildSwaggerDocument(app), null, 2),
  );
  await app.close();

  Logger.log('openapi.json generated at project root', 'OpenApiGenerator');
  process.exit(0);
}

void generate();
