import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { ApiErrorResponse } from '../types/api-error-response.type';

interface ResolvedException {
  statusCode: number;
  code: string;
  message: string;
  details: unknown[];
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionsFilter');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const resolved = this.resolveException(exception);

    const isServerError = resolved.statusCode >= 500;

    if (isServerError) {
      this.logger.error(
        `${request.method} ${request.url} -> ${resolved.statusCode}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    const body: ApiErrorResponse = {
      ...resolved,
      timestamp: new Date().toISOString(),
      path: request.url,
    };

    response.status(resolved.statusCode).json(body);
  }

  private resolveException(exception: unknown): ResolvedException {
    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const payload = exception.getResponse();

      if (typeof payload === 'string') {
        return {
          statusCode,
          code: this.statusToCode(statusCode),
          message: payload,
          details: [],
        };
      }

      const body = payload as { message?: string | string[]; error?: string };
      const isValidationError = Array.isArray(body.message);

      return {
        statusCode,
        code: isValidationError
          ? 'VALIDATION_ERROR'
          : this.statusToCode(statusCode),
        message: isValidationError
          ? 'The request contains invalid data'
          : (body.message as string) || body.error || exception.message,
        details: isValidationError ? (body.message as string[]) : [],
      };
    }

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Internal server error',
      details: [],
    };
  }

  private statusToCode(statusCode: number): string {
    return (
      (HttpStatus as unknown as Record<number, string>)[statusCode] ?? 'ERROR'
    );
  }
}
