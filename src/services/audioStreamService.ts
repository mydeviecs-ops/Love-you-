import { Platform } from 'react-native';

export interface AudioCaptureCallbacks {
  onPcmChunk: (base64Pcm16k: string) => void;
  onVolumeLevel?: (level01: number) => void;
  onError?: (message: string) => void;
}

/**
 * Handles real-time 16 kHz 16-bit LE mono PCM microphone capture
 * and 24 kHz 16-bit LE mono PCM audio output playback for Gemini 3.8 Live.
 */
class AudioStreamService {
  private captureContext: AudioContext | null = null;
  private playbackContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private nextPlayTime = 0;
  private activeSources: Set<AudioBufferSourceNode> = new Set();
  private capturing = false;

  public isWebAudioSupported(): boolean {
    return (
      Platform.OS === 'web' &&
      typeof window !== 'undefined' &&
      typeof navigator !== 'undefined' &&
      !!navigator.mediaDevices?.getUserMedia
    );
  }

  public isCapturing(): boolean {
    return this.capturing;
  }

  public async startCapture(callbacks: AudioCaptureCallbacks): Promise<void> {
    if (this.capturing) return;

    if (!this.isWebAudioSupported()) {
      const msg =
        'Live PCM microphone streaming requires Web Audio API (browser) or a custom native audio bridge on mobile.';
      callbacks.onError?.(msg);
      throw new Error(msg);
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      this.mediaStream = stream;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;

      const ctx = new AudioCtx();
      this.captureContext = ctx;
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      const source = ctx.createMediaStreamSource(stream);
      this.sourceNode = source;

      const bufferSize = 4096;
      const processor = ctx.createScriptProcessor(bufferSize, 1, 1);
      this.processorNode = processor;

      const inputSampleRate = ctx.sampleRate;
      const targetSampleRate = 16000;

      processor.onaudioprocess = (event) => {
        if (!this.capturing) return;
        const inputData = event.inputBuffer.getChannelData(0);

        // Compute RMS volume for orb pulse animation
        let sumSq = 0;
        for (let i = 0; i < inputData.length; i++) {
          sumSq += inputData[i] * inputData[i];
        }
        const rms = Math.sqrt(sumSq / inputData.length);
        callbacks.onVolumeLevel?.(Math.min(1, rms * 5));

        const downsampled = downsampleFloat32(
          inputData,
          inputSampleRate,
          targetSampleRate
        );
        const pcmInt16 = float32ToInt16(downsampled);
        const base64 = uint8ToBase64(new Uint8Array(pcmInt16.buffer));
        callbacks.onPcmChunk(base64);
      };

      // Connect through a zero-gain node so ScriptProcessor fires without mic echo
      const silentGain = ctx.createGain();
      silentGain.gain.value = 0;
      source.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(ctx.destination);

      this.capturing = true;
    } catch (err) {
      this.stopCapture();
      const msg =
        err instanceof Error
          ? err.message
          : 'Microphone permission denied or unavailable.';
      callbacks.onError?.(msg);
      throw new Error(msg);
    }
  }

  public stopCapture(): void {
    this.capturing = false;
    if (this.processorNode) {
      try {
        this.processorNode.disconnect();
      } catch {
        // ignore
      }
      this.processorNode.onaudioprocess = null;
      this.processorNode = null;
    }
    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect();
      } catch {
        // ignore
      }
      this.sourceNode = null;
    }
    if (this.mediaStream) {
      for (const track of this.mediaStream.getTracks()) {
        track.stop();
      }
      this.mediaStream = null;
    }
    if (this.captureContext) {
      this.captureContext.close().catch(() => {});
      this.captureContext = null;
    }
  }

  /**
   * Decodes and schedules 24 kHz 16-bit LE mono PCM audio output chunks from Gemini 3.8 Live.
   */
  public enqueuePcm24k(
    base64Pcm: string,
    onOutputVolume?: (level01: number) => void
  ): void {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;

    if (!this.playbackContext || this.playbackContext.state === 'closed') {
      this.playbackContext = new AudioCtx({ sampleRate: 24000 });
      this.nextPlayTime = 0;
    }

    const ctx = this.playbackContext;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const bytes = base64ToUint8(base64Pcm);
    const sampleCount = Math.floor(bytes.byteLength / 2);
    if (sampleCount === 0) return;

    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const float32 = new Float32Array(sampleCount);
    let sumSq = 0;
    for (let i = 0; i < sampleCount; i++) {
      const int16 = view.getInt16(i * 2, true);
      const val = int16 / 32768;
      float32[i] = val;
      sumSq += val * val;
    }

    if (onOutputVolume) {
      const rms = Math.sqrt(sumSq / sampleCount);
      onOutputVolume(Math.min(1, rms * 4.5));
    }

    const audioBuffer = ctx.createBuffer(1, sampleCount, 24000);
    audioBuffer.copyToChannel(float32, 0);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    const startAt = Math.max(now + 0.02, this.nextPlayTime);
    this.nextPlayTime = startAt + audioBuffer.duration;

    this.activeSources.add(source);
    source.onended = () => {
      this.activeSources.delete(source);
    };
    source.start(startAt);
  }

  /**
   * Immediately flushes queued output audio when the user interrupts Hasi (barge-in).
   */
  public interruptPlayback(): void {
    for (const source of this.activeSources) {
      try {
        source.stop();
      } catch {
        // ignore
      }
    }
    this.activeSources.clear();
    if (this.playbackContext) {
      this.nextPlayTime = this.playbackContext.currentTime;
    } else {
      this.nextPlayTime = 0;
    }
  }

  public dispose(): void {
    this.stopCapture();
    this.interruptPlayback();
    if (this.playbackContext) {
      this.playbackContext.close().catch(() => {});
      this.playbackContext = null;
    }
  }
}

export const audioStreamService = new AudioStreamService();

function downsampleFloat32(
  buffer: Float32Array,
  inRate: number,
  outRate: number
): Float32Array {
  if (outRate >= inRate) return buffer;
  const ratio = inRate / outRate;
  const newLength = Math.round(buffer.length / ratio);
  const result = new Float32Array(newLength);
  let offsetResult = 0;
  let offsetBuffer = 0;
  while (offsetResult < result.length) {
    const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer && i < buffer.length; i++) {
      accum += buffer[i];
      count++;
    }
    result[offsetResult] = count > 0 ? accum / count : 0;
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }
  return result;
}

function float32ToInt16(float32: Float32Array): Int16Array {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  return int16;
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...sub);
  }
  return btoa(binary);
}

function base64ToUint8(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}
