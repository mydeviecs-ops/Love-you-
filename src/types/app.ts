export type DrawerRoute =
  | 'Home'
  | 'GeminiAI'
  | 'Documents'
  | 'Photos'
  | 'Browser'
  | 'Games'
  | 'Rules'
  | 'Settings';

export type BottomTabRoute = 'Home' | 'Scan' | 'Orb' | 'Memory' | 'Chat';

export type ActiveRoute =
  | BottomTabRoute
  | 'GeminiAI'
  | 'Documents'
  | 'Photos'
  | 'Browser'
  | 'Games'
  | 'Rules'
  | 'Settings';

export type SettingsTab = 'Personal' | 'Advanced' | 'AppLock' | 'Permissions';

export type MoodType = 'Happy' | 'Calm' | 'Focused' | 'Sleepy' | 'Excited';

export type ThemePreset = 'pastelPink' | 'lavenderDream' | 'peachBlossom';

export type GeminiVoiceName =
  | 'Aoede'
  | 'Kore'
  | 'Leda'
  | 'Zephyr'
  | 'Autonoe'
  | 'Callirrhoe'
  | 'Despina'
  | 'Erinome'
  | 'Laomedeia'
  | 'Pulcherrima'
  | 'Sulafat'
  | 'Vindemiatrix';

export type LiveStatus =
  | 'idle'
  | 'standby'
  | 'connecting'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'error';

export type LanguageStyle =
  | 'Auto'
  | 'Bengali'
  | 'English'
  | 'Hinglish'
  | 'Friendly Bilingual';

export type ApiKeyStatus = 'unconfigured' | 'validating' | 'valid' | 'invalid';

export type CharacterRole = 'girlfriend' | 'friend' | 'assistant';

export interface PersonalSettings {
  name: string;
  gender: 'Female' | 'Male' | 'Non-binary' | 'Prefer not to say';
  phone: string;
  musicApp: string;
  favoriteSong: string;
  favoriteSongLink: string;
  geminiApiKey: string;
}

export type EmotionalExpression =
  | 'Auto'
  | 'Loving'
  | 'Happy'
  | 'Caring'
  | 'Excited'
  | 'Calm'
  | 'Empathetic'
  | 'Angry'
  | 'Curious'
  | 'Teasing'
  | 'Shy'
  | 'Proud'
  | 'Motivation';

export interface AdvancedSettings {
  theme: ThemePreset;
  appearance: {
    glassIntensity: 'Soft' | 'Frosted' | 'Crystal';
    showSparkles: boolean;
    showClouds: boolean;
    fontSize: 'Compact' | 'Standard' | 'Large';
  };
  behaviour: {
    characterRole: CharacterRole;
    voiceName: GeminiVoiceName;
    autoListenOnOrb: boolean;
    proactiveGreetings: boolean;
    languageStyle: LanguageStyle;
    emotionalExpression?: EmotionalExpression;
    personality: string;
    echoGuard: boolean;
    wakeEnabled: boolean;
    inactivityMin: number;
    picovoiceAccessKey: string;
  };
  typing: {
    autoSendOnEnter: boolean;
    showLiveCaptions: boolean;
    typingFeedback: boolean;
  };
  features: {
    callAnnouncerSpeaker: boolean;
    drivingMode: boolean;
    memorySocialAnimation: boolean;
    batteryChargerAnnouncer: boolean;
    agenticSkills: boolean;
    whatsappAutoReply: boolean;
    whatsappAutoReplyText: string;
    connectedAccounts: {
      google: boolean;
      whatsapp: boolean;
      facebook: boolean;
      instagram: boolean;
      spotify: boolean;
    };
  };
  safety: {
    voiceGuardian: boolean;
    voiceGuardianKeyword: string;
    voiceGuardianSensitivity?: number;
    enrolledVoiceProfile?: {
      pitchHz: number;
      avgZcr: number;
      rmsMean: number;
      completedSteps: number;
      accuracyPercent?: number;
      enrolledAt: string;
    } | null;
    faceChehre: boolean;
    faceLockChat?: boolean;
    faceLockMemory?: boolean;
    faceEnrolled?: boolean;
    emergencySos: boolean;
    emergencySosNumber: string;
    touchGuard: boolean;
    screenLock: boolean;
    screenLockTimeoutSec: number;
  };
}

export interface AppLockSettings {
  enabled: boolean;
  pinEnabled: boolean;
  pinCode: string;
  fingerprintEnabled: boolean;
  voiceLockEnabled: boolean;
  voicePassphrase: string;
}

export type PermissionKey =
  | 'callLogs'
  | 'camera'
  | 'contacts'
  | 'location'
  | 'mic'
  | 'audio'
  | 'nearbyDevices'
  | 'notifications'
  | 'phone'
  | 'photosVideos'
  | 'sms';

export type AppPermissionsState = Record<PermissionKey, boolean>;

export interface AppSettings {
  personal: PersonalSettings;
  advanced: AdvancedSettings;
  appLock: AppLockSettings;
  permissions: AppPermissionsState;
}

export interface UploadedDocument {
  id: string;
  name: string;
  mimeType: string;
  extension: string;
  sizeBytes: number;
  uploadedAt: string;
  extractedText: string;
  pageCount?: number;
  wordCount: number;
  selectedForQA: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'hasi' | 'system';
  text: string;
  timestamp: string;
  source?: 'text' | 'voice' | 'document' | 'vision';
  attachedDocNames?: string[];
  imageUri?: string;
}

export interface MemoryItem {
  id: string;
  title: string;
  content: string;
  category: 'Personal' | 'Preference' | 'Fact' | 'Reminder';
  createdAt: string;
}

export interface JournalEntry {
  id: string;
  date: string;
  mood: MoodType;
  title: string;
  body: string;
}

export interface PhotoItem {
  id: string;
  title: string;
  uri?: string;
  base64?: string;
  mimeType?: string;
  accentColor: string;
  caption: string;
  createdAt: string;
}

export interface HasiRule {
  id: string;
  title: string;
  instruction: string;
  enabled: boolean;
}
