import {
  AuthResponse,
  ChannelSummary,
  PublicUser,
  ReactionType,
  VideoComment,
  VideoItem,
} from '../../shared/types';

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Server xatoligi (${res.status})`);
  }
  return data;
}

export const api = {
  register(name: string, email: string, password: string): Promise<AuthResponse> {
    return request<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
  },

  login(email: string, password: string): Promise<AuthResponse> {
    return request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  me(): Promise<{ user: PublicUser }> {
    return request<{ user: PublicUser }>('/api/auth/me');
  },

  getVideos(params?: { q?: string; category?: string; sort?: string }): Promise<{ videos: VideoItem[] }> {
    const sp = new URLSearchParams();
    if (params?.q) sp.set('q', params.q);
    if (params?.category) sp.set('category', params.category);
    if (params?.sort) sp.set('sort', params.sort);
    const qs = sp.toString();
    return request<{ videos: VideoItem[] }>(`/api/videos${qs ? `?${qs}` : ''}`);
  },

  getVideoById(
    id: string
  ): Promise<{ video: VideoItem; channel: ChannelSummary | null; comments: VideoComment[] }> {
    return request(`/api/videos/${encodeURIComponent(id)}`);
  },

  createVideo(payload: {
    title: string;
    description: string;
    category: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    durationSeconds: number;
    localBlobKey: string;
    thumbnailUrl: string;
  }): Promise<{ video: VideoItem }> {
    return request('/api/videos', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteVideo(id: string): Promise<{ deletedId: string }> {
    return request(`/api/videos/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  recordView(id: string): Promise<{ views: number }> {
    return request(`/api/videos/${encodeURIComponent(id)}/view`, {
      method: 'POST',
    });
  },

  reactToVideo(
    id: string,
    type: ReactionType
  ): Promise<{
    likes: number;
    dislikes: number;
    helpfulCount: number;
    userReaction: ReactionType | null;
    reactions: Record<string, ReactionType>;
  }> {
    return request(`/api/videos/${encodeURIComponent(id)}/react`, {
      method: 'POST',
      body: JSON.stringify({ type }),
    });
  },

  addComment(videoId: string, text: string): Promise<{ comment: VideoComment }> {
    return request(`/api/videos/${encodeURIComponent(videoId)}/comments`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    });
  },

  replyToComment(
    commentId: string,
    text: string
  ): Promise<{ reply: VideoComment['replies'][number]; comment: VideoComment }> {
    return request(`/api/comments/${encodeURIComponent(commentId)}/replies`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    });
  },

  deleteComment(commentId: string): Promise<{ deletedId: string }> {
    return request(`/api/comments/${encodeURIComponent(commentId)}`, {
      method: 'DELETE',
    });
  },

  getChannels(): Promise<{ channels: ChannelSummary[] }> {
    return request('/api/channels');
  },

  getChannel(id: string): Promise<{ channel: ChannelSummary; videos: VideoItem[] }> {
    return request(`/api/channels/${encodeURIComponent(id)}`);
  },

  toggleSubscribe(channelId: string): Promise<{
    subscribed: boolean;
    subscribersCount: number;
    subscriptions: string[];
  }> {
    return request(`/api/user/subscriptions/${encodeURIComponent(channelId)}`, {
      method: 'POST',
    });
  },

  toggleWatchLater(videoId: string): Promise<{ saved: boolean; watchLater: string[] }> {
    return request(`/api/user/watch-later/${encodeURIComponent(videoId)}`, {
      method: 'POST',
    });
  },

  clearHistory(): Promise<{ history: [] }> {
    return request('/api/user/history', {
      method: 'DELETE',
    });
  },
};
