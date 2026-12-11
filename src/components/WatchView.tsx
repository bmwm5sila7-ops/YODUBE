import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Check,
  Lightbulb,
  MessageSquare,
  Share2,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import {
  ChannelSummary,
  PublicUser,
  ReactionType,
  VideoComment,
  VideoItem,
} from '../../shared/types';
import { getVideoBlobUrl } from '../services/localVideoStore';
import { formatCompactNumber, formatRelativeTime, formatSubscribers, formatViews } from '../utils/formatters';
import { VideoCard } from './VideoCard';
import { YoudubePlayer } from './YoudubePlayer';

interface WatchViewProps {
  video: VideoItem;
  channel: ChannelSummary | null;
  comments: VideoComment[];
  relatedVideos: VideoItem[];
  currentUser: PublicUser | null;
  onWatch: (videoId: string) => void;
  onOpenChannel: (channelId: string) => void;
  onReact: (videoId: string, type: ReactionType) => Promise<void>;
  onToggleSubscribe: (channelId: string) => Promise<void>;
  onToggleWatchLater: (videoId: string) => Promise<void>;
  onAddComment: (videoId: string, text: string) => Promise<void>;
  onReplyComment: (commentId: string, text: string) => Promise<void>;
  onDeleteComment: (commentId: string) => Promise<void>;
  onRequireAuth: () => void;
  onNotify: (msg: string) => void;
}

export const WatchView: React.FC<WatchViewProps> = ({
  video,
  channel,
  comments,
  relatedVideos,
  currentUser,
  onWatch,
  onOpenChannel,
  onReact,
  onToggleSubscribe,
  onToggleWatchLater,
  onAddComment,
  onReplyComment,
  onDeleteComment,
  onRequireAuth,
  onNotify,
}) => {
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(null);
  const [theaterMode, setTheaterMode] = useState(false);
  const [descExpanded, setDescExpanded] = useState(false);
  const [commentInput, setCommentInput] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [replyTargetId, setReplyTargetId] = useState<string | null>(null);
  const [replyInput, setReplyInput] = useState('');

  useEffect(() => {
    let active = true;
    let createdObjectUrl: string | null = null;

    async function resolveSource() {
      if (video.sourceType === 'local-indexeddb' && video.localBlobKey) {
        const blobUrl = await getVideoBlobUrl(video.localBlobKey).catch(() => null);
        if (active) {
          createdObjectUrl = blobUrl;
          setResolvedUrl(blobUrl);
        } else if (blobUrl) {
          URL.revokeObjectURL(blobUrl);
        }
      } else if (video.videoUrl) {
        setResolvedUrl(video.videoUrl);
      } else {
        setResolvedUrl(null);
      }
    }

    void resolveSource();

    return () => {
      active = false;
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [video.id, video.sourceType, video.localBlobKey, video.videoUrl]);

  const userReaction = currentUser?.reactions[video.id] || null;
  const isSubscribed = Boolean(currentUser?.subscriptions.includes(video.channelId));
  const isWatchLater = Boolean(currentUser?.watchLater.includes(video.id));

  const handleActionWithAuth = (fn: () => Promise<void> | void) => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    void fn();
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/?watch=${encodeURIComponent(video.id)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      onNotify('Video havolasi nusxalandi');
    } catch {
      onNotify('Havolani nusxalash uchun brauzer ruxsati kerak');
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    const text = commentInput.trim();
    if (text.length < 2) return;
    setSubmittingComment(true);
    try {
      await onAddComment(video.id, text);
      setCommentInput('');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleReplySubmit = async (e: React.FormEvent, commentId: string) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    const text = replyInput.trim();
    if (text.length < 2) return;
    await onReplyComment(commentId, text);
    setReplyInput('');
    setReplyTargetId(null);
  };

  return (
    <div className="mx-auto max-w-[1440px]">
      {theaterMode && (
        <div className="mb-6">
          <YoudubePlayer
            video={video}
            resolvedVideoUrl={resolvedUrl}
            theaterMode={theaterMode}
            onToggleTheater={() => setTheaterMode((t) => !t)}
          />
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Main Column */}
        <div className="lg:col-span-8 min-w-0">
          {!theaterMode && (
            <YoudubePlayer
              video={video}
              resolvedVideoUrl={resolvedUrl}
              theaterMode={theaterMode}
              onToggleTheater={() => setTheaterMode((t) => !t)}
            />
          )}

          <h1 className="mt-4 text-xl sm:text-2xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 text-balance">
            {video.title}
          </h1>

          {/* Channel & Reactions Row */}
          <div className="mt-4 flex flex-col gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onOpenChannel(video.channelId)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                style={{ backgroundColor: video.channelAvatarColor }}
              >
                {video.channelName.slice(0, 2).toUpperCase()}
              </button>

              <div className="min-w-0">
                <button
                  type="button"
                  onClick={() => onOpenChannel(video.channelId)}
                  className="block truncate text-sm font-semibold text-zinc-950 dark:text-zinc-50 hover:text-[#F25C05]"
                >
                  {video.channelName}
                </button>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {formatSubscribers(channel?.subscribersCount ?? 1200)}
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleActionWithAuth(() => onToggleSubscribe(video.channelId))}
                className={`ml-2 whitespace-nowrap shrink-0 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                  isSubscribed
                    ? 'bg-zinc-200 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100 hover:bg-zinc-300 dark:hover:bg-zinc-700'
                    : 'bg-[#F25C05] text-white hover:bg-[#D94E04]'
                }`}
              >
                {isSubscribed ? 'Obuna bo‘lingan' : 'Obuna bo‘lish'}
              </button>
            </div>

            {/* Reactions & Save */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-0.5">
                <button
                  type="button"
                  onClick={() => handleActionWithAuth(() => onReact(video.id, 'like'))}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium tabular-nums transition-colors ${
                    userReaction === 'like'
                      ? 'bg-[#F25C05] text-white'
                      : 'text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  <ThumbsUp className="h-4 w-4" />
                  <span>{formatCompactNumber(video.likes)}</span>
                </button>
                <span className="h-4 w-px bg-zinc-200 dark:bg-zinc-800" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => handleActionWithAuth(() => onReact(video.id, 'dislike'))}
                  aria-label="Yoqmadi"
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium tabular-nums transition-colors ${
                    userReaction === 'dislike'
                      ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                      : 'text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  <ThumbsDown className="h-4 w-4" />
                  <span>{formatCompactNumber(video.dislikes)}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => handleActionWithAuth(() => onReact(video.id, 'helpful'))}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                  userReaction === 'helpful'
                    ? 'border-[#F25C05] bg-[#F25C05]/10 text-[#F25C05]'
                    : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                <Lightbulb className="h-4 w-4" />
                <span>Foydali · {formatCompactNumber(video.helpfulCount)}</span>
              </button>

              <button
                type="button"
                onClick={() => handleActionWithAuth(() => onToggleWatchLater(video.id))}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isWatchLater
                    ? 'border-[#F25C05] bg-[#F25C05]/10 text-[#F25C05]'
                    : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                {isWatchLater ? <Check className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                <span>{isWatchLater ? 'Saqlandi' : 'Keyinroq ko‘rish'}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleShare()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Share2 className="h-4 w-4" />
                <span>Ulashish</span>
              </button>
            </div>
          </div>

          {/* Description */}
          <div className="mt-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-4">
            <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 tabular-nums">
              {formatViews(video.views)} · {formatRelativeTime(video.createdAt)} · {video.category}
            </p>
            <p
              className={`mt-2 whitespace-pre-line text-sm leading-relaxed text-zinc-700 dark:text-zinc-300 ${
                descExpanded ? '' : 'line-clamp-3'
              }`}
            >
              {video.description}
            </p>
            {video.description.length > 140 && (
              <button
                type="button"
                onClick={() => setDescExpanded((v) => !v)}
                className="mt-2 text-xs font-semibold text-[#F25C05] hover:underline"
              >
                {descExpanded ? 'Kamroq ko‘rsatish' : 'Batafsil o‘qish'}
              </button>
            )}
          </div>

          {/* Comments Section */}
          <section className="mt-8" aria-label="Izohlar">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-zinc-600 dark:text-zinc-400" />
              <h2 className="text-lg font-bold text-zinc-950 dark:text-zinc-50 tabular-nums">
                Izohlar ({comments.length})
              </h2>
            </div>

            <form onSubmit={handleCommentSubmit} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
              <input
                type="text"
                maxLength={800}
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                placeholder={
                  currentUser
                    ? 'Fikringizni yozing...'
                    : 'Izoh qoldirish uchun hisobingizga kiring'
                }
                className="flex-1 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 py-2.5 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 focus:border-[#F25C05] focus:outline-none"
              />
              <button
                type="submit"
                disabled={submittingComment || commentInput.trim().length < 2}
                className="whitespace-nowrap shrink-0 rounded-xl bg-[#F25C05] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#D94E04] disabled:opacity-50 transition-colors"
              >
                Izoh qoldirish
              </button>
            </form>

            <div className="mt-6 space-y-5">
              {comments.length === 0 ? (
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  Hozircha izohlar yo‘q. Birinchi bo‘lib fikr bildiring.
                </p>
              ) : (
                comments.map((comment) => (
                  <div
                    key={comment.id}
                    className="border-b border-zinc-200/70 dark:border-zinc-800/70 pb-5 last:border-b-0"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-200 dark:bg-zinc-800 text-xs font-bold text-zinc-700 dark:text-zinc-200">
                          {comment.authorName.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400">
                            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                              {comment.authorName}
                            </span>{' '}
                            <span>{comment.authorHandle}</span> ·{' '}
                            <span>{formatRelativeTime(comment.createdAt)}</span>
                          </p>
                          <p className="mt-1 text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
                            {comment.text}
                          </p>

                          <div className="mt-2 flex items-center gap-4">
                            <button
                              type="button"
                              onClick={() =>
                                setReplyTargetId((cur) => (cur === comment.id ? null : comment.id))
                              }
                              className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:text-[#F25C05]"
                            >
                              Javob berish
                            </button>
                          </div>
                        </div>
                      </div>

                      {currentUser?.id === comment.authorId && (
                        <button
                          type="button"
                          onClick={() => void onDeleteComment(comment.id)}
                          aria-label="Izohni o‘chirish"
                          className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-red-500 transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    {/* Reply form */}
                    {replyTargetId === comment.id && (
                      <form
                        onSubmit={(e) => void handleReplySubmit(e, comment.id)}
                        className="mt-3 ml-12 flex gap-2"
                      >
                        <input
                          type="text"
                          maxLength={600}
                          value={replyInput}
                          onChange={(e) => setReplyInput(e.target.value)}
                          placeholder="Javob yozing..."
                          className="flex-1 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100 focus:border-[#F25C05] focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="rounded-lg bg-zinc-900 dark:bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-white dark:text-zinc-950"
                        >
                          Yuborish
                        </button>
                      </form>
                    )}

                    {/* Nested replies */}
                    {comment.replies.length > 0 && (
                      <div className="mt-3 ml-12 space-y-3 border-t border-zinc-200/60 dark:border-zinc-800/60 pt-3">
                        {comment.replies.map((rep) => (
                          <div key={rep.id} className="flex items-start gap-2.5">
                            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F25C05]/15 text-[11px] font-bold text-[#F25C05]">
                              {rep.authorName.slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                                  {rep.authorName}
                                </span>{' '}
                                · {formatRelativeTime(rep.createdAt)}
                              </p>
                              <p className="mt-0.5 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                                {rep.text}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        {/* Up Next Sidebar */}
        <aside className="lg:col-span-4">
          <h2 className="mb-4 text-base font-bold text-zinc-950 dark:text-zinc-50">
            Navbatdagi videolar
          </h2>
          <div className="space-y-4">
            {relatedVideos.map((rel) => (
              <VideoCard
                key={rel.id}
                video={rel}
                compact
                onWatch={onWatch}
                onOpenChannel={onOpenChannel}
              />
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
};
