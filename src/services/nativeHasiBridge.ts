import { NativeEventEmitter, NativeModules, Platform } from 'react-native';
import { normalizeTextForTts } from './ttsTextNormalizer';

interface HasiNativeModuleType {
  isIgnoringBatteryOptimizations: () => Promise<boolean>;
  requestIgnoreBatteryOptimizations: () => Promise<boolean>;
  hasWakeWordModel: () => Promise<boolean>;
  startWakeWord: (accessKey: string) => Promise<string | null>;
  stopWakeWord: () => Promise<boolean>;
  isWakeWordRunning: () => Promise<boolean>;
  acquireWakeLock: () => Promise<boolean>;
  releaseWakeLock: () => Promise<boolean>;
  securePut: (name: string, value: string) => Promise<boolean>;
  secureGet: (name: string) => Promise<string | null>;
  secureRemove: (name: string) => Promise<boolean>;
  startPcmMic: () => Promise<boolean>;
  stopPcmMic: () => Promise<boolean>;
  setBatteryAnnouncerEnabled: (enabled: boolean) => Promise<boolean>;
  speakHindi: (text: string) => Promise<boolean>;
  speakWithLang: (text: string, lang: string) => Promise<boolean>;
  playEmergencySiren: (durationMs: number) => Promise<boolean>;
  stopEmergencySiren: () => Promise<boolean>;
  setFlashlight: (enabled: boolean) => Promise<boolean>;
  setRingerMode: (mode: string) => Promise<boolean>;
  setMediaVolumePercent: (percent: number) => Promise<boolean>;
  controlMedia: (action: string) => Promise<boolean>;
  setAutoRotation: (enabled: boolean) => Promise<boolean>;
  setDndEnabled: (enabled: boolean) => Promise<boolean>;
  openDevicePanel: (panel: string) => Promise<boolean>;
  openAppByName: (query: string) => Promise<string | null>;
  setAlarm: (hour: number, minute: number, message: string) => Promise<boolean>;
  setTimer: (seconds: number, message: string) => Promise<boolean>;
  addCalendarEvent: (title: string, description: string, startMillis: number) => Promise<boolean>;
  getClipboardText: () => Promise<string>;
  setClipboardText: (text: string) => Promise<boolean>;
  setScreenPinning: (enabled: boolean) => Promise<boolean>;
  clearAppCache: () => Promise<number>;
  playYouTubeSong: (query: string) => Promise<boolean>;
  shareMediaToSocial: (fileUri: string, platform: string, isStory: boolean) => Promise<boolean>;
  isAccessibilityEnabled: () => Promise<boolean>;
  openAccessibilitySettings: () => Promise<boolean>;
  performAccessibilityAction: (action: string, arg: string) => Promise<boolean>;
  isNotificationListenerEnabled: () => Promise<boolean>;
  openNotificationListenerSettings: () => Promise<boolean>;
  setBrightnessPercent: (percent: number) => Promise<boolean>;
  getDeviceHealthInfo: () => Promise<{
    batteryPercent: number;
    isCharging: boolean;
    freeStorageGb: string;
    totalStorageGb: string;
    availRamMb: number;
    totalRamMb: number;
    deviceModel: string;
    androidVersion: string;
  }>;
  getRecentNotifications: () => Promise<Array<{ app: string; sender: string; text: string }>>;
  getScreenContext: () => Promise<string>;
  navigateToDestination: (destination: string) => Promise<boolean>;
  searchGalleryMedia: (query: string, kind: string) => Promise<Array<{ name: string; path: string }>>;
  searchDeviceDocuments: (query: string) => Promise<Array<{ name: string; path: string; sizeKb: number }>>;
  createRealPdf: (title: string, body: String, fileName: string) => Promise<{ path: string; sizeBytes: number }>;
  saveImageBase64ToGallery: (base64Data: string, fileName: string) => Promise<boolean>;
  installApkFile: (filePath: string) => Promise<'STARTED' | 'NEED_INSTALL_PERMISSION' | 'INVALID_FILE' | 'INVALID_APK'>;
  startVoiceBackgroundService: () => Promise<boolean>;
  stopVoiceBackgroundService: () => Promise<boolean>;
  startScreenShare: () => Promise<boolean>;
  stopScreenShare: () => Promise<boolean>;
  isScreenSharing: () => Promise<boolean>;
  openFaceScanner: (mode: 'enroll' | 'verify') => Promise<boolean>;
  hasEnrolledFace: () => Promise<boolean>;
  clearEnrolledFace: () => Promise<boolean>;
  startPocketSphinxWakeWord: () => Promise<boolean>;
  stopPocketSphinxWakeWord: () => Promise<boolean>;
  playActivationChime: () => Promise<boolean>;
  saveWebsiteAndOpen: (fileName: string, htmlContent: string) => Promise<string>;
  downloadMithiModel: (
    variant: string,
    baseUrl: string,
    files: string[]
  ) => Promise<{ ok: boolean; message: string }>;
  getMithiStatus: () => Promise<{
    downloaded: boolean;
    variant: string;
    cachedFiles: number;
    totalSizeMb: number;
    onnxRuntimeReady: boolean;
    loadedSessions: number;
    synthesisPipelineReady: boolean;
    pipelineNote: string;
  }>;
  clearMithiCache: () => Promise<boolean>;
}

const nativeMod = (
  Platform.OS === 'android' ? NativeModules.HasiNativeModule : null
) as HasiNativeModuleType | null;

const emitter = nativeMod ? new NativeEventEmitter(NativeModules.HasiNativeModule) : null;

export function isNativeHasiAvailable(): boolean {
  return Platform.OS === 'android' && !!nativeMod;
}

export async function startNativePcmMic(): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.startPcmMic) return false;
  return await nativeMod.startPcmMic();
}

export async function stopNativePcmMic(): Promise<void> {
  if (Platform.OS !== 'android' || !nativeMod?.stopPcmMic) return;
  try {
    await nativeMod.stopPcmMic();
  } catch {
    // ignore
  }
}

export function subscribeNativePcmChunk(
  onChunk: (payload: { base64: string; level: number }) => void
): () => void {
  if (!emitter) return () => {};
  const sub = emitter.addListener('HasiPcmChunk', (payload: unknown) =>
    onChunk(payload as { base64: string; level: number })
  );
  return () => sub.remove();
}

export function subscribeBatteryEvents(
  onEvent: (payload: { kind: string; message: string }) => void
): () => void {
  if (!emitter) return () => {};
  const sub = emitter.addListener('HasiBatteryEvent', (payload: unknown) =>
    onEvent(payload as { kind: string; message: string })
  );
  return () => sub.remove();
}

export async function setNativeBatteryAnnouncerEnabled(enabled: boolean): Promise<void> {
  if (Platform.OS !== 'android' || !nativeMod?.setBatteryAnnouncerEnabled) return;
  try {
    await nativeMod.setBatteryAnnouncerEnabled(enabled);
  } catch {
    // ignore
  }
}

export async function speakHindiNative(text: string): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.speakHindi) return false;
  try {
    return await nativeMod.speakHindi(normalizeTextForTts(text, 'hi'));
  } catch {
    return false;
  }
}

export async function speakWithLangNative(
  text: string,
  lang: 'bn' | 'hi' | 'en'
): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.speakWithLang) return false;
  try {
    return await nativeMod.speakWithLang(normalizeTextForTts(text, lang), lang);
  } catch {
    return false;
  }
}

export async function playNativeEmergencySiren(durationMs = 5000): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.playEmergencySiren) return false;
  try {
    return await nativeMod.playEmergencySiren(durationMs);
  } catch {
    return false;
  }
}

export async function stopNativeEmergencySiren(): Promise<void> {
  if (Platform.OS !== 'android' || !nativeMod?.stopEmergencySiren) return;
  try {
    await nativeMod.stopEmergencySiren();
  } catch {
    // ignore
  }
}

export async function setNativeFlashlight(enabled: boolean): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.setFlashlight) return false;
  try {
    return await nativeMod.setFlashlight(enabled);
  } catch {
    return false;
  }
}

export async function setNativeRingerMode(mode: 'normal' | 'vibrate' | 'silent'): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.setRingerMode) return false;
  try {
    return await nativeMod.setRingerMode(mode);
  } catch {
    return false;
  }
}

export async function setNativeMediaVolumePercent(percent: number): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.setMediaVolumePercent) return false;
  try {
    return await nativeMod.setMediaVolumePercent(percent);
  } catch {
    return false;
  }
}

export async function controlNativeMedia(
  action: 'play' | 'pause' | 'next' | 'previous' | 'toggle'
): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.controlMedia) return false;
  try {
    return await nativeMod.controlMedia(action);
  } catch {
    return false;
  }
}

export async function setNativeAutoRotation(enabled: boolean): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.setAutoRotation) return false;
  try {
    return await nativeMod.setAutoRotation(enabled);
  } catch {
    return false;
  }
}

export async function setNativeDndEnabled(enabled: boolean): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.setDndEnabled) return false;
  try {
    return await nativeMod.setDndEnabled(enabled);
  } catch {
    return false;
  }
}

export async function openNativeDevicePanel(panel: string): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.openDevicePanel) return false;
  try {
    return await nativeMod.openDevicePanel(panel);
  } catch {
    return false;
  }
}

export async function openNativeAppByName(query: string): Promise<string | null> {
  if (Platform.OS !== 'android' || !nativeMod?.openAppByName) return null;
  try {
    return await nativeMod.openAppByName(query);
  } catch {
    return null;
  }
}

export async function setNativeAlarm(
  hour: number,
  minute: number,
  message: string
): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.setAlarm) return false;
  try {
    return await nativeMod.setAlarm(hour, minute, message);
  } catch {
    return false;
  }
}

export async function setNativeTimer(seconds: number, message: string): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.setTimer) return false;
  try {
    return await nativeMod.setTimer(seconds, message);
  } catch {
    return false;
  }
}

export async function addNativeCalendarEvent(
  title: string,
  description: string,
  startMillis: number
): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.addCalendarEvent) return false;
  try {
    return await nativeMod.addCalendarEvent(title, description, startMillis);
  } catch {
    return false;
  }
}

export async function getNativeClipboardText(): Promise<string> {
  if (Platform.OS !== 'android' || !nativeMod?.getClipboardText) return '';
  try {
    return await nativeMod.getClipboardText();
  } catch {
    return '';
  }
}

export async function setNativeClipboardText(text: string): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.setClipboardText) return false;
  try {
    return await nativeMod.setClipboardText(text);
  } catch {
    return false;
  }
}

export async function setNativeScreenPinning(enabled: boolean): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.setScreenPinning) return false;
  try {
    return await nativeMod.setScreenPinning(enabled);
  } catch {
    return false;
  }
}

export async function clearNativeAppCache(): Promise<number> {
  if (Platform.OS !== 'android' || !nativeMod?.clearAppCache) return 0;
  try {
    return await nativeMod.clearAppCache();
  } catch {
    return 0;
  }
}

export async function isIgnoringBatteryOptimizations(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  if (!nativeMod) return false;
  try {
    return await nativeMod.isIgnoringBatteryOptimizations();
  } catch {
    return false;
  }
}

export async function requestIgnoreBatteryOptimizations(): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod) return false;
  try {
    return await nativeMod.requestIgnoreBatteryOptimizations();
  } catch {
    return false;
  }
}

export async function hasNativeWakeWordModel(): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod) return false;
  try {
    return await nativeMod.hasWakeWordModel();
  } catch {
    return false;
  }
}

export async function startNativeWakeWord(
  accessKey: string
): Promise<string | null> {
  if (Platform.OS !== 'android') {
    return 'Background "Hey Hasi" wake word requires the Android APK build.';
  }
  if (!nativeMod) {
    return 'Native WakeWord module is not available in this runtime (requires Android APK build).';
  }
  try {
    return await nativeMod.startWakeWord(accessKey);
  } catch (err) {
    return err instanceof Error ? err.message : 'Failed to start wake word.';
  }
}

export async function stopNativeWakeWord(): Promise<void> {
  if (Platform.OS !== 'android' || !nativeMod) return;
  try {
    await nativeMod.stopWakeWord();
  } catch {
    // ignore
  }
}

export function subscribeWakeWordDetected(onWake: () => void): () => void {
  if (!emitter) return () => {};
  const sub = emitter.addListener('HasiWakeWordDetected', onWake);
  return () => sub.remove();
}

export async function acquireNativeWakeLock(): Promise<void> {
  if (Platform.OS !== 'android' || !nativeMod) return;
  try {
    await nativeMod.acquireWakeLock();
  } catch {
    // ignore
  }
}

export async function releaseNativeWakeLock(): Promise<void> {
  if (Platform.OS !== 'android' || !nativeMod) return;
  try {
    await nativeMod.releaseWakeLock();
  } catch {
    // ignore
  }
}

export async function securePutSecret(
  name: string,
  value: string
): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod) return false;
  try {
    return await nativeMod.securePut(name, value);
  } catch {
    return false;
  }
}

export async function secureGetSecret(name: string): Promise<string | null> {
  if (Platform.OS !== 'android' || !nativeMod) return null;
  try {
    return await nativeMod.secureGet(name);
  } catch {
    return null;
  }
}

export async function secureRemoveSecret(name: string): Promise<void> {
  if (Platform.OS !== 'android' || !nativeMod) return;
  try {
    await nativeMod.secureRemove(name);
  } catch {
    // ignore
  }
}

export async function playYouTubeSongNative(query: string): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.playYouTubeSong) return false;
  try {
    return await nativeMod.playYouTubeSong(query);
  } catch {
    return false;
  }
}

export async function shareMediaToSocialNative(
  fileUri: string,
  platform: 'instagram' | 'facebook',
  isStory = false
): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.shareMediaToSocial) return false;
  try {
    return await nativeMod.shareMediaToSocial(fileUri, platform, isStory);
  } catch {
    return false;
  }
}

export async function isNativeAccessibilityEnabled(): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.isAccessibilityEnabled) return false;
  try {
    return await nativeMod.isAccessibilityEnabled();
  } catch {
    return false;
  }
}

export async function openNativeAccessibilitySettings(): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.openAccessibilitySettings) return false;
  try {
    return await nativeMod.openAccessibilitySettings();
  } catch {
    return false;
  }
}

export async function performNativeAccessibilityAction(
  action:
    | 'back'
    | 'home'
    | 'recents'
    | 'notifications'
    | 'lock'
    | 'screenshot'
    | 'scroll_down'
    | 'scroll_up'
    | 'click_text'
    | 'type_text',
  arg = ''
): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.performAccessibilityAction) return false;
  try {
    return await nativeMod.performAccessibilityAction(action, arg);
  } catch {
    return false;
  }
}

export async function isNativeNotificationListenerEnabled(): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.isNotificationListenerEnabled) return false;
  try {
    return await nativeMod.isNotificationListenerEnabled();
  } catch {
    return false;
  }
}

export async function openNativeNotificationListenerSettings(): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.openNotificationListenerSettings) return false;
  try {
    return await nativeMod.openNotificationListenerSettings();
  } catch {
    return false;
  }
}

export function subscribeIncomingMessages(
  onMsg: (payload: { app: string; sender: string; text: string; isWhatsApp: boolean }) => void
): () => void {
  if (!emitter) return () => {};
  const sub = emitter.addListener('HasiIncomingMessage', (payload: unknown) =>
    onMsg(payload as { app: string; sender: string; text: string; isWhatsApp: boolean })
  );
  return () => sub.remove();
}

export async function setNativeBrightnessPercent(percent: number): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.setBrightnessPercent) return false;
  try {
    return await nativeMod.setBrightnessPercent(percent);
  } catch {
    return false;
  }
}

export async function getNativeDeviceHealthInfo() {
  if (Platform.OS !== 'android' || !nativeMod?.getDeviceHealthInfo) return null;
  try {
    return await nativeMod.getDeviceHealthInfo();
  } catch {
    return null;
  }
}

export async function getNativeRecentNotifications(): Promise<
  Array<{ app: string; sender: string; text: string }>
> {
  if (Platform.OS !== 'android' || !nativeMod?.getRecentNotifications) return [];
  try {
    return await nativeMod.getRecentNotifications();
  } catch {
    return [];
  }
}

export async function getNativeScreenContext(): Promise<string> {
  if (Platform.OS !== 'android' || !nativeMod?.getScreenContext) return '';
  try {
    return await nativeMod.getScreenContext();
  } catch {
    return '';
  }
}

export async function navigateNativeDestination(destination: string): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.navigateToDestination) return false;
  try {
    return await nativeMod.navigateToDestination(destination);
  } catch {
    return false;
  }
}

export async function searchNativeGalleryMedia(
  query: string,
  kind: 'image' | 'video' | 'screenshot' = 'image'
): Promise<Array<{ name: string; path: string }>> {
  if (Platform.OS !== 'android' || !nativeMod?.searchGalleryMedia) return [];
  try {
    return await nativeMod.searchGalleryMedia(query, kind);
  } catch {
    return [];
  }
}

export async function searchNativeDeviceDocuments(
  query: string
): Promise<Array<{ name: string; path: string; sizeKb: number }>> {
  if (Platform.OS !== 'android' || !nativeMod?.searchDeviceDocuments) return [];
  try {
    return await nativeMod.searchDeviceDocuments(query);
  } catch {
    return [];
  }
}

export async function createNativePdf(
  title: string,
  body: string,
  fileName: string
): Promise<{ path: string; sizeBytes: number } | null> {
  if (Platform.OS !== 'android' || !nativeMod?.createRealPdf) return null;
  try {
    return await nativeMod.createRealPdf(title, body, fileName);
  } catch {
    return null;
  }
}

export async function saveNativeImageBase64ToGallery(
  base64Data: string,
  fileName: string
): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.saveImageBase64ToGallery) return false;
  try {
    return await nativeMod.saveImageBase64ToGallery(base64Data, fileName);
  } catch {
    return false;
  }
}

export async function installNativeApkFile(
  filePath: string
): Promise<'STARTED' | 'NEED_INSTALL_PERMISSION' | 'INVALID_FILE' | 'INVALID_APK' | 'UNSUPPORTED'> {
  if (Platform.OS !== 'android' || !nativeMod?.installApkFile) return 'UNSUPPORTED';
  try {
    return await nativeMod.installApkFile(filePath);
  } catch {
    return 'INVALID_APK';
  }
}

export async function startVoiceBackgroundServiceNative(): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.startVoiceBackgroundService) return false;
  try {
    return await nativeMod.startVoiceBackgroundService();
  } catch {
    return false;
  }
}

export async function stopVoiceBackgroundServiceNative(): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.stopVoiceBackgroundService) return false;
  try {
    return await nativeMod.stopVoiceBackgroundService();
  } catch {
    return false;
  }
}

export async function startScreenShareNative(): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.startScreenShare) return false;
  try {
    return await nativeMod.startScreenShare();
  } catch {
    return false;
  }
}

export async function stopScreenShareNative(): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.stopScreenShare) return false;
  try {
    return await nativeMod.stopScreenShare();
  } catch {
    return false;
  }
}

export async function isScreenSharingNative(): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.isScreenSharing) return false;
  try {
    return await nativeMod.isScreenSharing();
  } catch {
    return false;
  }
}

export async function openFaceScannerNative(
  mode: 'enroll' | 'verify'
): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.openFaceScanner) return false;
  try {
    return await nativeMod.openFaceScanner(mode);
  } catch {
    return false;
  }
}

export async function hasEnrolledFaceNative(): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.hasEnrolledFace) return false;
  try {
    return await nativeMod.hasEnrolledFace();
  } catch {
    return false;
  }
}

export async function clearEnrolledFaceNative(): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.clearEnrolledFace) return false;
  try {
    return await nativeMod.clearEnrolledFace();
  } catch {
    return false;
  }
}

export function subscribeScreenFrames(
  cb: (frame: { base64: string; mimeType: 'image/jpeg' }) => void
): () => void {
  if (Platform.OS !== 'android' || !emitter) return () => {};
  const sub = emitter.addListener('HasiScreenFrame', (evt) => {
    const e = evt as unknown as Record<string, unknown>;
    if (e && typeof e.base64 === 'string' && e.base64.length > 0) {
      cb({ base64: e.base64, mimeType: 'image/jpeg' });
    }
  });
  return () => sub.remove();
}

export function subscribeScreenShareStatus(
  cb: (evt: { status: string; message?: string }) => void
): () => void {
  if (Platform.OS !== 'android' || !emitter) return () => {};
  const sub = emitter.addListener('HasiScreenShareStatus', (evt) => {
    const e = evt as unknown as Record<string, unknown>;
    if (e && typeof e.status === 'string') {
      cb({
        status: e.status,
        message: typeof e.message === 'string' ? e.message : undefined,
      });
    }
  });
  return () => sub.remove();
}

export function subscribeFaceEvents(
  cb: (evt: { action: string; ok: boolean; label?: string }) => void
): () => void {
  if (Platform.OS !== 'android' || !emitter) return () => {};
  const sub = emitter.addListener('HasiFaceEvent', (evt) => {
    const e = evt as unknown as Record<string, unknown>;
    if (e && typeof e.action === 'string') {
      cb({
        action: e.action,
        ok: Boolean(e.ok),
        label: typeof e.label === 'string' ? e.label : undefined,
      });
    }
  });
  return () => sub.remove();
}

export async function startPocketSphinxWakeWordNative(): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.startPocketSphinxWakeWord) return false;
  try {
    return await nativeMod.startPocketSphinxWakeWord();
  } catch {
    return false;
  }
}

export async function stopPocketSphinxWakeWordNative(): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.stopPocketSphinxWakeWord) return false;
  try {
    return await nativeMod.stopPocketSphinxWakeWord();
  } catch {
    return false;
  }
}

export async function playActivationChimeNative(): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.playActivationChime) return false;
  try {
    return await nativeMod.playActivationChime();
  } catch {
    return false;
  }
}

export async function saveWebsiteAndOpenNative(
  fileName: string,
  htmlContent: string
): Promise<string | null> {
  if (Platform.OS !== 'android' || !nativeMod?.saveWebsiteAndOpen) return null;
  try {
    return await nativeMod.saveWebsiteAndOpen(fileName, htmlContent);
  } catch {
    return null;
  }
}

export async function downloadMithiModelNative(
  variant: string,
  baseUrl: string,
  files: string[]
): Promise<{ ok: boolean; message: string }> {
  if (Platform.OS !== 'android' || !nativeMod?.downloadMithiModel) {
    return {
      ok: false,
      message: 'Mithi ONNX model download requires the Android APK.',
    };
  }
  try {
    return await nativeMod.downloadMithiModel(variant, baseUrl, files);
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Download failed.',
    };
  }
}

export async function getMithiStatusNative(): Promise<{
  downloaded: boolean;
  variant: string;
  cachedFiles: number;
  totalSizeMb: number;
  onnxRuntimeReady: boolean;
  loadedSessions: number;
  synthesisPipelineReady: boolean;
  pipelineNote: string;
} | null> {
  if (Platform.OS !== 'android' || !nativeMod?.getMithiStatus) return null;
  try {
    return await nativeMod.getMithiStatus();
  } catch {
    return null;
  }
}

export async function clearMithiCacheNative(): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeMod?.clearMithiCache) return false;
  try {
    return await nativeMod.clearMithiCache();
  } catch {
    return false;
  }
}

export function subscribeMithiProgress(
  cb: (evt: { file: string; index: number; total: number; percent: number }) => void
): () => void {
  if (Platform.OS !== 'android' || !emitter) return () => {};
  const sub = emitter.addListener('HasiMithiProgress', (evt) => {
    const e = evt as unknown as Record<string, unknown>;
    if (e && typeof e.file === 'string') {
      cb({
        file: e.file,
        index: Number(e.index || 0),
        total: Number(e.total || 1),
        percent: Number(e.percent || 0),
      });
    }
  });
  return () => sub.remove();
}


