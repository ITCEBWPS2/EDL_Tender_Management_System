export const MAX_FILE_SIZE_MB = Number(import.meta.env.VITE_MAX_FILE_SIZE_MB) || 10;
export const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

export const ALLOWED_EXTENSIONS = [
  '.pdf',
  '.xls',
  '.xlsx',
  '.csv',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp'
];

export const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/csv',
  'application/csv',
  'text/x-csv',
  'application/x-csv',
  'text/comma-separated-values',
  'text/x-comma-separated-values',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/pjpeg',
  'image/x-png'
];

export const ALLOWED_DOCUMENT_EXTENSIONS = ALLOWED_EXTENSIONS;

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
}

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

export function validateFileSize(file: File, maxMb = MAX_FILE_SIZE_MB): FileValidationResult {
  const maxBytes = maxMb * 1024 * 1024;
  if (file.size > maxBytes) {
    const fileSizeFormatted = formatFileSize(file.size);
    return {
      valid: false,
      error: `File is too large (${fileSizeFormatted}). Maximum allowed size is ${maxMb} MB.`
    };
  }
  return { valid: true };
}

export function validateFileType(
  file: File,
  allowedExts = ALLOWED_EXTENSIONS,
  allowedMimes = ALLOWED_MIME_TYPES
): FileValidationResult {
  const ext = '.' + (file.name.split('.').pop() || '').toLowerCase();
  const mime = (file.type || '').toLowerCase();

  const isExtAllowed = allowedExts.includes(ext);
  // In browsers, some CSV or Excel files might have empty mime or application/octet-stream
  const isMimeAllowed = !mime || allowedMimes.includes(mime) || mime === 'application/octet-stream';

  if (!isExtAllowed || !isMimeAllowed) {
    return {
      valid: false,
      error: 'Invalid file type. Please upload a PDF, Excel or image file.'
    };
  }
  return { valid: true };
}

export function validateFile(
  file: File,
  options?: {
    maxMb?: number;
    allowedExts?: string[];
    allowedMimes?: string[];
  }
): FileValidationResult {
  const maxMb = options?.maxMb ?? MAX_FILE_SIZE_MB;
  const allowedExts = options?.allowedExts ?? ALLOWED_EXTENSIONS;
  const allowedMimes = options?.allowedMimes ?? ALLOWED_MIME_TYPES;

  // Check file size first
  const sizeResult = validateFileSize(file, maxMb);
  if (!sizeResult.valid) {
    return sizeResult;
  }

  // Check file type
  const typeResult = validateFileType(file, allowedExts, allowedMimes);
  if (!typeResult.valid) {
    return typeResult;
  }

  return { valid: true };
}

export function getFileCategory(filename: string): 'pdf' | 'excel' | 'image' | 'generic' {
  const ext = (filename.split('.').pop() || '').toLowerCase();
  if (ext === 'pdf') return 'pdf';
  if (['xls', 'xlsx', 'csv'].includes(ext)) return 'excel';
  if (['jpg', 'jpeg', 'png', 'webp'].includes(ext)) return 'image';
  return 'generic';
}
