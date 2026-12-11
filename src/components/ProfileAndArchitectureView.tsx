import React, { useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Clock,
  Copy,
  Database,
  History,
  LogOut,
  Server,
  ThumbsUp,
  Trash2,
  Upload,
} from 'lucide-react';
import { PublicUser, VideoItem } from '../../shared/types';
import {
  FIREBASE_SETUP_SNIPPET,
  FIRESTORE_RULES_SNIPPET,
  SUPABASE_SETUP_SNIPPET,
  YOUDUBE_ARCHITECTURE_MATRIX,
} from '../services/adapters/backendBlueprint';
import { VideoCard } from './VideoCard';

export type ProfileTab = 'history' | 'watchLater' | 'liked' | 'uploads' | 'architecture';

interface ProfileAndArchitectureViewProps {
  initialTab?: ProfileTab;
  currentUser: PublicUser | null;
  allVideos: VideoItem[];
  onWatch: (videoId: string) => void;
  onOpenChannel: (channelId: string) => void;
  onToggleWatchLater: (videoId: string) => Promise<void>;
  onClearHistory: () => Promise<void>;
  onDeleteVideo: (videoId: string) => Promise<void>;
  onNavigateUpload: () => void;
  onRequireAuth: () => void;
  onLogout: () => void;
  onNotify: (msg: string) => void;
}

export const ProfileAndArchitectureView: React.FC<ProfileAndArchitectureViewProps> = ({
  initialTab = 'history',
  currentUser,
  allVideos,
  onWatch,
  onOpenChannel,
  onToggleWatchLater,
  onClearHistory,
  onDeleteVideo,
  onNavigateUpload,
  onRequireAuth,
  onLogout,
  onNotify,
}) => {
  const [tab, setTab] = useState<ProfileTab>(initialTab);
  const [providerDoc, setProviderDoc] = useState<'firebase' | 'supabase'>('firebase');

  const videoMap = new Map(allVideos.map((v) => [v.id, v]));

  const historyVideos = (currentUser?.history || [])
    .map((h) => videoMap.get(h.videoId))
    .filter((v): v is VideoItem => Boolean(v));

  const watchLaterVideos = (currentUser?.watchLater || [])
    .map((id) => videoMap.get(id))
    .filter((v): v is VideoItem => Boolean(v));

  const likedVideos = Object.entries(currentUser?.reactions || {})
    .filter(([, type]) => type === 'like')
    .map(([id]) => videoMap.get(id))
    .filter((v): v is VideoItem => Boolean(v));

  const myUploadedVideos = currentUser
    ? allVideos.filter((v) => v.channelId === currentUser.id)
    : [];

  const copySnippet = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify('Kod namunasi nusxalandi');
    } catch {
      onNotify('Nusxalash imkonsiz');
    }
  };

  return (
    <div className="mx-auto max-w-[1440px]">
      {/* Profile Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 sm:flex-row sm:items-center sm:justify-between">
        {currentUser ? (
          <>
            <div className="flex items-center gap-4">
              <div
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full text-xl font-bold text-white"
                style={{ backgroundColor: currentUser.avatarColor }}
              >
                {currentUser.name.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-zinc-50">
                  {currentUser.name}
                </h1>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  {currentUser.handle} · {currentUser.email}
                </p>
                <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">{currentUser.bio}</p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onNavigateUpload}
                className="inline-flex items-center gap-2 rounded-xl bg-[#F25C05] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D94E04]"
              >
                <Upload className="h-4 w-4" />
                <span>Video yuklash</span>
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 dark:border-zinc-700 px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <LogOut className="h-4 w-4" />
                <span>Chiqish</span>
              </button>
            </div>
          </>
        ) : (
          <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-xl font-bold text-zinc-950 dark:text-zinc-50">
                Shaxsiy kabinet va Arxitektura
              </h1>
              <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                Ko‘rish tarixi, Keyinroq ko‘rish ro‘yxati va yuklangan videolarni saqlash uchun hisobingizga kiring.
              </p>
            </div>
            <button
              type="button"
              onClick={onRequireAuth}
              className="whitespace-nowrap shrink-0 rounded-xl bg-[#F25C05] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#D94E04]"
            >
              Kirish / Ro‘yxatdan o‘tish
            </button>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="mt-6 flex items-center gap-2 overflow-x-auto no-scrollbar border-b border-zinc-200 dark:border-zinc-800 pb-px">
        {[
          { id: 'history' as ProfileTab, label: 'Ko‘rish tarixi', icon: History },
          { id: 'watchLater' as ProfileTab, label: 'Keyinroq ko‘rish', icon: Bookmark },
          { id: 'liked' as ProfileTab, label: 'Yoqtirilganlar', icon: ThumbsUp },
          { id: 'uploads' as ProfileTab, label: 'Mening videolarim', icon: Upload },
          { id: 'architecture' as ProfileTab, label: 'Backend va Sozlash', icon: Server },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 whitespace-nowrap shrink-0 border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${
                active
                  ? 'border-[#F25C05] text-[#F25C05]'
                  : 'border-transparent text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {tab === 'history' && (
          <div>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-zinc-950 dark:text-zinc-50">
                Ko‘rish tarixi
              </h2>
              {currentUser && historyVideos.length > 0 && (
                <button
                  type="button"
                  onClick={() => void onClearHistory()}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Tarixni tozalash</span>
                </button>
              )}
            </div>
            {historyVideos.length === 0 ? (
              <p className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 text-center text-sm text-zinc-500">
                {currentUser
                  ? 'Ko‘rish tarixi bo‘sh. Biror video tomosha qiling.'
                  : 'Ko‘rish tarixini saqlash uchun hisobingizga kiring.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {historyVideos.map((v) => (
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
            )}
          </div>
        )}

        {tab === 'watchLater' && (
          <div>
            <h2 className="mb-4 text-lg font-bold text-zinc-950 dark:text-zinc-50">
              Keyinroq ko‘rish ro‘yxati
            </h2>
            {watchLaterVideos.length === 0 ? (
              <p className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 text-center text-sm text-zinc-500">
                Saqlangan videolar hozircha yo‘q. Video kartalaridagi soat belgisini bosing.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {watchLaterVideos.map((v) => (
                  <VideoCard
                    key={v.id}
                    video={v}
                    isWatchLater
                    onWatch={onWatch}
                    onOpenChannel={onOpenChannel}
                    onToggleWatchLater={onToggleWatchLater}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'liked' && (
          <div>
            <h2 className="mb-4 text-lg font-bold text-zinc-950 dark:text-zinc-50">
              Yoqtirilgan videolar
            </h2>
            {likedVideos.length === 0 ? (
              <p className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 text-center text-sm text-zinc-500">
                Siz hali birorta videoga layk bosmadingiz.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {likedVideos.map((v) => (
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
            )}
          </div>
        )}

        {tab === 'uploads' && (
          <div>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-zinc-950 dark:text-zinc-50">
                Yuklangan videolarim
              </h2>
              <button
                type="button"
                onClick={onNavigateUpload}
                className="rounded-lg bg-[#F25C05] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D94E04]"
              >
                Yangi video yuklash
              </button>
            </div>
            {myUploadedVideos.length === 0 ? (
              <p className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 text-center text-sm text-zinc-500">
                Siz hali video yuklamagansiz. Demo rejimida mahalliy MP4/WebM fayllarni sinab ko‘rishingiz mumkin.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {myUploadedVideos.map((v) => (
                  <div key={v.id} className="space-y-2">
                    <VideoCard
                      video={v}
                      isWatchLater={Boolean(currentUser?.watchLater.includes(v.id))}
                      onWatch={onWatch}
                      onOpenChannel={onOpenChannel}
                      onToggleWatchLater={onToggleWatchLater}
                    />
                    <button
                      type="button"
                      onClick={() => void onDeleteVideo(v.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Videoni o‘chirish</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'architecture' && (
          <div className="space-y-8">
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6">
              <div className="flex items-center gap-2">
                <Database className="h-5 w-5 text-[#F25C05]" />
                <h2 className="text-lg font-bold text-zinc-950 dark:text-zinc-50">
                  Demo rejim va Production Backend holati
                </h2>
              </div>
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                Ushbu jadvalda hozirgi demo rejimda to‘liq ishlayotgan imkoniyatlar hamda haqiqiy ommaviy foydalanuvchilar uchun zarur bulutli xizmatlar aniq ajratib ko‘rsatilgan.
              </p>

              <div className="mt-5 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500">
                      <th className="py-2.5 pr-4 font-semibold">Imkoniyat</th>
                      <th className="py-2.5 pr-4 font-semibold">Demo rejim (Hozir ishlaydi)</th>
                      <th className="py-2.5 pr-4 font-semibold">Production uchun talab</th>
                      <th className="py-2.5 font-semibold">Holat</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
                    {YOUDUBE_ARCHITECTURE_MATRIX.map((row) => (
                      <tr key={row.feature}>
                        <td className="py-3 pr-4 font-medium text-zinc-950 dark:text-zinc-50">
                          {row.feature}
                        </td>
                        <td className="py-3 pr-4 text-zinc-600 dark:text-zinc-300">
                          {row.demoMode}
                        </td>
                        <td className="py-3 pr-4 text-zinc-600 dark:text-zinc-300">
                          {row.productionRequirement}
                        </td>
                        <td className="py-3 whitespace-nowrap">
                          {row.readyInDemo ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="h-4 w-4" />
                              Demo ishlaydi
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                              <Clock className="h-4 w-4" />
                              Bulutli DB kerak
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Firebase / Supabase Ready Snippets */}
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-base font-bold text-zinc-950 dark:text-zinc-50">
                    Firebase / Supabase ulash uchun tayyor adapter kodi
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Xavfsizlik: Maxfiy server kalitlari frontendga joylashtirilmaydi.
                  </p>
                </div>

                <div className="inline-flex rounded-lg bg-zinc-100 dark:bg-zinc-800 p-1">
                  <button
                    type="button"
                    onClick={() => setProviderDoc('firebase')}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                      providerDoc === 'firebase'
                        ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 shadow-sm'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    Firebase + Storage
                  </button>
                  <button
                    type="button"
                    onClick={() => setProviderDoc('supabase')}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                      providerDoc === 'supabase'
                        ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 shadow-sm'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    Supabase Storage
                  </button>
                </div>
              </div>

              <div className="relative mt-4">
                <button
                  type="button"
                  onClick={() =>
                    void copySnippet(
                      providerDoc === 'firebase'
                        ? `${FIREBASE_SETUP_SNIPPET}\n\n${FIRESTORE_RULES_SNIPPET}`
                        : SUPABASE_SETUP_SNIPPET
                    )
                  }
                  className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-lg bg-zinc-800 px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Nusxalash</span>
                </button>
                <pre className="overflow-x-auto rounded-xl bg-zinc-950 p-4 text-xs leading-relaxed text-zinc-200 font-mono-tabular">
                  {providerDoc === 'firebase'
                    ? `${FIREBASE_SETUP_SNIPPET}\n\n// firestore.rules\n${FIRESTORE_RULES_SNIPPET}`
                    : SUPABASE_SETUP_SNIPPET}
                </pre>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
