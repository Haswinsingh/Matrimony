import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { sendError } from '../utils/apiResponse';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;

  constructor(message: string, statusCode = 500, isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export function errorHandler(
  err: Error | AppError,
  _req: Request,
  res: Response,
  _next: NextFunction,
): Response {
  const statusCode = err instanceof AppError ? err.statusCode : 500;
  const message =
    err instanceof AppError && err.isOperational
      ? err.message
      : 'An unexpected error occurred';

  if (env.NODE_ENV !== 'production' && statusCode >= 500) {
    console.error('[ServerError]', err);
  }

  return sendError(
    res,
    statusCode,
    message,
    env.NODE_ENV === 'development' && !(err instanceof AppError)
      ? { detail: err.message }
      : undefined,
  );
}
