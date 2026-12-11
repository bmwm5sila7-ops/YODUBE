/**
 * Youdube Production Backend Adapter Blueprint
 *
 * Hozirgi Demo Rejim:
 *   - Autentifikatsiya va metama'lumotlar: Express (`server.ts`) + scrypt + HMAC Bearer token
 *   - Yuklangan video fayllar: Brauzer IndexedDB (`localVideoStore.ts`) — localStorage ishlatilmaydi
 *
 * Haqiqiy ko'p foydalanuvchili ishlab chiqarish (Production) muhiti uchun quyidagi
 * Firebase yoki Supabase adapterlaridan birini ulash tavsiya etiladi.
 */

export interface BackendCapabilityStatus {
  feature: string;
  demoMode: string;
  productionRequirement: string;
  readyInDemo: boolean;
}

export const YOUDUBE_ARCHITECTURE_MATRIX: BackendCapabilityStatus[] = [
  {
    feature: 'Ro‘yxatdan o‘tish va kirish (Auth)',
    demoMode: 'Express serverda scrypt parol xeshlash va HMAC sessiya tokeni',
    productionRequirement: 'Firebase Authentication yoki Supabase Auth (doimiy DB bilan)',
    readyInDemo: true,
  },
  {
    feature: 'Video yuklash va saqlash',
    demoMode: 'MIME/hajm tekshiruvi + brauzer IndexedDB (maks. 100 MB, mahalliy ko‘rish)',
    productionRequirement: 'Firebase Storage / Supabase Storage / S3 + HLS transcoding CDN',
    readyInDemo: true,
  },
  {
    feature: 'Umumiy video almashish (boshqa qurilmalar)',
    demoMode: 'Server xotirasidagi demo katalog (server qayta yonsa tozalanadi)',
    productionRequirement: 'Cloud Firestore / PostgreSQL + tashqi object storage URL',
    readyInDemo: false,
  },
  {
    feature: 'Izohlar, javoblar, layk va obunalar',
    demoMode: 'Express REST API + XSS filtri + server-side huquq tekshiruvi',
    productionRequirement: 'Firestore Security Rules yoki Supabase Row-Level Security (RLS)',
    readyInDemo: true,
  },
  {
    feature: 'Ko‘rish tarixi va Keyinroq ko‘rish',
    demoMode: 'Foydalanuvchi sessiyasiga bog‘langan server ro‘yxati + mahalliy kesh',
    productionRequirement: 'PostgreSQL / Firestore foydalanuvchi hujjati',
    readyInDemo: true,
  },
];

export const FIREBASE_SETUP_SNIPPET = `// 1. Kerakli paket: npm install firebase
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage, ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';

// Eslatma: faqat public browser config VITE_* da bo'ladi, maxfiy kalitlar serverda qoladi.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

export async function uploadVideoToFirebase(file: File, userId: string) {
  const safePath = \`videos/\${userId}/\${Date.now()}-\${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}\`;
  const storageRef = ref(storage, safePath);
  const task = await uploadBytesResumable(storageRef, file, { contentType: file.type });
  return getDownloadURL(task.ref);
}`;

export const SUPABASE_SETUP_SNIPPET = `// 1. Kerakli paket: npm install @supabase/supabase-js
import { createClient } from '@supabase/supabase-js';

// Eslatma: Service Role Key HECH QACHON frontendga qo'yilmaydi, faqat ANON_KEY!
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

export async function uploadVideoToSupabase(file: File, userId: string) {
  const filePath = \`\${userId}/\${Date.now()}-\${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}\`;
  const { error } = await supabase.storage
    .from('youdube-videos')
    .upload(filePath, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  const { data } = supabase.storage.from('youdube-videos').getPublicUrl(filePath);
  return data.publicUrl;
}`;

export const FIRESTORE_RULES_SNIPPET = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /videos/{videoId} {
      allow read: if true;
      allow create: if request.auth != null
        && request.resource.data.channelId == request.auth.uid
        && request.resource.data.title.size() >= 3
        && request.resource.data.title.size() <= 120;
      allow delete: if request.auth != null && resource.data.channelId == request.auth.uid;
    }
  }
}`;
