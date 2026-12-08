import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ActiveRoute,
  ApiKeyStatus,
  AppPermissionsState,
  AppSettings,
  ChatMessage,
  HasiRule,
  JournalEntry,
  MemoryItem,
  MoodType,
  PermissionKey,
  PhotoItem,
  SettingsTab,
  UploadedDocument,
} from '../types/app';
import {
  GeminiLiveClient,
  LiveConnectionState,
  validateGeminiApiKey,
} from '../services/geminiLiveService';
import { audioStreamService } from '../services/audioStreamService';
import { buildDocumentContextForQuery } from '../services/documentParser';

const STORAGE_KEY = 'hasi_ai_app_state_v1';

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

const DEFAULT_SETTINGS: AppSettings = {
  personal: {
    name: '',
    gender: 'Prefer not to say',
    phone: '',
    musicApp: 'Spotify',
    favoriteSong: 'Kesariya (Lo-fi Pink Mix)',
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
      voiceName: 'Kore',
      autoListenOnOrb: true,
      proactiveGreetings: true,
      languageStyle: 'Friendly Bilingual',
    },
    typing: {
      autoSendOnEnter: true,
      showLiveCaptions: true,
      typingFeedback: true,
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
    title: 'Concise Voice Replies',
    instruction:
      'Keep spoken live voice replies natural, expressive, and conversational without long lists unless asked.',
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
    '3. Document Q&A: Upload PDF, TXT, DOC, or DOCX files here. Select any document to ask Hasi accurate questions grounded in its exact text.',
  wordCount: 61,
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

  settings: AppSettings;
  updatePersonalSettings: (patch: Partial<AppSettings['personal']>) => void;
  updateAdvancedSettings: (
    updater: (prev: AppSettings['advanced']) => AppSettings['advanced']
  ) => void;
  updateAppLockSettings: (patch: Partial<AppSettings['appLock']>) => void;
  togglePermission: (key: PermissionKey, nextVal?: boolean) => void;

  apiKeyStatus: ApiKeyStatus;
  apiKeyStatusMessage: string;
  isAiReady: boolean;
  saveAndValidateApiKey: (
    key: string
  ) => Promise<{ valid: boolean; message: string }>;
  clearApiKey: () => void;

  // Live Gemini 3.8 Session
  liveState: LiveConnectionState;
  liveDetail: string;
  isMicStreaming: boolean;
  isModelSpeaking: boolean;
  inputVolume: number;
  outputVolume: number;
  liveInputCaption: string;
  liveOutputCaption: string;
  connectLiveSession: () => Promise<boolean>;
  disconnectLiveSession: () => void;
  startVoiceListening: () => Promise<void>;
  stopVoiceListening: () => void;
  sendChatPrompt: (
    promptText: string,
    options?: {
      includeSelectedDocs?: boolean;
      image?: { base64: string; mimeType: string; uri?: string };
      source?: ChatMessage['source'];
    }
  ) => Promise<void>;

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

  // App Lock
  isLocked: boolean;
  lockApp: () => void;
  unlockApp: () => void;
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

  // Live Gemini 3.8 Session state
  const liveClientRef = useRef<GeminiLiveClient | null>(null);
  const [liveState, setLiveState] =
    useState<LiveConnectionState>('disconnected');
  const [liveDetail, setLiveDetail] = useState(
    'Disconnected • Ready when API key is verified'
  );
  const [isMicStreaming, setIsMicStreaming] = useState(false);
  const [isModelSpeaking, setIsModelSpeaking] = useState(false);
  const [inputVolume, setInputVolume] = useState(0);
  const [outputVolume, setOutputVolume] = useState(0);
  const [liveInputCaption, setLiveInputCaption] = useState('');
  const [liveOutputCaption, setLiveOutputCaption] = useState('');

  const activeTurnMessageIdRef = useRef<string | null>(null);
  const activeInputMessageIdRef = useRef<string | null>(null);
  const outputTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load persisted data
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed: Partial<PersistedData> = JSON.parse(raw);
          if (parsed.settings) {
            setSettings({
              ...DEFAULT_SETTINGS,
              ...parsed.settings,
              personal: {
                ...DEFAULT_SETTINGS.personal,
                ...parsed.settings.personal,
              },
              advanced: {
                ...DEFAULT_SETTINGS.advanced,
                ...parsed.settings.advanced,
                appearance: {
                  ...DEFAULT_SETTINGS.advanced.appearance,
                  ...parsed.settings.advanced?.appearance,
                },
                behaviour: {
                  ...DEFAULT_SETTINGS.advanced.behaviour,
                  ...parsed.settings.advanced?.behaviour,
                },
                typing: {
                  ...DEFAULT_SETTINGS.advanced.typing,
                  ...parsed.settings.advanced?.typing,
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
        }
      } catch {
        // Use defaults if storage read fails
      } finally {
        setHydrated(true);
      }
    })();

    return () => {
      audioStreamService.dispose();
      liveClientRef.current?.disconnect();
    };
  }, []);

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

  const isAiReady = useMemo(
    () =>
      settings.personal.geminiApiKey.trim().length > 0 &&
      apiKeyStatus === 'valid',
    [settings.personal.geminiApiKey, apiKeyStatus]
  );

  const buildSystemInstruction = useCallback(() => {
    const userName = settings.personal.name.trim() || 'Friend';
    const enabledRules = rules
      .filter((r) => r.enabled)
      .map((r) => `- ${r.title}: ${r.instruction}`)
      .join('\n');
    const memorySnippets = memories
      .slice(0, 8)
      .map((m) => `- [${m.category}] ${m.title}: ${m.content}`)
      .join('\n');

    return [
      `You are Hasi ("Hasi – AI Personal Assistant"), a warm, caring, intelligent AI personal assistant running on Gemini 3.8 Live.`,
      `User Profile: Name="${userName}", Gender="${settings.personal.gender}", Current Mood="${mood}", Preferred Language Style="${settings.advanced.behaviour.languageStyle}", Music App="${settings.personal.musicApp}", Favorite Song="${settings.personal.favoriteSong}".`,
      enabledRules ? `Active Hasi Rules:\n${enabledRules}` : '',
      memorySnippets ? `Saved User Memories:\n${memorySnippets}` : '',
      `Document Q&A Policy: When uploaded document excerpts are included in a message, answer accurately using ONLY facts present in those documents, and explicitly cite the document filename and page/section. If the answer is not in the document, clearly say so.`,
    ]
      .filter(Boolean)
      .join('\n\n');
  }, [settings, mood, rules, memories]);

  const appendMessage = useCallback((msg: Omit<ChatMessage, 'id' | 'timestamp'>) => {
    const id = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const newMsg: ChatMessage = {
      ...msg,
      id,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, newMsg]);
    return id;
  }, []);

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

  const disconnectLiveSession = useCallback(() => {
    audioStreamService.stopCapture();
    audioStreamService.interruptPlayback();
    setIsMicStreaming(false);
    setIsModelSpeaking(false);
    setInputVolume(0);
    setOutputVolume(0);
    liveClientRef.current?.disconnect();
    liveClientRef.current = null;
  }, []);

  const connectLiveSession = useCallback(async (): Promise<boolean> => {
    if (!isAiReady) {
      const msg =
        'Gemini API Key is not validated. Open Settings → Personal to enter and save a valid Gemini API key.';
      setLiveState('error');
      setLiveDetail(msg);
      return false;
    }

    if (liveClientRef.current?.isConnected()) {
      return true;
    }

    if (!liveClientRef.current) {
      liveClientRef.current = new GeminiLiveClient();
    }

    try {
      await liveClientRef.current.connect(
        {
          apiKey: settings.personal.geminiApiKey,
          voiceName: settings.advanced.behaviour.voiceName,
          systemInstruction: buildSystemInstruction(),
        },
        {
          onStateChange: (state, detail) => {
            setLiveState(state);
            if (detail) setLiveDetail(detail);
          },
          onAudioChunk: (base64Pcm) => {
            setIsModelSpeaking(true);
            audioStreamService.enqueuePcm24k(base64Pcm, (lvl) => {
              setOutputVolume(lvl);
            });
            if (outputTimerRef.current) clearTimeout(outputTimerRef.current);
            outputTimerRef.current = setTimeout(() => {
              setIsModelSpeaking(false);
              setOutputVolume(0);
            }, 600);
          },
          onInputTranscript: (delta) => {
            setLiveInputCaption((prev) => prev + delta);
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
          onInterrupted: () => {
            audioStreamService.interruptPlayback();
            setIsModelSpeaking(false);
            setOutputVolume(0);
            activeTurnMessageIdRef.current = null;
          },
          onTurnComplete: () => {
            activeTurnMessageIdRef.current = null;
            activeInputMessageIdRef.current = null;
            setIsModelSpeaking(false);
            setOutputVolume(0);
          },
          onError: (errMsg) => {
            appendMessage({
              role: 'system',
              text: `Gemini 3.8 Live error: ${errMsg}`,
            });
          },
          onClose: (_code, reason) => {
            audioStreamService.stopCapture();
            setIsMicStreaming(false);
            setIsModelSpeaking(false);
            setLiveDetail(reason);
          },
        }
      );
      return true;
    } catch {
      return false;
    }
  }, [
    isAiReady,
    settings.personal.geminiApiKey,
    settings.advanced.behaviour.voiceName,
    buildSystemInstruction,
    appendMessage,
    appendOrUpdateStreamText,
  ]);

  const startVoiceListening = useCallback(async () => {
    if (!settings.permissions.mic) {
      appendMessage({
        role: 'system',
        text: 'Microphone permission is turned off in Settings → App Permissions.',
      });
      return;
    }

    const ok = await connectLiveSession();
    if (!ok || !liveClientRef.current?.isConnected()) {
      return;
    }

    setLiveInputCaption('');
    setLiveOutputCaption('');
    activeInputMessageIdRef.current = null;

    await audioStreamService.startCapture({
      onPcmChunk: (base64Pcm16k) => {
        liveClientRef.current?.sendAudioChunk(base64Pcm16k);
      },
      onVolumeLevel: (lvl) => {
        setInputVolume(lvl);
      },
      onError: (errMsg) => {
        setIsMicStreaming(false);
        appendMessage({
          role: 'system',
          text: `Voice input error: ${errMsg}`,
        });
      },
    });
    setIsMicStreaming(true);
  }, [settings.permissions.mic, connectLiveSession, appendMessage]);

  const stopVoiceListening = useCallback(() => {
    audioStreamService.stopCapture();
    setIsMicStreaming(false);
    setInputVolume(0);
  }, []);

  const sendChatPrompt = useCallback(
    async (
      promptText: string,
      options?: {
        includeSelectedDocs?: boolean;
        image?: { base64: string; mimeType: string; uri?: string };
        source?: ChatMessage['source'];
      }
    ) => {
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
        source: options?.source || (selectedDocs.length > 0 ? 'document' : 'text'),
        attachedDocNames: selectedDocs.map((d) => d.name),
        imageUri: options?.image?.uri,
      });

      const connected = await connectLiveSession();
      if (!connected || !liveClientRef.current?.isConnected()) {
        return;
      }

      setLiveOutputCaption('');
      activeTurnMessageIdRef.current = null;

      let finalPrompt = trimmed || 'Please describe and analyze this image.';
      if (selectedDocs.length > 0) {
        const docContext = buildDocumentContextForQuery(documents, finalPrompt);
        if (docContext) {
          finalPrompt = `Answer the user's question accurately using the uploaded document(s) below. Cite the document name and page/section where found.\n\n${docContext}\n\nUSER QUESTION:\n${finalPrompt}`;
        }
      }

      liveClientRef.current.sendTextTurn(
        finalPrompt,
        options?.image
          ? { base64: options.image.base64, mimeType: options.image.mimeType }
          : undefined
      );
    },
    [isAiReady, documents, appendMessage, connectLiveSession]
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
    setSettings((prev) => ({
      ...prev,
      personal: { ...prev.personal, geminiApiKey: '' },
    }));
    setApiKeyStatus('unconfigured');
    setApiKeyStatusMessage(
      'API key cleared. Enter a valid Gemini API key in Settings → Personal to activate Hasi AI.'
    );
  }, [disconnectLiveSession]);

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

  const openSettings = useCallback((tab: SettingsTab = 'Personal') => {
    setSettingsTab(tab);
    setActiveRoute('Settings');
    setDrawerOpen(false);
  }, []);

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

  const removeMemory = useCallback((id: string) => {
    setMemories((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const addJournalEntry = useCallback((entry: Omit<JournalEntry, 'id'>) => {
    setJournal((prev) => [
      { ...entry, id: `j-${Date.now()}` },
      ...prev,
    ]);
  }, []);

  const removeJournalEntry = useCallback((id: string) => {
    setJournal((prev) => prev.filter((j) => j.id !== id));
  }, []);

  const addPhoto = useCallback(
    (photo: Omit<PhotoItem, 'id' | 'createdAt'>) => {
      setPhotos((prev) => [
        {
          ...photo,
          id: `photo-${Date.now()}`,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
    },
    []
  );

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
  const unlockApp = useCallback(() => setIsLocked(false), []);

  const value: AppContextValue = {
    hydrated,
    activeRoute,
    setActiveRoute,
    settingsTab,
    setSettingsTab,
    openSettings,
    drawerOpen,
    setDrawerOpen,
    settings,
    updatePersonalSettings,
    updateAdvancedSettings,
    updateAppLockSettings,
    togglePermission,
    apiKeyStatus,
    apiKeyStatusMessage,
    isAiReady,
    saveAndValidateApiKey,
    clearApiKey,
    liveState,
    liveDetail,
    isMicStreaming,
    isModelSpeaking,
    inputVolume,
    outputVolume,
    liveInputCaption,
    liveOutputCaption,
    connectLiveSession,
    disconnectLiveSession,
    startVoiceListening,
    stopVoiceListening,
    sendChatPrompt,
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
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
