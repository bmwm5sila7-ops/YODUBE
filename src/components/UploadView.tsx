import React, { useRef, useState } from 'react';
import { CheckCircle2, Film, ImagePlus, ShieldCheck, UploadCloud } from 'lucide-react';
import {
  ALLOWED_IMAGE_MIMES,
  ALLOWED_VIDEO_EXTENSIONS,
  MAX_THUMBNAIL_SIZE_BYTES,
  MAX_VIDEO_SIZE_BYTES,
  sanitizeText,
  validateThumbnailMeta,
  validateVideoUploadMeta,
} from '../../shared/security';
import { PublicUser, VIDEO_CATEGORIES, VideoCategory, VideoItem } from '../../shared/types';
import { api } from '../services/api';
import { inspectLocalVideoFile, saveVideoBlob } from '../services/localVideoStore';
import { formatDuration, formatFileSize } from '../utils/formatters';

interface UploadViewProps {
  currentUser: PublicUser | null;
  onRequireAuth: () => void;
  onUploaded: (video: VideoItem) => void;
}

export const UploadView: React.FC<UploadViewProps> = ({
  currentUser,
  onRequireAuth,
  onUploaded,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const thumbInputRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [durationSeconds, setDurationSeconds] = useState<number>(30);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<VideoCategory>('Texnologiya');
  const [thumbnailDataUrl, setThumbnailDataUrl] = useState<string>('');
  const [errors, setErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const handleVideoFile = async (file: File) => {
    setErrors([]);
    const check = validateVideoUploadMeta({
      title: title || file.name.replace(/\.[^.]+$/, ''),
      description,
      category,
      fileName: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
      durationSeconds: 30,
    });

    if (!check.valid) {
      setErrors(check.errors);
      return;
    }

    setSelectedFile(file);
    if (!title.trim()) {
      setTitle(sanitizeText(file.name.replace(/\.[^.]+$/, ''), 120));
    }

    const meta = await inspectLocalVideoFile(file);
    setDurationSeconds(meta.durationSeconds);
    if (meta.thumbnailDataUrl && !thumbnailDataUrl) {
      setThumbnailDataUrl(meta.thumbnailDataUrl);
    }
  };

  const handleThumbnailSelect = (file: File) => {
    const check = validateThumbnailMeta(file.type, file.size);
    if (!check.valid) {
      setErrors([check.error || 'Yaroqsiz rasm fayli']);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setThumbnailDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (!selectedFile) {
      setErrors(['Avval video fayl tanlang.']);
      return;
    }

    const validation = validateVideoUploadMeta({
      title,
      description,
      category,
      fileName: selectedFile.name,
      mimeType: selectedFile.type,
      sizeBytes: selectedFile.size,
      durationSeconds,
    });

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setSubmitting(true);
    setErrors([]);
    try {
      const localBlobKey = `youdube-vid-${crypto.randomUUID()}`;
      await saveVideoBlob(localBlobKey, selectedFile);

      const { video } = await api.createVideo({
        title: sanitizeText(title, 120),
        description: sanitizeText(description, 2000),
        category,
        fileName: selectedFile.name,
        mimeType: selectedFile.type,
        sizeBytes: selectedFile.size,
        durationSeconds,
        localBlobKey,
        thumbnailUrl: thumbnailDataUrl,
      });

      onUploaded(video);
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'Videoni yuklashda xatolik yuz berdi']);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between border-b border-zinc-200 dark:border-zinc-800 pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
            Video yuklash
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Demo rejimida video fayl brauzerning IndexedDB xotirasida saqlanadi (localStorage ishlatilmaydi).
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
          <ShieldCheck className="h-4 w-4" />
          <span>Format va hajm himoyasi faol</span>
        </div>
      </div>

      {!currentUser && (
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
          <div>
            <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              Video yuklash uchun hisobga kirish talab etiladi
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Har bir yuklangan video muallif hisobiga biriktiriladi va serverda huquqlar tekshiriladi.
            </p>
          </div>
          <button
            type="button"
            onClick={onRequireAuth}
            className="whitespace-nowrap shrink-0 rounded-lg bg-[#F25C05] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D94E04]"
          >
            Hisobga kirish
          </button>
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-6">
        {/* Dropzone */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const file = e.dataTransfer.files?.[0];
            if (file) void handleVideoFile(file);
          }}
          className="rounded-2xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900/60 p-8 text-center transition-colors hover:border-[#F25C05]"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept={ALLOWED_VIDEO_EXTENSIONS.join(',')}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleVideoFile(file);
            }}
            className="hidden"
          />

          {selectedFile ? (
            <div className="flex flex-col items-center">
              <CheckCircle2 className="h-10 w-10 text-emerald-600 dark:text-emerald-400" />
              <p className="mt-3 text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                {selectedFile.name}
              </p>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                {formatFileSize(selectedFile.size)} · {formatDuration(durationSeconds)} · {selectedFile.type}
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-4 rounded-lg border border-zinc-200 dark:border-zinc-700 px-3.5 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                Boshqa video tanlash
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center">
              <UploadCloud className="h-11 w-11 text-[#F25C05]" />
              <p className="mt-3 text-base font-semibold text-zinc-950 dark:text-zinc-50">
                Video faylni shu yerga tashlang yoki tanlang
              </p>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                MP4, WebM, OGG, MOV · Maksimal hajm: {formatFileSize(MAX_VIDEO_SIZE_BYTES)}
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-4 rounded-xl bg-[#F25C05] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#D94E04]"
              >
                Fayl tanlash
              </button>
            </div>
          )}
        </div>

        {/* Validation Errors */}
        {errors.length > 0 && (
          <div className="rounded-xl border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-700 dark:text-red-300">
            <ul className="list-disc pl-5 space-y-1">
              {errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Metadata & Thumbnail Grid */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
          <div className="md:col-span-7 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Video sarlavhasi (majburiy)
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Masalan: Toshkent bo‘ylab tungi sayohat 4K"
                className="mt-1.5 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 py-2.5 text-sm text-zinc-950 dark:text-zinc-50 focus:border-[#F25C05] focus:outline-none"
              />
              <p className="mt-1 text-right text-[11px] text-zinc-400 tabular-nums">
                {title.length} / 120
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Kategoriya
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as VideoCategory)}
                className="mt-1.5 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 py-2.5 text-sm text-zinc-950 dark:text-zinc-50 focus:border-[#F25C05] focus:outline-none"
              >
                {VIDEO_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Video tavsifi
              </label>
              <textarea
                rows={4}
                maxLength={2000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tomoshabinlar uchun qisqacha ma'lumot va bo‘limlar..."
                className="mt-1.5 w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 py-2.5 text-sm text-zinc-950 dark:text-zinc-50 focus:border-[#F25C05] focus:outline-none"
              />
            </div>
          </div>

          <div className="md:col-span-5">
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Muqova (Thumbnail)
            </label>
            <div className="mt-1.5 overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 aspect-video flex items-center justify-center relative">
              {thumbnailDataUrl ? (
                <img
                  src={thumbnailDataUrl}
                  alt="Video muqovasi"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center text-zinc-400 p-4 text-center">
                  <Film className="h-8 w-8 mb-2" />
                  <span className="text-xs">Video tanlansa kadr avtomatik olinadi</span>
                </div>
              )}
            </div>

            <input
              ref={thumbInputRef}
              type="file"
              accept={ALLOWED_IMAGE_MIMES.join(',')}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleThumbnailSelect(file);
              }}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => thumbInputRef.current?.click()}
              className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 py-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <ImagePlus className="h-4 w-4" />
              <span>Boshqa rasm yuklash (maks. {formatFileSize(MAX_THUMBNAIL_SIZE_BYTES)})</span>
            </button>
          </div>
        </div>

        <div className="flex justify-end border-t border-zinc-200 dark:border-zinc-800 pt-5">
          <button
            type="submit"
            disabled={submitting || !selectedFile}
            className="rounded-xl bg-[#F25C05] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#D94E04] disabled:opacity-50 transition-colors"
          >
            {submitting ? 'Yuklanmoqda...' : 'Videoni nashr etish'}
          </button>
        </div>
      </form>
    </div>
  );
};
