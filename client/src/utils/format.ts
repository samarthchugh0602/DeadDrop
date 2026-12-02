export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return 'Unknown size';
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** index;
  const precision = index === 0 || value >= 100 ? 0 : 1;
  return `${value.toFixed(precision)} ${units[index]}`;
}

const dateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

export function formatDateTime(timestamp: number): string {
  return dateTimeFormatter.format(new Date(timestamp));
}

export function formatRelative(timestamp: number, now = Date.now()): string {
  const diff = timestamp - now;
  if (diff <= 0) return 'Expired';

  const minutes = Math.round(diff / 60_000);
  if (minutes < 1) return 'in less than a minute';
  if (minutes < 60) return `in ${minutes} minute${minutes === 1 ? '' : 's'}`;

  const hours = Math.round(minutes / 60);
  if (hours < 24) return `in ${hours} hour${hours === 1 ? '' : 's'}`;

  const days = Math.round(hours / 24);
  return `in ${days} day${days === 1 ? '' : 's'}`;
}

const FRIENDLY_TYPES: Array<[prefix: string, label: string]> = [
  ['image/', 'Image'],
  ['video/', 'Video'],
  ['audio/', 'Audio'],
  ['text/', 'Text'],
  ['application/pdf', 'PDF'],
  ['application/zip', 'ZIP archive'],
  ['application/x-7z-compressed', '7z archive'],
  ['application/x-rar-compressed', 'RAR archive'],
  ['application/gzip', 'Gzip archive'],
  ['application/json', 'JSON'],
];

export function formatFileType(mimeType: string): string {
  const normalized = mimeType.trim().toLowerCase();
  if (!normalized || normalized === 'application/octet-stream') return 'Unknown type';

  for (const [prefix, label] of FRIENDLY_TYPES) {
    if (!normalized.startsWith(prefix)) continue;
    const subtype = normalized.slice(prefix.length);
    if (!subtype) return label;
    return label === 'PDF' ? 'PDF document' : `${label} · ${subtype.toUpperCase()}`;
  }

  return normalized;
}

export function downloadLimitLabel(maxDownloads: number | null): string {
  if (maxDownloads === null) return 'Unlimited downloads';
  return `${maxDownloads} download${maxDownloads === 1 ? '' : 's'}`;
}

