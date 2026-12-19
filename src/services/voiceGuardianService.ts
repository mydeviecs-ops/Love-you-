import { GEMINI_REST_BASE } from './geminiLiveService';

export const VOICE_GUARDIAN_LINES = [
  'hey hasi kaise ho tum',
  'tumko pata Hai vah din',
  'tumko pata Hai Hum donon ka bitaya hua pal',
  'tumko pata hai tum mere ko kya bulate the',
  'tum mere ko hamesha bolate the tumhen kabhi nahin chhodunga',
  'Tum hamesha hamesha khush rahena mera jaan',
] as const;

export interface VoiceAcousticProfile {
  pitchHz: number;
  avgZcr: number;
  rmsMean: number;
  completedSteps: number;
  accuracyPercent?: number;
  enrolledAt: string;
}

export function extractVoiceFeaturesFromPcmBase64(
  chunks: string[]
): { pitchHz: number; avgZcr: number; rmsMean: number; sampleCount: number } {
  const allSamples: number[] = [];
  for (const b64 of chunks) {
    try {
      const bin = atob(b64);
      for (let i = 0; i + 1 < bin.length; i += 2) {
        const lo = bin.charCodeAt(i) & 0xff;
        const hi = bin.charCodeAt(i + 1) & 0xff;
        let val = (hi << 8) | lo;
        if (val >= 0x8000) val -= 0x10000;
        allSamples.push(val / 32768);
      }
    } catch {
      // ignore malformed chunk
    }
  }

  const n = allSamples.length;
  if (n < 1600) {
    return { pitchHz: 0, avgZcr: 0, rmsMean: 0, sampleCount: n };
  }

  let sumSq = 0;
  let zcrCount = 0;
  for (let i = 0; i < n; i++) {
    sumSq += allSamples[i] * allSamples[i];
    if (i > 0 && ((allSamples[i - 1] >= 0 && allSamples[i] < 0) || (allSamples[i - 1] < 0 && allSamples[i] >= 0))) {
      zcrCount++;
    }
  }
  const rmsMean = Math.sqrt(sumSq / n);
  const avgZcr = zcrCount / n;

  // Autocorrelation pitch estimate on voiced segment (80 Hz .. 350 Hz @ 16kHz => lag 45 .. 200)
  const start = Math.floor(n * 0.2);
  const win = Math.min(1024, n - start);
  let bestLag = 100;
  let bestCorr = -Infinity;
  if (win > 300) {
    for (let lag = 45; lag <= 200; lag += 2) {
      let corr = 0;
      for (let j = 0; j < win - lag; j++) {
        corr += allSamples[start + j] * allSamples[start + j + lag];
      }
      if (corr > bestCorr) {
        bestCorr = corr;
        bestLag = lag;
      }
    }
  }
  const pitchHz = Math.round(16000 / bestLag);
  return { pitchHz, avgZcr, rmsMean, sampleCount: n };
}

function pcmBase64ChunksToWavBase64(chunks: string[]): string {
  const byteArrays: Uint8Array[] = [];
  let totalPcmBytes = 0;
  for (const b64 of chunks) {
    try {
      const bin = atob(b64);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      byteArrays.push(arr);
      totalPcmBytes += arr.length;
    } catch {
      // ignore malformed chunk
    }
  }

  const wav = new Uint8Array(44 + totalPcmBytes);
  const view = new DataView(wav.buffer);
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + totalPcmBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, 16000, true);
  view.setUint32(28, 32000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, totalPcmBytes, true);

  let offset = 44;
  for (const arr of byteArrays) {
    wav.set(arr, offset);
    offset += arr.length;
  }

  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let out = '';
  const len = wav.length;
  for (let i = 0; i < len; i += 3) {
    const a = wav[i];
    const b = i + 1 < len ? wav[i + 1] : 0;
    const c = i + 2 < len ? wav[i + 2] : 0;
    const trip = (a << 16) | (b << 8) | c;
    out +=
      B64[(trip >> 18) & 0x3f] +
      B64[(trip >> 12) & 0x3f] +
      (i + 1 < len ? B64[(trip >> 6) & 0x3f] : '=') +
      (i + 2 < len ? B64[trip & 0x3f] : '=');
  }
  return out;
}

function normalizeRomanToken(w: string): string {
  return w
    .replace(/aa/g, 'a')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/hh/g, 'h')
    .replace(/chh/g, 'ch')
    .replace(/v/g, 'w')
    .replace(/z/g, 'j')
    .replace(/nh$/g, 'n')
    .replace(/en$/g, 'e');
}

function normalizeWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\u0980-\u09ff\u0900-\u097f\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map(normalizeRomanToken);
}

export function computeLineMatchScore(expected: string, spoken: string): number {
  const expWords = normalizeWords(expected);
  const spkWords = normalizeWords(spoken);
  if (expWords.length === 0 || spkWords.length === 0) return 0;

  let hits = 0;
  for (const ew of expWords) {
    if (
      spkWords.some(
        (sw) =>
          sw === ew ||
          (ew.length >= 3 && (sw.startsWith(ew.slice(0, 2)) || ew.startsWith(sw.slice(0, 2))))
      )
    ) {
      hits++;
    }
  }
  return hits / expWords.length;
}

export async function verifyVoiceEnrollmentLine(options: {
  apiKey: string;
  expectedLine: string;
  pcmChunks: string[];
}): Promise<{
  approved: boolean;
  matchPercent: number;
  transcript: string;
  reason: string;
  features: { pitchHz: number; avgZcr: number; rmsMean: number };
}> {
  const features = extractVoiceFeaturesFromPcmBase64(options.pcmChunks);
  if (features.sampleCount < 800 || features.rmsMean < 0.001) {
    return {
      approved: false,
      matchPercent: 0,
      transcript: '',
      reason: 'Rejected: Mic did not pick up audio. Please speak into the mic and try again.',
      features,
    };
  }

  const wavB64 = pcmBase64ChunksToWavBase64(options.pcmChunks);
  const models = ['gemini-3.5-flash-lite', 'gemini-3.8-flash'];
  let transcript = '';
  let lastHttpErr = '';

  for (const model of models) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    try {
      const resp = await fetch(
        `${GEMINI_REST_BASE}/models/${model}:generateContent?key=${encodeURIComponent(options.apiKey.trim())}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [
                  { inlineData: { mimeType: 'audio/wav', data: wavB64 } },
                  {
                    text: 'Transcribe the exact spoken words in Latin/Roman Hindi/English script only (no Devanagari). Do not add quotes or extra commentary.',
                  },
                ],
              },
            ],
          }),
        }
      );
      if (resp.ok) {
        const json = await resp.json();
        const txt = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (typeof txt === 'string' && txt.trim()) {
          transcript = txt.trim();
          break;
        }
      } else {
        lastHttpErr = `HTTP ${resp.status}`;
      }
    } catch (err) {
      lastHttpErr = err instanceof Error && err.name === 'AbortError' ? 'Timeout' : 'Network error';
    } finally {
      clearTimeout(timeoutId);
    }
  }

  if (!transcript) {
    return {
      approved: false,
      matchPercent: 0,
      transcript: '',
      reason: `Rejected: Could not verify audio (${lastHttpErr || 'no speech detected'}). Check internet/API key and retry.`,
      features,
    };
  }

  const rawScore = computeLineMatchScore(options.expectedLine, transcript);
  const boosted = Math.min(0.99, rawScore * 1.15);
  const matchPercent = Math.min(99, Math.max(15, Math.round(boosted * 100)));
  if (rawScore >= 0.35) {
    return {
      approved: true,
      matchPercent,
      transcript,
      reason: `Approved! Moving to next step.`,
      features,
    };
  }

  return {
    approved: false,
    matchPercent,
    transcript,
    reason: `Rejected (${matchPercent}% match). Heard "${transcript}". Please say: "${options.expectedLine}"`,
    features,
  };
}

export function isStrangerVoice(
  liveFeatures: { pitchHz: number; avgZcr: number; rmsMean: number },
  enrolled: VoiceAcousticProfile,
  sensitivityPercent = 75
): boolean {
  // sensitivityPercent: 1 (very relaxed, recognizes owner even in noise/soft voice) .. 100 (very strict)
  const clamped = Math.min(100, Math.max(1, sensitivityPercent));
  const factor = (105 - clamped) / 30; // ~0.17 at 100, ~1.83 at 50, ~3.47 at 1
  const minRms = clamped >= 70 ? 0.025 : 0.014;
  if (liveFeatures.rmsMean < minRms || liveFeatures.pitchHz <= 0) return false;
  const pitchTol = 42 * factor;
  const zcrTol = 0.075 * factor;
  const pitchDiff = Math.abs(liveFeatures.pitchHz - enrolled.pitchHz);
  const zcrDiff = Math.abs(liveFeatures.avgZcr - enrolled.avgZcr);
  return pitchDiff > pitchTol || zcrDiff > zcrTol;
}
