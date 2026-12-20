import { Platform } from 'react-native';
import {
  isNativeHasiAvailable,
  startNativePcmMic,
  stopNativePcmMic,
  subscribeNativePcmChunk,
} from './nativeHasiBridge';

export interface AudioCaptureCallbacks {
  onPcmChunk: (base64Pcm16k: string) => void;
  onVolumeLevel?: (level01: number) => void;
  onSpeechActivity?: () => void;
  onError?: (message: string) => void;
}

export interface ForegroundNotificationCallbacks {
  onMuteToggle?: () => void;
  onStop?: () => void;
}

type NativeAudioApiModule = typeof import('react-native-audio-api');

/**
 * Cross-platform real-time 16 kHz mono 16-bit PCM microphone capture
 * and 24 kHz mono 16-bit PCM voice playback for Gemini 3.8 Live.
 * - On Android / iOS: powered by `react-native-audio-api` (AudioRecorder + AudioBufferQueueSourceNode + RecordingNotificationManager).
 * - On Web: powered by browser Web Audio API.
 */
class AudioStreamService {
  // Web Audio state
  private webCaptureCtx: AudioContext | null = null;
  private webPlaybackCtx: AudioContext | null = null;
  private webMediaStream: MediaStream | null = null;
  private webProcessor: ScriptProcessorNode | null = null;
  private webSource: MediaStreamAudioSourceNode | null = null;
  private webNextPlayTime = 0;
  private webActiveSources: Set<AudioBufferSourceNode> = new Set();

  // Native Audio API state
  private nativeMod: NativeAudioApiModule | null = null;
  private nativeRecorder: InstanceType<NativeAudioApiModule['AudioRecorder']> | null = null;
  private nativePlaybackCtx: InstanceType<NativeAudioApiModule['AudioContext']> | null = null;
  private nativeQueueNode: InstanceType<NativeAudioApiModule['AudioBufferQueueSourceNode']> | null = null;
  private nativeQueueStarted = false;
  private nativeEnqueueChain: Promise<void> = Promise.resolve();
  private playbackGeneration = 0;
  private nativePcmUnsub: (() => void) | null = null;
  private notifSubscriptions: Array<{ remove: () => void }> = [];
  private notifActive = false;

  private capturing = false;
  private echoGuard = true;
  private muted = false;
  private speaking = false;
  private speakingUntil = 0;
  private playbackEndsAtMs = 0;
  private pendingPcmChunks: Uint8Array[] = [];
  private pendingPcmBytes = 0;
  private pendingFlushTimer: ReturnType<typeof setTimeout> | null = null;
  private residualByte: number | null = null;
  private lastOutputVolumeCb: ((level01: number) => void) | undefined = undefined;
  private static readonly MIN_CHUNK_BYTES = 4800; // 100ms @ 24kHz 16-bit mono
  private static readonly PREBUFFER_BYTES = 9600; // 200ms jitter pre-buffer before start()

  private getNativeApi(): NativeAudioApiModule | null {
    if (Platform.OS === 'web') return null;
    if (!this.nativeMod) {
      // Dynamic require keeps Web bundles completely clean
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      this.nativeMod = require('react-native-audio-api') as NativeAudioApiModule;
    }
    return this.nativeMod;
  }

  public setEchoGuard(enabled: boolean): void {
    this.echoGuard = enabled;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public setSpeakingState(isSpeaking: boolean): void {
    if (this.speaking && !isSpeaking) {
      this.speakingUntil = Date.now() + 900;
    }
    if (isSpeaking) {
      this.speakingUntil = 0;
    }
    this.speaking = isSpeaking;
  }

  public getRemainingPlaybackMs(): number {
    return Math.max(0, this.playbackEndsAtMs - Date.now());
  }

  private shouldSuppressUpload(): boolean {
    if (this.muted) return true;
    const now = Date.now();
    if (
      this.echoGuard &&
      (this.speaking || now < this.speakingUntil || now < this.playbackEndsAtMs + 650)
    ) {
      return true;
    }
    return false;
  }

  public isSupported(): boolean {
    if (Platform.OS === 'web') {
      return (
        typeof window !== 'undefined' &&
        typeof navigator !== 'undefined' &&
        !!navigator.mediaDevices?.getUserMedia
      );
    }
    try {
      return !!this.getNativeApi()?.AudioRecorder;
    } catch {
      return false;
    }
  }

  public isCapturing(): boolean {
    return this.capturing;
  }

  public async showForegroundNotification(
    contentText: string,
    muted: boolean,
    callbacks?: ForegroundNotificationCallbacks
  ): Promise<void> {
    if (Platform.OS !== 'android') return;
    const api = this.getNativeApi();
    const mgr = api?.RecordingNotificationManager;
    if (!mgr) return;

    try {
      if (this.notifSubscriptions.length === 0 && callbacks) {
        const subPause = mgr.addEventListener('recordingNotificationPause', () => {
          callbacks.onMuteToggle?.();
        });
        const subResume = mgr.addEventListener('recordingNotificationResume', () => {
          callbacks.onMuteToggle?.();
        });
        const subStop = mgr.addEventListener('recordingNotificationStop', () => {
          callbacks.onStop?.();
        });
        if (subPause) this.notifSubscriptions.push(subPause);
        if (subResume) this.notifSubscriptions.push(subResume);
        if (subStop) this.notifSubscriptions.push(subStop);
      }

      await mgr.show({
        title: 'Hasi',
        contentText,
        paused: muted,
        showStopAction: true,
        dismissible: false,
        pauseActionTitle: 'Mute',
        resumeActionTitle: 'Unmute',
        stopActionTitle: 'Stop',
      });
      this.notifActive = true;
    } catch {
      // ignore if notification permission not yet granted
    }
  }

  public async hideForegroundNotification(): Promise<void> {
    if (Platform.OS !== 'android' || !this.notifActive) return;
    const api = this.getNativeApi();
    const mgr = api?.RecordingNotificationManager;
    try {
      await mgr?.hide();
    } catch {
      // ignore
    } finally {
      this.notifActive = false;
      for (const s of this.notifSubscriptions) {
        try {
          s.remove();
        } catch {
          // ignore
        }
      }
      this.notifSubscriptions = [];
    }
  }

  public async startCapture(callbacks: AudioCaptureCallbacks): Promise<void> {
    if (this.capturing) return;

    if (Platform.OS === 'web') {
      await this.startWebCapture(callbacks);
      return;
    }

    await this.startNativeCapture(callbacks);
  }

  private async startNativeCapture(
    callbacks: AudioCaptureCallbacks
  ): Promise<void> {
    const api = this.getNativeApi();
    if (!api) {
      const msg = 'Native audio engine is not available on this build.';
      callbacks.onError?.(msg);
      throw new Error(msg);
    }

    try {
      const permStatus = await api.AudioManager.requestRecordingPermissions();
      if (permStatus !== 'Granted') {
        const msg =
          'Microphone permission was denied by Android. Enable Mic permission in Settings → App Permissions.';
        callbacks.onError?.(msg);
        throw new Error(msg);
      }

      if (Platform.OS === 'android' && isNativeHasiAvailable()) {
        if (this.nativePcmUnsub) {
          this.nativePcmUnsub();
          this.nativePcmUnsub = null;
        }
        this.nativePcmUnsub = subscribeNativePcmChunk(({ base64, level }) => {
          if (!this.capturing) return;
          callbacks.onVolumeLevel?.(this.muted ? 0 : level);
          if (this.shouldSuppressUpload()) return;
          if (level > 0.06) {
            callbacks.onSpeechActivity?.();
          }
          callbacks.onPcmChunk(base64);
        });
        const started = await startNativePcmMic();
        if (started) {
          this.capturing = true;
          return;
        }
        if (this.nativePcmUnsub) {
          this.nativePcmUnsub();
          this.nativePcmUnsub = null;
        }
      }

      api.AudioManager.setSystemOptions({
        ios: { category: 'playAndRecord', mode: 'voiceChat' },
      });
      api.AudioManager.observeAudioInterruptions('gainTransient');

      await api.AudioManager.setAudioSessionActivity(true);

      const recorder = new api.AudioRecorder({
        androidInputPreset: 'voiceRecognition',
        iosVoiceProcessing: true,
      });
      this.nativeRecorder = recorder;

      recorder.onError((err) => {
        this.stopCapture();
        callbacks.onError?.(err.message || 'Native audio recorder error.');
      });

      const readyRes = recorder.onAudioReady(
        {
          sampleRate: 16000,
          bufferLength: 1280,
          channelCount: 1,
        },
        (event) => {
          if (!this.capturing) return;
          const samples = event.buffer.getChannelData(0);
          if (!samples || samples.length === 0) return;

          let sumSq = 0;
          for (let i = 0; i < samples.length; i++) {
            sumSq += samples[i] * samples[i];
          }
          const rms = Math.sqrt(sumSq / samples.length);
          const level = Math.min(1, rms * 5.5);
          callbacks.onVolumeLevel?.(this.muted ? 0 : level);

          if (this.shouldSuppressUpload()) return;
          if (level > 0.06) {
            callbacks.onSpeechActivity?.();
          }

          const actualRate = event.buffer.sampleRate || 16000;
          const resampled =
            actualRate !== 16000
              ? downsampleFloat32(samples, actualRate, 16000)
              : samples;
          const pcmInt16 = float32ToInt16(resampled);
          const base64 = uint8ToBase64(new Uint8Array(pcmInt16.buffer));
          callbacks.onPcmChunk(base64);
        }
      );

      if (readyRes.status === 'error') {
        throw new Error(readyRes.message);
      }

      const startRes = await recorder.start();
      if (startRes.status === 'error') {
        throw new Error(startRes.message);
      }

      this.capturing = true;
    } catch (err) {
      this.stopCapture();
      const msg =
        err instanceof Error
          ? err.message
          : 'Failed to start native microphone streaming.';
      callbacks.onError?.(msg);
      throw new Error(msg);
    }
  }

  private async startWebCapture(
    callbacks: AudioCaptureCallbacks
  ): Promise<void> {
    if (
      typeof window === 'undefined' ||
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      const msg = 'Browser microphone API is unavailable.';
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
      this.webMediaStream = stream;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;

      const ctx = new AudioCtx();
      this.webCaptureCtx = ctx;
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      const source = ctx.createMediaStreamSource(stream);
      this.webSource = source;

      const processor = ctx.createScriptProcessor(4096, 1, 1);
      this.webProcessor = processor;

      const inputRate = ctx.sampleRate;
      processor.onaudioprocess = (event) => {
        if (!this.capturing) return;
        const inputData = event.inputBuffer.getChannelData(0);

        let sumSq = 0;
        for (let i = 0; i < inputData.length; i++) {
          sumSq += inputData[i] * inputData[i];
        }
        const rms = Math.sqrt(sumSq / inputData.length);
        const level = Math.min(1, rms * 5);
        callbacks.onVolumeLevel?.(this.muted ? 0 : level);

        if (this.shouldSuppressUpload()) return;
        if (level > 0.06) {
          callbacks.onSpeechActivity?.();
        }

        const downsampled = downsampleFloat32(inputData, inputRate, 16000);
        const pcmInt16 = float32ToInt16(downsampled);
        const base64 = uint8ToBase64(new Uint8Array(pcmInt16.buffer));
        callbacks.onPcmChunk(base64);
      };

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

    if (this.nativePcmUnsub) {
      this.nativePcmUnsub();
      this.nativePcmUnsub = null;
    }
    stopNativePcmMic().catch(() => {});

    if (this.nativeRecorder) {
      try {
        this.nativeRecorder.clearOnAudioReady();
        this.nativeRecorder.clearOnError();
        if (this.nativeRecorder.isRecording()) {
          this.nativeRecorder.stop().catch(() => {});
        }
      } catch {
        // ignore native cleanup issues
      }
      this.nativeRecorder = null;
      try {
        this.getNativeApi()?.AudioManager.setAudioSessionActivity(false).catch(() => {});
      } catch {
        // ignore
      }
    }

    if (this.webProcessor) {
      try {
        this.webProcessor.disconnect();
      } catch {
        // ignore
      }
      this.webProcessor.onaudioprocess = null;
      this.webProcessor = null;
    }
    if (this.webSource) {
      try {
        this.webSource.disconnect();
      } catch {
        // ignore
      }
      this.webSource = null;
    }
    if (this.webMediaStream) {
      for (const track of this.webMediaStream.getTracks()) {
        track.stop();
      }
      this.webMediaStream = null;
    }
    if (this.webCaptureCtx) {
      this.webCaptureCtx.close().catch(() => {});
      this.webCaptureCtx = null;
    }
  }

  /**
   * Decodes and plays 24 kHz 16-bit LE mono PCM audio output chunks from Gemini 3.8 Live.
   * Uses jitter pre-buffering, chunk coalescing, soft headroom gain, and de-click fades
   * to prevent speaker popping/crackling.
   */
  public enqueuePcm24k(
    base64Pcm: string,
    onOutputVolume?: (level01: number) => void
  ): void {
    const raw = base64ToUint8(base64Pcm);
    if (raw.byteLength === 0) return;

    // Preserve even-byte alignment across network chunk boundaries
    let aligned: Uint8Array;
    if (this.residualByte !== null) {
      aligned = new Uint8Array(raw.byteLength + 1);
      aligned[0] = this.residualByte;
      aligned.set(raw, 1);
      this.residualByte = null;
    } else {
      aligned = raw;
    }
    if (aligned.byteLength % 2 === 1) {
      this.residualByte = aligned[aligned.byteLength - 1];
      aligned = aligned.subarray(0, aligned.byteLength - 1);
    }
    if (aligned.byteLength === 0) return;

    const sampleCount = aligned.byteLength / 2;
    const durationMs = (sampleCount / 24000) * 1000;
    this.playbackEndsAtMs = Math.max(Date.now(), this.playbackEndsAtMs) + durationMs;

    if (Platform.OS === 'web') {
      this.enqueueWebPcm24k(uint8ToBase64(aligned), onOutputVolume);
      return;
    }

    this.lastOutputVolumeCb = onOutputVolume;
    this.pendingPcmChunks.push(aligned);
    this.pendingPcmBytes += aligned.byteLength;

    if (this.pendingFlushTimer) {
      clearTimeout(this.pendingFlushTimer);
      this.pendingFlushTimer = null;
    }

    const threshold = this.nativeQueueStarted
      ? AudioStreamService.MIN_CHUNK_BYTES
      : AudioStreamService.PREBUFFER_BYTES;

    if (this.pendingPcmBytes >= threshold) {
      this.flushNativePcmQueue();
    } else {
      // Short timer guarantees tail end of sentences always plays without stalling
      this.pendingFlushTimer = setTimeout(() => {
        this.pendingFlushTimer = null;
        this.flushNativePcmQueue();
      }, 95);
    }
  }

  private flushNativePcmQueue(): void {
    if (this.pendingPcmBytes === 0 || this.pendingPcmChunks.length === 0) return;

    const merged = new Uint8Array(this.pendingPcmBytes);
    let offset = 0;
    for (const chunk of this.pendingPcmChunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    this.pendingPcmChunks = [];
    this.pendingPcmBytes = 0;

    // Apply soft headroom limiter (0.86) and tiny 1.5ms fade-in/fade-out to eliminate pops/clicks
    const sampleCount = merged.byteLength >> 1;
    const view = new DataView(merged.buffer, merged.byteOffset, merged.byteLength);
    const fadeSamples = Math.min(36, sampleCount >> 2); // ~1.5ms @ 24kHz
    let sumSq = 0;
    for (let i = 0; i < sampleCount; i++) {
      let s = view.getInt16(i * 2, true) / 32768;
      let gain = 0.86;
      if (i < fadeSamples) {
        gain *= i / fadeSamples;
      } else if (i >= sampleCount - fadeSamples) {
        gain *= (sampleCount - 1 - i) / fadeSamples;
      }
      s *= gain;
      // Soft clip guard
      if (s > 0.95) s = 0.95;
      else if (s < -0.95) s = -0.95;
      sumSq += s * s;
      const out16 = Math.max(-32767, Math.min(32767, Math.round(s * 32767)));
      view.setInt16(i * 2, out16, true);
    }

    const cb = this.lastOutputVolumeCb;
    if (cb && sampleCount > 0) {
      const rms = Math.sqrt(sumSq / sampleCount);
      cb(Math.min(1, rms * 4.5));
    }

    const smoothedB64 = uint8ToBase64(merged);
    const gen = this.playbackGeneration;
    this.nativeEnqueueChain = this.nativeEnqueueChain
      .then(() => {
        if (gen !== this.playbackGeneration) return;
        return this.enqueueNativePcm24k(smoothedB64);
      })
      .catch((err) => {
        console.warn('[HasiAudio] playback error:', err);
      });
  }

  private async enqueueNativePcm24k(base64Pcm: string): Promise<void> {
    const api = this.getNativeApi();
    if (!api) return;

    if (!this.nativePlaybackCtx || this.nativePlaybackCtx.state === 'closed') {
      this.nativePlaybackCtx = new api.AudioContext({
        sampleRate: 24000,
        androidOutputProfile: 'media',
      });
      this.nativeQueueNode = null;
      this.nativeQueueStarted = false;
    }

    const ctx = this.nativePlaybackCtx;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    const queueEnded = Boolean(
      (this.nativeQueueNode as unknown as { hasEnded?: boolean } | null)?.hasEnded
    );
    if (!this.nativeQueueNode || queueEnded) {
      if (this.nativeQueueNode) {
        try {
          this.nativeQueueNode.disconnect();
        } catch {
          // ignore
        }
      }
      const queue = ctx.createBufferQueueSource();
      queue.connect(ctx.destination);
      this.nativeQueueNode = queue;
      this.nativeQueueStarted = false;
    }

    const audioBuffer = await api.decodePCMInBase64(base64Pcm, 24000, 1, true);
    this.nativeQueueNode.enqueueBuffer(audioBuffer);
    if (!this.nativeQueueStarted) {
      this.nativeQueueNode.start(0);
      this.nativeQueueStarted = true;
    }
  }

  private enqueueWebPcm24k(
    base64Pcm: string,
    onOutputVolume?: (level01: number) => void
  ): void {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;

    if (!this.webPlaybackCtx || this.webPlaybackCtx.state === 'closed') {
      this.webPlaybackCtx = new AudioCtx({ sampleRate: 24000 });
      this.webNextPlayTime = 0;
    }

    const ctx = this.webPlaybackCtx;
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
    const startAt = Math.max(now + 0.02, this.webNextPlayTime);
    this.webNextPlayTime = startAt + audioBuffer.duration;

    this.webActiveSources.add(source);
    source.onended = () => {
      this.webActiveSources.delete(source);
    };
    source.start(startAt);
  }

  /**
   * Immediately flushes queued output audio on barge-in (`serverContent.interrupted`).
   */
  public interruptPlayback(): void {
    this.playbackGeneration += 1;
    this.nativeEnqueueChain = Promise.resolve();
    if (this.pendingFlushTimer) {
      clearTimeout(this.pendingFlushTimer);
      this.pendingFlushTimer = null;
    }
    this.pendingPcmChunks = [];
    this.pendingPcmBytes = 0;
    this.residualByte = null;
    this.nativeQueueStarted = false;
    this.playbackEndsAtMs = 0;
    this.speaking = false;
    this.speakingUntil = 0;

    if (this.nativeQueueNode) {
      try {
        this.nativeQueueNode.clearBuffers();
      } catch {
        // ignore
      }
    }

    for (const source of this.webActiveSources) {
      try {
        source.stop();
      } catch {
        // ignore
      }
    }
    this.webActiveSources.clear();
    if (this.webPlaybackCtx) {
      this.webNextPlayTime = this.webPlaybackCtx.currentTime;
    } else {
      this.webNextPlayTime = 0;
    }
  }

  public dispose(): void {
    this.stopCapture();
    this.interruptPlayback();
    this.hideForegroundNotification().catch(() => {});
    if (this.nativeQueueNode) {
      try {
        this.nativeQueueNode.stop();
        this.nativeQueueNode.disconnect();
      } catch {
        // ignore
      }
      this.nativeQueueNode = null;
      this.nativeQueueStarted = false;
    }
    if (this.nativePlaybackCtx) {
      this.nativePlaybackCtx.close().catch(() => {});
      this.nativePlaybackCtx = null;
    }
    if (this.webPlaybackCtx) {
      this.webPlaybackCtx.close().catch(() => {});
      this.webPlaybackCtx = null;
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
