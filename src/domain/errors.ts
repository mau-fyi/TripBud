import type { ApiErrorCode } from "@/contracts/errors";

export class DomainError extends Error {
  public readonly code: ApiErrorCode;
  public readonly httpStatus: number;
  public readonly details?: Record<string, string[]>;

  constructor(
    code: ApiErrorCode,
    httpStatus: number,
    message: string,
    details?: Record<string, string[]>,
  ) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.httpStatus = httpStatus;
    this.details = details;
  }
}

export class ValidationError extends DomainError {
  constructor(message: string, details?: Record<string, string[]>) {
    super("VALIDATION_ERROR", 400, message, details);
  }
}

export class UnauthorizedError extends DomainError {
  constructor(message = "Authentication required.") {
    super("UNAUTHORIZED", 401, message);
  }
}

export class ForbiddenError extends DomainError {
  constructor(message = "You do not have access to this resource.") {
    super("FORBIDDEN", 403, message);
  }
}

export class NotFoundError extends DomainError {
  constructor(message: string) {
    super("NOT_FOUND", 404, message);
  }
}

export class ConflictError extends DomainError {
  constructor(message: string) {
    super("CONFLICT", 409, message);
  }
}
