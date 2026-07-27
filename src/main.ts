import { json, urlencoded } from 'express';
import helmet from 'helmet';
import { ConfigService } from '@nestjs/config';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { SwaggerModule } from '@nestjs/swagger';
import { Logger as PinoLogger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/http-exception.filter';
import { applyRoutingConfig } from './infrastructure/http/routing.config';
import { buildSwaggerDocument } from './infrastructure/http/swagger.config';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  app.useLogger(app.get(PinoLogger));
  app.enableShutdownHooks();

  const configService = app.get(ConfigService);

  app.use(helmet());
  app.use(json({ limit: '1mb' }));
  app.use(urlencoded({ extended: true, limit: '1mb' }));
  app.enableCors({ origin: configService.getOrThrow<string>('cors.origin') });

  applyRoutingConfig(app, configService);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());

  if (configService.getOrThrow<boolean>('swagger.enabled')) {
    const swaggerPath = configService.getOrThrow<string>('swagger.path');
    SwaggerModule.setup(swaggerPath, app, buildSwaggerDocument(app));
  }

  const port = configService.getOrThrow<number>('app.port');
  await app.listen(port);
  Logger.log(`Application listening on port ${port}`, 'Bootstrap');
}

void bootstrap();
