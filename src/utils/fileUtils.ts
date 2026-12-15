import { ALLOWED_EXTENSIONS, ALLOWED_MIME_TYPES } from '../constants/defaultBuckets';
import type { UploadValidationResult } from '../types/storage';

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const exponent = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );
  const value = bytes / Math.pow(1024, exponent);
  return `${value >= 100 || exponent === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[exponent]}`;
}

export function formatDate(dateString?: string): string {
  if (!dateString) return '—';
  const parsed = new Date(dateString);
  if (Number.isNaN(parsed.getTime())) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}

export function getFileExtension(filename: string): string {
  const lastDot = filename.lastIndexOf('.');
  if (lastDot === -1) return '';
  return filename.slice(lastDot).toLowerCase();
}

export function getExtensionLabel(filename: string): string {
  const ext = getFileExtension(filename).replace('.', '').toUpperCase();
  if (ext === 'JPEG') return 'JPG';
  return ext || 'FILE';
}

export function validateUploadFiles(files: FileList | File[]): UploadValidationResult {
  const list = Array.from(files);
  const validFiles: File[] = [];
  const rejectedFiles: { file: File; reason: string }[] = [];

  for (const file of list) {
    const ext = getFileExtension(file.name);
    const hasAllowedExt = (ALLOWED_EXTENSIONS as readonly string[]).includes(ext);
    const hasAllowedMime = !file.type || ALLOWED_MIME_TYPES.has(file.type.toLowerCase());

    if (!hasAllowedExt) {
      rejectedFiles.push({
        file,
        reason: `Format "${ext || 'tanpa ekstensi'}" tidak didukung. Gunakan PDF, DOCX, XLSX, atau JPG/JPEG.`,
      });
      continue;
    }

    if (file.type && !hasAllowedMime && ext !== '.docx' && ext !== '.xlsx') {
      // Some OS browsers report empty or generic octet-stream for Office docs; allow if extension matches
      if (file.type !== 'application/octet-stream') {
        rejectedFiles.push({
          file,
          reason: `Tipe MIME "${file.type}" tidak sesuai dengan dokumen akademik yang diizinkan.`,
        });
        continue;
      }
    }

    validFiles.push(file);
  }

  return { validFiles, rejectedFiles };
}

export function joinStoragePath(basePath: string, name: string): string {
  const cleanBase = basePath.replace(/^\/+|\/+$/g, '');
  const cleanName = name.replace(/^\/+|\/+$/g, '');
  if (!cleanBase) return cleanName;
  if (!cleanName) return cleanBase;
  return `${cleanBase}/${cleanName}`;
}

export function sanitizeBucketName(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9._-]/g, '');
}

export function sanitizeFolderName(input: string): string {
  return input
    .trim()
    .replace(/[/\\]+/g, '')
    .replace(/^\.+$/, '');
}

export function getContentTypeForFile(file: File): string {
  if (file.type) return file.type;
  const ext = getFileExtension(file.name);
  switch (ext) {
    case '.pdf':
      return 'application/pdf';
    case '.docx':
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    case '.xlsx':
      return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    default:
      return 'application/octet-stream';
  }
}
