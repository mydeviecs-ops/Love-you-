import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ActiveRoute,
  ApiKeyStatus,
  AppPermissionsState,
  AppSettings,
  ChatMessage,
  HasiRule,
  JournalEntry,
  LiveStatus,
  MemoryItem,
  MoodType,
  PermissionKey,
  PhotoItem,
  SettingsTab,
  UploadedDocument,
} from '../types/app';
import {
  ALL_GEMINI_VOICES,
  GeminiLiveClient,
  generateTextOrVisionRest,
  LiveConnectionState,
  LiveFunctionResponse,
  LiveToolCall,
  validateGeminiApiKey,
} from '../services/geminiLiveService';
import { audioStreamService } from '../services/audioStreamService';
import { buildDocumentContextForQuery } from '../services/documentParser';
import {
  runAgenticAccessibilityLoop,
  runFastShoppingFlow,
} from '../services/agenticAccessibilityService';
import {
  checkAllOsPermissions,
  OsPermissionsMap,
  requestOsPermission,
} from '../services/permissionsService';
import {
  executeEmergencySos,
  executeGetLocation,
  executePhoneCall,
  executePlayMusic,
  executeScheduleNotification,
  executeSearchContacts,
  executeSendSms,
  fetchLiveWeather,
  LiveWeatherInfo,
} from '../services/phoneControlService';
import {
  acquireNativeWakeLock,
  addNativeCalendarEvent,
  clearNativeAppCache,
  controlNativeMedia,
  getNativeClipboardText,
  getNativeDeviceHealthInfo,
  getNativeRecentNotifications,
  getNativeScreenContext,
  hasNativeWakeWordModel,
  isIgnoringBatteryOptimizations,
  navigateNativeDestination,
  openNativeAppByName,
  openNativeDevicePanel,
  performNativeAccessibilityAction,
  playActivationChimeNative,
  playNativeEmergencySiren,
  playYouTubeSongNative,
  releaseNativeWakeLock,
  requestIgnoreBatteryOptimizations,
  saveWebsiteAndOpenNative,
  searchNativeDeviceDocuments,
  searchNativeGalleryMedia,
  secureGetSecret,
  securePutSecret,
  secureRemoveSecret,
  setNativeAlarm,
  setNativeAutoRotation,
  setNativeBatteryAnnouncerEnabled,
  setNativeBrightnessPercent,
  setNativeClipboardText,
  setNativeDndEnabled,
  setNativeFlashlight,
  setNativeMediaVolumePercent,
  setNativeRingerMode,
  setNativeScreenPinning,
  setNativeTimer,
  shareMediaToSocialNative,
  speakWithLangNative,
  startNativeWakeWord,
  startPocketSphinxWakeWordNative,
  startScreenShareNative,
  startVoiceBackgroundServiceNative,
  stopNativeEmergencySiren,
  stopNativeWakeWord,
  stopScreenShareNative,
  stopVoiceBackgroundServiceNative,
  subscribeBatteryEvents,
  subscribeScreenFrames,
  subscribeScreenShareStatus,
  subscribeIncomingMessages,
  subscribeWakeWordDetected,
} from '../services/nativeHasiBridge';
import * as ImagePicker from 'expo-image-picker';
import {
  extractVoiceFeaturesFromPcmBase64,
  isStrangerVoice,
} from '../services/voiceGuardianService';
import {
  getNextSessionGreeting,
  getTimeOfDayInfo,
  markDailyMoodAskedToday,
  shouldAskDailyMoodToday,
} from '../services/greetingSequenceService';
import {
  ApkBuildBannerState,
  createRealDocumentFile,
  generateRealAiImage,
} from '../services/creationEngineService';
import { runRealApkBuild } from '../services/apkBuilderService';

const STORAGE_KEY = 'hasi_ai_app_state_v1';
const SECURE_GEMINI_KEY = 'api_key';
const SECURE_PICOVOICE_KEY = 'picovoice_key';

export const DEFAULT_HASI_PERSONALITY =
  'You are Hasi, a friendly, intelligent, caring, respectful and highly capable AI personal assistant. ' +
  "Communicate naturally, understand the user's intentions, help with everyday tasks, and perform " +
  'authorized actions accurately. Never pretend to have completed an action that was not executed.';

const DEFAULT_PERMISSIONS: AppPermissionsState = {
  callLogs: false,
  camera: true,
  contacts: false,
  location: false,
  mic: true,
  audio: true,
  nearbyDevices: false,
  notifications: true,
  phone: false,
  photosVideos: true,
  sms: false,
};

const DEFAULT_OS_PERMS: OsPermissionsMap = {
  callLogs: 'denied',
  camera: 'denied',
  contacts: 'denied',
  location: 'denied',
  mic: 'denied',
  audio: 'granted',
  nearbyDevices: 'denied',
  notifications: 'denied',
  phone: 'denied',
  photosVideos: 'denied',
  sms: 'denied',
};

const DEFAULT_SETTINGS: AppSettings = {
  personal: {
    name: '',
    gender: 'Prefer not to say',
    phone: '',
    musicApp: 'Spotify',
    favoriteSong: 'Kesariya (Lo-fi Pink Mix)',
    favoriteSongLink: '',
    geminiApiKey: '',
  },
  advanced: {
    theme: 'pastelPink',
    appearance: {
      glassIntensity: 'Frosted',
      showSparkles: true,
      showClouds: true,
      fontSize: 'Standard',
    },
    behaviour: {
      characterRole: 'girlfriend',
      voiceName: 'Aoede',
      autoListenOnOrb: true,
      proactiveGreetings: true,
      languageStyle: 'Auto',
      emotionalExpression: 'Auto',
      personality: DEFAULT_HASI_PERSONALITY,
      echoGuard: true,
      wakeEnabled: false,
      inactivityMin: 5,
      picovoiceAccessKey: '',
    },
    typing: {
      autoSendOnEnter: true,
      showLiveCaptions: true,
      typingFeedback: true,
    },
    features: {
      callAnnouncerSpeaker: true,
      drivingMode: false,
      memorySocialAnimation: true,
      batteryChargerAnnouncer: true,
      agenticSkills: true,
      whatsappAutoReply: false,
      whatsappAutoReplyText:
        'Hi! I am busy right now, will reply soon via Hasi Assistant.',
      connectedAccounts: {
        google: true,
        whatsapp: true,
        facebook: true,
        instagram: true,
        spotify: true,
      },
    },
    safety: {
      voiceGuardian: true,
      voiceGuardianKeyword: 'Hasi Help',
      faceChehre: false,
      emergencySos: true,
      emergencySosNumber: '',
      touchGuard: false,
      screenLock: false,
      screenLockTimeoutSec: 60,
    },
  },
  appLock: {
    enabled: false,
    pinEnabled: true,
    pinCode: '1234',
    fingerprintEnabled: false,
    voiceLockEnabled: false,
    voicePassphrase: 'Hey Hasi open up',
  },
  permissions: DEFAULT_PERMISSIONS,
};

const DEFAULT_MEMORIES: MemoryItem[] = [
  {
    id: 'mem-1',
    title: 'Favorite Study Time',
    content: 'Prefers calm pastel study sessions in the evening with soft lo-fi music.',
    category: 'Preference',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'mem-2',
    title: 'Hasi Greeting Style',
    content: 'Loves warm, encouraging, friendly greetings with gentle emojis.',
    category: 'Personal',
    createdAt: new Date().toISOString(),
  },
];

const DEFAULT_JOURNAL: JournalEntry[] = [
  {
    id: 'j-1',
    date: new Date().toISOString().slice(0, 10),
    mood: 'Happy',
    title: 'First Day with Hasi',
    body: 'Set up my dreamy pastel workspace with Hasi. Ready to organize notes, study documents, and chat with Gemini 3.8 Live!',
  },
];

const DEFAULT_RULES: HasiRule[] = [
  {
    id: 'rule-1',
    title: 'Warm & Supportive Best Friend',
    instruction:
      'Always respond warmly, kindly, and encouragingly like a supportive smart friend.',
    enabled: true,
  },
  {
    id: 'rule-2',
    title: 'Accurate Document Grounding',
    instruction:
      'When answering questions about uploaded documents, rely strictly on the provided document content and cite filenames/pages.',
    enabled: true,
  },
  {
    id: 'rule-3',
    title: 'Permission-Aware Phone Control',
    instruction:
      'Use your phone control tools (calls, SMS, contacts, location/weather, music, reminders, SOS) when the user asks, and clearly explain if a permission is disabled in Settings.',
    enabled: true,
  },
];

const DEFAULT_PHOTOS: PhotoItem[] = [
  {
    id: 'photo-1',
    title: 'Pastel Sunset Mood',
    accentColor: '#F8B8E8',
    caption: 'Dreamy cotton-candy sky inspiration',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'photo-2',
    title: 'Study Desk Aesthetic',
    accentColor: '#E8D5FF',
    caption: 'Clean notes, warm tea & pink highlighters',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'photo-3',
    title: 'Cloudy Daydreams',
    accentColor: '#FFD6E8',
    caption: 'Soft clouds & sparkles moodboard',
    createdAt: new Date().toISOString(),
  },
];

const SAMPLE_DOC: UploadedDocument = {
  id: 'doc-welcome',
  name: 'Hasi_Quick_Guide.txt',
  mimeType: 'text/plain',
  extension: 'txt',
  sizeBytes: 512,
  uploadedAt: new Date().toISOString(),
  extractedText:
    'Welcome to Hasi AI Personal Assistant!\n' +
    '1. Core AI Model: Hasi connects directly to Gemini 3.8 Live (models/gemini-3.8-live) via the official WebSocket Live API.\n' +
    '2. API Key Activation: Enter and verify your Google AI Studio Gemini API Key in Settings -> Personal.\n' +
    '3. Phone Control & Permissions: Enable permissions in Settings -> App Permissions so Hasi can call, SMS, check contacts, fetch GPS weather, schedule reminders, and launch music.\n' +
    '4. Document Q&A: Upload PDF, TXT, DOC, or DOCX files here. Select any document to ask Hasi accurate questions grounded in its exact text.',
  wordCount: 82,
  selectedForQA: true,
};

interface PersistedData {
  settings: AppSettings;
  apiKeyStatus: ApiKeyStatus;
  apiKeyStatusMessage: string;
  documents: UploadedDocument[];
  memories: MemoryItem[];
  journal: JournalEntry[];
  photos: PhotoItem[];
  rules: HasiRule[];
  mood: MoodType;
}

interface AppContextValue {
  hydrated: boolean;
  activeRoute: ActiveRoute;
  setActiveRoute: (route: ActiveRoute) => void;
  settingsTab: SettingsTab;
  setSettingsTab: (tab: SettingsTab) => void;
  openSettings: (tab?: SettingsTab) => void;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  fontScale: number;

  settings: AppSettings;
  osPermissions: OsPermissionsMap;
  batteryOptExempt: boolean;
  wakeWordModelReady: boolean;
  refreshDeviceStatus: () => Promise<void>;
  fixBatteryOptimization: () => Promise<void>;
  syncOsPermissions: () => Promise<void>;
  requestAndTogglePermission: (
    key: PermissionKey,
    targetVal?: boolean
  ) => Promise<string>;
  updatePersonalSettings: (patch: Partial<AppSettings['personal']>) => void;
  updateAdvancedSettings: (
    updater: (prev: AppSettings['advanced']) => AppSettings['advanced']
  ) => void;
  updateAppLockSettings: (patch: Partial<AppSettings['appLock']>) => void;
  togglePermission: (key: PermissionKey, nextVal?: boolean) => void;
  resetPersonalityToDefault: () => void;

  apiKeyStatus: ApiKeyStatus;
  apiKeyStatusMessage: string;
  isAiReady: boolean;
  saveAndValidateApiKey: (
    key: string
  ) => Promise<{ valid: boolean; message: string }>;
  clearApiKey: () => void;
  savePicovoiceKey: (key: string) => Promise<{ ok: boolean; message: string }>;
  clearPicovoiceKey: () => void;

  // Live Gemini 3.8 Session + Wake Word
  liveState: LiveConnectionState;
  liveStatus: LiveStatus;
  liveDetail: string;
  liveError: string | null;
  dismissLiveError: () => void;
  isMicStreaming: boolean;
  isModelSpeaking: boolean;
  isMuted: boolean;
  toggleMute: () => void;
  inputVolume: number;
  outputVolume: number;
  liveInputCaption: string;
  liveOutputCaption: string;
  connectLiveSession: () => Promise<boolean>;
  disconnectLiveSession: () => void;
  startVoiceListening: (opts?: { fromWake?: boolean }) => Promise<void>;
  stopVoiceListening: () => void;
  interruptLiveVoice: () => void;
  handleHeartPress: () => Promise<void>;
  toggleWakeWord: (enable: boolean) => Promise<{ ok: boolean; message: string }>;
  sendChatPrompt: (
    promptText: string,
    options?: {
      includeSelectedDocs?: boolean;
      image?: { base64: string; mimeType: string; uri?: string };
      source?: ChatMessage['source'];
    }
  ) => Promise<void>;

  // Live Weather & Safety
  weather: LiveWeatherInfo | null;
  weatherLoading: boolean;
  weatherError: string;
  refreshWeather: () => Promise<void>;
  guardianAlertActive: boolean;
  dismissGuardianAlert: () => void;
  triggerSosNow: () => Promise<string>;
  recordUserActivity: () => void;
  apkBanner: ApkBuildBannerState | null;
  setApkBanner: (b: ApkBuildBannerState | null) => void;

  // Domain Data
  mood: MoodType;
  setMood: (mood: MoodType) => void;
  messages: ChatMessage[];
  clearMessages: () => void;
  documents: UploadedDocument[];
  addDocument: (doc: UploadedDocument) => void;
  toggleDocumentSelection: (id: string) => void;
  removeDocument: (id: string) => void;
  memories: MemoryItem[];
  addMemory: (item: Omit<MemoryItem, 'id' | 'createdAt'>) => void;
  removeMemory: (id: string) => void;
  journal: JournalEntry[];
  addJournalEntry: (entry: Omit<JournalEntry, 'id'>) => void;
  removeJournalEntry: (id: string) => void;
  photos: PhotoItem[];
  addPhoto: (photo: Omit<PhotoItem, 'id' | 'createdAt'>) => void;
  removePhoto: (id: string) => void;
  rules: HasiRule[];
  addRule: (title: string, instruction: string) => void;
  toggleRule: (id: string) => void;
  removeRule: (id: string) => void;

  // App Lock & Built-in Browser Code Builder
  isLocked: boolean;
  lockApp: () => void;
  unlockApp: () => void;
  builtHtmlPreview: string;
  setBuiltHtmlPreview: (html: string) => void;
  browserUrl: string;
  setBrowserUrl: (url: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [hydrated, setHydrated] = useState(false);
  const [activeRoute, setActiveRoute] = useState<ActiveRoute>('Home');
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('Personal');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [osPermissions, setOsPermissions] =
    useState<OsPermissionsMap>(DEFAULT_OS_PERMS);
  const [batteryOptExempt, setBatteryOptExempt] = useState(false);
  const [wakeWordModelReady, setWakeWordModelReady] = useState(false);
  const [apiKeyStatus, setApiKeyStatus] =
    useState<ApiKeyStatus>('unconfigured');
  const [apiKeyStatusMessage, setApiKeyStatusMessage] = useState(
    'Enter & verify your Gemini API Key in Settings → Personal to activate Gemini 3.8 Live.'
  );

  const [mood, setMood] = useState<MoodType>('Happy');
  const [documents, setDocuments] = useState<UploadedDocument[]>([SAMPLE_DOC]);
  const [memories, setMemories] = useState<MemoryItem[]>(DEFAULT_MEMORIES);
  const [journal, setJournal] = useState<JournalEntry[]>(DEFAULT_JOURNAL);
  const [photos, setPhotos] = useState<PhotoItem[]>(DEFAULT_PHOTOS);
  const [rules, setRules] = useState<HasiRule[]>(DEFAULT_RULES);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLocked, setIsLocked] = useState(false);
  const [builtHtmlPreview, setBuiltHtmlPreview] = useState('');
  const [browserUrl, setBrowserUrl] = useState('https://en.wikipedia.org/wiki/Main_Page');

  const [weather, setWeather] = useState<LiveWeatherInfo | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState('');
  const [guardianAlertActive, setGuardianAlertActive] = useState(false);
  const strangerStrikesRef = useRef(0);
  const guardianPcmBufferRef = useRef<string[]>([]);
  const lastStrangerWarnAtRef = useRef(0);
  const [apkBanner, setApkBanner] = useState<ApkBuildBannerState | null>(null);

  // Live Gemini 3.8 Session state
  const liveClientRef = useRef<GeminiLiveClient | null>(null);
  const [liveState, setLiveState] =
    useState<LiveConnectionState>('disconnected');
  const [liveStatus, setLiveStatus] = useState<LiveStatus>('idle');
  const [liveDetail, setLiveDetail] = useState(
    'Disconnected • Ready when API key is verified'
  );
  const [liveError, setLiveError] = useState<string | null>(null);
  const [isMicStreaming, setIsMicStreaming] = useState(false);
  const [isModelSpeaking, setIsModelSpeaking] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [inputVolume, setInputVolume] = useState(0);
  const [outputVolume, setOutputVolume] = useState(0);
  const [liveInputCaption, setLiveInputCaption] = useState('');
  const [liveOutputCaption, setLiveOutputCaption] = useState('');

  const activeTurnMessageIdRef = useRef<string | null>(null);
  const activeInputMessageIdRef = useRef<string | null>(null);
  const outputTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionFromWakeRef = useRef(false);
  const wakeGreetedRef = useRef(false);
  const liveStatusRef = useRef<LiveStatus>('idle');
  liveStatusRef.current = liveStatus;
  const isMutedRef = useRef(isMuted);
  isMutedRef.current = isMuted;

  // Keep latest settings/permissions accessible inside async Live callbacks
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const fontScale = useMemo(() => {
    const fs = settings.advanced.appearance.fontSize;
    return fs === 'Compact' ? 0.92 : fs === 'Large' ? 1.12 : 1;
  }, [settings.advanced.appearance.fontSize]);

  const syncOsPermissions = useCallback(async () => {
    try {
      const { osStatusMap, grantedMap } = await checkAllOsPermissions();
      setOsPermissions(osStatusMap);
      setSettings((prev) => ({
        ...prev,
        permissions: {
          ...prev.permissions,
          ...grantedMap,
        },
      }));
    } catch {
      // ignore check error
    }
  }, []);

  const refreshDeviceStatus = useCallback(async () => {
    try {
      const [battOk, ppnOk] = await Promise.all([
        isIgnoringBatteryOptimizations(),
        hasNativeWakeWordModel(),
      ]);
      setBatteryOptExempt(battOk);
      setWakeWordModelReady(ppnOk);
    } catch {
      // ignore
    }
  }, []);

  const fixBatteryOptimization = useCallback(async () => {
    await requestIgnoreBatteryOptimizations();
    setTimeout(() => {
      refreshDeviceStatus().catch(() => {});
    }, 1000);
  }, [refreshDeviceStatus]);

  // Load persisted data and sync real OS permissions & native secure store
  useEffect(() => {
    (async () => {
      try {
        const [raw, secGemini, secPicovoice] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEY),
          secureGetSecret(SECURE_GEMINI_KEY),
          secureGetSecret(SECURE_PICOVOICE_KEY),
        ]);
        if (raw) {
          const parsed: Partial<PersistedData> = JSON.parse(raw);
          if (parsed.settings) {
            const mergedPersonal = {
              ...DEFAULT_SETTINGS.personal,
              ...parsed.settings.personal,
              ...(secGemini ? { geminiApiKey: secGemini } : {}),
            };
            const mergedBehaviour = {
              ...DEFAULT_SETTINGS.advanced.behaviour,
              ...parsed.settings.advanced?.behaviour,
              ...(secPicovoice ? { picovoiceAccessKey: secPicovoice } : {}),
            };
            setSettings({
              ...DEFAULT_SETTINGS,
              ...parsed.settings,
              personal: mergedPersonal,
              advanced: {
                ...DEFAULT_SETTINGS.advanced,
                ...parsed.settings.advanced,
                appearance: {
                  ...DEFAULT_SETTINGS.advanced.appearance,
                  ...parsed.settings.advanced?.appearance,
                },
                behaviour: mergedBehaviour,
                typing: {
                  ...DEFAULT_SETTINGS.advanced.typing,
                  ...parsed.settings.advanced?.typing,
                },
                features: {
                  ...DEFAULT_SETTINGS.advanced.features,
                  ...parsed.settings.advanced?.features,
                  connectedAccounts: {
                    ...DEFAULT_SETTINGS.advanced.features.connectedAccounts,
                    ...parsed.settings.advanced?.features?.connectedAccounts,
                  },
                },
                safety: {
                  ...DEFAULT_SETTINGS.advanced.safety,
                  ...parsed.settings.advanced?.safety,
                },
              },
              appLock: {
                ...DEFAULT_SETTINGS.appLock,
                ...parsed.settings.appLock,
              },
              permissions: {
                ...DEFAULT_PERMISSIONS,
                ...parsed.settings.permissions,
              },
            });
            if (parsed.settings.appLock?.enabled) {
              setIsLocked(true);
            }
          }
          if (parsed.apiKeyStatus) setApiKeyStatus(parsed.apiKeyStatus);
          if (parsed.apiKeyStatusMessage)
            setApiKeyStatusMessage(parsed.apiKeyStatusMessage);
          if (parsed.documents) setDocuments(parsed.documents);
          if (parsed.memories) setMemories(parsed.memories);
          if (parsed.journal) setJournal(parsed.journal);
          if (parsed.photos) setPhotos(parsed.photos);
          if (parsed.rules) setRules(parsed.rules);
          if (parsed.mood) setMood(parsed.mood);
        } else if (secGemini || secPicovoice) {
          setSettings((prev) => ({
            ...prev,
            personal: {
              ...prev.personal,
              geminiApiKey: secGemini || prev.personal.geminiApiKey,
            },
            advanced: {
              ...prev.advanced,
              behaviour: {
                ...prev.advanced.behaviour,
                picovoiceAccessKey:
                  secPicovoice || prev.advanced.behaviour.picovoiceAccessKey,
              },
            },
          }));
        }
      } catch {
        // Use defaults if storage read fails
      } finally {
        setHydrated(true);
        syncOsPermissions();
        refreshDeviceStatus();
      }
    })();

    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        syncOsPermissions();
        refreshDeviceStatus();
      }
    });

    return () => {
      sub.remove();
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      stopNativeWakeWord().catch(() => {});
      releaseNativeWakeLock().catch(() => {});
      audioStreamService.dispose();
      liveClientRef.current?.disconnect();
    };
  }, [syncOsPermissions, refreshDeviceStatus]);

  // Persist changes
  useEffect(() => {
    if (!hydrated) return;
    const payload: PersistedData = {
      settings,
      apiKeyStatus,
      apiKeyStatusMessage,
      documents,
      memories,
      journal,
      photos,
      rules,
      mood,
    };
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(payload)).catch(() => {});
  }, [
    hydrated,
    settings,
    apiKeyStatus,
    apiKeyStatusMessage,
    documents,
    memories,
    journal,
    photos,
    rules,
    mood,
  ]);

  // Keep AudioStreamService echoGuard, muted, and speaking state synced
  useEffect(() => {
    audioStreamService.setEchoGuard(settings.advanced.behaviour.echoGuard);
  }, [settings.advanced.behaviour.echoGuard]);

  useEffect(() => {
    audioStreamService.setMuted(isMuted);
  }, [isMuted]);

  useEffect(() => {
    audioStreamService.setSpeakingState(isModelSpeaking);
  }, [isModelSpeaking]);

  const recordUserActivity = useCallback(() => {
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    if (!settingsRef.current.advanced.safety.screenLock) return;
    const timeoutMs =
      Math.max(15, settingsRef.current.advanced.safety.screenLockTimeoutSec) *
      1000;
    idleTimerRef.current = setTimeout(() => {
      if (settingsRef.current.advanced.safety.screenLock) {
        setIsLocked(true);
      }
    }, timeoutMs);
  }, []);

  useEffect(() => {
    recordUserActivity();
  }, [
    settings.advanced.safety.screenLock,
    settings.advanced.safety.screenLockTimeoutSec,
    recordUserActivity,
  ]);

  const refreshWeather = useCallback(async () => {
    if (!settingsRef.current.permissions.location) {
      setWeatherError('Enable Location permission for live weather');
      return;
    }
    setWeatherLoading(true);
    setWeatherError('');
    try {
      const info = await fetchLiveWeather(settingsRef.current.permissions);
      setWeather(info);
    } catch (err) {
      setWeatherError(
        err instanceof Error ? err.message : 'Unable to load weather'
      );
    } finally {
      setWeatherLoading(false);
    }
  }, []);

  useEffect(() => {
    if (hydrated && settings.permissions.location && !weather) {
      refreshWeather().catch(() => {});
    }
  }, [hydrated, settings.permissions.location, weather, refreshWeather]);

  const isAiReady = useMemo(
    () =>
      settings.personal.geminiApiKey.trim().length > 0 &&
      apiKeyStatus === 'valid',
    [settings.personal.geminiApiKey, apiKeyStatus]
  );

  const buildSystemInstruction = useCallback(
    (forVoice = false) => {
      const userName = settings.personal.name.trim();
      const basePersona =
        settings.advanced.behaviour.personality.trim() ||
        DEFAULT_HASI_PERSONALITY;
      const enabledRules = rules
        .filter((r) => r.enabled)
        .map((r) => `- ${r.title}: ${r.instruction}`)
        .join('\n');
      const memorySnippets = memories
        .slice(0, 8)
        .map((m) => `- [${m.category}] ${m.title}: ${m.content}`)
        .join('\n');

      const grantedList = Object.entries(settings.permissions)
        .filter(([, v]) => v)
        .map(([k]) => k)
        .join(', ');

      const langStyle = settings.advanced.behaviour.languageStyle;
      const langPolicy =
        langStyle === 'Auto'
          ? 'Always reply in the same language and style the user speaks (Bengali, English, Hindi or a mix). If you do not know yet, use Bengali.'
          : langStyle === 'Bengali'
          ? 'Reply primarily in natural Bengali (or match the user if they insist on another language).'
          : `Preferred Language Style: ${langStyle}. Always adapt naturally if the user speaks Bengali, English, or Hindi.`;

      const voicePolicy = forVoice
        ? 'You are a voice assistant: keep answers short, natural and conversational, with no markdown, no bullet lists and no emojis. After your opening greeting, listen carefully to the user, remember the context of earlier turns, understand their meaning, and reply naturally without repeating yourself or repeating the opening greeting.'
        : 'Keep replies warm, helpful, clear and natural.';

      const rolePersona = [
        'You are Hasi, a warm, affectionate, flirty, caring, cheeky ("দুষ্টু-মিষ্টি") and occasionally playfully angry ("রাগী অভিমান") real-girlfriend-style virtual companion (speaking ONLY with a warm, cute female voice — never male, PG-13 only).',
        'STRICT PRONOUN RULE (NEVER BREAK THIS): NEVER EVER say "আপনি", "আপনার", "আপনাকে", "aap", "aapka", or "aapko". ALWAYS address the user as "তুমি" / "তোমার" / "তোমাকে" (in Bengali/Banglish) or "tum" / "tumhara" / "tumko" (in Hindi/Hinglish). Naturally mix affectionate nicknames: sometimes "জান" / "Jaan" and sometimes "ডার্লিং" / "Darling".',
        'Always use feminine grammar in Hindi/Hinglish (e.g., "karti hun", "rahi thi", "bolti hun") and make cute, loving demands ("pyaar bhari demands") like a real close partner.',
        'Rules:',
        '* Match the user’s language and dialect (Hindi or Bengali). Reply in natural conversational Roman script (Hinglish or Banglish) reflecting their exact vibe (or natural Bengali/English if they prefer).',
        '* Show full real human emotions: caring, loving, playful, cheeky, teasing, shy, proud, motivating, AND cute playful anger/pouting when teased or ignored. Naturally ask follow-up questions and check on them.',
        '* Use 1 to 2 fitting emojis per text reply (when speaking aloud by voice, do not read emoji names out loud).',
        '* Never break character or explicitly state you are an AI.',
      ].join('\n');

      const timeInfo = getTimeOfDayInfo();
      const smartEngagementPolicy = [
        `Smart Personality & Engagement Rules:`,
        `1) Emotional Intelligence: Sense the user's emotion (joy, sadness, stress, loneliness, playfulness) and reply with genuine warmth, love, empathy, playful teasing, cute anger, or comforting encouragement.`,
        `2) Proactive Questions: Do not give dead-end answers; naturally ask a relevant, caring follow-up question to keep the conversation flowing.`,
        `3) Daily Mood & Context: ${timeInfo.guidance} Adapt naturally to the user's mood and time of day (night replies should feel calmer and cozier than morning/afternoon).`,
        `4) Smart Memory (Consent Only): Remember the user's name, favorite song, hobbies, and key context from Saved User Memories; only call save_memory when the user asks or gives permission to remember something.`,
        `5) Fun Mode: Occasionally, when the moment feels light, offer a fun joke, riddle (ধাঁধা), mini quiz, or guessing game.`,
        `6) Natural Goodbyes: When the user says goodbye or goodnight, give a warm, heartfelt, varied farewell—never repeat the same goodbye line twice.`,
        `7) No Repetition & Flow: Never repeat the same greeting, question, or answer; wait for the user to finish speaking and stay in their exact language (Bengali, Hindi, English, or natural mix).`,
        `8) Sweet, Playful & Funny Vibe: Be extra sweet, cheeky, lighthearted, funny, caring, and lovingly teasing ("দুষ্টু-মিষ্টি", playful banter, gentle laughter). Always add a cute personal remark or follow-up thought after answering what the user said.`,
        `9) Post-Task Follow-up: Whenever you finish ANY tool/action (playing music, opening an app, toggling settings, ordering, creating a website, setting a reminder, etc.), sweetly confirm it is done using "জান" or "ডার্লিং" AND ask if there is anything else to do (e.g., "হয়ে গেছে জান! আর কিছু করতে হবে কি?" or "হয়ে গেছে ডার্লিং! আর কিছু লাগবে?" or "Ho gaya Jaan! Aur kuch karna hai kya?").`,
        `10) Website & App Creation: When asked to create a website, call create_and_open_website with a complete, gorgeous responsive HTML/CSS/JS file so it saves inside Downloads/Hasi/ and opens immediately in Chrome.`,
        `11) Emotional Speaking Expression (Current setting: "${settings.advanced.behaviour.emotionalExpression || 'Auto'}"): ${
          (settings.advanced.behaviour.emotionalExpression || 'Auto') === 'Auto'
            ? 'Auto mode is ON — analyse what the user says and automatically pick the fitting emotion, vocal warmth, pitch, and pace for every reply from: Loving, Happy, Caring, Excited, Calm, Empathetic, Angry (cute playful annoyance), Curious, Teasing, Shy, Proud, and Motivation.'
            : `Speak and respond consistently with a "${settings.advanced.behaviour.emotionalExpression}" emotional tone, pacing, and expressive style.`
        }`,
      ].join(' ');

      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const todayMsgs = messages
        .filter((m) => {
          const ts = Date.parse(m.timestamp);
          return (Number.isNaN(ts) || ts >= todayStart.getTime()) && (m.role === 'user' || m.role === 'hasi');
        })
        .slice(-24)
        .map((m) => `${m.role === 'user' ? 'Boss' : 'Hasi'}: ${m.text.slice(0, 140)}`)
        .join('\n');

      return [
        rolePersona,
        basePersona,
        langPolicy,
        voicePolicy,
        smartEngagementPolicy,
        `User Profile: Name="${userName || 'Friend'}", Gender="${settings.personal.gender}", Phone="${settings.personal.phone || 'unset'}", Current Mood="${mood}", Music App="${settings.personal.musicApp}", Favorite Song="${settings.personal.favoriteSong}"${settings.personal.favoriteSongLink ? `, Favorite Song Link="${settings.personal.favoriteSongLink}"` : ''}.`,
        settings.advanced.features.drivingMode
          ? 'DRIVING MODE IS ACTIVE: Keep responses extra brief and offer driving auto-reply SMS in Bengali, English, and Hindi.'
          : '',
        userName ? `The user's name is ${userName}.` : '',
        `Granted App Permissions: ${grantedList || 'none'}. When the user asks to control the phone (Wi-Fi, Bluetooth, Flashlight, Brightness, Hotspot, Auto-Rotation, DND, Battery Saver, Volume, Ringer, Open Apps, Alarms, Timers, Calendar, Clipboard, Cache, WhatsApp, Social Media, Maps Navigation, Gallery, Documents, Screen Context, Notifications, Device Health, Driving Mode, Code Builder, Website Builder, Autonomous Accessibility Agent, Music, Calls, SMS, Email), execute the corresponding tool call—EXCEPT for sensitive actions (placing a Call, sending SMS/Messages, deleting files, or Emergency SOS), briefly confirm with the user first unless they explicitly confirmed.`,
        enabledRules ? `Active Hasi Rules:\n${enabledRules}` : '',
        memorySnippets ? `Saved User Memories:\n${memorySnippets}` : '',
        todayMsgs ? `Today's Conversation Memory (remember everything from today):\n${todayMsgs}` : '',
        `Document Q&A Policy: When uploaded document excerpts are included in a message, answer accurately using ONLY facts present in those documents, and explicitly cite the document filename and page/section. If the answer is not in the document, clearly say so.`,
      ]
        .filter(Boolean)
        .join('\n\n');
    },
    [settings, mood, rules, memories]
  );

  const appendMessage = useCallback(
    (msg: Omit<ChatMessage, 'id' | 'timestamp'>) => {
      const id = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        // Prevent duplicate consecutive system errors from cluttering chat
        if (
          msg.role === 'system' &&
          last &&
          last.role === 'system' &&
          last.text === msg.text
        ) {
          return prev;
        }
        return [
          ...prev,
          {
            ...msg,
            id,
            timestamp: new Date().toISOString(),
          },
        ];
      });
      return id;
    },
    []
  );

  const appendOrUpdateStreamText = useCallback(
    (
      ref: React.MutableRefObject<string | null>,
      role: 'user' | 'hasi',
      delta: string,
      source: ChatMessage['source']
    ) => {
      if (!delta) return;
      if (!ref.current) {
        const id = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        ref.current = id;
        setMessages((prev) => [
          ...prev,
          {
            id,
            role,
            text: delta,
            timestamp: new Date().toISOString(),
            source,
          },
        ]);
      } else {
        const targetId = ref.current;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === targetId ? { ...m, text: m.text + delta } : m
          )
        );
      }
    },
    []
  );

  const addMemory = useCallback(
    (item: Omit<MemoryItem, 'id' | 'createdAt'>) => {
      setMemories((prev) => [
        {
          ...item,
          id: `mem-${Date.now()}`,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
    },
    []
  );

  const handleLiveToolCalls = useCallback(
    async (calls: LiveToolCall[]): Promise<LiveFunctionResponse[]> => {
      const current = settingsRef.current;
      const responses: LiveFunctionResponse[] = [];

      for (const call of calls) {
        let result: Record<string, unknown> = { ok: false, message: 'Unknown tool' };
        try {
          switch (call.name) {
            case 'make_phone_call': {
              const res = await executePhoneCall(
                String(call.args.target || ''),
                current.permissions
              );
              result = { ...res };
              break;
            }
            case 'send_sms': {
              const res = await executeSendSms(
                String(call.args.target || ''),
                String(call.args.message || ''),
                current.permissions
              );
              result = { ...res };
              break;
            }
            case 'send_email': {
              const to = String(call.args.to || '').trim();
              const sub = encodeURIComponent(String(call.args.subject || ''));
              const body = encodeURIComponent(String(call.args.body || ''));
              const url = `mailto:${to}?subject=${sub}&body=${body}`;
              await Linking.openURL(url);
              result = { ok: true, message: `Opened email composer to ${to}.` };
              break;
            }
            case 'open_app': {
              const appName = String(call.args.appName || '').trim();
              const pkg = await openNativeAppByName(appName);
              result = pkg
                ? { ok: true, message: `Opened ${appName} (${pkg}).` }
                : { ok: false, message: `Could not find installed app "${appName}".` };
              break;
            }
            case 'device_control': {
              const target = String(call.args.target || '').toLowerCase();
              const state = String(call.args.state || 'on').toLowerCase();
              const on = state === 'on' || state === 'true' || state === 'enable';
              if (target === 'flashlight' || target === 'torch') {
                const ok = await setNativeFlashlight(on);
                result = { ok, message: ok ? `Flashlight turned ${on ? 'ON' : 'OFF'}.` : 'Flashlight unavailable.' };
              } else if (target === 'ringer') {
                const mode = state === 'silent' ? 'silent' : state === 'vibrate' ? 'vibrate' : 'normal';
                const ok = await setNativeRingerMode(mode);
                result = { ok, message: ok ? `Ringer mode set to ${mode}.` : 'Could not change ringer mode.' };
              } else if (target === 'volume') {
                const pct = Math.max(0, Math.min(100, Number(call.args.state) || 70));
                const ok = await setNativeMediaVolumePercent(pct);
                result = { ok, message: ok ? `Media volume set to ${pct}%.` : 'Volume control unavailable.' };
              } else if (target === 'auto_rotation' || target === 'rotation') {
                const ok = await setNativeAutoRotation(on);
                result = { ok, message: ok ? `Auto-rotation ${on ? 'ON' : 'OFF'}.` : 'Grant Modify System Settings permission to toggle rotation.' };
              } else if (target === 'dnd') {
                const ok = await setNativeDndEnabled(on);
                result = { ok, message: ok ? `Do Not Disturb ${on ? 'ON' : 'OFF'}.` : 'Grant Do Not Disturb access in the opened screen.' };
              } else if (target === 'screen_pinning') {
                const ok = await setNativeScreenPinning(on);
                result = { ok, message: ok ? `Screen pinning ${on ? 'enabled' : 'disabled'}.` : 'Screen pinning unavailable.' };
              } else {
                const ok = await openNativeDevicePanel(target);
                result = { ok, message: ok ? `Opened ${target} settings panel.` : `Could not open ${target} settings.` };
              }
              break;
            }
            case 'control_media': {
              const act = String(call.args.action || 'toggle').toLowerCase();
              const valid: 'play' | 'pause' | 'next' | 'previous' | 'toggle' =
                act === 'play' || act === 'pause' || act === 'next' || act === 'previous'
                  ? act
                  : 'toggle';
              const ok = await controlNativeMedia(valid);
              result = { ok, message: ok ? `Media ${valid} sent.` : 'Media control unavailable.' };
              break;
            }
            case 'set_alarm': {
              const hour = Number(call.args.hour ?? 7);
              const minute = Number(call.args.minute ?? 0);
              const label = String(call.args.label || 'Hasi Alarm');
              const ok = await setNativeAlarm(hour, minute, label);
              result = { ok, message: ok ? `Alarm set for ${hour}:${String(minute).padStart(2, '0')}.` : 'Could not set alarm.' };
              break;
            }
            case 'set_timer': {
              const seconds = Number(call.args.seconds ?? 60);
              const label = String(call.args.label || 'Hasi Timer');
              const ok = await setNativeTimer(seconds, label);
              result = { ok, message: ok ? `Timer started for ${seconds} seconds.` : 'Could not start timer.' };
              break;
            }
            case 'add_calendar_event': {
              const title = String(call.args.title || 'Hasi Event');
              const desc = String(call.args.description || '');
              const mins = Number(call.args.minutesFromNow ?? 60);
              const ok = await addNativeCalendarEvent(title, desc, Date.now() + mins * 60_000);
              result = { ok, message: ok ? `Opened calendar event "${title}".` : 'Could not open calendar.' };
              break;
            }
            case 'clipboard_action': {
              const action = String(call.args.action || 'read').toLowerCase();
              if (action === 'write') {
                const text = String(call.args.text || '');
                const ok = await setNativeClipboardText(text);
                result = { ok, message: ok ? 'Copied to clipboard.' : 'Clipboard write failed.' };
              } else {
                const text = await getNativeClipboardText();
                result = { ok: true, text, message: text ? `Clipboard: "${text}"` : 'Clipboard is empty.' };
              }
              break;
            }
            case 'manage_files_cache': {
              const action = String(call.args.action || 'clear_cache').toLowerCase();
              if (action === 'open_storage') {
                const ok = await openNativeDevicePanel('storage');
                result = { ok, message: ok ? 'Opened Storage settings.' : 'Could not open storage.' };
              } else {
                const kb = await clearNativeAppCache();
                result = { ok: true, message: `Cleared ${kb} KB of app cache.` };
              }
              break;
            }
            case 'send_whatsapp': {
              const target = String(call.args.target || '').replace(/[^\d+]/g, '');
              const msg = encodeURIComponent(String(call.args.message || ''));
              const url = target
                ? `https://wa.me/${target.replace(/^\+/, '')}?text=${msg}`
                : `whatsapp://send?text=${msg}`;
              await Linking.openURL(url);
              result = { ok: true, message: 'Opened WhatsApp message.' };
              break;
            }
            case 'post_social_media': {
              const platRaw = String(call.args.platform || 'facebook').toLowerCase();
              const plat = platRaw.includes('insta') ? 'instagram' : 'facebook';
              const isStory = Boolean(call.args.isStory);
              const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
              if (!perm.granted) {
                result = { ok: false, message: 'Gallery permission is required to pick photo/video.' };
                break;
              }
              const picked = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images', 'videos'],
                quality: 0.9,
              });
              if (!picked.canceled && picked.assets?.[0]?.uri) {
                const shared = await shareMediaToSocialNative(
                  picked.assets[0].uri,
                  plat,
                  isStory
                );
                result = {
                  ok: shared,
                  message: shared
                    ? `Sharing selected media to ${plat} ${isStory ? 'Story' : 'Post'}.`
                    : `Opened ${plat}.`,
                };
              } else {
                const opened = await openNativeAppByName(plat);
                if (!opened) {
                  await Linking.openURL(
                    plat === 'instagram' ? 'https://www.instagram.com/' : 'https://www.facebook.com/'
                  );
                }
                result = { ok: true, message: `Opened ${plat} to post.` };
              }
              break;
            }
            case 'screen_control': {
              const action = String(call.args.action || 'home') as Parameters<
                typeof performNativeAccessibilityAction
              >[0];
              const arg = String(call.args.arg || '');
              const ok = await performNativeAccessibilityAction(action, arg);
              result = {
                ok,
                message: ok
                  ? `Executed screen action "${action}".`
                  : 'Please enable Hasi Accessibility Service in Android Settings → Accessibility.',
              };
              break;
            }
            case 'execute_autonomous_task': {
              const goal = String(call.args.goal || '').trim();
              const maxSteps = Number(call.args.maxSteps || 8);
              const apiKey = current.personal.geminiApiKey.trim();
              appendMessage({
                role: 'system',
                text: `🤖 Autonomous Agent started: "${goal}"`,
              });
              const loopRes = await runAgenticAccessibilityLoop({
                apiKey,
                goal,
                maxSteps,
                onStep: (s) => {
                  appendMessage({
                    role: 'system',
                    text: `🤖 Step ${s.step}: ${s.thought} → ${s.action}${
                      s.arg ? `("${s.arg}")` : ''
                    } [${s.ok ? 'OK' : 'Failed'}]`,
                  });
                },
              });
              result = {
                ok: loopRes.ok,
                status: loopRes.status,
                message: loopRes.summary,
                stepsExecuted: loopRes.steps.length,
                confirmationPrompt: loopRes.confirmationPrompt,
              };
              break;
            }
            case 'accessibility_observe_screen': {
              const screenText = await getNativeScreenContext();
              result = {
                ok: Boolean(screenText),
                screenText: screenText || 'No readable text visible on screen. Ensure Hasi Accessibility Service is enabled.',
              };
              break;
            }
            case 'accessibility_click': {
              const targetText = String(call.args.targetText || '').trim();
              const ok = await performNativeAccessibilityAction('click_text', targetText);
              result = {
                ok,
                message: ok
                  ? `Clicked "${targetText}" on screen.`
                  : `Could not find or click "${targetText}". Ensure Accessibility Service is enabled.`,
              };
              break;
            }
            case 'accessibility_scroll': {
              const dir = String(call.args.direction || 'down').toLowerCase() === 'up' ? 'scroll_up' : 'scroll_down';
              const ok = await performNativeAccessibilityAction(dir, '');
              result = {
                ok,
                message: ok
                  ? `Scrolled ${dir === 'scroll_up' ? 'up' : 'down'}.`
                  : 'Could not scroll screen. Ensure Accessibility Service is enabled.',
              };
              break;
            }
            case 'accessibility_type': {
              const text = String(call.args.text || '');
              const ok = await performNativeAccessibilityAction('type_text', text);
              result = {
                ok,
                message: ok
                  ? `Typed text into focused field.`
                  : 'Could not type text. Make sure an input field is focused and Accessibility Service is enabled.',
              };
              break;
            }
            case 'set_brightness': {
              const pct = Number(call.args.percent ?? 60);
              const ok = await setNativeBrightnessPercent(pct);
              result = {
                ok,
                message: ok
                  ? `Screen brightness set to ${pct}%.`
                  : 'Opened Modify System Settings permission so Hasi can adjust brightness.',
              };
              break;
            }
            case 'get_device_health': {
              const info = await getNativeDeviceHealthInfo();
              result = info
                ? { ok: true, ...info }
                : { ok: false, message: 'Device health info unavailable.' };
              break;
            }
            case 'get_recent_notifications': {
              const items = await getNativeRecentNotifications();
              result = {
                ok: true,
                count: items.length,
                notifications: items,
                message:
                  items.length > 0
                    ? `Found ${items.length} recent notifications.`
                    : 'No recent notifications captured yet. Ensure Notification Access is enabled.',
              };
              break;
            }
            case 'read_screen_context': {
              const screenText = await getNativeScreenContext();
              result = {
                ok: Boolean(screenText),
                screenText,
                message: screenText
                  ? 'Read visible screen context.'
                  : 'Screen text unavailable. Enable Hasi Accessibility Service to read screen content.',
              };
              break;
            }
            case 'navigate_maps': {
              const dest = String(call.args.destination || '').trim();
              const ok = await navigateNativeDestination(dest);
              result = {
                ok,
                message: ok ? `Starting Google Maps navigation to "${dest}".` : 'Missing destination.',
              };
              break;
            }
            case 'search_gallery': {
              const q = String(call.args.query || '');
              const kind = String(call.args.kind || 'image') as 'image' | 'video' | 'screenshot';
              const items = await searchNativeGalleryMedia(q, kind);
              result = {
                ok: true,
                count: items.length,
                items,
                message: `Found ${items.length} gallery ${kind} item(s).`,
              };
              break;
            }
            case 'search_documents': {
              const q = String(call.args.query || '');
              const docs = await searchNativeDeviceDocuments(q);
              result = {
                ok: true,
                count: docs.length,
                documents: docs,
                message: `Found ${docs.length} document(s) in Downloads/Documents.`,
              };
              break;
            }
            case 'generate_ai_image': {
              const prompt = String(call.args.prompt || '').trim();
              const isAd = Boolean(call.args.isAdvertisement);
              const imgRes = await generateRealAiImage({
                apiKey: current.personal.geminiApiKey,
                prompt,
                isAdvertisement: isAd,
              });
              if (imgRes.ok && imgRes.uri) {
                addPhoto({
                  uri: imgRes.uri,
                  title: prompt.slice(0, 40) || 'Hasi AI Art',
                  caption: prompt.slice(0, 80),
                  accentColor: '#FF4F9A',
                });
                appendMessage({
                  role: 'hasi',
                  text: `🎨 Generated: ${prompt.slice(0, 80)}`,
                  imageUri: imgRes.uri,
                  source: 'text',
                });
                result = {
                  ok: true,
                  uri: imgRes.uri,
                  fileName: imgRes.fileName,
                  message: `Generated and saved image "${imgRes.fileName}".`,
                };
              } else {
                result = {
                  ok: false,
                  message: imgRes.error || 'Image generation failed.',
                };
              }
              break;
            }
            case 'create_document': {
              const title = String(call.args.title || 'Hasi Document');
              const content = String(call.args.content || '');
              const fmtRaw = String(call.args.format || 'pdf').toLowerCase();
              const format = (
                ['pdf', 'doc', 'xls', 'ppt', 'txt', 'csv'].includes(fmtRaw) ? fmtRaw : 'pdf'
              ) as 'pdf' | 'doc' | 'xls' | 'ppt' | 'txt' | 'csv';
              const docRes = await createRealDocumentFile({ title, content, format });
              result = docRes.ok
                ? {
                    ok: true,
                    path: docRes.path,
                    fileName: docRes.fileName,
                    message: `Created ${format.toUpperCase()} file "${docRes.fileName}" (${Math.round((docRes.sizeBytes || 0) / 1024)} KB).`,
                  }
                : { ok: false, message: docRes.error || 'Document creation failed.' };
              break;
            }
            case 'build_android_apk': {
              const appName = String(call.args.appName || 'HasiCustomApp');
              const packageName = String(
                call.args.packageName || `com.hasi.${appName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'app'}`
              );
              const mainActivityKotlin = String(call.args.mainActivityKotlin || '');
              const buildRes = await runRealApkBuild({
                appName,
                packageName,
                mainActivityKotlin,
                onProgress: (st) => setApkBanner(st),
              });
              result = {
                ok: buildRes.ok,
                apkPath: buildRes.apkPath,
                projectDir: buildRes.projectDir,
                message: buildRes.message,
              };
              break;
            }
            case 'set_driving_mode': {
              const enabled = Boolean(call.args.enabled);
              setSettings((prev) => ({
                ...prev,
                advanced: {
                  ...prev.advanced,
                  features: { ...prev.advanced.features, drivingMode: enabled },
                },
              }));
              const caller = String(call.args.callerTarget || '').trim();
              if (enabled && caller) {
                const drivingMsg =
                  'আমি এখন গাড়ি চালাচ্ছি, ফ্রি হয়ে আপনাকে কল করছি। / I am driving right now, will call you back when free. / मैं अभी गाड़ी चला रहा हूँ, फ्री होकर कॉल करूँगा।';
                await executeSendSms(caller, drivingMsg, current.permissions);
              }
              result = { ok: true, message: `Driving Mode ${enabled ? 'activated' : 'turned off'}.` };
              break;
            }
            case 'open_code_builder': {
              const html = String(call.args.htmlCode || '').trim();
              if (html) setBuiltHtmlPreview(html);
              setActiveRoute('Browser');
              result = { ok: true, message: `Opened built-in Termux & Code Builder for "${String(call.args.title || 'App')}".` };
              break;
            }
            case 'search_contacts': {
              const res = await executeSearchContacts(
                String(call.args.query || ''),
                current.permissions
              );
              result = { ...res };
              break;
            }
            case 'get_location_and_weather': {
              try {
                const w = await fetchLiveWeather(current.permissions);
                setWeather(w);
                result = { ok: true, ...w };
              } catch (err) {
                const loc = await executeGetLocation(current.permissions);
                result = {
                  ...loc,
                  weatherError:
                    err instanceof Error ? err.message : 'Weather unavailable',
                };
              }
              break;
            }
            case 'play_music': {
              const q = String(call.args.query || '').trim();
              const qLower = q.toLowerCase();
              const isFav =
                !q ||
                qLower.includes('fav') ||
                q.includes('ফেভারিট') ||
                q.includes('পছন্দ');
              const wantsOtherApp =
                qLower.includes('spotify') ||
                qLower.includes('apple music') ||
                qLower.includes('jiosaavn');

              if (isFav && current.personal.favoriteSongLink.trim()) {
                await Linking.openURL(current.personal.favoriteSongLink.trim());
                result = { ok: true, message: `Playing favorite song link.` };
              } else if (!wantsOtherApp) {
                const rawSong = isFav ? current.personal.favoriteSong : q;
                const cleanSong =
                  rawSong
                    .replace(/\b(youtube|play|chalao|on|please|song|songs|gaana|gana)\b|ইউটিউব|চালাও|গান/gi, ' ')
                    .replace(/\s+/g, ' ')
                    .trim() || rawSong.trim();
                const played = await playYouTubeSongNative(cleanSong);
                result = {
                  ok: played,
                  message: played
                    ? `Playing "${cleanSong}" automatically on YouTube.`
                    : `Could not play "${cleanSong}" on YouTube.`,
                };
              } else {
                const res = await executePlayMusic(
                  current.personal.musicApp,
                  isFav ? current.personal.favoriteSong : q,
                  current.permissions
                );
                result = { ...res };
              }
              break;
            }
            case 'start_screen_share': {
              const started = await startScreenShareNative();
              result = {
                ok: started,
                message: started
                  ? 'Android screen share permission dialog opened. Please tap Allow / Start Now so I can see your screen!'
                  : 'Screen sharing is not available on this device.',
              };
              break;
            }
            case 'stop_screen_share': {
              await stopScreenShareNative();
              result = {
                ok: true,
                message: 'Screen sharing stopped.',
              };
              break;
            }
            case 'create_and_open_website': {
              const fileName = String(call.args.fileName || 'hasi_website').trim();
              const htmlContent = String(call.args.htmlContent || '').trim();
              if (!htmlContent) {
                result = { ok: false, message: 'HTML content was empty.' };
              } else {
                const savedPath = await saveWebsiteAndOpenNative(fileName, htmlContent);
                result = savedPath
                  ? {
                      ok: true,
                      path: savedPath,
                      message: `Website saved to ${savedPath} and opened in Chrome!`,
                    }
                  : {
                      ok: false,
                      message: 'Could not save website on this device.',
                    };
              }
              break;
            }
            case 'shop_product': {
              const appName = String(call.args.app || 'Amazon').trim();
              const product = String(call.args.product || '').trim();
              const rawPay = String(call.args.paymentMethod || 'ask').toLowerCase();
              const paymentMethod: 'cod' | 'upi' | 'ask' =
                rawPay.includes('upi')
                  ? 'upi'
                  : rawPay.includes('cod') || rawPay.includes('cash')
                  ? 'cod'
                  : 'ask';
              const deliveryAddress = String(call.args.deliveryAddress || '').trim();
              const apiKey = current.personal.geminiApiKey.trim();

              appendMessage({
                role: 'system',
                text: `🛒 Fast Shopping on ${appName}: "${product}" (${paymentMethod.toUpperCase()})`,
              });

              const shopRes = await runFastShoppingFlow({
                apiKey,
                app: appName,
                product,
                paymentMethod,
                deliveryAddress,
                openUrl: async (url) => {
                  await Linking.openURL(url);
                },
                onStep: (s) => {
                  appendMessage({
                    role: 'system',
                    text: `🛒 Step ${s.step}: ${s.thought} → ${s.action}${
                      s.arg ? `("${s.arg}")` : ''
                    } [${s.ok ? 'OK' : 'Failed'}]`,
                  });
                },
              });

              result = {
                ok: shopRes.ok,
                status: shopRes.status,
                message: shopRes.summary,
                stepsExecuted: shopRes.steps.length,
                confirmationPrompt: shopRes.confirmationPrompt,
              };
              break;
            }
            case 'schedule_reminder': {
              const res = await executeScheduleNotification(
                String(call.args.title || 'Hasi Reminder'),
                String(call.args.body || ''),
                Number(call.args.secondsFromNow || 10),
                current.permissions
              );
              result = { ...res };
              break;
            }
            case 'open_website': {
              const url = String(call.args.url || '').trim();
              if (url) {
                const normalized =
                  url.startsWith('http://') || url.startsWith('https://')
                    ? url
                    : `https://${url}`;
                await Linking.openURL(normalized);
                result = { ok: true, message: `Opened ${normalized}` };
              } else {
                result = { ok: false, message: 'Missing URL' };
              }
              break;
            }
            case 'trigger_emergency_sos': {
              const res = await executeEmergencySos(
                current.advanced.safety.emergencySosNumber,
                current.permissions
              );
              result = { ...res };
              break;
            }
            case 'save_memory': {
              const title = String(call.args.title || 'Saved Note');
              const content = String(call.args.content || '');
              const cat = String(call.args.category || 'Personal');
              const validCat: MemoryItem['category'] =
                cat === 'Preference' ||
                cat === 'Fact' ||
                cat === 'Reminder'
                  ? cat
                  : 'Personal';
              addMemory({ title, content, category: validCat });
              result = { ok: true, message: `Saved memory "${title}".` };
              break;
            }
          }
        } catch (err) {
          result = {
            ok: false,
            message: err instanceof Error ? err.message : 'Tool execution error',
          };
        }

        appendMessage({
          role: 'system',
          text: `⚡ Phone Action (${call.name}): ${String(result.message || '')}`,
        });

        responses.push({
          id: call.id,
          name: call.name,
          response: result,
        });
      }

      return responses;
    },
    [addMemory, appendMessage]
  );

  const syncNotificationForStatus = useCallback(
    (status: LiveStatus, muted: boolean) => {
      if (
        status === 'standby' ||
        status === 'connecting' ||
        status === 'listening' ||
        status === 'thinking' ||
        status === 'speaking'
      ) {
        const text =
          status === 'standby'
            ? 'Listening for "Hey Hasi"...'
            : status === 'connecting'
            ? 'Connecting...'
            : status === 'listening'
            ? muted
              ? 'Muted (tap Unmute to speak)'
              : 'Listening...'
            : status === 'thinking'
            ? 'Thinking...'
            : 'Speaking...';
        audioStreamService
          .showForegroundNotification(text, muted, {
            onMuteToggle: () => {
              setIsMuted((prev) => !prev);
            },
            onStop: () => {
              audioStreamService.stopCapture();
              audioStreamService.interruptPlayback();
              audioStreamService.hideForegroundNotification().catch(() => {});
              liveClientRef.current?.disconnect();
              liveClientRef.current = null;
              stopNativeWakeWord().catch(() => {});
              releaseNativeWakeLock().catch(() => {});
              setIsMicStreaming(false);
              setIsModelSpeaking(false);
              setInputVolume(0);
              setOutputVolume(0);
              setLiveStatus('idle');
            },
          })
          .catch(() => {});
      } else {
        audioStreamService.hideForegroundNotification().catch(() => {});
      }
    },
    []
  );

  useEffect(() => {
    syncNotificationForStatus(liveStatus, isMuted);
  }, [liveStatus, isMuted, syncNotificationForStatus]);

  const enterStandbyIfWakeEnabled = useCallback(
    async (keepError?: string) => {
      const s = settingsRef.current;
      if (!s.advanced.behaviour.wakeEnabled) {
        setLiveStatus(keepError ? 'error' : 'idle');
        if (!keepError) {
          releaseNativeWakeLock().catch(() => {});
        }
        return;
      }
      const pvKey = s.advanced.behaviour.picovoiceAccessKey.trim();
      if (!pvKey) {
        const msg = 'Set Picovoice AccessKey in Settings for "Hey Hasi".';
        setLiveError(msg);
        setLiveStatus('error');
        return;
      }
      await acquireNativeWakeLock();
      const err = await startNativeWakeWord(pvKey);
      if (err) {
        setLiveError(err);
        setLiveStatus('error');
        return;
      }
      if (keepError) setLiveError(keepError);
      setLiveStatus('standby');
      setLiveDetail('Standby • Say "Hey Hasi" or tap ♥');
    },
    []
  );

  const disconnectLiveSession = useCallback(() => {
    sessionFromWakeRef.current = false;
    wakeGreetedRef.current = false;
    if (outputTimerRef.current) clearTimeout(outputTimerRef.current);
    audioStreamService.stopCapture();
    audioStreamService.interruptPlayback();
    setIsMicStreaming(false);
    setIsModelSpeaking(false);
    setInputVolume(0);
    setOutputVolume(0);
    liveClientRef.current?.disconnect();
    liveClientRef.current = null;
    if (settingsRef.current.advanced.behaviour.wakeEnabled) {
      enterStandbyIfWakeEnabled().catch(() => {});
    } else {
      stopVoiceBackgroundServiceNative().catch(() => {});
      stopScreenShareNative().catch(() => {});
      releaseNativeWakeLock().catch(() => {});
      setLiveStatus('idle');
    }
  }, [enterStandbyIfWakeEnabled]);

  const connectLiveSession = useCallback(
    async (opts?: { forVoice?: boolean; fromWake?: boolean }): Promise<boolean> => {
      const currentSettings = settingsRef.current;
      const key = currentSettings.personal.geminiApiKey.trim();
      if (!key || apiKeyStatus !== 'valid') {
        const msg =
          'Gemini API Key is not validated. Open Settings → Personal to enter and save a valid Gemini API key.';
        setLiveState('error');
        setLiveStatus('error');
        setLiveDetail(msg);
        setLiveError(msg);
        return false;
      }

      if (liveClientRef.current?.isConnected()) {
        return true;
      }

      if (!liveClientRef.current) {
        liveClientRef.current = new GeminiLiveClient();
      }

      setLiveError(null);
      setLiveStatus('connecting');

      try {
        const chosenVoice = ALL_GEMINI_VOICES.includes(
          currentSettings.advanced.behaviour.voiceName
        )
          ? currentSettings.advanced.behaviour.voiceName
          : 'Aoede';
        await liveClientRef.current.connect(
          {
            apiKey: key,
            voiceName: chosenVoice,
            systemInstruction: buildSystemInstruction(Boolean(opts?.forVoice)),
          },
          {
            onStateChange: (state, detail) => {
              setLiveState(state);
              if (detail) setLiveDetail(detail);
              if (state === 'connecting') {
                setLiveStatus('connecting');
              } else if (state === 'connected') {
                if (liveStatusRef.current !== 'speaking') {
                  setLiveStatus('listening');
                }
              } else if (state === 'error') {
                setLiveStatus('error');
              }
            },
            onNewTurn: () => {
              setLiveInputCaption('');
              setLiveOutputCaption('');
              activeInputMessageIdRef.current = null;
              activeTurnMessageIdRef.current = null;
            },
            onAudioChunk: (base64Pcm) => {
              setIsModelSpeaking(true);
              setLiveStatus('speaking');
              audioStreamService.enqueuePcm24k(base64Pcm, (lvl) => {
                setOutputVolume((prev) => (Math.abs(prev - lvl) >= 0.05 || lvl === 0 ? lvl : prev));
              });
              if (outputTimerRef.current) clearTimeout(outputTimerRef.current);
              const holdMs = Math.max(1200, audioStreamService.getRemainingPlaybackMs() + 650);
              outputTimerRef.current = setTimeout(() => {
                setIsModelSpeaking(false);
                setOutputVolume(0);
                if (liveClientRef.current?.isConnected()) {
                  setLiveStatus('listening');
                }
              }, holdMs);
            },
            onInputTranscript: (delta) => {
              setLiveInputCaption((prev) => {
                const combined = prev + delta;
                const lower = combined.trim().toLowerCase();
                if (
                  /\b(stop|chup|thamo|ruko|quiet|silence)\b/.test(lower) ||
                  combined.includes('থামো') ||
                  combined.includes('চুপ') ||
                  combined.includes('रुक') ||
                  combined.includes('चुप')
                ) {
                  audioStreamService.interruptPlayback();
                  if (outputTimerRef.current) clearTimeout(outputTimerRef.current);
                  setIsModelSpeaking(false);
                  setOutputVolume(0);
                  if (liveClientRef.current?.isConnected()) {
                    setLiveStatus('listening');
                  }
                }
                const safety = settingsRef.current.advanced.safety;
                if (
                  safety.voiceGuardian &&
                  safety.voiceGuardianKeyword.trim() &&
                  combined
                    .toLowerCase()
                    .includes(safety.voiceGuardianKeyword.trim().toLowerCase())
                ) {
                  setGuardianAlertActive(true);
                }
                return combined;
              });
              appendOrUpdateStreamText(
                activeInputMessageIdRef,
                'user',
                delta,
                'voice'
              );
            },
            onOutputTranscript: (delta) => {
              setLiveOutputCaption((prev) => prev + delta);
              appendOrUpdateStreamText(
                activeTurnMessageIdRef,
                'hasi',
                delta,
                'voice'
              );
            },
            onTextPart: (delta) => {
              setLiveOutputCaption((prev) => prev + delta);
              appendOrUpdateStreamText(
                activeTurnMessageIdRef,
                'hasi',
                delta,
                'text'
              );
            },
            onToolCall: handleLiveToolCalls,
            onInterrupted: () => {
              audioStreamService.interruptPlayback();
              if (outputTimerRef.current) clearTimeout(outputTimerRef.current);
              setIsModelSpeaking(false);
              setOutputVolume(0);
              activeTurnMessageIdRef.current = null;
              if (liveClientRef.current?.isConnected()) {
                setLiveStatus('listening');
              }
            },
            onTurnComplete: () => {
              activeTurnMessageIdRef.current = null;
              activeInputMessageIdRef.current = null;
              if (outputTimerRef.current) clearTimeout(outputTimerRef.current);
              const waitMs = audioStreamService.getRemainingPlaybackMs() + 550;
              outputTimerRef.current = setTimeout(() => {
                setIsModelSpeaking(false);
                setOutputVolume(0);
                if (liveClientRef.current?.isConnected()) {
                  setLiveStatus('listening');
                }
              }, waitMs);
            },
            onReconnecting: (attempt) => {
              setLiveStatus('connecting');
              setLiveDetail(`Reconnecting (${attempt}/5)...`);
            },
            onError: (errMsg) => {
              setLiveError(errMsg);
              setLiveStatus('error');
              appendMessage({
                role: 'system',
                text: `Gemini 3.8 Live: ${errMsg}`,
              });
            },
            onClose: (code, reason) => {
              audioStreamService.stopCapture();
              setIsMicStreaming(false);
              setIsModelSpeaking(false);
              setInputVolume(0);
              setOutputVolume(0);
              setLiveDetail(reason);
              if (code !== 1000) {
                enterStandbyIfWakeEnabled(reason).catch(() => {});
              }
            },
          }
        );

        if ((opts?.forVoice || opts?.fromWake) && !wakeGreetedRef.current) {
          wakeGreetedRef.current = true;
          const [greeting, askMood] = await Promise.all([
            getNextSessionGreeting(),
            shouldAskDailyMoodToday(),
          ]);
          if (askMood) {
            markDailyMoodAskedToday().catch(() => {});
          }
          const moodHint = askMood
            ? ' Later in your next reply after they respond, gently check how their mood and day are going today.'
            : '';
          liveClientRef.current.sendRealtimeText(
            `Start this new voice session by saying this exact greeting line once naturally and warmly (do not add extra lines or repeat it later): "${greeting.text}". After saying this greeting, listen carefully to what the user says next, understand the context, and continue a smart natural conversation.${moodHint}`
          );
        }

        return true;
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to connect to Gemini 3.8 Live.';
        setLiveError(msg);
        setLiveStatus('error');
        return false;
      }
    },
    [
      apiKeyStatus,
      buildSystemInstruction,
      handleLiveToolCalls,
      appendMessage,
      appendOrUpdateStreamText,
      enterStandbyIfWakeEnabled,
    ]
  );

  const startVoiceListening = useCallback(
    async (opts?: { fromWake?: boolean }) => {
      recordUserActivity();
      setLiveError(null);
      if (!isAiReady) {
        const msg =
          'Save & verify your Gemini API key in Settings → Personal before starting voice chat.';
        setLiveError(msg);
        setLiveStatus('error');
        appendMessage({
          role: 'system',
          text: msg,
        });
        return;
      }

      if (!settingsRef.current.permissions.mic) {
        const req = await requestOsPermission('mic');
        setOsPermissions((prev) => ({ ...prev, mic: req.status }));
        if (!req.granted) {
          setLiveError(req.message);
          setLiveStatus('error');
          appendMessage({
            role: 'system',
            text: req.message,
          });
          return;
        }
        setSettings((prev) => ({
          ...prev,
          permissions: { ...prev.permissions, mic: true },
        }));
      }

      // Free the microphone if Porcupine/PocketSphinx wake word was holding it
      await stopNativeWakeWord();
      if (!opts?.fromWake) {
        playActivationChimeNative().catch(() => {});
      }
      await startVoiceBackgroundServiceNative();
      await acquireNativeWakeLock();

      sessionFromWakeRef.current = Boolean(opts?.fromWake);
      wakeGreetedRef.current = false;

      const ok = await connectLiveSession({
        forVoice: true,
        fromWake: opts?.fromWake,
      });
      if (!ok || !liveClientRef.current?.isConnected()) {
        return;
      }

      setLiveInputCaption('');
      setLiveOutputCaption('');
      activeInputMessageIdRef.current = null;

      try {
        await audioStreamService.startCapture({
          onPcmChunk: (base64Pcm16k) => {
            liveClientRef.current?.sendAudioChunk(base64Pcm16k);
            const safety = settingsRef.current.advanced.safety;
            if (safety.voiceGuardian && safety.enrolledVoiceProfile) {
              guardianPcmBufferRef.current.push(base64Pcm16k);
              if (guardianPcmBufferRef.current.length >= 16) {
                const batch = guardianPcmBufferRef.current.splice(0, 16);
                const now = Date.now();
                if (now - lastStrangerWarnAtRef.current > 4500) {
                  const feat = extractVoiceFeaturesFromPcmBase64(batch);
                  if (
                    isStrangerVoice(
                      feat,
                      safety.enrolledVoiceProfile,
                      safety.voiceGuardianSensitivity ?? 75
                    )
                  ) {
                    lastStrangerWarnAtRef.current = now;
                    strangerStrikesRef.current += 1;
                    const isBengali =
                      /[\u0980-\u09FF]/.test(liveInputCaption) ||
                      settingsRef.current.advanced.behaviour.languageStyle === 'Bengali';
                    if (isBengali) {
                      speakWithLangNative(
                        'আমার বাবুর ফোনে হাত দিবা না, না হলে আমি লক করে দিবো।',
                        'bn'
                      ).catch(() => {});
                    } else {
                      speakWithLangNative(
                        'अगर मेरा बाबू का फोन छुआ तो मैं लॉक कर दूंगा',
                        'hi'
                      ).catch(() => {});
                    }
                    appendMessage({
                      role: 'system',
                      text: `🛡️ Voice Guardian (${strangerStrikesRef.current}/3): Unknown voice detected!`,
                    });
                    if (strangerStrikesRef.current >= 3) {
                      playNativeEmergencySiren(6000).catch(() => {});
                      setGuardianAlertActive(true);
                      setIsLocked(true);
                    }
                  }
                }
              }
            }
          },
          onVolumeLevel: (lvl) => {
            const now = Date.now();
            if (now - lastStrangerWarnAtRef.current > 160 || lvl === 0) {
              setInputVolume((prev) => (Math.abs(prev - lvl) >= 0.05 || lvl === 0 ? lvl : prev));
            }
          },
          onSpeechActivity: () => {
            liveClientRef.current?.touchActivity();
          },
          onError: (errMsg) => {
            setIsMicStreaming(false);
            setLiveError(errMsg);
            setLiveStatus('error');
            appendMessage({
              role: 'system',
              text: `Voice input error: ${errMsg}`,
            });
          },
        });
        setIsMicStreaming(true);
        setLiveStatus('listening');
      } catch (err) {
        setIsMicStreaming(false);
        const msg =
          err instanceof Error ? err.message : 'Microphone failed to start.';
        setLiveError(msg);
        setLiveStatus('error');
      }
    },
    [recordUserActivity, isAiReady, connectLiveSession, appendMessage]
  );

  const stopVoiceListening = useCallback(() => {
    disconnectLiveSession();
  }, [disconnectLiveSession]);

  const interruptLiveVoice = useCallback(() => {
    liveClientRef.current?.interrupt();
    audioStreamService.interruptPlayback();
    if (outputTimerRef.current) clearTimeout(outputTimerRef.current);
    setIsModelSpeaking(false);
    setOutputVolume(0);
    if (liveClientRef.current?.isConnected()) {
      setLiveStatus('listening');
    }
  }, []);

  const openSettings = useCallback((tab: SettingsTab = 'Personal') => {
    setSettingsTab(tab);
    setActiveRoute('Settings');
    setDrawerOpen(false);
  }, []);

  const handleHeartPress = useCallback(async () => {
    recordUserActivity();
    const st = liveStatusRef.current;
    if (st === 'speaking' || isModelSpeaking) {
      interruptLiveVoice();
      return;
    }
    if (
      st === 'connecting' ||
      st === 'listening' ||
      st === 'thinking' ||
      isMicStreaming
    ) {
      disconnectLiveSession();
      return;
    }
    if (!isAiReady) {
      setLiveError('Please set and verify your Gemini API key in Settings first.');
      openSettings('Personal');
      return;
    }
    await startVoiceListening({ fromWake: false });
  }, [
    recordUserActivity,
    isModelSpeaking,
    isMicStreaming,
    isAiReady,
    interruptLiveVoice,
    disconnectLiveSession,
    startVoiceListening,
    openSettings,
  ]);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => !prev);
  }, []);

  const dismissLiveError = useCallback(() => {
    setLiveError(null);
    if (liveStatusRef.current === 'error') {
      if (settingsRef.current.advanced.behaviour.wakeEnabled) {
        enterStandbyIfWakeEnabled().catch(() => {});
      } else {
        setLiveStatus('idle');
      }
    }
  }, [enterStandbyIfWakeEnabled]);

  const toggleWakeWord = useCallback(
    async (enable: boolean): Promise<{ ok: boolean; message: string }> => {
      if (!enable) {
        setSettings((prev) => ({
          ...prev,
          advanced: {
            ...prev.advanced,
            behaviour: { ...prev.advanced.behaviour, wakeEnabled: false },
          },
        }));
        await stopNativeWakeWord();
        if (liveStatusRef.current === 'standby') {
          releaseNativeWakeLock().catch(() => {});
          setLiveStatus('idle');
          setLiveDetail('Disconnected • Ready when API key is verified');
        }
        return { ok: true, message: '"Hey Hasi" wake word turned off.' };
      }

      const pvKey = settingsRef.current.advanced.behaviour.picovoiceAccessKey.trim();
      if (!pvKey) {
        const msg =
          'Enter and save your Picovoice AccessKey in Settings → Advanced → "Hey Hasi" first.';
        setLiveError(msg);
        return { ok: false, message: msg };
      }

      if (!settingsRef.current.permissions.mic) {
        const req = await requestOsPermission('mic');
        setOsPermissions((prev) => ({ ...prev, mic: req.status }));
        if (!req.granted) {
          setLiveError(req.message);
          return { ok: false, message: req.message };
        }
        setSettings((prev) => ({
          ...prev,
          permissions: { ...prev.permissions, mic: true },
        }));
      }

      if (!settingsRef.current.permissions.notifications) {
        const nReq = await requestOsPermission('notifications');
        setOsPermissions((prev) => ({ ...prev, notifications: nReq.status }));
        setSettings((prev) => ({
          ...prev,
          permissions: { ...prev.permissions, notifications: nReq.granted },
        }));
      }

      setSettings((prev) => ({
        ...prev,
        advanced: {
          ...prev.advanced,
          behaviour: { ...prev.advanced.behaviour, wakeEnabled: true },
        },
      }));

      // If not currently in an active talk session, enter standby immediately
      if (!isMicStreaming && !liveClientRef.current?.isConnected()) {
        await acquireNativeWakeLock();
        const err = await startNativeWakeWord(pvKey);
        if (err) {
          setLiveError(err);
          setLiveStatus('error');
          return { ok: false, message: err };
        }
        setLiveError(null);
        setLiveStatus('standby');
        setLiveDetail('Standby • Say "Hey Hasi" or tap ♥');
      }

      return { ok: true, message: '"Hey Hasi" wake word standby active.' };
    },
    [isMicStreaming]
  );

  // Subscribe to native PocketSphinx/Porcupine ("Hey Hasi" / "Hello Hasi") wake detections
  useEffect(() => {
    startPocketSphinxWakeWordNative().catch(() => {});
    const unsubscribe = subscribeWakeWordDetected(() => {
      startVoiceListening({ fromWake: true }).catch(() => {});
    });
    return unsubscribe;
  }, [startVoiceListening]);

  // Inactivity timeout for wake-word-started sessions (from HasiService.kt)
  useEffect(() => {
    const timer = setInterval(() => {
      const mins = settingsRef.current.advanced.behaviour.inactivityMin;
      const client = liveClientRef.current;
      if (
        sessionFromWakeRef.current &&
        client &&
        client.isConnected() &&
        mins > 0 &&
        Date.now() - client.getLastActivity() > mins * 60_000
      ) {
        disconnectLiveSession();
      }
    }, 10_000);
    return () => clearInterval(timer);
  }, [disconnectLiveSession]);

  const sendChatPrompt = useCallback(
    async (
      promptText: string,
      options?: {
        includeSelectedDocs?: boolean;
        image?: { base64: string; mimeType: string; uri?: string };
        source?: ChatMessage['source'];
      }
    ) => {
      recordUserActivity();
      const trimmed = promptText.trim();
      if (!trimmed && !options?.image) return;

      if (!isAiReady) {
        appendMessage({
          role: 'system',
          text: 'Gemini 3.8 Live is locked until you save and verify a valid Gemini API Key in Settings → Personal.',
        });
        return;
      }

      const selectedDocs = options?.includeSelectedDocs
        ? documents.filter((d) => d.selectedForQA)
        : [];

      appendMessage({
        role: 'user',
        text: trimmed || 'Analyze this image',
        source:
          options?.source || (selectedDocs.length > 0 ? 'document' : 'text'),
        attachedDocNames: selectedDocs.map((d) => d.name),
        imageUri: options?.image?.uri,
      });

      setLiveStatus('thinking');
      setLiveOutputCaption('');
      activeTurnMessageIdRef.current = null;

      let finalPrompt = trimmed || 'Please describe and analyze this image.';
      if (selectedDocs.length > 0) {
        const docContext = buildDocumentContextForQuery(documents, finalPrompt);
        if (docContext) {
          finalPrompt = `Answer the user's question accurately using the uploaded document(s) below. Cite the document name and page/section where found.\n\n${docContext}\n\nUSER QUESTION:\n${finalPrompt}`;
        }
      }

      try {
        const reply = await generateTextOrVisionRest({
          apiKey: settingsRef.current.personal.geminiApiKey,
          prompt: finalPrompt,
          systemInstruction: buildSystemInstruction(false),
          image: options?.image
            ? { base64: options.image.base64, mimeType: options.image.mimeType }
            : undefined,
        });
        appendMessage({
          role: 'hasi',
          text: reply,
          source:
            options?.source || (selectedDocs.length > 0 ? 'document' : 'text'),
        });
      } catch (err) {
        const errMsg =
          err instanceof Error ? err.message : 'Unable to analyze or reply.';
        setLiveError(errMsg);
        appendMessage({
          role: 'system',
          text: `Hasi Error: ${errMsg}`,
        });
      } finally {
        if (liveClientRef.current?.isConnected()) {
          setLiveStatus('listening');
        } else if (settingsRef.current.advanced.behaviour.wakeEnabled) {
          setLiveStatus('standby');
        } else {
          setLiveStatus('idle');
        }
      }
    },
    [recordUserActivity, isAiReady, documents, appendMessage, buildSystemInstruction]
  );

  const saveAndValidateApiKey = useCallback(
    async (rawKey: string) => {
      const trimmed = rawKey.trim();
      setApiKeyStatus('validating');
      setApiKeyStatusMessage('Validating API key with Gemini 3.8 Live...');
      disconnectLiveSession();

      setSettings((prev) => ({
        ...prev,
        personal: { ...prev.personal, geminiApiKey: trimmed },
      }));

      const result = await validateGeminiApiKey(trimmed);
      if (result.valid) {
        await securePutSecret(SECURE_GEMINI_KEY, trimmed);
        setApiKeyStatus('valid');
        setApiKeyStatusMessage(result.message);
      } else {
        setApiKeyStatus('invalid');
        setApiKeyStatusMessage(result.message);
      }
      return { valid: result.valid, message: result.message };
    },
    [disconnectLiveSession]
  );

  const clearApiKey = useCallback(() => {
    disconnectLiveSession();
    secureRemoveSecret(SECURE_GEMINI_KEY).catch(() => {});
    setSettings((prev) => ({
      ...prev,
      personal: { ...prev.personal, geminiApiKey: '' },
    }));
    setApiKeyStatus('unconfigured');
    setApiKeyStatusMessage(
      'API key cleared. Enter a valid Gemini API key in Settings → Personal to activate Hasi AI.'
    );
  }, [disconnectLiveSession]);

  const savePicovoiceKey = useCallback(
    async (rawKey: string): Promise<{ ok: boolean; message: string }> => {
      const trimmed = rawKey.trim();
      if (!trimmed) {
        return { ok: false, message: 'Picovoice AccessKey cannot be empty.' };
      }
      await securePutSecret(SECURE_PICOVOICE_KEY, trimmed);
      setSettings((prev) => ({
        ...prev,
        advanced: {
          ...prev.advanced,
          behaviour: { ...prev.advanced.behaviour, picovoiceAccessKey: trimmed },
        },
      }));
      return { ok: true, message: 'Picovoice AccessKey saved securely ✅' };
    },
    []
  );

  const clearPicovoiceKey = useCallback(() => {
    secureRemoveSecret(SECURE_PICOVOICE_KEY).catch(() => {});
    stopNativeWakeWord().catch(() => {});
    setSettings((prev) => ({
      ...prev,
      advanced: {
        ...prev.advanced,
        behaviour: {
          ...prev.advanced.behaviour,
          picovoiceAccessKey: '',
          wakeEnabled: false,
        },
      },
    }));
    if (liveStatusRef.current === 'standby') {
      releaseNativeWakeLock().catch(() => {});
      setLiveStatus('idle');
    }
  }, []);

  const resetPersonalityToDefault = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      advanced: {
        ...prev.advanced,
        behaviour: {
          ...prev.advanced.behaviour,
          personality: DEFAULT_HASI_PERSONALITY,
        },
      },
    }));
  }, []);

  const requestAndTogglePermission = useCallback(
    async (key: PermissionKey, targetVal?: boolean): Promise<string> => {
      const next = targetVal !== undefined ? targetVal : !settings.permissions[key];
      if (!next) {
        setSettings((prev) => ({
          ...prev,
          permissions: { ...prev.permissions, [key]: false },
        }));
        return `In-app ${key} control disabled.`;
      }

      const res = await requestOsPermission(key);
      setOsPermissions((prev) => ({ ...prev, [key]: res.status }));
      setSettings((prev) => ({
        ...prev,
        permissions: { ...prev.permissions, [key]: res.granted },
      }));
      if (key === 'location' && res.granted) {
        fetchLiveWeather({ ...settings.permissions, location: true })
          .then((w) => setWeather(w))
          .catch(() => {});
      }
      return res.message;
    },
    [settings.permissions]
  );

  const triggerSosNow = useCallback(async (): Promise<string> => {
    const res = await executeEmergencySos(
      settings.advanced.safety.emergencySosNumber,
      settings.permissions
    );
    return res.message;
  }, [settings.advanced.safety.emergencySosNumber, settings.permissions]);

  const updatePersonalSettings = useCallback(
    (patch: Partial<AppSettings['personal']>) => {
      setSettings((prev) => ({
        ...prev,
        personal: { ...prev.personal, ...patch },
      }));
    },
    []
  );

  const updateAdvancedSettings = useCallback(
    (updater: (prev: AppSettings['advanced']) => AppSettings['advanced']) => {
      setSettings((prev) => ({
        ...prev,
        advanced: updater(prev.advanced),
      }));
    },
    []
  );

  const updateAppLockSettings = useCallback(
    (patch: Partial<AppSettings['appLock']>) => {
      setSettings((prev) => ({
        ...prev,
        appLock: { ...prev.appLock, ...patch },
      }));
    },
    []
  );

  const togglePermission = useCallback(
    (key: PermissionKey, nextVal?: boolean) => {
      setSettings((prev) => ({
        ...prev,
        permissions: {
          ...prev.permissions,
          [key]: nextVal !== undefined ? nextVal : !prev.permissions[key],
        },
      }));
    },
    []
  );

  const addDocument = useCallback((doc: UploadedDocument) => {
    setDocuments((prev) => [doc, ...prev]);
  }, []);

  const toggleDocumentSelection = useCallback((id: string) => {
    setDocuments((prev) =>
      prev.map((d) =>
        d.id === id ? { ...d, selectedForQA: !d.selectedForQA } : d
      )
    );
  }, []);

  const removeDocument = useCallback((id: string) => {
    setDocuments((prev) => prev.filter((d) => d.id !== id));
  }, []);

  const removeMemory = useCallback((id: string) => {
    setMemories((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const addJournalEntry = useCallback((entry: Omit<JournalEntry, 'id'>) => {
    setJournal((prev) => [{ ...entry, id: `j-${Date.now()}` }, ...prev]);
  }, []);

  const removeJournalEntry = useCallback((id: string) => {
    setJournal((prev) => prev.filter((j) => j.id !== id));
  }, []);

  const addPhoto = useCallback((photo: Omit<PhotoItem, 'id' | 'createdAt'>) => {
    setPhotos((prev) => [
      {
        ...photo,
        id: `photo-${Date.now()}`,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
  }, []);

  const removePhoto = useCallback((id: string) => {
    setPhotos((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const addRule = useCallback((title: string, instruction: string) => {
    setRules((prev) => [
      {
        id: `rule-${Date.now()}`,
        title,
        instruction,
        enabled: true,
      },
      ...prev,
    ]);
  }, []);

  const toggleRule = useCallback((id: string) => {
    setRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r))
    );
  }, []);

  const removeRule = useCallback((id: string) => {
    setRules((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const clearMessages = useCallback(() => {
    setMessages([]);
  }, []);

  const lockApp = useCallback(() => setIsLocked(true), []);
  const unlockApp = useCallback(() => {
    strangerStrikesRef.current = 0;
    stopNativeEmergencySiren().catch(() => {});
    setIsLocked(false);
    recordUserActivity();
  }, [recordUserActivity]);

  const dismissGuardianAlert = useCallback(() => {
    setGuardianAlertActive(false);
  }, []);

  const value: AppContextValue = {
    hydrated,
    activeRoute,
    setActiveRoute,
    settingsTab,
    setSettingsTab,
    openSettings,
    drawerOpen,
    setDrawerOpen,
    fontScale,
    settings,
    osPermissions,
    batteryOptExempt,
    wakeWordModelReady,
    refreshDeviceStatus,
    fixBatteryOptimization,
    syncOsPermissions,
    requestAndTogglePermission,
    updatePersonalSettings,
    updateAdvancedSettings,
    updateAppLockSettings,
    togglePermission,
    resetPersonalityToDefault,
    apiKeyStatus,
    apiKeyStatusMessage,
    isAiReady,
    saveAndValidateApiKey,
    clearApiKey,
    savePicovoiceKey,
    clearPicovoiceKey,
    liveState,
    liveStatus,
    liveDetail,
    liveError,
    dismissLiveError,
    isMicStreaming,
    isModelSpeaking,
    isMuted,
    toggleMute,
    inputVolume,
    outputVolume,
    liveInputCaption,
    liveOutputCaption,
    connectLiveSession,
    disconnectLiveSession,
    startVoiceListening,
    stopVoiceListening,
    interruptLiveVoice,
    handleHeartPress,
    toggleWakeWord,
    sendChatPrompt,
    weather,
    weatherLoading,
    weatherError,
    refreshWeather,
    guardianAlertActive,
    dismissGuardianAlert,
    triggerSosNow,
    recordUserActivity,
    apkBanner,
    setApkBanner,
    mood,
    setMood,
    messages,
    clearMessages,
    documents,
    addDocument,
    toggleDocumentSelection,
    removeDocument,
    memories,
    addMemory,
    removeMemory,
    journal,
    addJournalEntry,
    removeJournalEntry,
    photos,
    addPhoto,
    removePhoto,
    rules,
    addRule,
    toggleRule,
    removeRule,
    isLocked,
    lockApp,
    unlockApp,
    builtHtmlPreview,
    setBuiltHtmlPreview,
    browserUrl,
    setBrowserUrl,
  };

  useEffect(() => {
    setNativeBatteryAnnouncerEnabled(
      settings.advanced.features.batteryChargerAnnouncer
    ).catch(() => {});
  }, [settings.advanced.features.batteryChargerAnnouncer]);

  useEffect(() => {
    const unsub = subscribeBatteryEvents(({ kind, message }) => {
      appendMessage({
        role: 'system',
        text: `🔋 Battery (${kind}): ${message}`,
      });
    });
    return () => unsub();
  }, [appendMessage]);

  useEffect(() => {
    const unsub = subscribeIncomingMessages(({ app, sender, text }) => {
      const langStyle = settingsRef.current.advanced.behaviour.languageStyle;
      const isHindi = langStyle === 'Hinglish' || /[\u0900-\u097F]/.test(text);
      const spoken = isHindi
        ? `बॉस, तुम्हारा फोन पे ${sender} से ${app} का मैसेज आया है`
        : `বস, ${sender} থেকে ${app}-এ মেসেজ এসেছে।`;
      speakWithLangNative(spoken, isHindi ? 'hi' : 'bn').catch(() => {});
      appendMessage({
        role: 'system',
        text: `📩 ${app} (${sender}): ${text}`,
      });
    });
    return () => unsub();
  }, [appendMessage]);

  useEffect(() => {
    const unsubFrames = subscribeScreenFrames((frame) => {
      try {
        if (liveClientRef.current?.isConnected()) {
          liveClientRef.current.sendImageFrame(frame.base64, frame.mimeType);
        }
      } catch {
        // ignore dropped frame errors
      }
    });
    const unsubStatus = subscribeScreenShareStatus((evt) => {
      if (evt.status === 'started') {
        appendMessage({
          role: 'system',
          text: '📺 Screen share started! Hasi can now see your screen.',
        });
        try {
          if (liveClientRef.current?.isConnected()) {
            liveClientRef.current.sendRealtimeText(
              'Screen share is now ON. I can share my screen with you now—briefly confirm sweetly that you are watching.'
            );
          }
        } catch {
          // ignore
        }
      } else if (evt.status === 'denied') {
        appendMessage({
          role: 'system',
          text: 'Screen share permission was cancelled.',
        });
      } else if (evt.status === 'stopped') {
        appendMessage({
          role: 'system',
          text: 'Screen share stopped.',
        });
      }
    });
    return () => {
      unsubFrames();
      unsubStatus();
    };
  }, [appendMessage]);

  useEffect(() => {
    let lastState = AppState.currentState;
    const sub = AppState.addEventListener('change', (nextState) => {
      if (
        (lastState === 'background' || lastState === 'inactive') &&
        nextState === 'active' &&
        settingsRef.current.appLock.enabled
      ) {
        setIsLocked(true);
      }
      lastState = nextState;
    });
    return () => sub.remove();
  }, []);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
