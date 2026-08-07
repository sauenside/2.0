import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import { Prisma } from "@/shared/database/prisma";
import type { Request, Response } from "express";

type ErrorBody = {
  statusCode: number;
  message: string | string[];
  error: string;
  path: string;
  timestamp: string;
};

/**
 * Единый конверт для любой ошибки. Без него HttpException'ы отдавались бы
 * в одном формате, а сырые ошибки Prisma и непойманные исключения — как
 * невнятный 500 с утечкой стека. Здесь известные ошибки Prisma переводятся
 * в осмысленные коды, а всё неожиданное логируется и прячется за общий 500.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();

    const resolved = this.resolve(exception);

    // Неожиданное (не HttpException и не известная ошибка Prisma) — это баг:
    // логируем со стеком, наружу отдаём общий текст без деталей.
    if (resolved.log) {
      this.logger.error(
        `${request.method} ${request.url} -> ${resolved.status}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    const body: ErrorBody = {
      statusCode: resolved.status,
      message: resolved.message,
      error: resolved.error,
      path: request.url,
      timestamp: new Date().toISOString(),
    };

    response.status(resolved.status).json(body);
  }

  private resolve(exception: unknown): {
    status: number;
    message: string | string[];
    error: string;
    log: boolean;
  } {
    if (exception instanceof HttpException) {
      return this.from_http(exception);
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      return this.from_prisma(exception);
    }

    if (exception instanceof Prisma.PrismaClientValidationError) {
      return {
        status: HttpStatus.BAD_REQUEST,
        message: "некорректные данные запроса",
        error: "Bad Request",
        log: false,
      };
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      message: "внутренняя ошибка сервера",
      error: "Internal Server Error",
      log: true,
    };
  }

  /** Достаёт message/error из тела HttpException, сохраняя формат class-validator. */
  private from_http(exception: HttpException): {
    status: number;
    message: string | string[];
    error: string;
    log: boolean;
  } {
    const status = exception.getStatus();
    const payload = exception.getResponse();

    if (typeof payload === "string") {
      return { status, message: payload, error: exception.name, log: false };
    }

    const record = payload as Record<string, unknown>;
    return {
      status,
      message: (record.message as string | string[]) ?? exception.message,
      error: (record.error as string) ?? exception.name,
      log: false,
    };
  }

  /** Переводит известные коды Prisma в HTTP, не раскрывая деталей схемы. */
  private from_prisma(exception: Prisma.PrismaClientKnownRequestError): {
    status: number;
    message: string;
    error: string;
    log: boolean;
  } {
    switch (exception.code) {
      case "P2025":
        return {
          status: HttpStatus.NOT_FOUND,
          message: "запись не найдена",
          error: "Not Found",
          log: false,
        };
      case "P2002":
        return {
          status: HttpStatus.CONFLICT,
          message: "нарушено ограничение уникальности",
          error: "Conflict",
          log: false,
        };
      case "P2003":
        return {
          status: HttpStatus.CONFLICT,
          message: "нарушена ссылочная целостность",
          error: "Conflict",
          log: false,
        };
      default:
        // Прочие коды Prisma неожиданны на этом слое — это повод их увидеть.
        return {
          status: HttpStatus.INTERNAL_SERVER_ERROR,
          message: "внутренняя ошибка сервера",
          error: "Internal Server Error",
          log: true,
        };
    }
  }
}
