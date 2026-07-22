import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
} from "@nestjs/common";
import type { Response } from "express";

/**
 * API-02: one error envelope everywhere — {error: {code, message, retriable}}.
 * Dashboard, Gateway, and connectors all parse this shape.
 */
@Catch()
export class ErrorEnvelopeFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    const message =
      exception instanceof HttpException
        ? exception.message
        : "Internal error"; // never leak internals to clients
    res.status(status).json({
      error: {
        code: codeFor(status),
        message,
        retriable: status >= 500 || status === HttpStatus.TOO_MANY_REQUESTS,
      },
    });
  }
}

function codeFor(status: number): string {
  const known: Record<number, string> = {
    400: "BAD_REQUEST",
    401: "UNAUTHORIZED",
    403: "FORBIDDEN",
    404: "NOT_FOUND",
    409: "CONFLICT",
    429: "RATE_LIMITED",
  };
  return known[status] ?? (status >= 500 ? "INTERNAL" : "ERROR");
}
