export interface TransferMetadata {
  code: string;
  originalName: string;
  fileSize: number;
  mimeType: string;
  expiresAt: number;
  maxDownloads: number | null;
  downloadCount: number;
  remainingDownloads: number | null;
  createdAt: number;
}

export type TransferCreated = TransferMetadata;

export interface HealthStatus {
  status: 'ok' | 'unavailable';
  uptimeSeconds: number;
  timestamp: string;
}

export type DownloadLimit = 1 | 3 | 5 | 10 | 'unlimited';

export interface ExpirationOption {
  label: string;
  shortLabel: string;
  value: number;
}

export const EXPIRATION_OPTIONS: ExpirationOption[] = [
  { label: '1 hour', shortLabel: '1h', value: 60 * 60 * 1000 },
  { label: '6 hours', shortLabel: '6h', value: 6 * 60 * 60 * 1000 },
  { label: '24 hours', shortLabel: '24h', value: 24 * 60 * 60 * 1000 },
  { label: '7 days', shortLabel: '7d', value: 7 * 24 * 60 * 60 * 1000 },
];

export const DOWNLOAD_LIMITS: DownloadLimit[] = [1, 3, 5, 10, 'unlimited'];

export const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;

export const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const CODE_LENGTH = 6;
