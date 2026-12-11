import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Flame,
  History,
  Home,
  LayoutGrid,
  Menu,
  Moon,
  PlusSquare,
  Search,
  Server,
  Sun,
  Tv,
  User as UserIcon,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChannelSummary,
  PublicUser,
  ReactionType,
  VIDEO_CATEGORIES,
  VideoCategory,
  VideoComment,
  VideoItem,
} from '../shared/types';
import { AuthView } from './components/AuthView';
import { ChannelView } from './components/ChannelView';
import {
  ProfileAndArchitectureView,
  ProfileTab,
} from './components/ProfileAndArchitectureView';
import { UploadView } from './components/UploadView';
import { VideoCard } from './components/VideoCard';
import { WatchView } from './components/WatchView';
import { YoudubeLogo } from './components/YoudubeLogo';
import { api, setAuthToken } from './services/api';
import { deleteVideoBlob } from './services/localVideoStore';
import { formatRelativeTime, formatSubscribers, formatViews } from './utils/formatters';

type PageRoute =
  | 'home'
  | 'trending'
  | 'subscriptions'
  | 'categories'
  | 'watch'
  | 'search'
  | 'channel'
  | 'profile'
  | 'upload'
  | 'auth';

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('youdube_theme');
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  const [route, setRoute] = useState<PageRoute>('home');
  const [previousRoute, setPreviousRoute] = useState<PageRoute>('home');
  const [profileInitialTab, setProfileInitialTab] = useState<ProfileTab>('history');

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [channels, setChannels] = useState<ChannelSummary[]>([]);
  const [loadingVideos, setLoadingVideos] = useState(true);

  const [selectedCategory, setSelectedCategory] = useState<'Barchasi' | VideoCategory>('Barchasi');
  const [searchInput, setSearchInput] = useState('');
  const [activeSearchQuery, setActiveSearchQuery] = useState('');
  const [searchSort, setSearchSort] = useState<'relevance' | 'newest' | 'views'>('relevance');

  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);
  const [activeVideoComments, setActiveVideoComments] = useState<VideoComment[]>([]);
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);

  const [currentUser, setCurrentUser] = useState<PublicUser | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('youdube_theme', darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage failure
    }
  }, [darkMode]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // Keyboard `/` shortcut for search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Initial data load + ?watch= deep link
  useEffect(() => {
    async function loadInitial() {
      setLoadingVideos(true);
      try {
        const [vRes, cRes] = await Promise.all([api.getVideos(), api.getChannels()]);
        setVideos(vRes.videos);
        setChannels(cRes.channels);

        const params = new URLSearchParams(window.location.search);
        const watchParam = params.get('watch');
        if (watchParam && vRes.videos.some((v) => v.id === watchParam)) {
          setActiveVideoId(watchParam);
          setRoute('watch');
        }
      } catch {
        showToast('Videolarni yuklashda xatolik yuz berdi');
      } finally {
        setLoadingVideos(false);
      }
    }
    void loadInitial();
  }, [showToast]);

  // Fetch watch details & increment view when opening a video
  useEffect(() => {
    if (route !== 'watch' || !activeVideoId) return;
    let active = true;

    async function loadWatchData() {
      try {
        const detail = await api.getVideoById(activeVideoId!);
        if (!active) return;
        setActiveVideoComments(detail.comments);
        const viewRes = await api.recordView(activeVideoId!);
        if (!active) return;

        setVideos((prev) =>
          prev.map((v) => (v.id === activeVideoId ? { ...v, views: viewRes.views } : v))
        );

        if (currentUser) {
          setCurrentUser((prev) =>
            prev
              ? {
                  ...prev,
                  history: [
                    { videoId: activeVideoId!, watchedAt: new Date().toISOString() },
                    ...prev.history.filter((h) => h.videoId !== activeVideoId),
                  ].slice(0, 50),
                }
              : null
          );
        }
      } catch {
        // Video might have been removed
      }
    }

    void loadWatchData();
    return () => {
      active = false;
    };
  }, [route, activeVideoId]);

  const navigateTo = (nextRoute: PageRoute, opts?: { profileTab?: ProfileTab }) => {
    if (nextRoute !== 'auth') {
      setPreviousRoute(route);
    }
    if (opts?.profileTab) {
      setProfileInitialTab(opts.profileTab);
    }
    setRoute(nextRoute);
    setMobileDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openWatchPage = (videoId: string) => {
    setActiveVideoId(videoId);
    navigateTo('watch');
  };

  const openChannelPage = (channelId: string) => {
    setActiveChannelId(channelId);
    navigateTo('channel');
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    if (!q) {
      navigateTo('home');
      return;
    }
    setActiveSearchQuery(q);
    navigateTo('search');
  };

  // --- User Actions ---
  const handleReact = async (videoId: string, type: ReactionType) => {
    const res = await api.reactToVideo(videoId, type);
    setVideos((prev) =>
      prev.map((v) =>
        v.id === videoId
          ? {
              ...v,
              likes: res.likes,
              dislikes: res.dislikes,
              helpfulCount: res.helpfulCount,
            }
          : v
      )
    );
    setCurrentUser((prev) => (prev ? { ...prev, reactions: res.reactions } : null));
  };

  const handleToggleSubscribe = async (channelId: string) => {
    if (!currentUser) {
      navigateTo('auth');
      return;
    }
    const res = await api.toggleSubscribe(channelId);
    setCurrentUser((prev) => (prev ? { ...prev, subscriptions: res.subscriptions } : null));
    setChannels((prev) =>
      prev.map((ch) =>
        ch.id === channelId ? { ...ch, subscribersCount: res.subscribersCount } : ch
      )
    );
    showToast(res.subscribed ? 'Kanalga obuna bo‘ldingiz' : 'Obuna bekor qilindi');
  };

  const handleToggleWatchLater = async (videoId: string) => {
    if (!currentUser) {
      navigateTo('auth');
      return;
    }
    const res = await api.toggleWatchLater(videoId);
    setCurrentUser((prev) => (prev ? { ...prev, watchLater: res.watchLater } : null));
    showToast(
      res.saved ? 'Keyinroq ko‘rish ro‘yxatiga qo‘shildi' : 'Keyinroq ko‘rish ro‘yxatidan olib tashlandi'
    );
  };

  const handleAddComment = async (videoId: string, text: string) => {
    const res = await api.addComment(videoId, text);
    setActiveVideoComments((prev) => [res.comment, ...prev]);
    showToast('Izohingiz qo‘shildi');
  };

  const handleReplyComment = async (commentId: string, text: string) => {
    const res = await api.replyToComment(commentId, text);
    setActiveVideoComments((prev) =>
      prev.map((c) => (c.id === commentId ? res.comment : c))
    );
    showToast('Javob yuborildi');
  };

  const handleDeleteComment = async (commentId: string) => {
    await api.deleteComment(commentId);
    setActiveVideoComments((prev) => prev.filter((c) => c.id !== commentId));
    showToast('Izoh o‘chirildi');
  };

  const handleClearHistory = async () => {
    await api.clearHistory();
    setCurrentUser((prev) => (prev ? { ...prev, history: [] } : null));
    showToast('Ko‘rish tarixi tozalandi');
  };

  const handleDeleteVideo = async (videoId: string) => {
    const target = videos.find((v) => v.id === videoId);
    await api.deleteVideo(videoId);
    if (target?.localBlobKey) {
      await deleteVideoBlob(target.localBlobKey);
    }
    setVideos((prev) => prev.filter((v) => v.id !== videoId));
    showToast('Video o‘chirildi');
  };

  const handleLogout = () => {
    setAuthToken(null);
    setCurrentUser(null);
    showToast('Hisobdan chiqdingiz');
    navigateTo('home');
  };

  // --- Derived Lists ---
  const filteredHomeVideos = useMemo(() => {
    if (selectedCategory === 'Barchasi') return videos;
    return videos.filter((v) => v.category === selectedCategory);
  }, [videos, selectedCategory]);

  const trendingVideos = useMemo(() => {
    return [...videos].sort(
      (a, b) => b.views + b.likes * 3 - (a.views + a.likes * 3)
    );
  }, [videos]);

  const subscriptionVideos = useMemo(() => {
    if (!currentUser) return [];
    const subSet = new Set(currentUser.subscriptions);
    return videos.filter((v) => subSet.has(v.channelId));
  }, [videos, currentUser]);

  const searchResults = useMemo(() => {
    const q = activeSearchQuery.toLowerCase();
    const matched = videos.filter(
      (v) =>
        v.title.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q) ||
        v.channelName.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q) ||
        v.tags.some((t) => t.toLowerCase().includes(q))
    );
    if (searchSort === 'newest') {
      return [...matched].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }
    if (searchSort === 'views') {
      return [...matched].sort((a, b) => b.views - a.views);
    }
    return matched;
  }, [videos, activeSearchQuery, searchSort]);

  const activeWatchVideo = useMemo(
    () => videos.find((v) => v.id === activeVideoId) || videos[0] || null,
    [videos, activeVideoId]
  );

  const activeChannel = useMemo(() => {
    if (!activeChannelId) return channels[0] || null;
    const found = channels.find((c) => c.id === activeChannelId);
    if (found) return found;
    const fromVid = videos.find((v) => v.channelId === activeChannelId);
    if (fromVid) {
      return {
        id: fromVid.channelId,
        name: fromVid.channelName,
        handle: fromVid.channelHandle,
        bio: 'Youdube ijodkori kanali.',
        joinedAt: fromVid.createdAt.slice(0, 10),
        subscribersCount: 1,
        avatarColor: fromVid.channelAvatarColor,
        verified: false,
      };
    }
    return null;
  }, [channels, videos, activeChannelId]);

  const navItems: {
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    isActive: boolean;
    onClick: () => void;
  }[] = [
    {
      id: 'home',
      label: 'Bosh sahifa',
      icon: Home,
      isActive: route === 'home',
      onClick: () => navigateTo('home'),
    },
    {
      id: 'trending',
      label: 'Trendda',
      icon: Flame,
      isActive: route === 'trending',
      onClick: () => navigateTo('trending'),
    },
    {
      id: 'subscriptions',
      label: 'Obunalar',
      icon: Tv,
      isActive: route === 'subscriptions',
      onClick: () => navigateTo('subscriptions'),
    },
    {
      id: 'categories',
      label: 'Kategoriyalar',
      icon: LayoutGrid,
      isActive: route === 'categories',
      onClick: () => navigateTo('categories'),
    },
    {
      id: 'history',
      label: 'Ko‘rish tarixi',
      icon: History,
      isActive: route === 'profile' && profileInitialTab === 'history',
      onClick: () => navigateTo('profile', { profileTab: 'history' }),
    },
    {
      id: 'upload',
      label: 'Video yuklash',
      icon: PlusSquare,
      isActive: route === 'upload',
      onClick: () => navigateTo('upload'),
    },
    {
      id: 'architecture',
      label: 'Backend va Sozlash',
      icon: Server,
      isActive: route === 'profile' && profileInitialTab === 'architecture',
      onClick: () => navigateTo('profile', { profileTab: 'architecture' }),
    },
  ];

  const featuredVideo = filteredHomeVideos[0] || videos[0] || null;

  return (
    <div className="min-h-screen bg-[#F8F8FA] text-[#09090B] dark:bg-[#09090B] dark:text-[#FAFAFA] transition-colors duration-200">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-40 h-16 border-b border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-[1600px] items-center justify-between gap-3 sm:gap-8 px-4 sm:px-6">
          {/* Left: Menu + Brand */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 1024) {
                  setMobileDrawerOpen((o) => !o);
                } else {
                  setSidebarOpen((o) => !o);
                }
              }}
              aria-label="Yon menyuni ochish yoki yopish"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedCategory('Barchasi');
                navigateTo('home');
              }}
              className="focus-visible:outline-2 focus-visible:outline-[#F25C05] rounded-lg"
            >
              <YoudubeLogo />
            </button>
          </div>

          {/* Center: Search Bar */}
          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-1 max-w-xl items-center"
            role="search"
          >
            <div className="relative flex w-full items-center">
              <input
                ref={searchInputRef}
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Videolar, kanallar yoki mavzularni qidiring..."
                aria-label="Qidiruv"
                className="h-10 w-full rounded-l-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 pl-4 pr-8 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 focus:border-[#F25C05] focus:outline-none"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput('')}
                  aria-label="Qidiruvni tozalash"
                  className="absolute right-2 p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              aria-label="Qidirish"
              className="flex h-10 items-center justify-center rounded-r-xl border border-l-0 border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-800 px-4 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors"
            >
              <Search className="h-4 w-4" />
            </button>
          </form>

          {/* Right: Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label={darkMode ? 'Oq rejimga o‘tish' : 'Qora rejimga o‘tish'}
              title={darkMode ? 'Oq rejim' : 'Qora rejim'}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => navigateTo('upload')}
              className="hidden sm:inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-zinc-200 dark:border-zinc-800 px-3.5 py-2 text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <PlusSquare className="h-4 w-4 text-[#F25C05]" />
              <span>Yuklash</span>
            </button>

            {currentUser ? (
              <button
                type="button"
                onClick={() => navigateTo('profile', { profileTab: 'history' })}
                className="flex items-center gap-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-2.5 py-1.5 hover:border-[#F25C05] transition-colors"
              >
                <span
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold text-white"
                  style={{ backgroundColor: currentUser.avatarColor }}
                >
                  {currentUser.name.slice(0, 2).toUpperCase()}
                </span>
                <span className="hidden md:inline max-w-[110px] truncate text-xs font-semibold">
                  {currentUser.name}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigateTo('auth')}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl bg-[#F25C05] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D94E04] transition-colors"
              >
                <UserIcon className="h-4 w-4" />
                <span>Kirish</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Layout: Sidebar + Viewport */}
      <div className="mx-auto flex max-w-[1600px]">
        {/* Desktop Sidebar */}
        <aside
          className={`hidden lg:block shrink-0 border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 transition-all duration-200 ${
            sidebarOpen ? 'w-60' : 'w-[76px]'
          }`}
        >
          <nav className="sticky top-16 flex flex-col gap-1 p-3" aria-label="Asosiy navigatsiya">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  title={!sidebarOpen ? item.label : undefined}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                    item.isActive
                      ? 'bg-[#F25C05]/10 text-[#F25C05] font-semibold'
                      : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900'
                  } ${sidebarOpen ? '' : 'justify-center px-0'}`}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  {sidebarOpen && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}

            {sidebarOpen && currentUser && currentUser.subscriptions.length > 0 && (
              <div className="mt-4 border-t border-zinc-200 dark:border-zinc-800 pt-4">
                <p className="px-3 text-xs font-semibold text-zinc-400">Obunalarim</p>
                <div className="mt-2 space-y-1">
                  {currentUser.subscriptions.map((subId) => {
                    const ch = channels.find((c) => c.id === subId);
                    if (!ch) return null;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => openChannelPage(ch.id)}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                      >
                        <span
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                          style={{ backgroundColor: ch.avatarColor }}
                        >
                          {ch.name.slice(0, 2).toUpperCase()}
                        </span>
                        <span className="truncate">{ch.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </nav>
        </aside>

        {/* Mobile Slide-Over Drawer */}
        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-black/50 backdrop-blur-xs"
              onClick={() => setMobileDrawerOpen(false)}
            />
            <div className="relative z-10 w-72 bg-white dark:bg-zinc-950 h-full border-r border-zinc-200 dark:border-zinc-800 p-4 flex flex-col gap-1">
              <div className="flex items-center justify-between pb-3 mb-2 border-b border-zinc-200 dark:border-zinc-800">
                <YoudubeLogo />
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Menyuni yopish"
                  className="p-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onClick}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                      item.isActive
                        ? 'bg-[#F25C05]/10 text-[#F25C05] font-semibold'
                        : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900'
                    }`}
                  >
                    <Icon className="h-5 w-5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Main Content Viewport */}
        <main className="min-w-0 flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-12">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${route}-${activeVideoId || ''}-${activeChannelId || ''}-${activeSearchQuery}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {/* HOME PAGE */}
              {route === 'home' && (
                <div>
                  {/* Interactive Category Filter Strip */}
                  <div className="mb-6 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                    {(['Barchasi', ...VIDEO_CATEGORIES] as const).map((cat) => {
                      const active = selectedCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setSelectedCategory(cat)}
                          className={`whitespace-nowrap shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                            active
                              ? 'bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950'
                              : 'border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-zinc-600'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>

                  {/* Featured Spotlight */}
                  {featuredVideo && selectedCategory === 'Barchasi' && (
                    <section className="mb-8 grid grid-cols-1 items-stretch overflow-hidden rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 lg:grid-cols-12">
                      <div className="lg:col-span-7 relative aspect-video lg:aspect-auto lg:min-h-[320px] bg-zinc-950">
                        <button
                          type="button"
                          onClick={() => openWatchPage(featuredVideo.id)}
                          className="block h-full w-full text-left"
                        >
                          <img
                            src={featuredVideo.thumbnailUrl}
                            alt={featuredVideo.title}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        </button>
                      </div>

                      <div className="lg:col-span-5 flex flex-col justify-between p-6 sm:p-8">
                        <div>
                          <p className="text-xs font-semibold text-[#F25C05]">
                            Kun tanlovi · {featuredVideo.category}
                          </p>
                          <h1 className="mt-2 text-xl sm:text-2xl font-bold leading-snug text-zinc-950 dark:text-zinc-50 text-balance">
                            {featuredVideo.title}
                          </h1>
                          <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                            {featuredVideo.description}
                          </p>
                        </div>

                        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-zinc-200 dark:border-zinc-800 pt-4">
                          <button
                            type="button"
                            onClick={() => openChannelPage(featuredVideo.channelId)}
                            className="text-left"
                          >
                            <span className="block text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                              {featuredVideo.channelName}
                            </span>
                            <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                              {formatViews(featuredVideo.views)} · {formatRelativeTime(featuredVideo.createdAt)}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openWatchPage(featuredVideo.id)}
                            className="whitespace-nowrap shrink-0 rounded-xl bg-[#F25C05] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#D94E04] transition-colors"
                          >
                            Tomosha qilish
                          </button>
                        </div>
                      </div>
                    </section>
                  )}

                  {/* Video Grid */}
                  {loadingVideos ? (
                    <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                      {Array.from({ length: 8 }).map((_, idx) => (
                        <div key={idx} className="animate-pulse space-y-3">
                          <div className="aspect-video rounded-xl bg-zinc-200 dark:bg-zinc-800" />
                          <div className="h-4 w-4/5 rounded bg-zinc-200 dark:bg-zinc-800" />
                          <div className="h-3 w-1/2 rounded bg-zinc-200 dark:bg-zinc-800" />
                        </div>
                      ))}
                    </div>
                  ) : filteredHomeVideos.length === 0 ? (
                    <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-12 text-center">
                      <p className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                        Ushbu kategoriyada hozircha videolar topilmadi
                      </p>
                      <button
                        type="button"
                        onClick={() => setSelectedCategory('Barchasi')}
                        className="mt-4 rounded-xl bg-[#F25C05] px-4 py-2 text-xs font-semibold text-white"
                      >
                        Barcha videolarni ko‘rish
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                      {filteredHomeVideos.map((video) => (
                        <VideoCard
                          key={video.id}
                          video={video}
                          isWatchLater={Boolean(currentUser?.watchLater.includes(video.id))}
                          onWatch={openWatchPage}
                          onOpenChannel={openChannelPage}
                          onToggleWatchLater={handleToggleWatchLater}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TRENDING PAGE */}
              {route === 'trending' && (
                <div>
                  <div className="mb-6 border-b border-zinc-200 dark:border-zinc-800 pb-4">
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
                      Trenddagi videolar
                    </h1>
                    <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                      Eng ko‘p tomosha qilingan va yuqori ijobiy reaksiya olgan videolar reytingi.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {trendingVideos.map((video, idx) => (
                      <VideoCard
                        key={video.id}
                        video={video}
                        rankIndex={idx}
                        isWatchLater={Boolean(currentUser?.watchLater.includes(video.id))}
                        onWatch={openWatchPage}
                        onOpenChannel={openChannelPage}
                        onToggleWatchLater={handleToggleWatchLater}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* SUBSCRIPTIONS PAGE */}
              {route === 'subscriptions' && (
                <div>
                  <div className="mb-6 border-b border-zinc-200 dark:border-zinc-800 pb-4">
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
                      Obunalar
                    </h1>
                    <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                      Siz obuna bo‘lgan ijodkorlarning yangi videolari.
                    </p>
                  </div>

                  {!currentUser ? (
                    <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-10 text-center">
                      <p className="text-base font-semibold">
                        Obunalaringizni ko‘rish uchun hisobga kiring
                      </p>
                      <button
                        type="button"
                        onClick={() => navigateTo('auth')}
                        className="mt-4 rounded-xl bg-[#F25C05] px-5 py-2.5 text-sm font-semibold text-white"
                      >
                        Kirish / Ro‘yxatdan o‘tish
                      </button>
                    </div>
                  ) : subscriptionVideos.length === 0 ? (
                    <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-10 text-center">
                      <p className="text-base font-semibold">Hozircha obunalaringiz bo‘sh</p>
                      <p className="mt-1 text-sm text-zinc-500">
                        Quyidagi kanallardan biriga obuna bo‘lib ko‘ring:
                      </p>
                      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3 text-left">
                        {channels.slice(0, 3).map((ch) => (
                          <div
                            key={ch.id}
                            className="flex items-center justify-between rounded-xl border border-zinc-200 dark:border-zinc-800 p-3"
                          >
                            <button
                              type="button"
                              onClick={() => openChannelPage(ch.id)}
                              className="min-w-0 text-left"
                            >
                              <span className="block truncate text-sm font-semibold">
                                {ch.name}
                              </span>
                              <span className="text-xs text-zinc-500 tabular-nums">
                                {formatSubscribers(ch.subscribersCount)}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleToggleSubscribe(ch.id)}
                              className="ml-2 shrink-0 rounded-lg bg-[#F25C05] px-3 py-1.5 text-xs font-semibold text-white"
                            >
                              Obuna
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                      {subscriptionVideos.map((video) => (
                        <VideoCard
                          key={video.id}
                          video={video}
                          isWatchLater={Boolean(currentUser?.watchLater.includes(video.id))}
                          onWatch={openWatchPage}
                          onOpenChannel={openChannelPage}
                          onToggleWatchLater={handleToggleWatchLater}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* CATEGORIES DIRECTORY PAGE */}
              {route === 'categories' && (
                <div>
                  <div className="mb-6 border-b border-zinc-200 dark:border-zinc-800 pb-4">
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
                      Video kategoriyalari
                    </h1>
                    <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                      Qiziqishlaringiz bo‘yicha yo‘nalishni tanlang.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                    {VIDEO_CATEGORIES.map((cat) => {
                      const count = videos.filter((v) => v.category === cat).length;
                      const active = selectedCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setSelectedCategory(cat)}
                          className={`rounded-2xl border p-5 text-left transition-colors ${
                            active
                              ? 'border-[#F25C05] bg-[#F25C05]/10'
                              : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-zinc-400 dark:hover:border-zinc-600'
                          }`}
                        >
                          <Compass className="h-6 w-6 text-[#F25C05]" />
                          <p className="mt-3 text-base font-bold text-zinc-950 dark:text-zinc-50">
                            {cat}
                          </p>
                          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                            {count} ta video
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-8">
                    <h2 className="mb-4 text-lg font-bold">
                      {selectedCategory === 'Barchasi'
                        ? 'Barcha videolar'
                        : `${selectedCategory} yo‘nalishidagi videolar`}
                    </h2>
                    <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                      {filteredHomeVideos.map((video) => (
                        <VideoCard
                          key={video.id}
                          video={video}
                          isWatchLater={Boolean(currentUser?.watchLater.includes(video.id))}
                          onWatch={openWatchPage}
                          onOpenChannel={openChannelPage}
                          onToggleWatchLater={handleToggleWatchLater}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* SEARCH RESULTS PAGE */}
              {route === 'search' && (
                <div>
                  <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-zinc-200 dark:border-zinc-800 pb-4">
                    <div>
                      <h1 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-zinc-50">
                        “{activeSearchQuery}” bo‘yicha qidiruv natijalari
                      </h1>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                        {searchResults.length} ta mos video topildi
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="text-xs text-zinc-500">Saralash:</label>
                      <select
                        value={searchSort}
                        onChange={(e) =>
                          setSearchSort(e.target.value as 'relevance' | 'newest' | 'views')
                        }
                        className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-semibold"
                      >
                        <option value="relevance">Mosligi bo‘yicha</option>
                        <option value="newest">Eng yangilari</option>
                        <option value="views">Ko‘p ko‘rilganlar</option>
                      </select>
                    </div>
                  </div>

                  {searchResults.length === 0 ? (
                    <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-12 text-center">
                      <p className="text-base font-semibold">Hech narsa topilmadi</p>
                      <p className="mt-1 text-sm text-zinc-500">
                        Boshqa kalit so‘zlar bilan urinib ko‘ring yoki bosh sahifaga qayting.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                      {searchResults.map((video) => (
                        <VideoCard
                          key={video.id}
                          video={video}
                          isWatchLater={Boolean(currentUser?.watchLater.includes(video.id))}
                          onWatch={openWatchPage}
                          onOpenChannel={openChannelPage}
                          onToggleWatchLater={handleToggleWatchLater}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* WATCH PAGE */}
              {route === 'watch' && activeWatchVideo && (
                <WatchView
                  video={activeWatchVideo}
                  channel={channels.find((c) => c.id === activeWatchVideo.channelId) || null}
                  comments={activeVideoComments}
                  relatedVideos={videos.filter((v) => v.id !== activeWatchVideo.id)}
                  currentUser={currentUser}
                  onWatch={openWatchPage}
                  onOpenChannel={openChannelPage}
                  onReact={handleReact}
                  onToggleSubscribe={handleToggleSubscribe}
                  onToggleWatchLater={handleToggleWatchLater}
                  onAddComment={handleAddComment}
                  onReplyComment={handleReplyComment}
                  onDeleteComment={handleDeleteComment}
                  onRequireAuth={() => navigateTo('auth')}
                  onNotify={showToast}
                />
              )}

              {/* CHANNEL PAGE */}
              {route === 'channel' && activeChannel && (
                <ChannelView
                  channel={activeChannel}
                  videos={videos.filter((v) => v.channelId === activeChannel.id)}
                  currentUser={currentUser}
                  onWatch={openWatchPage}
                  onOpenChannel={openChannelPage}
                  onToggleSubscribe={handleToggleSubscribe}
                  onToggleWatchLater={handleToggleWatchLater}
                  onRequireAuth={() => navigateTo('auth')}
                />
              )}

              {/* PROFILE & ARCHITECTURE PAGE */}
              {route === 'profile' && (
                <ProfileAndArchitectureView
                  key={profileInitialTab}
                  initialTab={profileInitialTab}
                  currentUser={currentUser}
                  allVideos={videos}
                  onWatch={openWatchPage}
                  onOpenChannel={openChannelPage}
                  onToggleWatchLater={handleToggleWatchLater}
                  onClearHistory={handleClearHistory}
                  onDeleteVideo={handleDeleteVideo}
                  onNavigateUpload={() => navigateTo('upload')}
                  onRequireAuth={() => navigateTo('auth')}
                  onLogout={handleLogout}
                  onNotify={showToast}
                />
              )}

              {/* UPLOAD PAGE */}
              {route === 'upload' && (
                <UploadView
                  currentUser={currentUser}
                  onRequireAuth={() => navigateTo('auth')}
                  onUploaded={(newVideo) => {
                    setVideos((prev) => [newVideo, ...prev]);
                    showToast('Video muvaffaqiyatli yuklandi!');
                    openWatchPage(newVideo.id);
                  }}
                />
              )}

              {/* AUTH PAGE */}
              {route === 'auth' && (
                <AuthView
                  onSuccess={(user) => {
                    setCurrentUser(user);
                    showToast(`Xush kelibsiz, ${user.name}!`);
                    setRoute(previousRoute === 'auth' ? 'home' : previousRoute);
                  }}
                  onCancel={() =>
                    setRoute(previousRoute === 'auth' ? 'home' : previousRoute)
                  }
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile Compact Bottom Navigation Bar (under 15% mobile viewport cap) */}
      <nav
        aria-label="Mobil navigatsiya"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md lg:hidden"
      >
        {[
          { label: 'Asosiy', icon: Home, active: route === 'home', action: () => navigateTo('home') },
          { label: 'Trend', icon: Flame, active: route === 'trending', action: () => navigateTo('trending') },
          { label: 'Yuklash', icon: PlusSquare, active: route === 'upload', action: () => navigateTo('upload') },
          {
            label: 'Profil',
            icon: UserIcon,
            active: route === 'profile' || route === 'auth',
            action: () => navigateTo('profile', { profileTab: 'history' }),
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={item.action}
              className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium ${
                item.active ? 'text-[#F25C05]' : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.18 }}
            role="status"
            className="fixed bottom-16 lg:bottom-6 right-4 sm:right-6 z-50 rounded-xl bg-zinc-950 dark:bg-zinc-100 px-4 py-2.5 text-xs font-semibold text-white dark:text-zinc-950 shadow-lg"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
