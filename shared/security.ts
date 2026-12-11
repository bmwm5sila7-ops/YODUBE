import { VIDEO_CATEGORIES, VideoCategory, VideoUploadValidationInput } from './types';

export const MAX_VIDEO_SIZE_BYTES = 100 * 1024 * 1024; // 100 MB demo limit
export const MAX_THUMBNAIL_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_VIDEO_MIMES = [
  'video/mp4',
  'video/webm',
  'video/ogg',
  'video/quicktime',
] as const;

export const ALLOWED_VIDEO_EXTENSIONS = ['.mp4', '.webm', '.ogv', '.ogg', '.mov'] as const;

export const ALLOWED_IMAGE_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

/**
 * Sanitizes user-supplied plain text to neutralize HTML/script injection attempts
 * and strip unsafe control characters.
 */
export function sanitizeText(input: unknown, maxLength = 500): string {
  if (typeof input !== 'string') {
    return '';
  }
  const cleaned = input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .replace(/javascript:/gi, '')
    .replace(/vbscript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .trim();

  return cleaned.slice(0, maxLength);
}

/**
 * Validates that a media URL uses only safe schemes and never allows javascript:,
 * vbscript:, or unsafe SVG/HTML data URLs.
 */
export function isSafeMediaUrl(url: unknown): boolean {
  if (typeof url !== 'string' || !url.trim()) {
    return false;
  }
  const trimmed = url.trim();

  if (trimmed.startsWith('/src/assets/images/') || trimmed.startsWith('/assets/')) {
    return !trimmed.includes('..');
  }

  if (trimmed.startsWith('blob:')) {
    return true;
  }

  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed.length <= 7_000_000;
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isValidCategory(value: unknown): value is VideoCategory {
  return typeof value === 'string' && (VIDEO_CATEGORIES as string[]).includes(value);
}

export function validateEmailFormat(email: unknown): { valid: boolean; error?: string } {
  if (typeof email !== 'string') {
    return { valid: false, error: 'Elektron pochta matn ko‘rinishida bo‘lishi kerak.' };
  }
  const trimmed = email.trim().toLowerCase();
  if (trimmed.length < 5 || trimmed.length > 120) {
    return { valid: false, error: 'Elektron pochta uzunligi noto‘g‘ri.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) {
    return { valid: false, error: 'Elektron pochta manzili noto‘g‘ri formatda.' };
  }
  return { valid: true };
}

export function validatePasswordStrength(password: unknown): { valid: boolean; error?: string } {
  if (typeof password !== 'string') {
    return { valid: false, error: 'Parol kiritilishi shart.' };
  }
  if (password.length < 8 || password.length > 128) {
    return { valid: false, error: 'Parol kamida 8 ta belgidan iborat bo‘lishi kerak.' };
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return {
      valid: false,
      error: 'Parolda kamida bitta harf va bitta raqam qatnashishi lozim.',
    };
  }
  return { valid: true };
}

export function validateVideoUploadMeta(
  input: VideoUploadValidationInput
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  const title = sanitizeText(input.title, 120);
  if (title.length < 3) {
    errors.push('Video sarlavhasi kamida 3 ta belgidan iborat bo‘lishi kerak.');
  }

  if (!isValidCategory(input.category)) {
    errors.push('Yaroqli video kategoriyasini tanlang.');
  }

  const lowerName = (input.fileName || '').toLowerCase().trim();
  const hasAllowedExt = ALLOWED_VIDEO_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  if (!hasAllowedExt) {
    errors.push('Ruxsat etilgan formatlar: MP4, WebM, OGG yoki MOV.');
  }

  const mime = (input.mimeType || '').toLowerCase().trim();
  if (!(ALLOWED_VIDEO_MIMES as readonly string[]).includes(mime)) {
    errors.push('Fayl MIME turi qo‘llab-quvvatlanmaydi (faqat video/mp4, webm, ogg, quicktime).');
  }

  if (
    typeof input.sizeBytes !== 'number' ||
    !Number.isFinite(input.sizeBytes) ||
    input.sizeBytes <= 0 ||
    input.sizeBytes > MAX_VIDEO_SIZE_BYTES
  ) {
    errors.push('Video hajmi 100 MB dan oshmasligi kerak (demo rejim chegarasi).');
  }

  return { valid: errors.length === 0, errors };
}

export function validateThumbnailMeta(mimeType: string, sizeBytes: number): { valid: boolean; error?: string } {
  if (!(ALLOWED_IMAGE_MIMES as readonly string[]).includes(mimeType.toLowerCase())) {
    return { valid: false, error: 'Thumbnail faqat JPG, PNG yoki WebP formatida bo‘lishi kerak.' };
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_THUMBNAIL_SIZE_BYTES) {
    return { valid: false, error: 'Thumbnail hajmi 5 MB dan oshmasligi kerak.' };
  }
  return { valid: true };
}
