import { INestApplication, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export function applyRoutingConfig(
  app: INestApplication,
  configService: ConfigService,
): void {
  app.setGlobalPrefix(configService.getOrThrow<string>('app.apiPrefix'));
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
}
