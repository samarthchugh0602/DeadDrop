export type ErrorCode =
  | 'BAD_REQUEST'
  | 'INVALID_CODE'
  | 'INVALID_EXPIRATION'
  | 'INVALID_DOWNLOAD_LIMIT'
  | 'NO_FILE'
  | 'FILE_TOO_LARGE'
  | 'PAYLOAD_TOO_LARGE'
  | 'INVALID_FILE_TYPE'
  | 'NOT_FOUND'
  | 'EXPIRED'
  | 'DOWNLOAD_LIMIT_REACHED'
  | 'FILE_MISSING'
  | 'RATE_LIMITED'
  | 'CODE_ALLOCATION_FAILED'
  | 'INTERNAL';

export class AppError extends Error {
  readonly status: number;
  readonly code: ErrorCode;

  constructor(status: number, code: ErrorCode, message: string) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
  }
}

export const notFound = (message = 'Transfer not found.') =>
  new AppError(404, 'NOT_FOUND', message);

export const invalidCode = (message = 'Enter a valid six-character retrieval code.') =>
  new AppError(400, 'INVALID_CODE', message);

export const expired = () =>
  new AppError(410, 'EXPIRED', 'This transfer has expired and its file was removed.');

export const limitReached = () =>
  new AppError(410, 'DOWNLOAD_LIMIT_REACHED', 'This transfer has reached its download limit.');

export const fileMissing = () =>
  new AppError(410, 'FILE_MISSING', 'The stored file is no longer available.');
