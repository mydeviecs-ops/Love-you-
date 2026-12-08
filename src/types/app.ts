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

export type GeminiVoiceName = 'Kore' | 'Aoede' | 'Puck' | 'Charon' | 'Zephyr';

export type ApiKeyStatus = 'unconfigured' | 'validating' | 'valid' | 'invalid';

export interface PersonalSettings {
  name: string;
  gender: 'Female' | 'Male' | 'Non-binary' | 'Prefer not to say';
  phone: string;
  musicApp: string;
  favoriteSong: string;
  geminiApiKey: string;
}

export interface AdvancedSettings {
  theme: ThemePreset;
  appearance: {
    glassIntensity: 'Soft' | 'Frosted' | 'Crystal';
    showSparkles: boolean;
    showClouds: boolean;
    fontSize: 'Compact' | 'Standard' | 'Large';
  };
  behaviour: {
    voiceName: GeminiVoiceName;
    autoListenOnOrb: boolean;
    proactiveGreetings: boolean;
    languageStyle: 'English' | 'Hinglish' | 'Friendly Bilingual';
  };
  typing: {
    autoSendOnEnter: boolean;
    showLiveCaptions: boolean;
    typingFeedback: boolean;
  };
  safety: {
    voiceGuardian: boolean;
    voiceGuardianKeyword: string;
    faceChehre: boolean;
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
