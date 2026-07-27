import { ConfigModule, ConfigService } from '@nestjs/config';
import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import {
  appConfig,
  corsConfig,
  databaseConfig,
  loggingConfig,
  swaggerConfig,
} from './config/configuration';
import { validateEnv } from './config/validate-env';
import { PrismaModule } from './infrastructure/database/prisma.module';
import { HealthModule } from './infrastructure/health/health.module';
import { buildLoggerOptions } from './infrastructure/logging/pino.config';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
      load: [
        appConfig,
        databaseConfig,
        corsConfig,
        swaggerConfig,
        loggingConfig,
      ],
    }),
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) =>
        buildLoggerOptions(
          configService.getOrThrow<string>('app.nodeEnv'),
          configService.getOrThrow<string>('logging.level'),
        ),
    }),
    PrismaModule,
    HealthModule,
  ],
})
export class AppModule {}
