import React, { useState } from 'react';
import { Clock, Check, Film } from 'lucide-react';
import { VideoItem } from '../../shared/types';
import { formatDuration, formatRelativeTime, formatViews } from '../utils/formatters';

interface VideoCardProps {
  video: VideoItem;
  isWatchLater?: boolean;
  rankIndex?: number;
  compact?: boolean;
  onWatch: (videoId: string) => void;
  onOpenChannel: (channelId: string) => void;
  onToggleWatchLater?: (videoId: string) => void;
}

export const VideoCard: React.FC<VideoCardProps> = ({
  video,
  isWatchLater = false,
  rankIndex,
  compact = false,
  onWatch,
  onOpenChannel,
  onToggleWatchLater,
}) => {
  const [imgError, setImgError] = useState(false);

  if (compact) {
    return (
      <article className="group flex gap-3 items-start">
        <button
          type="button"
          onClick={() => onWatch(video.id)}
          className="relative w-40 aspect-video shrink-0 overflow-hidden rounded-xl bg-zinc-200 dark:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F25C05]"
          aria-label={video.title}
        >
          {!imgError ? (
            <img
              src={video.thumbnailUrl}
              alt={video.title}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
            />
          ) : (
            <div
              className="flex h-full w-full items-center justify-center p-2 text-white"
              style={{
                background: `linear-gradient(135deg, ${video.accentPalette[0]}, ${video.accentPalette[1]})`,
              }}
            >
              <Film className="h-6 w-6 opacity-80" />
            </div>
          )}
          <span className="font-mono-tabular absolute bottom-1.5 right-1.5 rounded bg-zinc-950/85 px-1.5 py-0.5 text-[11px] font-medium text-white">
            {formatDuration(video.durationSeconds)}
          </span>
        </button>

        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => onWatch(video.id)}
            className="text-left text-sm font-semibold leading-snug text-zinc-900 dark:text-zinc-100 line-clamp-2 hover:text-[#F25C05] dark:hover:text-[#F25C05] transition-colors"
          >
            {video.title}
          </button>
          <button
            type="button"
            onClick={() => onOpenChannel(video.channelId)}
            className="mt-1 block truncate text-xs text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100"
          >
            {video.channelName}
          </button>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
            {formatViews(video.views)} · {formatRelativeTime(video.createdAt)}
          </p>
        </div>
      </article>
    );
  }

  return (
    <article className="group flex flex-col">
      <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-zinc-200/80 dark:border-zinc-800/90 bg-zinc-200 dark:bg-zinc-900">
        <button
          type="button"
          onClick={() => onWatch(video.id)}
          className="block h-full w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F25C05]"
          aria-label={`${video.title} videosini ko‘rish`}
        >
          {!imgError ? (
            <img
              src={video.thumbnailUrl}
              alt={video.title}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
            />
          ) : (
            <div
              className="flex h-full w-full flex-col items-center justify-center p-4 text-center text-white"
              style={{
                background: `linear-gradient(135deg, ${video.accentPalette[0]}, ${video.accentPalette[1]})`,
              }}
            >
              <Film className="mb-2 h-8 w-8 opacity-85" />
              <span className="line-clamp-2 text-xs font-medium opacity-90">{video.title}</span>
            </div>
          )}
        </button>

        {typeof rankIndex === 'number' && (
          <span className="font-mono-tabular pointer-events-none absolute top-2.5 left-2.5 rounded-md bg-zinc-950/85 px-2 py-0.5 text-xs font-semibold text-white">
            #{String(rankIndex + 1).padStart(2, '0')}
          </span>
        )}

        <span className="font-mono-tabular pointer-events-none absolute bottom-2.5 right-2.5 rounded-md bg-zinc-950/85 px-1.5 py-0.5 text-xs font-medium text-white">
          {formatDuration(video.durationSeconds)}
        </span>

        {onToggleWatchLater && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleWatchLater(video.id);
            }}
            title={isWatchLater ? 'Keyinroq ko‘rishdan olib tashlash' : 'Keyinroq ko‘rishga saqlash'}
            aria-label={isWatchLater ? 'Keyinroq ko‘rishdan olib tashlash' : 'Keyinroq ko‘rishga saqlash'}
            className={`absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-lg backdrop-blur-sm transition-opacity duration-150 ${
              isWatchLater
                ? 'bg-[#F25C05] text-white opacity-100'
                : 'bg-zinc-950/75 text-white opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-zinc-950'
            }`}
          >
            {isWatchLater ? <Check className="h-4 w-4" /> : <Clock className="h-4 w-4" />}
          </button>
        )}
      </div>

      <div className="mt-3 flex items-start gap-3">
        <button
          type="button"
          onClick={() => onOpenChannel(video.channelId)}
          className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white transition-transform duration-150 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F25C05]"
          style={{ backgroundColor: video.channelAvatarColor }}
          aria-label={`${video.channelName} kanaliga o‘tish`}
        >
          {video.channelName.slice(0, 2).toUpperCase()}
        </button>

        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => onWatch(video.id)}
            className="text-left text-[15px] font-semibold leading-snug text-zinc-950 dark:text-zinc-50 line-clamp-2 hover:text-[#F25C05] dark:hover:text-[#F25C05] transition-colors"
          >
            {video.title}
          </button>

          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[13px] text-zinc-600 dark:text-zinc-400">
            <button
              type="button"
              onClick={() => onOpenChannel(video.channelId)}
              className="truncate font-medium hover:text-zinc-950 dark:hover:text-zinc-100 transition-colors"
            >
              {video.channelName}
            </button>
          </div>

          <p className="mt-0.5 text-[12.5px] text-zinc-500 dark:text-zinc-400 tabular-nums">
            <span>{formatViews(video.views)}</span>
            <span aria-hidden="true"> · </span>
            <span>{formatRelativeTime(video.createdAt)}</span>
            <span aria-hidden="true"> · </span>
            <span>{video.category}</span>
          </p>
        </div>
      </div>
    </article>
  );
};
