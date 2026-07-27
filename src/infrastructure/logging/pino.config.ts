import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Params } from 'nestjs-pino';

export function buildLoggerOptions(nodeEnv: string, logLevel: string): Params {
  const isProduction = nodeEnv === 'production';

  return {
    pinoHttp: {
      level: logLevel,
      genReqId: (req: IncomingMessage) =>
        (req.headers['x-request-id'] as string) || randomUUID(),
      transport: isProduction
        ? undefined
        : {
            target: 'pino-pretty',
            options: {
              colorize: true,
              translateTime: 'SYS:standard',
              singleLine: true,
            },
          },
      serializers: {
        req: (req: IncomingMessage & { id: string | number }) => ({
          id: req.id,
          method: req.method,
          url: req.url,
        }),
        res: (res: ServerResponse) => ({ statusCode: res.statusCode }),
      },
      redact: {
        paths: [
          'req.headers.authorization',
          'req.headers.cookie',
          '*.password',
          '*.token',
        ],
        censor: '[REDACTED]',
      },
      autoLogging: true,
    },
  };
}
