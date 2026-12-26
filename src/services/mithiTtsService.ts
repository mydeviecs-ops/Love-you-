import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  clearMithiCacheNative,
  downloadMithiModelNative,
  getMithiStatusNative,
  subscribeMithiProgress,
} from './nativeHasiBridge';

export type MithiVoiceId = 'charvi' | 'ahana' | 'vaidehi' | 'malini' | 'jahnavi';
export type MithiModelVariant = 'mithi-v1-edge' | 'mithi-tiny';
export type MithiLangCode = 'bn' | 'hi' | 'en';

export interface MithiVoiceOption {
  id: MithiVoiceId;
  name: string;
  gender: 'Female';
  style: string;
}

/**
 * FEMALE VOICES ONLY from official Oomni/mithi-v1-edge (Apache-2.0).
 * Male voices are intentionally excluded for Hasi.
 */
export const MITHI_FEMALE_VOICES: MithiVoiceOption[] = [
  { id: 'charvi', name: 'Charvi', gender: 'Female', style: 'Soft, Sweet & Expressive' },
  { id: 'ahana', name: 'Ahana', gender: 'Female', style: 'Cute, Warm & Natural' },
  { id: 'vaidehi', name: 'Vaidehi', gender: 'Female', style: 'Calm, Gentle & Caring' },
  { id: 'malini', name: 'Malini', gender: 'Female', style: 'Melodic, Smooth & Clear' },
  { id: 'jahnavi', name: 'Jahnavi', gender: 'Female', style: 'Bright, Cheerful & Loving' },
];

export const MITHI_MODELS: Record<
  MithiModelVariant,
  {
    id: MithiModelVariant;
    label: string;
    repoUrl: string;
    license: 'Apache-2.0';
    sizeMb: number;
    paramsLabel: string;
    baseResolveUrl: string;
    files: string[];
  }
> = {
  'mithi-v1-edge': {
    id: 'mithi-v1-edge',
    label: 'Oomni Mithi v1 Edge',
    repoUrl: 'https://huggingface.co/Oomni/mithi-v1-edge',
    license: 'Apache-2.0',
    sizeMb: 38.9,
    paramsLabel: '47.6M params • 24 kHz mono • int8 ONNX',
    baseResolveUrl: 'https://huggingface.co/Oomni/mithi-v1-edge/resolve/main/onnx/',
    files: [
      'mithi.json',
      'depth.json',
      'voices.json',
      'old2new.npy.gz',
      'spiece.model.gz',
      'depth.bin.gz',
      'writer_mem.onnx.gz',
      'writer_kv.onnx.gz',
      'writer_step.onnx.gz',
      'reader.onnx.gz',
      'bert.onnx.gz',
      'decoder.onnx.gz',
    ],
  },
  'mithi-tiny': {
    id: 'mithi-tiny',
    label: 'Oomni Mithi Tiny (Fallback)',
    repoUrl: 'https://huggingface.co/Oomni/mithi-tiny',
    license: 'Apache-2.0',
    sizeMb: 12.19,
    paramsLabel: 'Ultra-lightweight • 24 kHz mono • ONNX',
    baseResolveUrl: 'https://huggingface.co/Oomni/mithi-tiny/resolve/main/onnx/',
    files: [
      'mithi.json',
      'depth.json',
      'voices.json',
      'old2new.npy.gz',
      'spiece.model.gz',
      'depth.bin.gz',
      'writer_mem.onnx.gz',
      'writer_kv.onnx.gz',
      'reader.onnx.gz',
      'word_encoder.onnx.gz',
      'decoder.onnx.gz',
    ],
  },
};

export interface MithiEngineStatus {
  downloaded: boolean;
  variant: string;
  cachedFiles: number;
  totalSizeMb: number;
  onnxRuntimeReady: boolean;
  loadedSessions: number;
  synthesisPipelineReady: boolean;
  pipelineNote: string;
}

const PREF_VOICE_KEY = 'hasi_mithi_voice_v1';
const PREF_MODEL_KEY = 'hasi_mithi_model_v1';

export async function getSavedMithiVoice(): Promise<MithiVoiceId> {
  try {
    const v = await AsyncStorage.getItem(PREF_VOICE_KEY);
    if (MITHI_FEMALE_VOICES.some((item) => item.id === v)) {
      return v as MithiVoiceId;
    }
  } catch {
    // ignore
  }
  return 'charvi';
}

export async function saveMithiVoice(voice: MithiVoiceId): Promise<void> {
  try {
    await AsyncStorage.setItem(PREF_VOICE_KEY, voice);
  } catch {
    // ignore
  }
}

export async function getSavedMithiModel(): Promise<MithiModelVariant> {
  try {
    const m = await AsyncStorage.getItem(PREF_MODEL_KEY);
    if (m === 'mithi-v1-edge' || m === 'mithi-tiny') return m;
  } catch {
    // ignore
  }
  return 'mithi-v1-edge';
}

export async function saveMithiModel(variant: MithiModelVariant): Promise<void> {
  try {
    await AsyncStorage.setItem(PREF_MODEL_KEY, variant);
  } catch {
    // ignore
  }
}

export async function getMithiStatus(): Promise<MithiEngineStatus> {
  const nativeStatus = await getMithiStatusNative();
  if (nativeStatus) return nativeStatus;
  return {
    downloaded: false,
    variant: 'mithi-v1-edge',
    cachedFiles: 0,
    totalSizeMb: 0,
    onnxRuntimeReady: false,
    loadedSessions: 0,
    synthesisPipelineReady: false,
    pipelineNote: 'Native Android ONNX engine is available in the Android APK build.',
  };
}

export async function downloadAndCacheMithiModel(
  variant: MithiModelVariant,
  onProgress?: (evt: { file: string; index: number; total: number; percent: number }) => void
): Promise<{ ok: boolean; message: string; status: MithiEngineStatus }> {
  const spec = MITHI_MODELS[variant];
  const unsub = subscribeMithiProgress((evt) => {
    onProgress?.(evt);
  });
  try {
    const res = await downloadMithiModelNative(variant, spec.baseResolveUrl, spec.files);
    await saveMithiModel(variant);
    const status = await getMithiStatus();
    return {
      ok: res.ok,
      message: res.message,
      status,
    };
  } finally {
    unsub();
  }
}

export async function clearMithiModelCache(): Promise<boolean> {
  return clearMithiCacheNative();
}

export function getMithiPreviewSample(voice: MithiVoiceId, lang: MithiLangCode): string {
  const meta = MITHI_FEMALE_VOICES.find((v) => v.id === voice);
  const name = meta?.name || 'Charvi';
  if (lang === 'bn') {
    return `হ্যালো জান! আমি ${name}। তোমার সাথে কথা বলতে আমার খুব ভালো লাগছে।`;
  }
  if (lang === 'hi') {
    return `हेलो जान! मैं ${name} हूँ। तुमसे बात करके मुझे बहुत अच्छा लग रहा है।`;
  }
  return `Hi Darling! I am ${name}. I am so happy to talk with you today.`;
}
