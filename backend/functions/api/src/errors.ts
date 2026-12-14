// Errors the error handler answers with `status` and `{ error: message }`; message defaults to the code.
export class ApiError extends Error {
  constructor(public status: number, public code: string, message?: string) {
    super(message ?? code);
    this.name = "ApiError";
  }
}

export class BadRequestError extends ApiError {
  constructor(code: string, message?: string) {
    super(400, code, message);
  }
}

export class UnauthorizedError extends ApiError {
  constructor(message = "Unauthorized") {
    super(401, "UNAUTHORIZED", message);
  }
}

export class ForbiddenError extends ApiError {
  constructor(message: string) {
    super(403, "FORBIDDEN", message);
  }
}

export class NotFoundError extends ApiError {
  constructor(code: string, message?: string) {
    super(404, code, message);
  }
}

export class ConflictError extends ApiError {
  constructor(code: string, message?: string) {
    super(409, code, message);
  }
}

export const isApiError = (error: unknown, code: string): error is ApiError =>
  error instanceof ApiError && error.code === code;

// Rethrows ApiErrors with the route's message for their code; anything else unchanged.
export const withMessages =
  (messages: Record<string, string>) =>
  (error: unknown): never => {
    if (error instanceof ApiError && Object.hasOwn(messages, error.code)) {
      throw new ApiError(error.status, error.code, messages[error.code]);
    }
    throw error;
  };
