/**
 * IndexedDB video blob storage for Demo Mode.
 * Large binary video files are NEVER placed into localStorage (which has a ~5MB synchronous limit).
 */

const DB_NAME = 'youdube_local_media_v1';
const STORE_NAME = 'video_blobs';

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('IndexedDB ochilmadi'));
  });
}

export async function saveVideoBlob(key: string, file: Blob): Promise<void> {
  const db = await openMediaDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(file, key);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Video faylni IndexedDB ga saqlab bo‘lmadi'));
    };
  });
}

export async function getVideoBlobUrl(key: string): Promise<string | null> {
  const db = await openMediaDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(key);
    req.onsuccess = () => {
      db.close();
      const blob = req.result as Blob | undefined;
      if (!blob) {
        resolve(null);
        return;
      }
      resolve(URL.createObjectURL(blob));
    };
    req.onerror = () => {
      db.close();
      reject(req.error || new Error('Video faylni o‘qib bo‘lmadi'));
    };
  });
}

export async function deleteVideoBlob(key: string): Promise<void> {
  const db = await openMediaDb();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(key);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      resolve();
    };
  });
}

/**
 * Extracts duration (in seconds) and an optional JPEG thumbnail frame from a local video File.
 */
export function inspectLocalVideoFile(
  file: File
): Promise<{ durationSeconds: number; thumbnailDataUrl: string | null }> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.src = objectUrl;

    const cleanup = () => {
      URL.revokeObjectURL(objectUrl);
      video.removeAttribute('src');
      video.load();
    };

    video.onloadedmetadata = () => {
      const duration = Number.isFinite(video.duration) && video.duration > 0 ? Math.round(video.duration) : 30;
      const targetTime = Math.min(1.5, Math.max(0.1, duration * 0.15));
      video.currentTime = targetTime;

      video.onseeked = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = 640;
          canvas.height = 360;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
            cleanup();
            resolve({ durationSeconds: duration, thumbnailDataUrl: dataUrl });
            return;
          }
        } catch {
          // Ignore canvas capture error if codec restricts frame read
        }
        cleanup();
        resolve({ durationSeconds: duration, thumbnailDataUrl: null });
      };
    };

    video.onerror = () => {
      cleanup();
      resolve({ durationSeconds: 30, thumbnailDataUrl: null });
    };
  });
}
