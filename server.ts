import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  isSafeMediaUrl,
  isValidCategory,
  sanitizeText,
  validateEmailFormat,
  validatePasswordStrength,
  validateVideoUploadMeta,
} from './shared/security.ts';
import {
  ChannelSummary,
  PublicUser,
  ReactionType,
  VideoComment,
  VideoItem,
} from './shared/types.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

interface StoredUser extends PublicUser {
  passwordHash: string;
  passwordSalt: string;
}

interface AuthenticatedRequest extends Request {
  currentUser?: StoredUser;
}

// --- Password & Token Security Helpers ---

function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, expectedBuf);
}

function signSessionToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: userId,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: string;
      exp?: number;
    };
    if (!parsed.sub || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return parsed.sub;
  } catch {
    return null;
  }
}

function toPublicUser(user: StoredUser): PublicUser {
  const { passwordHash: _h, passwordSalt: _s, ...pub } = user;
  return pub;
}

// --- Simple Sliding-Window Rate Limiter ---
const rateBuckets = new Map<string, number[]>();
function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'unknown'}:${req.path}`;
    const now = Date.now();
    const history = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
    if (history.length >= maxRequests) {
      res.status(429).json({
        error: 'Juda ko‘p so‘rov yuborildi. Biroz kutib qayta urinib ko‘ring.',
      });
      return;
    }
    history.push(now);
    rateBuckets.set(key, history);
    next();
  };
}

// --- Seeded In-Memory Demo Store ---

const channels = new Map<string, ChannelSummary>([
  [
    'ch-toshkent-tech',
    {
      id: 'ch-toshkent-tech',
      name: 'Toshkent Tech Lab',
      handle: '@toshkenttech',
      bio: "O'zbekistondagi startaplar, sun'iy intellekt va zamonaviy arxitektura haqida chuqur tahlillar.",
      joinedAt: '2024-03-14',
      subscribersCount: 148200,
      avatarColor: '#F25C05',
      verified: true,
    },
  ],
  [
    'ch-oshpaz-uz',
    {
      id: 'ch-oshpaz-uz',
      name: 'Milliy Taomlar Studiyasi',
      handle: '@milliytaomlar',
      bio: 'Asl Samarqand, Buxoro va Toshkent oshxonasi sirlari 4K kinematografik formatda.',
      joinedAt: '2023-11-02',
      subscribersCount: 286500,
      avatarColor: '#D97706',
      verified: true,
    },
  ],
  [
    'ch-code-craft',
    {
      id: 'ch-code-craft',
      name: 'Kod Ustaxonasi',
      handle: '@kodustaxonasi',
      bio: 'TypeScript, React, tizim arxitekturasi va xavfsiz backend dasturlash darslari.',
      joinedAt: '2024-01-20',
      subscribersCount: 92400,
      avatarColor: '#2563EB',
      verified: true,
    },
  ],
  [
    'ch-sayohat-uz',
    {
      id: 'ch-sayohat-uz',
      name: 'Baland Tog‘lar',
      handle: '@balandtoglar',
      bio: "Markaziy Osiyo tog' dovonlari, Chimyon, Zomin va Pomir bo'ylab hujjatli ekspeditsiyalar.",
      joinedAt: '2023-08-19',
      subscribersCount: 175800,
      avatarColor: '#0D9488',
      verified: true,
    },
  ],
  [
    'ch-sado-studio',
    {
      id: 'ch-sado-studio',
      name: 'Sado Analog Studio',
      handle: '@sadostudio',
      bio: 'Analog sintezatorlar, milliy cholg‘ular va zamonaviy elektron musiqa sintezi.',
      joinedAt: '2024-05-09',
      subscribersCount: 64300,
      avatarColor: '#7C3AED',
      verified: false,
    },
  ],
  [
    'ch-shakllar',
    {
      id: 'ch-shakllar',
      name: 'Shakllar & Dizayn',
      handle: '@shakllardizayn',
      bio: 'Sanoat dizayni, tipografiya va raqamli interfeyslar estetikasi haqida video esselar.',
      joinedAt: '2024-07-01',
      subscribersCount: 51900,
      avatarColor: '#E11D48',
      verified: true,
    },
  ],
]);

const videos: VideoItem[] = [
  {
    id: 'vid-toshkent-hub',
    title: "Toshkentdagi yangi texnologiya markazi: ichki arxitektura va startap muhiti",
    description:
      "Ushbu hujjatli lavhada Markaziy Osiyodagi eng zamonaviy texnoparklardan birining ichki ekotizimi, muhandislik laboratoriyalari va yosh dasturchilar uchun yaratilgan sharoitlarni ko'rib chiqamiz.\n\nBo'limlar:\n00:00 Kirish va umumiy ko'rinish\n02:15 Shisha fasad va energiya tejamkor tizimlar\n05:40 Startap jamoalari bilan suhbat",
    category: 'Texnologiya',
    thumbnailUrl: '/src/assets/images/thumb_tech_uzbekistan_1796983107273.jpg',
    sourceType: 'demo-stream',
    durationSeconds: 482,
    views: 184200,
    likes: 12450,
    dislikes: 142,
    helpfulCount: 3890,
    channelId: 'ch-toshkent-tech',
    channelName: 'Toshkent Tech Lab',
    channelHandle: '@toshkenttech',
    channelAvatarColor: '#F25C05',
    createdAt: '2026-12-09T14:20:00Z',
    tags: ['texnologiya', 'toshkent', 'startap', 'arxitektura'],
    accentPalette: ['#F25C05', '#1E293B'],
  },
  {
    id: 'vid-samarqand-osh',
    title: "Haqiqiy cho'yan qozonda za'faronli osh tayyorlashning 7 ta oltin qoidasi",
    description:
      "Olov harorati, guruchni ivitish va zirvakni me'yoriga yetkazish bo'yicha professional oshpazdan batafsil master-klass. Har bir bosqich aniq vaqt va grammlar bilan ko'rsatilgan.",
    category: 'Pazandachilik',
    thumbnailUrl: '/src/assets/images/thumb_culinary_plov_1796983112475.jpg',
    sourceType: 'demo-stream',
    durationSeconds: 735,
    views: 412900,
    likes: 28900,
    dislikes: 310,
    helpfulCount: 9420,
    channelId: 'ch-oshpaz-uz',
    channelName: 'Milliy Taomlar Studiyasi',
    channelHandle: '@milliytaomlar',
    channelAvatarColor: '#D97706',
    createdAt: '2026-12-08T09:15:00Z',
    tags: ['osh', 'pazandachilik', 'milliy taomlar'],
    accentPalette: ['#D97706', '#451A03'],
  },
  {
    id: 'vid-fullstack-xavfsizlik',
    title: "Full-stack React va Express ilovalarida XSS hamda autentifikatsiya xavfsizligi",
    description:
      "Frontend va backend o'rtasidagi ishonch chegaralari, foydalanuvchi kiritgan matnlarni tozalash, fayl yuklashda MIME/hajm nazorati va scrypt parol himoyasini amaliy misollarda ko'ramiz.",
    category: 'Dasturlash',
    thumbnailUrl: '/src/assets/images/thumb_coding_studio_1796983102628.jpg',
    sourceType: 'demo-stream',
    durationSeconds: 924,
    views: 96340,
    likes: 8120,
    dislikes: 58,
    helpfulCount: 5640,
    channelId: 'ch-code-craft',
    channelName: 'Kod Ustaxonasi',
    channelHandle: '@kodustaxonasi',
    channelAvatarColor: '#2563EB',
    createdAt: '2026-12-10T11:00:00Z',
    tags: ['dasturlash', 'typescript', 'xavfsizlik', 'react'],
    accentPalette: ['#2563EB', '#0F172A'],
  },
  {
    id: 'vid-pomir-dovoni',
    title: "Oltin kuzda tog' dovoni bo'ylab sayohat: 3800 metr balandlikdan dron tasvirlari",
    description:
      "Tonggi tuman ichidan ko'tarilayotgan quyosh nurlari, ilonizi tog' yo'llari va baland cho'qqilar manzarasi. Ekspeditsiya davomida ishlatilgan kamera sozlamalari tavsifda keltirilgan.",
    category: 'Sayohat',
    thumbnailUrl: '/src/assets/images/thumb_mountain_travel_1796983103751.jpg',
    sourceType: 'demo-stream',
    durationSeconds: 618,
    views: 259400,
    likes: 19300,
    dislikes: 112,
    helpfulCount: 2810,
    channelId: 'ch-sayohat-uz',
    channelName: 'Baland Tog‘lar',
    channelHandle: '@balandtoglar',
    channelAvatarColor: '#0D9488',
    createdAt: '2026-12-06T16:45:00Z',
    tags: ['sayohat', 'toglar', 'dron', 'tabiat'],
    accentPalette: ['#0D9488', '#134E4A'],
  },
  {
    id: 'vid-analog-synth',
    title: "Analog sintezatorlarda sharqona ohang yaratish: studiya sessiyasi",
    description:
      "Jonli ijroda modulli sintezator patchlari, issiq analog filtrlar va ritmik teksturalarni qanday uyg'unlashtirish mumkinligini studiyadan ko'rsatamiz.",
    category: 'Musiqa',
    thumbnailUrl: '/src/assets/images/thumb_music_synth_1796983104031.jpg',
    sourceType: 'demo-stream',
    durationSeconds: 540,
    views: 74850,
    likes: 6420,
    dislikes: 75,
    helpfulCount: 1940,
    channelId: 'ch-sado-studio',
    channelName: 'Sado Analog Studio',
    channelHandle: '@sadostudio',
    channelAvatarColor: '#7C3AED',
    createdAt: '2026-12-05T19:30:00Z',
    tags: ['musiqa', 'sintezator', 'studiya'],
    accentPalette: ['#7C3AED', '#2E1065'],
  },
  {
    id: 'vid-minimal-dizayn',
    title: "Minimalistik sanoat dizayni: optik linzalar va material tanlash falsafasi",
    description:
      "Qanday qilib ortiqcha bezaklarsiz, faqat shakl, yorug'lik va aniq proporsiyalar yordamida uzoq yillar eskiradigan mahsulot dizayni yaratiladi?",
    category: 'Dizayn',
    thumbnailUrl: '/src/assets/images/thumb_design_minimal_1796983104033.jpg',
    sourceType: 'demo-stream',
    durationSeconds: 412,
    views: 68120,
    likes: 5790,
    dislikes: 49,
    helpfulCount: 3120,
    channelId: 'ch-shakllar',
    channelName: 'Shakllar & Dizayn',
    channelHandle: '@shakllardizayn',
    channelAvatarColor: '#E11D48',
    createdAt: '2026-12-07T12:10:00Z',
    tags: ['dizayn', 'minimalizm', 'sanoat'],
    accentPalette: ['#E11D48', '#4C0519'],
  },
  {
    id: 'vid-ai-talim',
    title: "O'zbek tilida ta'lim platformalari: interaktiv darsliklarni loyihalash",
    description:
      "Zamonaviy raqamli ta'limda diqqatni ushlab turish, vizual simulyatsiyalar va tezkor amaliy mashqlar qanday tuzilishi kerakligi haqida metodik qo'llanma.",
    category: "Ta'lim",
    thumbnailUrl: '/src/assets/images/thumb_tech_uzbekistan_1796983107273.jpg',
    sourceType: 'demo-stream',
    durationSeconds: 680,
    views: 53400,
    likes: 4210,
    dislikes: 34,
    helpfulCount: 2790,
    channelId: 'ch-code-craft',
    channelName: 'Kod Ustaxonasi',
    channelHandle: '@kodustaxonasi',
    channelAvatarColor: '#2563EB',
    createdAt: '2026-12-04T08:00:00Z',
    tags: ['talim', 'metodika', 'raqamli'],
    accentPalette: ['#0284C7', '#0C4A6E'],
  },
  {
    id: 'vid-tog-yugurish',
    title: "Balandlikda chidamlilik mashqlari: tog' marafoniga 8 haftalik tayyorgarlik",
    description:
      "Nafas olish texnikasi, tik ko'tarilishlarda yurak urishini boshqarish va tiklanish kunlari rejasi. Sport murabbiyi bilan amaliy mashg'ulot.",
    category: 'Sport',
    thumbnailUrl: '/src/assets/images/thumb_mountain_travel_1796983103751.jpg',
    sourceType: 'demo-stream',
    durationSeconds: 515,
    views: 89700,
    likes: 6910,
    dislikes: 62,
    helpfulCount: 3400,
    channelId: 'ch-sayohat-uz',
    channelName: 'Baland Tog‘lar',
    channelHandle: '@balandtoglar',
    channelAvatarColor: '#0D9488',
    createdAt: '2026-12-03T15:20:00Z',
    tags: ['sport', 'marafon', 'chidamlilik'],
    accentPalette: ['#16A34A', '#052E16'],
  },
];

const commentsStore: VideoComment[] = [
  {
    id: 'cmt-1',
    videoId: 'vid-toshkent-hub',
    authorId: 'user-aziza',
    authorName: 'Aziza Karimova',
    authorHandle: '@azizakarimova',
    text: "Arxitektura va yoritish yechimlari juda chiroyli chiqibdi. Ayniqsa ikkinchi qavatdagi hamkorlik zonasi ilhomlantiradi!",
    createdAt: '2026-12-09T18:10:00Z',
    likes: 48,
    replies: [
      {
        id: 'rep-1',
        authorId: 'ch-toshkent-tech',
        authorName: 'Toshkent Tech Lab',
        authorHandle: '@toshkenttech',
        text: "Rahmat, Aziza! Keyingi videoda startap jamoalarining kunlik ish jarayonini ham ko'rsatamiz.",
        createdAt: '2026-12-09T19:05:00Z',
      },
    ],
  },
  {
    id: 'cmt-2',
    videoId: 'vid-fullstack-xavfsizlik',
    authorId: 'user-sardor',
    authorName: 'Sardorbek Alimov',
    authorHandle: '@sardordev',
    text: "Video fayl hajmini va MIME turini ham frontend, ham server tomonda tekshirish qismini juda tushunarli tushuntiribsiz.",
    createdAt: '2026-12-10T14:40:00Z',
    likes: 31,
    replies: [],
  },
];

// Seed demo account so 1-click Demo Login works out of the box via real API auth
const demoCreds = hashPassword('DemoYoudube2026!');
const usersStore = new Map<string, StoredUser>([
  [
    'user-demo',
    {
      id: 'user-demo',
      name: 'Jasur Abdullayev',
      handle: '@jasur_demo',
      email: 'demo@youdube.uz',
      bio: 'Youdube demo ijodkor hisobi. Videolarni yuklash, izoh qoldirish va obuna bo‘lishni sinab ko‘ring.',
      avatarColor: '#F25C05',
      createdAt: '2026-01-15T10:00:00Z',
      subscriptions: ['ch-toshkent-tech', 'ch-code-craft'],
      watchLater: ['vid-samarqand-osh', 'vid-minimal-dizayn'],
      history: [
        { videoId: 'vid-toshkent-hub', watchedAt: '2026-12-10T09:30:00Z' },
      ],
      reactions: {
        'vid-toshkent-hub': 'like',
      },
      passwordHash: demoCreds.hash,
      passwordSalt: demoCreds.salt,
    },
  ],
]);

// --- Auth Middleware ---
function extractUser(req: AuthenticatedRequest): StoredUser | undefined {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return undefined;
  }
  const token = header.slice('Bearer '.length).trim();
  const userId = verifySessionToken(token);
  if (!userId) return undefined;
  return usersStore.get(userId);
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const user = extractUser(req);
  if (!user) {
    res.status(401).json({
      error: 'Ushbu amal uchun hisobga kirishingiz talab etiladi.',
    });
    return;
  }
  req.currentUser = user;
  next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '6mb' }));

  // Baseline security headers (iframe-safe for AI Studio preview)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // --- Health & Architecture Status ---
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      mode: 'demo-express-indexeddb',
      persistence: 'in-memory-session + client-indexeddb-blobs',
    });
  });

  // --- Auth Routes ---
  app.post('/api/auth/register', rateLimit(15, 60_000), (req, res) => {
    const name = sanitizeText(req.body?.name, 60);
    const emailRaw = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (name.length < 2) {
      res.status(400).json({ error: 'Ism kamida 2 ta belgidan iborat bo‘lishi kerak.' });
      return;
    }

    const emailCheck = validateEmailFormat(emailRaw);
    if (!emailCheck.valid) {
      res.status(400).json({ error: emailCheck.error });
      return;
    }

    const pwCheck = validatePasswordStrength(password);
    if (!pwCheck.valid) {
      res.status(400).json({ error: pwCheck.error });
      return;
    }

    for (const existing of usersStore.values()) {
      if (existing.email === emailRaw) {
        res.status(409).json({ error: 'Ushbu elektron pochta allaqachon ro‘yxatdan o‘tgan.' });
        return;
      }
    }

    const userId = `user-${crypto.randomUUID()}`;
    const baseHandle = name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 14) || 'ijodkor';
    const handle = `@${baseHandle}_${userId.slice(-4)}`;
    const colors = ['#F25C05', '#2563EB', '#0D9488', '#7C3AED', '#E11D48', '#D97706'];
    const avatarColor = colors[usersStore.size % colors.length];
    const { hash, salt } = hashPassword(password);

    const newUser: StoredUser = {
      id: userId,
      name,
      handle,
      email: emailRaw,
      bio: 'Youdube hamjamiyatining yangi a’zosi.',
      avatarColor,
      createdAt: new Date().toISOString(),
      subscriptions: [],
      watchLater: [],
      history: [],
      reactions: {},
      passwordHash: hash,
      passwordSalt: salt,
    };

    usersStore.set(userId, newUser);

    // Also register a matching channel for uploads
    channels.set(userId, {
      id: userId,
      name,
      handle,
      bio: newUser.bio,
      joinedAt: newUser.createdAt.slice(0, 10),
      subscribersCount: 1,
      avatarColor,
      verified: false,
    });

    const token = signSessionToken(userId);
    res.status(201).json({ token, user: toPublicUser(newUser) });
  });

  app.post('/api/auth/login', rateLimit(20, 60_000), (req, res) => {
    const emailRaw = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!emailRaw || !password) {
      res.status(400).json({ error: 'Elektron pochta va parolni kiriting.' });
      return;
    }

    let matched: StoredUser | undefined;
    for (const user of usersStore.values()) {
      if (user.email === emailRaw) {
        matched = user;
        break;
      }
    }

    if (!matched || !verifyPassword(password, matched.passwordSalt, matched.passwordHash)) {
      res.status(401).json({ error: 'Elektron pochta yoki parol noto‘g‘ri.' });
      return;
    }

    const token = signSessionToken(matched.id);
    res.json({ token, user: toPublicUser(matched) });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: toPublicUser(req.currentUser!) });
  });

  // --- Channels ---
  app.get('/api/channels', (_req, res) => {
    res.json({ channels: Array.from(channels.values()) });
  });

  app.get('/api/channels/:id', (req, res) => {
    const channel = channels.get(req.params.id);
    if (!channel) {
      res.status(404).json({ error: 'Kanal topilmadi.' });
      return;
    }
    const channelVideos = videos.filter((v) => v.channelId === channel.id);
    res.json({ channel, videos: channelVideos });
  });

  // --- Videos ---
  app.get('/api/videos', (req, res) => {
    const q = typeof req.query.q === 'string' ? sanitizeText(req.query.q, 80).toLowerCase() : '';
    const category = typeof req.query.category === 'string' ? req.query.category : '';
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'newest';

    let result = [...videos];

    if (category && category !== 'Barchasi' && isValidCategory(category)) {
      result = result.filter((v) => v.category === category);
    }

    if (q) {
      result = result.filter(
        (v) =>
          v.title.toLowerCase().includes(q) ||
          v.description.toLowerCase().includes(q) ||
          v.channelName.toLowerCase().includes(q) ||
          v.tags.some((t) => t.toLowerCase().includes(q))
      );
    }

    if (sort === 'views' || sort === 'trending') {
      result.sort((a, b) => b.views + b.likes * 3 - (a.views + a.likes * 3));
    } else {
      result.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }

    res.json({ videos: result });
  });

  app.get('/api/videos/:id', (req, res) => {
    const video = videos.find((v) => v.id === req.params.id);
    if (!video) {
      res.status(404).json({ error: 'Video topilmadi.' });
      return;
    }
    const channel = channels.get(video.channelId) || null;
    const videoComments = commentsStore.filter((c) => c.videoId === video.id);
    res.json({ video, channel, comments: videoComments });
  });

  app.post('/api/videos', requireAuth, rateLimit(10, 60_000), (req: AuthenticatedRequest, res) => {
    const user = req.currentUser!;
    const title = sanitizeText(req.body?.title, 120);
    const description = sanitizeText(req.body?.description, 2000);
    const category = req.body?.category;
    const fileName = sanitizeText(req.body?.fileName, 160);
    const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType : '';
    const sizeBytes = Number(req.body?.sizeBytes);
    const durationSeconds = Math.max(1, Math.min(36000, Math.round(Number(req.body?.durationSeconds) || 30)));
    const localBlobKey = sanitizeText(req.body?.localBlobKey, 80);
    const thumbnailUrl = typeof req.body?.thumbnailUrl === 'string' ? req.body.thumbnailUrl.trim() : '';

    const validation = validateVideoUploadMeta({
      title,
      description,
      category,
      fileName,
      mimeType,
      sizeBytes,
      durationSeconds,
    });

    if (!validation.valid) {
      res.status(400).json({ error: validation.errors[0], details: validation.errors });
      return;
    }

    const safeThumb = isSafeMediaUrl(thumbnailUrl)
      ? thumbnailUrl
      : '/src/assets/images/thumb_coding_studio_1796983102628.jpg';

    if (!channels.has(user.id)) {
      channels.set(user.id, {
        id: user.id,
        name: user.name,
        handle: user.handle,
        bio: user.bio,
        joinedAt: user.createdAt.slice(0, 10),
        subscribersCount: 1,
        avatarColor: user.avatarColor,
        verified: false,
      });
    }

    const newVideo: VideoItem = {
      id: `vid-${crypto.randomUUID().slice(0, 8)}`,
      title,
      description: description || 'Muallif tomonidan tavsif kiritilmagan.',
      category,
      thumbnailUrl: safeThumb,
      sourceType: 'local-indexeddb',
      localBlobKey,
      durationSeconds,
      views: 1,
      likes: 0,
      dislikes: 0,
      helpfulCount: 0,
      channelId: user.id,
      channelName: user.name,
      channelHandle: user.handle,
      channelAvatarColor: user.avatarColor,
      createdAt: new Date().toISOString(),
      tags: [category.toLowerCase(), 'youdube', 'mahalliy'],
      accentPalette: [user.avatarColor, '#18181B'],
    };

    videos.unshift(newVideo);
    res.status(201).json({ video: newVideo });
  });

  app.delete('/api/videos/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.currentUser!;
    const idx = videos.findIndex((v) => v.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Video topilmadi.' });
      return;
    }
    if (videos[idx].channelId !== user.id) {
      res.status(403).json({ error: 'Faqat o‘zingiz yuklagan videoni o‘chirishingiz mumkin.' });
      return;
    }
    const [removed] = videos.splice(idx, 1);
    res.json({ deletedId: removed.id });
  });

  // Record view and update authenticated user's watch history
  app.post('/api/videos/:id/view', (req: AuthenticatedRequest, res) => {
    const video = videos.find((v) => v.id === req.params.id);
    if (!video) {
      res.status(404).json({ error: 'Video topilmadi.' });
      return;
    }
    video.views += 1;

    const user = extractUser(req);
    if (user) {
      user.history = [
        { videoId: video.id, watchedAt: new Date().toISOString() },
        ...user.history.filter((h) => h.videoId !== video.id),
      ].slice(0, 50);
    }

    res.json({ views: video.views });
  });

  // Reactions: like / dislike / helpful
  app.post('/api/videos/:id/react', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.currentUser!;
    const video = videos.find((v) => v.id === req.params.id);
    if (!video) {
      res.status(404).json({ error: 'Video topilmadi.' });
      return;
    }

    const type = req.body?.type as ReactionType | undefined;
    if (type !== 'like' && type !== 'dislike' && type !== 'helpful') {
      res.status(400).json({ error: 'Noto‘g‘ri reaksiya turi.' });
      return;
    }

    const prev = user.reactions[video.id];
    if (prev === 'like') video.likes = Math.max(0, video.likes - 1);
    if (prev === 'dislike') video.dislikes = Math.max(0, video.dislikes - 1);
    if (prev === 'helpful') video.helpfulCount = Math.max(0, video.helpfulCount - 1);

    if (prev === type) {
      delete user.reactions[video.id];
    } else {
      user.reactions[video.id] = type;
      if (type === 'like') video.likes += 1;
      if (type === 'dislike') video.dislikes += 1;
      if (type === 'helpful') video.helpfulCount += 1;
    }

    res.json({
      likes: video.likes,
      dislikes: video.dislikes,
      helpfulCount: video.helpfulCount,
      userReaction: user.reactions[video.id] || null,
      reactions: user.reactions,
    });
  });

  // Comments & Replies
  app.post('/api/videos/:id/comments', requireAuth, rateLimit(25, 60_000), (req: AuthenticatedRequest, res) => {
    const user = req.currentUser!;
    const video = videos.find((v) => v.id === req.params.id);
    if (!video) {
      res.status(404).json({ error: 'Video topilmadi.' });
      return;
    }

    const text = sanitizeText(req.body?.text, 800);
    if (text.length < 2) {
      res.status(400).json({ error: 'Izoh kamida 2 ta belgidan iborat bo‘lishi kerak.' });
      return;
    }

    const newComment: VideoComment = {
      id: `cmt-${crypto.randomUUID().slice(0, 8)}`,
      videoId: video.id,
      authorId: user.id,
      authorName: user.name,
      authorHandle: user.handle,
      text,
      createdAt: new Date().toISOString(),
      likes: 0,
      replies: [],
    };

    commentsStore.unshift(newComment);
    res.status(201).json({ comment: newComment });
  });

  app.post('/api/comments/:commentId/replies', requireAuth, rateLimit(25, 60_000), (req: AuthenticatedRequest, res) => {
    const user = req.currentUser!;
    const comment = commentsStore.find((c) => c.id === req.params.commentId);
    if (!comment) {
      res.status(404).json({ error: 'Izoh topilmadi.' });
      return;
    }

    const text = sanitizeText(req.body?.text, 600);
    if (text.length < 2) {
      res.status(400).json({ error: 'Javob matni kamida 2 ta belgidan iborat bo‘lishi kerak.' });
      return;
    }

    const reply = {
      id: `rep-${crypto.randomUUID().slice(0, 8)}`,
      authorId: user.id,
      authorName: user.name,
      authorHandle: user.handle,
      text,
      createdAt: new Date().toISOString(),
    };

    comment.replies.push(reply);
    res.status(201).json({ reply, comment });
  });

  app.delete('/api/comments/:commentId', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.currentUser!;
    const idx = commentsStore.findIndex((c) => c.id === req.params.commentId);
    if (idx === -1) {
      res.status(404).json({ error: 'Izoh topilmadi.' });
      return;
    }
    if (commentsStore[idx].authorId !== user.id) {
      res.status(403).json({ error: 'Faqat o‘zingiz yozgan izohni o‘chirishingiz mumkin.' });
      return;
    }
    commentsStore.splice(idx, 1);
    res.json({ deletedId: req.params.commentId });
  });

  // Subscriptions & Watch Later & History
  app.post('/api/user/subscriptions/:channelId', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.currentUser!;
    const channel = channels.get(req.params.channelId);
    if (!channel) {
      res.status(404).json({ error: 'Kanal topilmadi.' });
      return;
    }

    const isSub = user.subscriptions.includes(channel.id);
    if (isSub) {
      user.subscriptions = user.subscriptions.filter((id) => id !== channel.id);
      channel.subscribersCount = Math.max(0, channel.subscribersCount - 1);
    } else {
      user.subscriptions.push(channel.id);
      channel.subscribersCount += 1;
    }

    res.json({
      subscribed: !isSub,
      subscribersCount: channel.subscribersCount,
      subscriptions: user.subscriptions,
    });
  });

  app.post('/api/user/watch-later/:videoId', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.currentUser!;
    const video = videos.find((v) => v.id === req.params.videoId);
    if (!video) {
      res.status(404).json({ error: 'Video topilmadi.' });
      return;
    }

    const saved = user.watchLater.includes(video.id);
    if (saved) {
      user.watchLater = user.watchLater.filter((id) => id !== video.id);
    } else {
      user.watchLater.unshift(video.id);
    }

    res.json({ saved: !saved, watchLater: user.watchLater });
  });

  app.delete('/api/user/history', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.currentUser!;
    user.history = [];
    res.json({ history: [] });
  });

  // --- Vite Middleware (Dev) or Static Dist (Prod) ---
  const distDir = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distDir);

  if (isProd) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Youdube server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Youdube server:', err);
  process.exit(1);
});
