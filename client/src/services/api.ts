import type { DownloadLimit, HealthStatus, TransferCreated, TransferMetadata } from '../types/transfer';

const API_BASE = (import.meta.env.VITE_API_URL ?? '/api').replace(/\/+$/, '');

interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
  };
}

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: { Accept: 'application/json', ...init?.headers },
    });
  } catch {
    throw new ApiError(0, 'NETWORK', 'Could not reach the server. Check your connection and try again.');
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    /* empty or non-JSON response */
  }

  if (!response.ok) {
    const errorBody = (body ?? {}) as ApiErrorBody;
    throw new ApiError(
      response.status,
      errorBody.error?.code ?? 'INTERNAL',
      errorBody.error?.message ?? 'Something went wrong. Please try again.',
    );
  }

  return body as T;
}

export async function getHealth(signal?: AbortSignal): Promise<HealthStatus> {
  return request<HealthStatus>('/health', { signal });
}

export async function getTransfer(code: string): Promise<TransferMetadata> {
  return request<TransferMetadata>(`/transfers/${encodeURIComponent(code)}`);
}

export function downloadUrl(code: string): string {
  return `${API_BASE}/transfers/${encodeURIComponent(code)}/download`;
}

export interface UploadRequest {
  file: File;
  expiresIn: number;
  maxDownloads: DownloadLimit;
}

export function uploadTransfer(
  { file, expiresIn, maxDownloads }: UploadRequest,
  onProgress?: (percent: number) => void,
): Promise<TransferCreated> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append('file', file);
    form.append('expiresIn', String(expiresIn));
    form.append('maxDownloads', String(maxDownloads));

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE}/transfers`);
    xhr.setRequestHeader('Accept', 'application/json');

    xhr.upload.addEventListener('progress', (event) => {
      if (!event.lengthComputable || event.total === 0) return;
      const percent = Math.round((event.loaded / event.total) * 100);
      onProgress?.(Math.min(99, percent));
    });

    xhr.addEventListener('load', () => {
      let body: unknown = null;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        /* handled below */
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        const created = body as Partial<TransferCreated> | null;
        if (!created || typeof created.code !== 'string') {
          reject(
            new ApiError(
              0,
              'BAD_RESPONSE',
              'The server returned an unexpected response. Please try again.',
            ),
          );
          return;
        }
        onProgress?.(100);
        resolve(created as TransferCreated);
        return;
      }

      const errorBody = (body ?? {}) as ApiErrorBody;
      reject(
        new ApiError(
          xhr.status,
          errorBody.error?.code ?? 'INTERNAL',
          errorBody.error?.message ?? 'The upload failed. Please try again.',
        ),
      );
    });

    xhr.addEventListener('error', () => {
      reject(new ApiError(0, 'NETWORK', 'The upload was interrupted. Check your connection.'));
    });

    xhr.addEventListener('abort', () => {
      reject(new ApiError(0, 'ABORTED', 'The upload was cancelled.'));
    });

    xhr.send(form);
  });
}
