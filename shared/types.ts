export type VideoCategory =
  | 'Texnologiya'
  | 'Dasturlash'
  | 'Pazandachilik'
  | 'Sayohat'
  | 'Musiqa'
  | 'Dizayn'
  | "Ta'lim"
  | 'Sport';

export const VIDEO_CATEGORIES: VideoCategory[] = [
  'Texnologiya',
  'Dasturlash',
  'Pazandachilik',
  'Sayohat',
  'Musiqa',
  'Dizayn',
  "Ta'lim",
  'Sport',
];

export type ReactionType = 'like' | 'dislike' | 'helpful';

export type VideoSourceType = 'demo-stream' | 'local-indexeddb' | 'remote-url';

export interface ChannelSummary {
  id: string;
  name: string;
  handle: string;
  bio: string;
  joinedAt: string;
  subscribersCount: number;
  avatarColor: string;
  verified: boolean;
}

export interface CommentReply {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  text: string;
  createdAt: string;
}

export interface VideoComment {
  id: string;
  videoId: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  text: string;
  createdAt: string;
  likes: number;
  replies: CommentReply[];
}

export interface VideoItem {
  id: string;
  title: string;
  description: string;
  category: VideoCategory;
  thumbnailUrl: string;
  sourceType: VideoSourceType;
  videoUrl?: string;
  localBlobKey?: string;
  durationSeconds: number;
  views: number;
  likes: number;
  dislikes: number;
  helpfulCount: number;
  channelId: string;
  channelName: string;
  channelHandle: string;
  channelAvatarColor: string;
  createdAt: string;
  tags: string[];
  accentPalette: [string, string];
}

export interface PublicUser {
  id: string;
  name: string;
  handle: string;
  email: string;
  bio: string;
  avatarColor: string;
  createdAt: string;
  subscriptions: string[];
  watchLater: string[];
  history: { videoId: string; watchedAt: string }[];
  reactions: Record<string, ReactionType>;
}

export interface AuthResponse {
  token: string;
  user: PublicUser;
}

export interface VideoUploadValidationInput {
  title: string;
  description: string;
  category: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  durationSeconds: number;
}
