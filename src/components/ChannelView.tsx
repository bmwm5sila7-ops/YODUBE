import React, { useState } from 'react';
import { Calendar, CheckCircle2, Film } from 'lucide-react';
import { ChannelSummary, PublicUser, VideoItem } from '../../shared/types';
import { formatSubscribers, formatViews } from '../utils/formatters';
import { VideoCard } from './VideoCard';

interface ChannelViewProps {
  channel: ChannelSummary;
  videos: VideoItem[];
  currentUser: PublicUser | null;
  onWatch: (videoId: string) => void;
  onOpenChannel: (channelId: string) => void;
  onToggleSubscribe: (channelId: string) => Promise<void>;
  onToggleWatchLater: (videoId: string) => Promise<void>;
  onRequireAuth: () => void;
}

export const ChannelView: React.FC<ChannelViewProps> = ({
  channel,
  videos,
  currentUser,
  onWatch,
  onOpenChannel,
  onToggleSubscribe,
  onToggleWatchLater,
  onRequireAuth,
}) => {
  const [tab, setTab] = useState<'videos' | 'about'>('videos');
  const isSubscribed = Boolean(currentUser?.subscriptions.includes(channel.id));
  const totalViews = videos.reduce((acc, v) => acc + v.views, 0);

  return (
    <div className="mx-auto max-w-[1440px]">
      {/* Channel Banner */}
      <div
        className="h-36 sm:h-48 w-full rounded-2xl border border-zinc-200 dark:border-zinc-800"
        style={{
          background: `linear-gradient(120deg, ${channel.avatarColor}, #18181B 75%)`,
        }}
      />

      {/* Channel Header */}
      <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div
            className="flex h-16 w-16 sm:h-20 sm:w-20 shrink-0 items-center justify-center rounded-full text-xl sm:text-2xl font-bold text-white border-2 border-white dark:border-zinc-950"
            style={{ backgroundColor: channel.avatarColor }}
          >
            {channel.name.slice(0, 2).toUpperCase()}
          </div>

          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-zinc-50">
                {channel.name}
              </h1>
              {channel.verified && (
                <CheckCircle2 className="h-5 w-5 text-[#F25C05]" aria-label="Tasdiqlangan kanal" />
              )}
            </div>
            <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400 tabular-nums">
              {channel.handle} · {formatSubscribers(channel.subscribersCount)} · {videos.length} ta video
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            if (!currentUser) {
              onRequireAuth();
              return;
            }
            void onToggleSubscribe(channel.id);
          }}
          className={`whitespace-nowrap shrink-0 rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors ${
            isSubscribed
              ? 'bg-zinc-200 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'
              : 'bg-[#F25C05] text-white hover:bg-[#D94E04]'
          }`}
        >
          {isSubscribed ? 'Obuna bo‘lingan' : 'Obuna bo‘lish'}
        </button>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex items-center gap-6 border-b border-zinc-200 dark:border-zinc-800">
        <button
          type="button"
          onClick={() => setTab('videos')}
          className={`pb-3 text-sm font-semibold border-b-2 transition-colors ${
            tab === 'videos'
              ? 'border-[#F25C05] text-zinc-950 dark:text-zinc-50'
              : 'border-transparent text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
          }`}
        >
          Videolar ({videos.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('about')}
          className={`pb-3 text-sm font-semibold border-b-2 transition-colors ${
            tab === 'about'
              ? 'border-[#F25C05] text-zinc-950 dark:text-zinc-50'
              : 'border-transparent text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
          }`}
        >
          Kanal haqida
        </button>
      </div>

      {tab === 'videos' ? (
        videos.length === 0 ? (
          <div className="py-16 text-center text-zinc-500 dark:text-zinc-400">
            <Film className="mx-auto h-10 w-10 mb-2 opacity-60" />
            <p className="text-sm">Ushbu kanalda hali videolar yuklanmagan.</p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {videos.map((v) => (
              <VideoCard
                key={v.id}
                video={v}
                isWatchLater={Boolean(currentUser?.watchLater.includes(v.id))}
                onWatch={onWatch}
                onOpenChannel={onOpenChannel}
                onToggleWatchLater={onToggleWatchLater}
              />
            ))}
          </div>
        )
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="md:col-span-2 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6">
            <h2 className="text-base font-bold text-zinc-950 dark:text-zinc-50">Tavsif</h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
              {channel.bio}
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-3">
            <h2 className="text-base font-bold text-zinc-950 dark:text-zinc-50">Statistika</h2>
            <p className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400 tabular-nums">
              <Calendar className="h-4 w-4" />
              <span>Qo‘shilgan sana: {channel.joinedAt}</span>
            </p>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 tabular-nums">
              Jami ko‘rishlar: {formatViews(totalViews)}
            </p>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 tabular-nums">
              {formatSubscribers(channel.subscribersCount)}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
