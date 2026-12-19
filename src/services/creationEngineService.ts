import * as FileSystem from 'expo-file-system/legacy';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GEMINI_REST_BASE } from './geminiLiveService';
import { createNativePdf } from './nativeHasiBridge';

const CREATION_HISTORY_KEY = 'hasi_creation_history_v1';

export type CreationKind = 'image' | 'poster' | 'pdf' | 'doc' | 'xls' | 'ppt' | 'txt' | 'csv' | 'apk';

export interface CreationHistoryItem {
  id: string;
  kind: CreationKind;
  title: string;
  fileName: string;
  filePath: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface ApkBuildBannerState {
  appName: string;
  status: 'building' | 'ready' | 'failed';
  stageText: string;
  apkPath?: string;
  sizeBytes?: number;
  packageName?: string;
  errorMessage?: string;
}

function getCreationsDir(): string {
  const base = FileSystem.documentDirectory || '';
  return `${base}hasi_creations/`;
}

async function ensureDir(): Promise<string> {
  const dir = getCreationsDir();
  try {
    const info = await FileSystem.getInfoAsync(dir);
    if (!info.exists) {
      await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
    }
  } catch {
    // ignore
  }
  return dir;
}

export async function loadCreationHistory(): Promise<CreationHistoryItem[]> {
  try {
    const raw = await AsyncStorage.getItem(CREATION_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function addCreationHistoryItem(
  item: Omit<CreationHistoryItem, 'id' | 'createdAt'>
): Promise<CreationHistoryItem> {
  const entry: CreationHistoryItem = {
    ...item,
    id: `crt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
  };
  const existing = await loadCreationHistory();
  const next = [entry, ...existing].slice(0, 50);
  await AsyncStorage.setItem(CREATION_HISTORY_KEY, JSON.stringify(next)).catch(() => {});
  return entry;
}

export async function removeCreationHistoryItem(id: string): Promise<void> {
  const existing = await loadCreationHistory();
  const next = existing.filter((i) => i.id !== id);
  await AsyncStorage.setItem(CREATION_HISTORY_KEY, JSON.stringify(next)).catch(() => {});
}

export async function generateRealAiImage(options: {
  apiKey: string;
  prompt: string;
  isAdvertisement?: boolean;
}): Promise<{
  ok: boolean;
  uri?: string;
  base64?: string;
  fileName?: string;
  sizeBytes?: number;
  error?: string;
}> {
  const key = options.apiKey.trim();
  if (!key) {
    return { ok: false, error: 'Gemini API Key is not configured.' };
  }

  const fullPrompt = options.isAdvertisement
    ? `Create a clean, professional graphic design / advertisement poster with crisp typography and balanced layout for: ${options.prompt}`
    : options.prompt;

  // Try Gemini native image generation models
  const imageModels = ['gemini-2.0-flash-exp-image-generation', 'gemini-2.5-flash-image'];
  let b64 = '';
  let mimeType = 'image/png';
  let lastErr = '';

  for (const model of imageModels) {
    try {
      const resp = await fetch(
        `${GEMINI_REST_BASE}/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: fullPrompt }] }],
            generationConfig: {
              responseModalities: ['IMAGE', 'TEXT'],
            },
          }),
        }
      );
      if (!resp.ok) {
        lastErr = `HTTP ${resp.status}`;
        continue;
      }
      const json = await resp.json();
      const parts = json?.candidates?.[0]?.content?.parts;
      if (Array.isArray(parts)) {
        for (const p of parts) {
          if (p?.inlineData?.data) {
            b64 = p.inlineData.data;
            mimeType = p.inlineData.mimeType || 'image/png';
            break;
          }
        }
      }
      if (b64) break;
    } catch (e) {
      lastErr = e instanceof Error ? e.message : 'Network error';
    }
  }

  // Fallback to Imagen 3 predict endpoint if available on key
  if (!b64) {
    try {
      const resp = await fetch(
        `${GEMINI_REST_BASE}/models/imagen-3.0-generate-002:predict?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            instances: [{ prompt: fullPrompt }],
            parameters: { sampleCount: 1 },
          }),
        }
      );
      if (resp.ok) {
        const json = await resp.json();
        const img = json?.predictions?.[0]?.bytesBase64Encoded;
        if (typeof img === 'string' && img) {
          b64 = img;
          mimeType = 'image/png';
        }
      } else {
        lastErr = `Imagen HTTP ${resp.status}`;
      }
    } catch (e) {
      lastErr = e instanceof Error ? e.message : lastErr;
    }
  }

  if (!b64) {
    return {
      ok: false,
      error: `Image generation unavailable for this API key (${lastErr || 'no image returned'}).`,
    };
  }

  const dir = await ensureDir();
  const ext = mimeType.includes('jpeg') ? 'jpg' : 'png';
  const fileName = `hasi_art_${Date.now()}.${ext}`;
  const uri = `${dir}${fileName}`;
  await FileSystem.writeAsStringAsync(uri, b64, {
    encoding: FileSystem.EncodingType.Base64,
  });
  const info = await FileSystem.getInfoAsync(uri);
  const sizeBytes = info.exists && 'size' in info && typeof info.size === 'number' ? info.size : b64.length;

  await addCreationHistoryItem({
    kind: options.isAdvertisement ? 'poster' : 'image',
    title: options.prompt.slice(0, 60),
    fileName,
    filePath: uri,
    mimeType,
    sizeBytes,
  });

  return { ok: true, uri, base64: b64, fileName, sizeBytes };
}

export async function createRealDocumentFile(options: {
  title: string;
  content: string;
  format: 'pdf' | 'doc' | 'xls' | 'ppt' | 'txt' | 'csv';
}): Promise<{
  ok: boolean;
  path?: string;
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
  error?: string;
}> {
  const safeBase = (options.title || 'Hasi_Document')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 40);
  const stamp = Date.now();

  if (options.format === 'pdf') {
    const fileName = `${safeBase}_${stamp}.pdf`;
    const res = await createNativePdf(options.title, options.content, fileName);
    if (!res) {
      return { ok: false, error: 'Native PDF generator unavailable on this platform.' };
    }
    await addCreationHistoryItem({
      kind: 'pdf',
      title: options.title,
      fileName,
      filePath: res.path,
      mimeType: 'application/pdf',
      sizeBytes: res.sizeBytes,
    });
    return {
      ok: true,
      path: res.path,
      fileName,
      mimeType: 'application/pdf',
      sizeBytes: res.sizeBytes,
    };
  }

  const dir = await ensureDir();
  let fileName = `${safeBase}_${stamp}.${options.format}`;
  let payload = options.content;
  let mimeType = 'text/plain';

  if (options.format === 'doc') {
    mimeType = 'application/msword';
    payload = `<html><head><meta charset="utf-8"><title>${options.title}</title></head><body><h1>${options.title}</h1><p>${options.content.replace(/\n/g, '<br/>')}</p></body></html>`;
  } else if (options.format === 'xls') {
    mimeType = 'application/vnd.ms-excel';
    const rows = options.content.split('\n').map((r) => `<tr><td>${r.split(',').join('</td><td>')}</td></tr>`).join('');
    payload = `<html><head><meta charset="utf-8"></head><body><table border="1">${rows}</table></body></html>`;
  } else if (options.format === 'ppt') {
    fileName = `${safeBase}_${stamp}_slides.html`;
    mimeType = 'text/html';
    const slides = options.content
      .split(/\n{2,}/)
      .map(
        (s, i) =>
          `<section style="padding:40px;margin:20px auto;max-width:800px;border-radius:16px;background:#fff;box-shadow:0 4px 20px rgba(0,0,0,0.08)"><h2>Slide ${i + 1}</h2><p>${s.replace(/\n/g, '<br/>')}</p></section>`
      )
      .join('');
    payload = `<html><head><meta charset="utf-8"><title>${options.title}</title></head><body style="font-family:sans-serif;background:#fdf2f8">${slides}</body></html>`;
  } else if (options.format === 'csv') {
    mimeType = 'text/csv';
  }

  const path = `${dir}${fileName}`;
  await FileSystem.writeAsStringAsync(path, payload, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  const info = await FileSystem.getInfoAsync(path);
  const sizeBytes = info.exists && 'size' in info && typeof info.size === 'number' ? info.size : payload.length;

  await addCreationHistoryItem({
    kind: options.format,
    title: options.title,
    fileName,
    filePath: path,
    mimeType,
    sizeBytes,
  });

  return { ok: true, path, fileName, mimeType, sizeBytes };
}
