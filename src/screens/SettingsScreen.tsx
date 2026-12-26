import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  AlertTriangle,
  BatteryCharging,
  Bell,
  Bluetooth,
  Brain,
  Camera,
  Car,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Contact,
  Cpu,
  Eye,
  EyeOff,
  ExternalLink,
  Fingerprint,
  Hand,
  Heart,
  Image as ImageIcon,
  Info,
  KeyRound,
  Link2,
  Lock,
  MapPin,
  MessageSquare,
  Mic,
  Music,
  Phone,
  PhoneCall,
  RefreshCw,
  ScanFace,
  Shield,
  ShieldCheck,
  Smartphone,
  Sliders,
  Trash2,
  User,
  Volume2,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard, PinkButton } from '../components/GlassCard';
import { VoiceGuardianCard } from '../components/VoiceGuardianCard';
import { MithiTtsCard } from '../components/MithiTtsCard';
import * as LocalAuthentication from 'expo-local-authentication';
import {
  ALL_GEMINI_VOICES,
  previewGeminiVoice,
  VOICE_CATALOG,
} from '../services/geminiLiveService';
import { audioStreamService } from '../services/audioStreamService';
import { openSystemAppSettings } from '../services/permissionsService';
import {
  clearEnrolledFaceNative,
  hasEnrolledFaceNative,
  openFaceScannerNative,
  speakHindiNative,
  speakWithLangNative,
  subscribeFaceEvents,
} from '../services/nativeHasiBridge';
import { HasiColors, HasiRadii } from '../theme/theme';
import {
  AdvancedSettings,
  EmotionalExpression,
  GeminiVoiceName,
  PermissionKey,
  PersonalSettings,
  SettingsTab,
  ThemePreset,
} from '../types/app';

const EMOTIONAL_EXPRESSIONS: EmotionalExpression[] = [
  'Auto',
  'Loving',
  'Happy',
  'Caring',
  'Excited',
  'Calm',
  'Empathetic',
  'Angry',
  'Curious',
  'Teasing',
  'Shy',
  'Proud',
  'Motivation',
];

const TABS: Array<{ key: SettingsTab; label: string }> = [
  { key: 'Personal', label: 'Personal' },
  { key: 'Advanced', label: 'Advanced' },
  { key: 'AppLock', label: 'App Lock' },
  { key: 'Permissions', label: 'Permissions' },
];

const GENDERS: PersonalSettings['gender'][] = [
  'Female',
  'Male',
  'Non-binary',
  'Prefer not to say',
];

const THEMES: Array<{ key: ThemePreset; label: string }> = [
  { key: 'pastelPink', label: 'Pastel Pink' },
  { key: 'lavenderDream', label: 'Lavender' },
  { key: 'peachBlossom', label: 'Peach' },
];

const GLASS_MODES: AdvancedSettings['appearance']['glassIntensity'][] = [
  'Soft',
  'Frosted',
  'Crystal',
];

const FONT_SIZES: AdvancedSettings['appearance']['fontSize'][] = [
  'Compact',
  'Standard',
  'Large',
];

const LANGUAGE_STYLES: AdvancedSettings['behaviour']['languageStyle'][] = [
  'Auto',
  'Bengali',
  'English',
  'Hinglish',
  'Friendly Bilingual',
];

const INACTIVITY_PRESETS = [0, 2, 5, 10, 15, 30];

const LOCK_TIMEOUTS = [30, 60, 120];

const PERMISSION_ROWS: Array<{
  key: PermissionKey;
  label: string;
  desc: string;
  icon: React.ReactNode;
}> = [
  {
    key: 'callLogs',
    label: 'Call logs',
    desc: 'Read recent call history for smart summaries',
    icon: <PhoneCall size={17} color={HasiColors.hotPink} />,
  },
  {
    key: 'camera',
    label: 'Camera',
    desc: 'Scan documents, objects & Face/Chehre check',
    icon: <Camera size={17} color={HasiColors.hotPink} />,
  },
  {
    key: 'contacts',
    label: 'Contacts',
    desc: 'Quick call & SOS emergency contact lookup',
    icon: <Contact size={17} color={HasiColors.hotPink} />,
  },
  {
    key: 'location',
    label: 'Location',
    desc: 'Live GPS Weather & Emergency SOS coordinates',
    icon: <MapPin size={17} color={HasiColors.hotPink} />,
  },
  {
    key: 'mic',
    label: 'Mic',
    desc: 'Real-time voice listening for Gemini 3.8 Live',
    icon: <Mic size={17} color={HasiColors.hotPink} />,
  },
  {
    key: 'audio',
    label: 'Audio',
    desc: '24 kHz natural voice replies & music control',
    icon: <Volume2 size={17} color={HasiColors.hotPink} />,
  },
  {
    key: 'nearbyDevices',
    label: 'Nearby devices',
    desc: 'Bluetooth earbuds & smart speaker handoff',
    icon: <Bluetooth size={17} color={HasiColors.hotPink} />,
  },
  {
    key: 'notifications',
    label: 'Notifications',
    desc: 'Real local phone reminders & Guardian alerts',
    icon: <Bell size={17} color={HasiColors.hotPink} />,
  },
  {
    key: 'phone',
    label: 'Phone',
    desc: 'Place calls & emergency SOS dialing',
    icon: <Phone size={17} color={HasiColors.hotPink} />,
  },
  {
    key: 'photosVideos',
    label: 'Photos/Videos',
    desc: 'Pick gallery images & visual Q&A',
    icon: <ImageIcon size={17} color={HasiColors.hotPink} />,
  },
  {
    key: 'sms',
    label: 'SMS',
    desc: 'Send SOS alerts & voice-dictated texts',
    icon: <MessageSquare size={17} color={HasiColors.hotPink} />,
  },
];

export const SettingsScreen: React.FC = () => {
  const {
    settingsTab,
    setSettingsTab,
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
    resetPersonalityToDefault,
    apiKeyStatus,
    apiKeyStatusMessage,
    saveAndValidateApiKey,
    clearApiKey,
    savePicovoiceKey,
    clearPicovoiceKey,
    lockApp,
    triggerSosNow,
    memories,
    setActiveRoute,
  } = useApp();

  const [apiKeyDraft, setApiKeyDraft] = useState(
    settings.personal.geminiApiKey
  );
  const [showKey, setShowKey] = useState(false);
  const [pvKeyDraft, setPvKeyDraft] = useState('');
  const [showPvKey, setShowPvKey] = useState(false);
  const [pvFeedback, setPvFeedback] = useState('');
  const [permFeedback, setPermFeedback] = useState('');
  const [sosFeedback, setSosFeedback] = useState('');
  const [songSavedFeedback, setSongSavedFeedback] = useState('');
  const [previewingVoice, setPreviewingVoice] = useState<GeminiVoiceName | null>(null);
  const [voicePreviewMsg, setVoicePreviewMsg] = useState('');
  const [faceLockFeedback, setFaceLockFeedback] = useState('');
  const [faceLockBusy, setFaceLockBusy] = useState(false);

  useEffect(() => {
    setApiKeyDraft(settings.personal.geminiApiKey);
  }, [settings.personal.geminiApiKey]);

  const handlePermissionToggle = async (key: PermissionKey) => {
    const msg = await requestAndTogglePermission(key);
    setPermFeedback(msg);
  };

  const handleTestSos = async () => {
    const msg = await triggerSosNow();
    setSosFeedback(msg);
  };

  const handleSavePicovoice = async () => {
    const res = await savePicovoiceKey(pvKeyDraft);
    setPvFeedback(res.message);
    if (res.ok) {
      setPvKeyDraft('');
    }
  };

  const handlePreviewVoice = async (voice: GeminiVoiceName, style: string) => {
    updateAdvancedSettings((prev) => ({
      ...prev,
      behaviour: {
        ...prev.behaviour,
        characterRole: 'girlfriend',
        voiceName: voice,
      },
    }));
    setPreviewingVoice(voice);
    setVoicePreviewMsg(`Playing preview for ${voice} (${style})...`);
    try {
      const apiKey = settings.personal.geminiApiKey.trim();
      let playedLive = false;
      if (apiKey) {
        playedLive = await previewGeminiVoice({
          apiKey,
          voiceName: voice,
          onAudioChunk: (b64) => {
            try {
              audioStreamService.enqueuePcm24k(b64);
            } catch {
              // ignore chunk errors
            }
          },
        });
      }
      if (!playedLive) {
        await speakWithLangNative(
          `Hi jaanu, main ${voice} hoon. Meri awaaz kaisi lag rahi hai?`,
          'hi'
        );
        setVoicePreviewMsg(
          apiKey
            ? `${voice} selected • Offline fallback preview played.`
            : `${voice} selected • Sample voice played (add Gemini API key for live AI voice preview).`
        );
      } else {
        setVoicePreviewMsg(`${voice} selected & previewed live!`);
      }
    } catch {
      setVoicePreviewMsg(`${voice} selected.`);
    } finally {
      setPreviewingVoice((curr) => (curr === voice ? null : curr));
    }
  };

  useEffect(() => {
    hasEnrolledFaceNative().then((enrolled) => {
      if (enrolled && !settings.advanced.safety.faceEnrolled) {
        updateAdvancedSettings((prev) => ({
          ...prev,
          safety: { ...prev.safety, faceEnrolled: true },
        }));
      }
    });
    const unsub = subscribeFaceEvents((evt) => {
      if (evt.action === 'enrolled' && evt.ok) {
        updateAdvancedSettings((prev) => ({
          ...prev,
          safety: {
            ...prev.safety,
            faceChehre: true,
            faceEnrolled: true,
          },
        }));
        setFaceLockFeedback('বস Face captured & stored locally! Face Lock is now active.');
        setFaceLockBusy(false);
      } else if (evt.action === 'enroll_cancelled') {
        setFaceLockFeedback('Face capture cancelled.');
        setFaceLockBusy(false);
      } else if (evt.action === 'permission_denied') {
        setFaceLockFeedback('Camera permission is required to capture your face.');
        setFaceLockBusy(false);
      }
    });
    return () => unsub();
  }, [settings.advanced.safety.faceEnrolled, updateAdvancedSettings]);

  const handleScanFaceLock = async () => {
    setFaceLockBusy(true);
    setFaceLockFeedback('Opening front camera face scanner...');
    const ok = await openFaceScannerNative('enroll');
    if (!ok) {
      setFaceLockBusy(false);
      setFaceLockFeedback('Face scanner is available on Android device.');
    }
  };

  const handleClearFaceLock = async () => {
    await clearEnrolledFaceNative();
    updateAdvancedSettings((prev) => ({
      ...prev,
      safety: {
        ...prev.safety,
        faceEnrolled: false,
        faceChehre: false,
        faceLockChat: false,
        faceLockMemory: false,
      },
    }));
    setFaceLockFeedback('Saved face removed. You can capture a new face anytime.');
  };

  const [expandedSection, setExpandedSection] = useState<
    SettingsTab | 'VoiceGuardian' | 'VoiceChange' | 'FaceLock' | 'Memory' | 'About' | null
  >(settingsTab);
  const [expandedAdvSub, setExpandedAdvSub] = useState<
    null | 'theme' | 'behaviour' | 'features' | 'wake' | 'keepalive' | 'safety'
  >('behaviour');

  useEffect(() => {
    setExpandedSection(settingsTab);
  }, [settingsTab]);

  const toggleSection = (
    tab: SettingsTab | 'VoiceGuardian' | 'VoiceChange' | 'FaceLock' | 'Memory' | 'About'
  ) => {
    if (expandedSection === tab) {
      setExpandedSection(null);
    } else {
      if (tab === 'Personal' || tab === 'Advanced' || tab === 'AppLock' || tab === 'Permissions') {
        setSettingsTab(tab);
      }
      setExpandedSection(tab);
    }
  };

  const toggleAdvSub = (
    sub: 'theme' | 'behaviour' | 'features' | 'wake' | 'keepalive' | 'safety'
  ) => {
    setExpandedAdvSub((prev) => (prev === sub ? null : sub));
  };

  const grantedPermsCount = Object.values(settings.permissions).filter(Boolean).length;
  const totalPermsCount = Object.keys(settings.permissions).length;

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.scrollBody}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. PERSONAL DETAILS & API KEY CARD */}
        <Pressable
          onPress={() => toggleSection('Personal')}
          style={[
            styles.sectionHeaderCard,
            expandedSection === 'Personal' && styles.sectionHeaderCardActive,
          ]}
        >
          <View style={styles.sectionIconWrap}>
            <User size={19} color={HasiColors.hotPink} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>Personal Details & API Key</Text>
            <Text style={styles.sectionSub} numberOfLines={1}>
              {settings.personal.name.trim() || 'Profile'} • Gemini Live Key
            </Text>
          </View>
          <View
            style={[
              styles.sectionBadge,
              apiKeyStatus === 'valid' && styles.sectionBadgeOk,
            ]}
          >
            <Text
              style={[
                styles.sectionBadgeText,
                apiKeyStatus === 'valid' && { color: HasiColors.success },
              ]}
            >
              {apiKeyStatus === 'valid' ? 'Key Ready' : 'Setup'}
            </Text>
          </View>
          {expandedSection === 'Personal' ? (
            <ChevronDown size={18} color={HasiColors.deepPurple} />
          ) : (
            <ChevronRight size={18} color={HasiColors.textMuted} />
          )}
        </Pressable>

        {/* PERSONAL SETTINGS */}
        {expandedSection === 'Personal' && (
          <View style={styles.sectionBody}>
            <GlassCard strong style={styles.card}>
              <View style={styles.cardHead}>
                <KeyRound size={19} color={HasiColors.hotPink} />
                <Text style={styles.cardTitle}>
                  Gemini API Key (Gemini 3.8 Live)
                </Text>
              </View>
              <Text style={styles.hintText}>
                Hasi AI activates and responds ONLY after a valid Google AI Studio Gemini API key is saved and verified.
              </Text>

              <View style={styles.keyInputWrap}>
                <TextInput
                  value={apiKeyDraft}
                  onChangeText={setApiKeyDraft}
                  placeholder="AIzaSy..."
                  placeholderTextColor={HasiColors.textMuted}
                  secureTextEntry={!showKey}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={styles.keyInput}
                />
                <Pressable
                  onPress={() => setShowKey((v) => !v)}
                  style={styles.eyeBtn}
                >
                  {showKey ? (
                    <EyeOff size={17} color={HasiColors.deepPurple} />
                  ) : (
                    <Eye size={17} color={HasiColors.deepPurple} />
                  )}
                </Pressable>
              </View>

              <View
                style={[
                  styles.statusBanner,
                  {
                    backgroundColor:
                      apiKeyStatus === 'valid'
                        ? HasiColors.successBg
                        : apiKeyStatus === 'invalid'
                        ? HasiColors.errorBg
                        : HasiColors.warningBg,
                  },
                ]}
              >
                {apiKeyStatus === 'validating' ? (
                  <ActivityIndicator size="small" color={HasiColors.hotPink} />
                ) : (
                  <CheckCircle2
                    size={16}
                    color={
                      apiKeyStatus === 'valid'
                        ? HasiColors.success
                        : apiKeyStatus === 'invalid'
                        ? HasiColors.error
                        : HasiColors.warning
                    }
                  />
                )}
                <Text
                  style={[
                    styles.statusBannerText,
                    {
                      color:
                        apiKeyStatus === 'valid'
                          ? HasiColors.success
                          : apiKeyStatus === 'invalid'
                          ? HasiColors.error
                          : HasiColors.warning,
                    },
                  ]}
                >
                  {apiKeyStatusMessage}
                </Text>
              </View>

              <View style={styles.btnRow}>
                <PinkButton
                  label={
                    apiKeyStatus === 'validating'
                      ? 'Verifying...'
                      : 'Verify & Save Key'
                  }
                  onPress={() => saveAndValidateApiKey(apiKeyDraft)}
                  disabled={apiKeyStatus === 'validating'}
                  style={{ flex: 1 }}
                />
                {settings.personal.geminiApiKey.length > 0 && (
                  <PinkButton
                    label="Clear"
                    variant="outline"
                    onPress={() => {
                      setApiKeyDraft('');
                      clearApiKey();
                    }}
                    icon={<Trash2 size={15} color={HasiColors.hotPink} />}
                  />
                )}
              </View>
            </GlassCard>

            <GlassCard strong style={styles.card}>
              <View style={styles.cardHead}>
                <User size={19} color={HasiColors.hotPink} />
                <Text style={styles.cardTitle}>Personal Profile</Text>
              </View>

              <Text style={styles.fieldLabel}>Name</Text>
              <TextInput
                value={settings.personal.name}
                onChangeText={(name) => updatePersonalSettings({ name })}
                placeholder="Your name"
                placeholderTextColor={HasiColors.textMuted}
                style={styles.input}
              />

              <Text style={styles.fieldLabel}>Gender</Text>
              <View style={styles.chipsRow}>
                {GENDERS.map((g) => {
                  const active = settings.personal.gender === g;
                  return (
                    <Pressable
                      key={g}
                      onPress={() => updatePersonalSettings({ gender: g })}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text
                        style={[styles.chipText, active && { color: '#FFFFFF' }]}
                      >
                        {g}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>Phone</Text>
              <TextInput
                value={settings.personal.phone}
                onChangeText={(phone) => updatePersonalSettings({ phone })}
                placeholder="+91 98765 43210"
                placeholderTextColor={HasiColors.textMuted}
                keyboardType="phone-pad"
                style={styles.input}
              />

              <Text style={styles.fieldLabel}>Music Preference (App)</Text>
              <View style={styles.chipsRow}>
                {['YouTube', 'Spotify', 'YT Music'].map((app) => {
                  const active = settings.personal.musicApp === app;
                  return (
                    <Pressable
                      key={app}
                      onPress={() => updatePersonalSettings({ musicApp: app })}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text
                        style={[styles.chipText, active && { color: '#FFFFFF' }]}
                      >
                        {app}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>Favorite Song Headline</Text>
              <TextInput
                value={settings.personal.favoriteSong}
                onChangeText={(favoriteSong) =>
                  updatePersonalSettings({ favoriteSong })
                }
                placeholder="Song title / headline"
                placeholderTextColor={HasiColors.textMuted}
                style={styles.input}
              />

              <Text style={styles.fieldLabel}>Favorite Song Link (Optional URL)</Text>
              <TextInput
                value={settings.personal.favoriteSongLink}
                onChangeText={(favoriteSongLink) =>
                  updatePersonalSettings({ favoriteSongLink })
                }
                placeholder="https://open.spotify.com/... or https://youtu.be/..."
                placeholderTextColor={HasiColors.textMuted}
                autoCapitalize="none"
                style={styles.input}
              />

              <PinkButton
                label="Save Favorite Song"
                variant="soft"
                onPress={() =>
                  setSongSavedFeedback(
                    `Saved! Say "Play my favorite song" to play "${settings.personal.favoriteSong || 'your link'}".`
                  )
                }
                icon={<Music size={15} color={HasiColors.deepPurple} />}
              />
              {!!songSavedFeedback && (
                <Text style={styles.permFeedback}>{songSavedFeedback}</Text>
              )}
            </GlassCard>
          </View>
        )}

        {/* 2. ADVANCED & CHARACTER SETTINGS CARD */}
        <Pressable
          onPress={() => toggleSection('Advanced')}
          style={[
            styles.sectionHeaderCard,
            expandedSection === 'Advanced' && styles.sectionHeaderCardActive,
          ]}
        >
          <View style={styles.sectionIconWrap}>
            <Sliders size={19} color={HasiColors.hotPink} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>Advanced & Character</Text>
            <Text style={styles.sectionSub} numberOfLines={1}>
              Voice ({settings.advanced.behaviour.voiceName}), Theme, Safety & Wake
            </Text>
          </View>
          <View style={styles.sectionBadge}>
            <Text style={styles.sectionBadgeText}>
              {settings.advanced.behaviour.languageStyle}
            </Text>
          </View>
          {expandedSection === 'Advanced' ? (
            <ChevronDown size={18} color={HasiColors.deepPurple} />
          ) : (
            <ChevronRight size={18} color={HasiColors.textMuted} />
          )}
        </Pressable>

        {/* ADVANCED SETTINGS */}
        {expandedSection === 'Advanced' && (
          <View style={styles.sectionBody}>
            <Pressable
              onPress={() => toggleAdvSub('theme')}
              style={[
                styles.subCardHeader,
                expandedAdvSub === 'theme' && styles.subCardHeaderActive,
              ]}
            >
              <Sliders size={17} color={HasiColors.hotPink} />
              <Text style={styles.subCardTitle}>Theme & Appearance</Text>
              <Text style={styles.subCardMeta}>{settings.advanced.theme}</Text>
              {expandedAdvSub === 'theme' ? (
                <ChevronDown size={16} color={HasiColors.deepPurple} />
              ) : (
                <ChevronRight size={16} color={HasiColors.textMuted} />
              )}
            </Pressable>
            {expandedAdvSub === 'theme' && (
            <GlassCard strong style={styles.card}>
              <View style={styles.cardHead}>
                <Sliders size={18} color={HasiColors.hotPink} />
                <Text style={styles.cardTitle}>Theme & Appearance</Text>
              </View>

              <Text style={styles.fieldLabel}>Pastel Theme</Text>
              <View style={styles.chipsRow}>
                {THEMES.map((t) => {
                  const active = settings.advanced.theme === t.key;
                  return (
                    <Pressable
                      key={t.key}
                      onPress={() =>
                        updateAdvancedSettings((prev) => ({
                          ...prev,
                          theme: t.key,
                        }))
                      }
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text
                        style={[styles.chipText, active && { color: '#FFFFFF' }]}
                      >
                        {t.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>Glass Panel Intensity</Text>
              <View style={styles.chipsRow}>
                {GLASS_MODES.map((g) => {
                  const active = settings.advanced.appearance.glassIntensity === g;
                  return (
                    <Pressable
                      key={g}
                      onPress={() =>
                        updateAdvancedSettings((prev) => ({
                          ...prev,
                          appearance: { ...prev.appearance, glassIntensity: g },
                        }))
                      }
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text
                        style={[styles.chipText, active && { color: '#FFFFFF' }]}
                      >
                        {g}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>Font Size</Text>
              <View style={styles.chipsRow}>
                {FONT_SIZES.map((fs) => {
                  const active = settings.advanced.appearance.fontSize === fs;
                  return (
                    <Pressable
                      key={fs}
                      onPress={() =>
                        updateAdvancedSettings((prev) => ({
                          ...prev,
                          appearance: { ...prev.appearance, fontSize: fs },
                        }))
                      }
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text
                        style={[styles.chipText, active && { color: '#FFFFFF' }]}
                      >
                        {fs}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <ToggleRow
                label="Floating Clouds"
                value={settings.advanced.appearance.showClouds}
                onToggle={(val) =>
                  updateAdvancedSettings((prev) => ({
                    ...prev,
                    appearance: { ...prev.appearance, showClouds: val },
                  }))
                }
              />
              <ToggleRow
                label="Twinkling Sparkles"
                value={settings.advanced.appearance.showSparkles}
                onToggle={(val) =>
                  updateAdvancedSettings((prev) => ({
                    ...prev,
                    appearance: { ...prev.appearance, showSparkles: val },
                  }))
                }
              />
            </GlassCard>
            )}

            <Pressable
              onPress={() => toggleAdvSub('behaviour')}
              style={[
                styles.subCardHeader,
                expandedAdvSub === 'behaviour' && styles.subCardHeaderActive,
              ]}
            >
              <Volume2 size={17} color={HasiColors.hotPink} />
              <Text style={styles.subCardTitle}>Character, Voice & Typing</Text>
              <Text style={styles.subCardMeta}>
                {settings.advanced.behaviour.voiceName}
              </Text>
              {expandedAdvSub === 'behaviour' ? (
                <ChevronDown size={16} color={HasiColors.deepPurple} />
              ) : (
                <ChevronRight size={16} color={HasiColors.textMuted} />
              )}
            </Pressable>
            {expandedAdvSub === 'behaviour' && (
            <GlassCard strong style={styles.card}>
              <Text style={styles.cardTitle}>Character & Gemini Live Voice</Text>

              <Text style={styles.fieldLabel}>Assistant Name (Fixed)</Text>
              <View style={[styles.input, { justifyContent: 'center', opacity: 0.85 }]}>
                <Text style={{ fontWeight: '800', color: HasiColors.deepPurple }}>
                  Hasi (Non-editable)
                </Text>
              </View>

              <Text style={styles.fieldLabel}>Character Mode (Fixed)</Text>
              <View style={styles.chipsRow}>
                <Pressable
                  onPress={() =>
                    updateAdvancedSettings((prev) => ({
                      ...prev,
                      behaviour: {
                        ...prev.behaviour,
                        characterRole: 'girlfriend',
                        voiceName: ALL_GEMINI_VOICES.includes(prev.behaviour.voiceName)
                          ? prev.behaviour.voiceName
                          : 'Aoede',
                      },
                    }))
                  }
                  style={[styles.chip, styles.chipActive]}
                >
                  <Text style={[styles.chipText, { color: '#FFFFFF' }]}>
                    💖 Girlfriend Mode • Hasi (Female Only)
                  </Text>
                </Pressable>
              </View>

              <Text style={styles.fieldLabel}>Gemini 3.8 Live Voice (12 Cute Female Voices)</Text>
              <View style={styles.chipsRow}>
                {VOICE_CATALOG.map((v) => {
                  const active = settings.advanced.behaviour.voiceName === v.name;
                  return (
                    <Pressable
                      key={v.name}
                      onPress={() => handlePreviewVoice(v.name, v.style)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text
                        style={[styles.chipText, active && { color: '#FFFFFF' }]}
                      >
                        ♀ {v.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={styles.hintText}>
                Girlfriend Mode is always active with cute female-only voices. Tap any card in Voice Change below to preview & select.
              </Text>

              <Text style={styles.fieldLabel}>Language Style</Text>
              <View style={styles.chipsRow}>
                {LANGUAGE_STYLES.map((ls) => {
                  const active =
                    settings.advanced.behaviour.languageStyle === ls;
                  return (
                    <Pressable
                      key={ls}
                      onPress={() =>
                        updateAdvancedSettings((prev) => ({
                          ...prev,
                          behaviour: { ...prev.behaviour, languageStyle: ls },
                        }))
                      }
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text
                        style={[styles.chipText, active && { color: '#FFFFFF' }]}
                      >
                        {ls}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>Emotional Speaking Expression:</Text>
              <Text style={styles.hintText}>
                Auto is on: Hasi analyses what you say and automatically picks the fitting emotion, pitch and speed for every reply. Just tap an option to switch — nothing else to save.
              </Text>
              <View style={styles.chipsRow}>
                {EMOTIONAL_EXPRESSIONS.map((expr) => {
                  const active =
                    (settings.advanced.behaviour.emotionalExpression || 'Auto') === expr;
                  return (
                    <Pressable
                      key={expr}
                      onPress={() =>
                        updateAdvancedSettings((prev) => ({
                          ...prev,
                          behaviour: { ...prev.behaviour, emotionalExpression: expr },
                        }))
                      }
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text
                        style={[styles.chipText, active && { color: '#FFFFFF' }]}
                      >
                        {expr}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>Hasi Personality (System Rules)</Text>
              <TextInput
                value={settings.advanced.behaviour.personality}
                onChangeText={(personality) =>
                  updateAdvancedSettings((prev) => ({
                    ...prev,
                    behaviour: { ...prev.behaviour, personality },
                  }))
                }
                multiline
                placeholder="Describe Hasi's personality..."
                placeholderTextColor={HasiColors.textMuted}
                style={[styles.input, { minHeight: 74, textAlignVertical: 'top' }]}
              />
              <PinkButton
                label="Reset Personality to Default"
                variant="soft"
                onPress={resetPersonalityToDefault}
              />

              <ToggleRow
                label="Echo Guard"
                sub="ON: Mic pauses while Hasi speaks so she won't hear herself (tap ♥ to interrupt). Turn OFF only with headphones."
                value={settings.advanced.behaviour.echoGuard}
                onToggle={(val) =>
                  updateAdvancedSettings((prev) => ({
                    ...prev,
                    behaviour: { ...prev.behaviour, echoGuard: val },
                  }))
                }
              />

              <Text style={styles.fieldLabel}>
                {settings.advanced.behaviour.inactivityMin === 0
                  ? '"Hey Hasi" Session Timeout: Never auto-end'
                  : `"Hey Hasi" Session Timeout: Ends after ${settings.advanced.behaviour.inactivityMin} min silence`}
              </Text>
              <View style={styles.chipsRow}>
                {INACTIVITY_PRESETS.map((m) => {
                  const active =
                    settings.advanced.behaviour.inactivityMin === m;
                  return (
                    <Pressable
                      key={m}
                      onPress={() =>
                        updateAdvancedSettings((prev) => ({
                          ...prev,
                          behaviour: { ...prev.behaviour, inactivityMin: m },
                        }))
                      }
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text
                        style={[styles.chipText, active && { color: '#FFFFFF' }]}
                      >
                        {m === 0 ? 'Never' : `${m}m`}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <View style={styles.stepperRow}>
                <Pressable
                  onPress={() =>
                    updateAdvancedSettings((prev) => ({
                      ...prev,
                      behaviour: {
                        ...prev.behaviour,
                        inactivityMin: Math.max(0, prev.behaviour.inactivityMin - 1),
                      },
                    }))
                  }
                  style={styles.stepBtn}
                >
                  <Text style={styles.stepBtnText}>- 1m</Text>
                </Pressable>
                <Text style={styles.stepValText}>
                  {settings.advanced.behaviour.inactivityMin} min (0–30)
                </Text>
                <Pressable
                  onPress={() =>
                    updateAdvancedSettings((prev) => ({
                      ...prev,
                      behaviour: {
                        ...prev.behaviour,
                        inactivityMin: Math.min(30, prev.behaviour.inactivityMin + 1),
                      },
                    }))
                  }
                  style={styles.stepBtn}
                >
                  <Text style={styles.stepBtnText}>+ 1m</Text>
                </Pressable>
              </View>
              <Text style={styles.hintText}>
                Sessions started with ♥ stay active until you stop them manually.
              </Text>

              <ToggleRow
                label="Auto-Listen when opening Orb"
                value={settings.advanced.behaviour.autoListenOnOrb}
                onToggle={(val) =>
                  updateAdvancedSettings((prev) => ({
                    ...prev,
                    behaviour: { ...prev.behaviour, autoListenOnOrb: val },
                  }))
                }
              />
              <ToggleRow
                label="Proactive Greetings"
                value={settings.advanced.behaviour.proactiveGreetings}
                onToggle={(val) =>
                  updateAdvancedSettings((prev) => ({
                    ...prev,
                    behaviour: { ...prev.behaviour, proactiveGreetings: val },
                  }))
                }
              />
              <ToggleRow
                label="Auto-Send on Enter"
                value={settings.advanced.typing.autoSendOnEnter}
                onToggle={(val) =>
                  updateAdvancedSettings((prev) => ({
                    ...prev,
                    typing: { ...prev.typing, autoSendOnEnter: val },
                  }))
                }
              />
              <ToggleRow
                label="Show Live Audio Captions"
                value={settings.advanced.typing.showLiveCaptions}
                onToggle={(val) =>
                  updateAdvancedSettings((prev) => ({
                    ...prev,
                    typing: { ...prev.typing, showLiveCaptions: val },
                  }))
                }
              />
              <ToggleRow
                label="Typing & Touch Haptic Feedback"
                value={settings.advanced.typing.typingFeedback}
                onToggle={(val) =>
                  updateAdvancedSettings((prev) => ({
                    ...prev,
                    typing: { ...prev.typing, typingFeedback: val },
                  }))
                }
              />
            </GlassCard>
            )}

            {/* Smart Features & Connected Accounts (All Activated) */}
            <Pressable
              onPress={() => toggleAdvSub('features')}
              style={[
                styles.subCardHeader,
                expandedAdvSub === 'features' && styles.subCardHeaderActive,
              ]}
            >
              <Cpu size={17} color={HasiColors.hotPink} />
              <Text style={styles.subCardTitle}>Smart Features & Accounts</Text>
              <Text style={styles.subCardMeta}>Active</Text>
              {expandedAdvSub === 'features' ? (
                <ChevronDown size={16} color={HasiColors.deepPurple} />
              ) : (
                <ChevronRight size={16} color={HasiColors.textMuted} />
              )}
            </Pressable>
            {expandedAdvSub === 'features' && (
            <GlassCard strong style={styles.card}>
              <View style={styles.cardHead}>
                <Cpu size={18} color={HasiColors.hotPink} />
                <Text style={styles.cardTitle}>Activated Smart Features</Text>
              </View>

              <ToggleRow
                icon={<BatteryCharging size={16} color={HasiColors.hotPink} />}
                label="Battery Charger Announcer (Hindi)"
                sub="Speaks in Hindi on plug-in, unplug & low battery (<15%)"
                value={settings.advanced.features.batteryChargerAnnouncer}
                onToggle={(v) =>
                  updateAdvancedSettings((prev) => ({
                    ...prev,
                    features: { ...prev.features, batteryChargerAnnouncer: v },
                  }))
                }
              />
              <PinkButton
                label="Test Hindi Battery Voice Alert"
                variant="soft"
                onPress={() =>
                  speakHindiNative('चार्जर कनेक्ट हो गया है। चार्जिंग शुरू हो गई है।')
                }
                icon={<Volume2 size={15} color={HasiColors.deepPurple} />}
              />

              <ToggleRow
                icon={<Car size={16} color={HasiColors.deepPurple} />}
                label="Driving Mode (BN / EN / HI Auto-SMS)"
                sub="Auto-rejects/replies in Bengali, English & Hindi while driving"
                value={settings.advanced.features.drivingMode}
                onToggle={(v) =>
                  updateAdvancedSettings((prev) => ({
                    ...prev,
                    features: { ...prev.features, drivingMode: v },
                  }))
                }
              />

              <ToggleRow
                icon={<PhoneCall size={16} color={HasiColors.deepPurple} />}
                label="Call Announcer & Loud Speaker"
                sub="Announces incoming caller & switches to loudspeaker"
                value={settings.advanced.features.callAnnouncerSpeaker}
                onToggle={(v) =>
                  updateAdvancedSettings((prev) => ({
                    ...prev,
                    features: { ...prev.features, callAnnouncerSpeaker: v },
                  }))
                }
              />

              <ToggleRow
                icon={<Heart size={16} color={HasiColors.hotPink} />}
                label="Memory & Social Animation"
                sub="Animated memory cards & social sharing transitions"
                value={settings.advanced.features.memorySocialAnimation}
                onToggle={(v) =>
                  updateAdvancedSettings((prev) => ({
                    ...prev,
                    features: { ...prev.features, memorySocialAnimation: v },
                  }))
                }
              />

              <ToggleRow
                icon={<Cpu size={16} color={HasiColors.deepPurple} />}
                label="Agentic Skills"
                sub="Multi-step voice automation for apps, files, alarms & builder"
                value={settings.advanced.features.agenticSkills}
                onToggle={(v) =>
                  updateAdvancedSettings((prev) => ({
                    ...prev,
                    features: { ...prev.features, agenticSkills: v },
                  }))
                }
              />

              <ToggleRow
                icon={<MessageSquare size={16} color={HasiColors.deepPurple} />}
                label="WhatsApp Auto-Reply"
                sub="Quick reply template when busy or screen locked"
                value={settings.advanced.features.whatsappAutoReply}
                onToggle={(v) =>
                  updateAdvancedSettings((prev) => ({
                    ...prev,
                    features: { ...prev.features, whatsappAutoReply: v },
                  }))
                }
              />

              <Text style={styles.fieldLabel}>Connected Accounts</Text>
              <View style={styles.chipsRow}>
                {(['google', 'whatsapp', 'facebook', 'instagram', 'spotify'] as const).map((acc) => {
                  const active = settings.advanced.features.connectedAccounts[acc];
                  return (
                    <Pressable
                      key={acc}
                      onPress={() =>
                        updateAdvancedSettings((prev) => ({
                          ...prev,
                          features: {
                            ...prev.features,
                            connectedAccounts: {
                              ...prev.features.connectedAccounts,
                              [acc]: !active,
                            },
                          },
                        }))
                      }
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text
                        style={[styles.chipText, active && { color: '#FFFFFF' }]}
                      >
                        {acc.charAt(0).toUpperCase() + acc.slice(1)} {active ? '✓' : ''}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </GlassCard>
            )}

            {/* "Hey Hasi" Wake Word (Picovoice Porcupine) */}
            <Pressable
              onPress={() => toggleAdvSub('wake')}
              style={[
                styles.subCardHeader,
                expandedAdvSub === 'wake' && styles.subCardHeaderActive,
              ]}
            >
              <Mic size={17} color={HasiColors.hotPink} />
              <Text style={styles.subCardTitle}>&quot;Hey Hasi&quot; Wake Word</Text>
              <Text style={styles.subCardMeta}>
                {settings.advanced.behaviour.wakeEnabled ? 'On' : 'Off'}
              </Text>
              {expandedAdvSub === 'wake' ? (
                <ChevronDown size={16} color={HasiColors.deepPurple} />
              ) : (
                <ChevronRight size={16} color={HasiColors.textMuted} />
              )}
            </Pressable>
            {expandedAdvSub === 'wake' && (
            <GlassCard strong style={styles.card}>
              <View style={styles.cardHead}>
                <Mic size={18} color={HasiColors.hotPink} />
                <Text style={styles.cardTitle}>&quot;Hey Hasi&quot; (Wake Word)</Text>
              </View>
              <Text style={styles.hintText}>
                {wakeWordModelReady
                  ? '✅ hey_hasi.ppn found in Android assets'
                  : '⚠️ hey_hasi.ppn not bundled in assets/hey_hasi.ppn (see README to build with Porcupine wake word)'}
              </Text>
              <Text style={styles.hintText}>
                {settings.advanced.behaviour.picovoiceAccessKey.trim()
                  ? '✅ Picovoice AccessKey saved (Encrypted)'
                  : '❌ Picovoice AccessKey not set'}
              </Text>

              <View style={styles.keyInputWrap}>
                <TextInput
                  value={pvKeyDraft}
                  onChangeText={setPvKeyDraft}
                  placeholder={
                    settings.advanced.behaviour.picovoiceAccessKey.trim()
                      ? 'Enter new Picovoice AccessKey to update'
                      : 'Picovoice AccessKey (console.picovoice.ai)...'
                  }
                  placeholderTextColor={HasiColors.textMuted}
                  secureTextEntry={!showPvKey}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={styles.keyInput}
                />
                <Pressable
                  onPress={() => setShowPvKey((v) => !v)}
                  style={styles.eyeBtn}
                >
                  {showPvKey ? (
                    <EyeOff size={17} color={HasiColors.deepPurple} />
                  ) : (
                    <Eye size={17} color={HasiColors.deepPurple} />
                  )}
                </Pressable>
              </View>

              <View style={styles.btnRow}>
                <PinkButton
                  label="Save AccessKey"
                  onPress={handleSavePicovoice}
                  disabled={!pvKeyDraft.trim()}
                  style={{ flex: 1 }}
                />
                {settings.advanced.behaviour.picovoiceAccessKey.trim().length >
                  0 && (
                  <PinkButton
                    label="Clear"
                    variant="outline"
                    onPress={() => {
                      clearPicovoiceKey();
                      setPvFeedback('Picovoice AccessKey removed.');
                    }}
                    icon={<Trash2 size={15} color={HasiColors.hotPink} />}
                  />
                )}
              </View>
              {!!pvFeedback && <Text style={styles.permFeedback}>{pvFeedback}</Text>}
            </GlassCard>
            )}

            {/* Keep Alive When Screen Off */}
            <Pressable
              onPress={() => toggleAdvSub('keepalive')}
              style={[
                styles.subCardHeader,
                expandedAdvSub === 'keepalive' && styles.subCardHeaderActive,
              ]}
            >
              <Smartphone size={17} color={HasiColors.hotPink} />
              <Text style={styles.subCardTitle}>Keep Alive When Screen Off</Text>
              {expandedAdvSub === 'keepalive' ? (
                <ChevronDown size={16} color={HasiColors.deepPurple} />
              ) : (
                <ChevronRight size={16} color={HasiColors.textMuted} />
              )}
            </Pressable>
            {expandedAdvSub === 'keepalive' && (
            <GlassCard strong style={styles.card}>
              <View style={styles.cardHead}>
                <Smartphone size={18} color={HasiColors.hotPink} />
                <Text style={styles.cardTitle}>Keep Alive When Screen Off</Text>
              </View>

              <StatusRow
                title="Microphone permission"
                ok={
                  osPermissions.mic === 'granted' ||
                  settings.permissions.mic
                }
                onFix={() => handlePermissionToggle('mic')}
              />
              <StatusRow
                title="Notification permission"
                ok={
                  osPermissions.notifications === 'granted' ||
                  settings.permissions.notifications
                }
                onFix={() => handlePermissionToggle('notifications')}
              />
              <StatusRow
                title="Battery optimization exemption"
                ok={batteryOptExempt}
                onFix={fixBatteryOptimization}
              />

              <Text style={styles.hintText}>
                On Xiaomi / Oppo / realme / vivo / Infinix phones, also enable &quot;Autostart&quot; and set Battery to &quot;No restrictions&quot; so the OS doesn&apos;t stop Hasi in background.
              </Text>
              <View style={styles.btnRow}>
                <PinkButton
                  label="Open App Settings"
                  variant="soft"
                  onPress={openSystemAppSettings}
                  icon={<ExternalLink size={14} color={HasiColors.deepPurple} />}
                  style={{ flex: 1 }}
                />
                <PinkButton
                  label="Refresh"
                  variant="outline"
                  onPress={() => {
                    syncOsPermissions();
                    refreshDeviceStatus();
                  }}
                  icon={<RefreshCw size={14} color={HasiColors.hotPink} />}
                />
              </View>
            </GlassCard>
            )}

            <Pressable
              onPress={() => toggleAdvSub('safety')}
              style={[
                styles.subCardHeader,
                expandedAdvSub === 'safety' && styles.subCardHeaderActive,
              ]}
            >
              <Shield size={17} color={HasiColors.hotPink} />
              <Text style={styles.subCardTitle}>Safety, Guard & Controls</Text>
              {expandedAdvSub === 'safety' ? (
                <ChevronDown size={16} color={HasiColors.deepPurple} />
              ) : (
                <ChevronRight size={16} color={HasiColors.textMuted} />
              )}
            </Pressable>
            {expandedAdvSub === 'safety' && (
            <GlassCard strong style={styles.card}>
              <View style={styles.cardHead}>
                <Shield size={18} color={HasiColors.hotPink} />
                <Text style={styles.cardTitle}>Safety, Guard & Controls</Text>
              </View>

              <ToggleRow
                icon={<Mic size={16} color={HasiColors.deepPurple} />}
                label="Voice Guardian"
                sub="Triggers alert banner when keyword is spoken live"
                value={settings.advanced.safety.voiceGuardian}
                onToggle={(val) =>
                  updateAdvancedSettings((prev) => ({
                    ...prev,
                    safety: { ...prev.safety, voiceGuardian: val },
                  }))
                }
              />
              <Text style={styles.fieldLabel}>Voice Guardian Keyword</Text>
              <TextInput
                value={settings.advanced.safety.voiceGuardianKeyword}
                onChangeText={(voiceGuardianKeyword) =>
                  updateAdvancedSettings((prev) => ({
                    ...prev,
                    safety: { ...prev.safety, voiceGuardianKeyword },
                  }))
                }
                placeholder="Hasi Help"
                placeholderTextColor={HasiColors.textMuted}
                style={styles.input}
              />

              <ToggleRow
                icon={<ScanFace size={16} color={HasiColors.deepPurple} />}
                label="Face / Chehre Recognition"
                sub="Enables Face/Biometric option on App Lock screen"
                value={settings.advanced.safety.faceChehre}
                onToggle={(val) =>
                  updateAdvancedSettings((prev) => ({
                    ...prev,
                    safety: { ...prev.safety, faceChehre: val },
                  }))
                }
              />
              <ToggleRow
                icon={<AlertTriangle size={16} color={HasiColors.error} />}
                label="Emergency SOS"
                sub="SMS/Call trusted contact with live GPS coordinates"
                value={settings.advanced.safety.emergencySos}
                onToggle={(val) =>
                  updateAdvancedSettings((prev) => ({
                    ...prev,
                    safety: { ...prev.safety, emergencySos: val },
                  }))
                }
              />
              <TextInput
                value={settings.advanced.safety.emergencySosNumber}
                onChangeText={(emergencySosNumber) =>
                  updateAdvancedSettings((prev) => ({
                    ...prev,
                    safety: { ...prev.safety, emergencySosNumber },
                  }))
                }
                placeholder="Emergency SOS phone number..."
                placeholderTextColor={HasiColors.textMuted}
                keyboardType="phone-pad"
                style={styles.input}
              />
              {settings.advanced.safety.emergencySos && (
                <>
                  <PinkButton
                    label="Trigger / Test Emergency SOS"
                    variant="outline"
                    onPress={handleTestSos}
                    icon={<AlertTriangle size={15} color={HasiColors.hotPink} />}
                  />
                  {!!sosFeedback && (
                    <Text style={styles.hintText}>{sosFeedback}</Text>
                  )}
                </>
              )}

              <ToggleRow
                icon={<Hand size={16} color={HasiColors.deepPurple} />}
                label="Touch Guard"
                sub="Activates anti-accidental pocket touch shield"
                value={settings.advanced.safety.touchGuard}
                onToggle={(val) =>
                  updateAdvancedSettings((prev) => ({
                    ...prev,
                    safety: { ...prev.safety, touchGuard: val },
                  }))
                }
              />
              <ToggleRow
                icon={<Smartphone size={16} color={HasiColors.deepPurple} />}
                label="Auto Screen Lock"
                sub={`Automatically locks after ${settings.advanced.safety.screenLockTimeoutSec}s idle`}
                value={settings.advanced.safety.screenLock}
                onToggle={(val) =>
                  updateAdvancedSettings((prev) => ({
                    ...prev,
                    safety: { ...prev.safety, screenLock: val },
                  }))
                }
              />
              <View style={styles.chipsRow}>
                {LOCK_TIMEOUTS.map((sec) => {
                  const active =
                    settings.advanced.safety.screenLockTimeoutSec === sec;
                  return (
                    <Pressable
                      key={sec}
                      onPress={() =>
                        updateAdvancedSettings((prev) => ({
                          ...prev,
                          safety: { ...prev.safety, screenLockTimeoutSec: sec },
                        }))
                      }
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text
                        style={[styles.chipText, active && { color: '#FFFFFF' }]}
                      >
                        {sec}s
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <PinkButton
                label="Open App Permissions"
                variant="soft"
                onPress={() => setSettingsTab('Permissions')}
                icon={<ShieldCheck size={16} color={HasiColors.deepPurple} />}
              />
            </GlassCard>
            )}
          </View>
        )}

        {/* 3. APP LOCK & PRIVACY CARD */}
        <Pressable
          onPress={() => toggleSection('AppLock')}
          style={[
            styles.sectionHeaderCard,
            expandedSection === 'AppLock' && styles.sectionHeaderCardActive,
          ]}
        >
          <View style={styles.sectionIconWrap}>
            <Lock size={19} color={HasiColors.hotPink} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>App Lock & Privacy</Text>
            <Text style={styles.sectionSub} numberOfLines={1}>
              PIN, Fingerprint, Face Lock & Voice Lock
            </Text>
          </View>
          <View
            style={[
              styles.sectionBadge,
              settings.appLock.enabled && styles.sectionBadgeOk,
            ]}
          >
            <Text
              style={[
                styles.sectionBadgeText,
                settings.appLock.enabled && { color: HasiColors.success },
              ]}
            >
              {settings.appLock.enabled ? 'Enabled' : 'Off'}
            </Text>
          </View>
          {expandedSection === 'AppLock' ? (
            <ChevronDown size={18} color={HasiColors.deepPurple} />
          ) : (
            <ChevronRight size={18} color={HasiColors.textMuted} />
          )}
        </Pressable>

        {/* APP LOCK & PRIVACY */}
        {expandedSection === 'AppLock' && (
          <View style={styles.sectionBody}>
            <GlassCard strong style={styles.card}>
              <View style={styles.cardHead}>
                <Lock size={19} color={HasiColors.hotPink} />
                <Text style={styles.cardTitle}>App Lock & Privacy</Text>
              </View>
              <Text style={styles.hintText}>
                Protect Hasi chats, journal entries, and documents with PIN, Fingerprint, Face/Chehre, or Voice Lock.
              </Text>

            <ToggleRow
              label="Enable App Lock on Launch"
              value={settings.appLock.enabled}
              onToggle={(enabled) => updateAppLockSettings({ enabled })}
            />

            <ToggleRow
              icon={<Lock size={16} color={HasiColors.deepPurple} />}
              label="PIN Lock"
              value={settings.appLock.pinEnabled}
              onToggle={(pinEnabled) => updateAppLockSettings({ pinEnabled })}
            />
            <Text style={styles.fieldLabel}>4-Digit PIN Code</Text>
            <TextInput
              value={settings.appLock.pinCode}
              onChangeText={(txt) =>
                updateAppLockSettings({
                  pinCode: txt.replace(/[^0-9]/g, '').slice(0, 4),
                })
              }
              maxLength={4}
              keyboardType="number-pad"
              placeholder="1234"
              placeholderTextColor={HasiColors.textMuted}
              style={styles.input}
            />

            <ToggleRow
              icon={<Fingerprint size={16} color={HasiColors.deepPurple} />}
              label="Fingerprint / Biometric"
              value={settings.appLock.fingerprintEnabled}
              onToggle={(fingerprintEnabled) =>
                updateAppLockSettings({ fingerprintEnabled })
              }
            />

            <ToggleRow
              icon={<Mic size={16} color={HasiColors.deepPurple} />}
              label="Voice Lock"
              value={settings.appLock.voiceLockEnabled}
              onToggle={(voiceLockEnabled) =>
                updateAppLockSettings({ voiceLockEnabled })
              }
            />
            <Text style={styles.fieldLabel}>Voice Unlock Passphrase</Text>
            <TextInput
              value={settings.appLock.voicePassphrase}
              onChangeText={(voicePassphrase) =>
                updateAppLockSettings({ voicePassphrase })
              }
              placeholder="Hey Hasi open up"
              placeholderTextColor={HasiColors.textMuted}
              style={styles.input}
            />

            <PinkButton
              label="Lock & Preview Screen Now"
              onPress={lockApp}
              icon={<Lock size={16} color="#FFFFFF" />}
            />
            </GlassCard>
          </View>
        )}

        {/* 4. APP PERMISSIONS CARD */}
        <Pressable
          onPress={() => toggleSection('Permissions')}
          style={[
            styles.sectionHeaderCard,
            expandedSection === 'Permissions' && styles.sectionHeaderCardActive,
          ]}
        >
          <View style={styles.sectionIconWrap}>
            <ShieldCheck size={19} color={HasiColors.hotPink} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>Permissions</Text>
            <Text style={styles.sectionSub} numberOfLines={1}>
              Mic, Camera, Location, Contacts, Phone & SMS
            </Text>
          </View>
          <View
            style={[
              styles.sectionBadge,
              grantedPermsCount === totalPermsCount && styles.sectionBadgeOk,
            ]}
          >
            <Text
              style={[
                styles.sectionBadgeText,
                grantedPermsCount === totalPermsCount && {
                  color: HasiColors.success,
                },
              ]}
            >
              {grantedPermsCount}/{totalPermsCount}
            </Text>
          </View>
          {expandedSection === 'Permissions' ? (
            <ChevronDown size={18} color={HasiColors.deepPurple} />
          ) : (
            <ChevronRight size={18} color={HasiColors.textMuted} />
          )}
        </Pressable>

        {/* APP PERMISSIONS */}
        {expandedSection === 'Permissions' && (
          <View style={styles.sectionBody}>
            <GlassCard strong style={styles.card}>
            <View style={styles.cardHead}>
              <ShieldCheck size={19} color={HasiColors.hotPink} />
              <Text style={styles.cardTitle}>App Permissions (Live OS Sync)</Text>
            </View>
            <Text style={styles.hintText}>
              Toggling ON requests real Android runtime permission. If you granted permissions in Android Settings, tap Sync below.
            </Text>

            <View style={styles.btnRow}>
              <PinkButton
                label="Sync OS Permissions"
                variant="soft"
                onPress={async () => {
                  await syncOsPermissions();
                  setPermFeedback('Synced with Android system permissions.');
                }}
                icon={<RefreshCw size={14} color={HasiColors.deepPurple} />}
                style={{ flex: 1 }}
              />
              <PinkButton
                label="System Settings"
                variant="outline"
                onPress={openSystemAppSettings}
                icon={<ExternalLink size={14} color={HasiColors.hotPink} />}
              />
            </View>

            {!!permFeedback && (
              <Text style={styles.permFeedback}>{permFeedback}</Text>
            )}

            {PERMISSION_ROWS.map((item) => {
              const osStatus = osPermissions[item.key];
              const badgeColor =
                osStatus === 'granted'
                  ? HasiColors.success
                  : osStatus === 'blocked'
                  ? HasiColors.error
                  : HasiColors.warning;
              return (
                <ToggleRow
                  key={item.key}
                  icon={item.icon}
                  label={`${item.label}  (${
                    osStatus === 'granted'
                      ? 'OS: Granted'
                      : osStatus === 'blocked'
                      ? 'OS: Blocked'
                      : osStatus === 'unavailable'
                      ? 'Web'
                      : 'OS: Not Granted'
                  })`}
                  sub={item.desc}
                  labelColor={badgeColor}
                  value={settings.permissions[item.key]}
                  onToggle={() => handlePermissionToggle(item.key)}
                />
              );
            })}
            </GlassCard>
          </View>
        )}

        {/* 4B. VOICE GUARDIAN CARD */}
        <Pressable
          onPress={() => toggleSection('VoiceGuardian')}
          style={[
            styles.sectionHeaderCard,
            expandedSection === 'VoiceGuardian' && styles.sectionHeaderCardActive,
          ]}
        >
          <View style={styles.sectionIconWrap}>
            <Shield size={19} color={HasiColors.hotPink} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>Voice Guardian</Text>
            <Text style={styles.sectionSub} numberOfLines={1}>
              6-Step Voice Lock • Stranger Warning & Emergency Siren
            </Text>
          </View>
          <View
            style={[
              styles.sectionBadge,
              settings.advanced.safety.enrolledVoiceProfile && styles.sectionBadgeOk,
            ]}
          >
            <Text
              style={[
                styles.sectionBadgeText,
                settings.advanced.safety.enrolledVoiceProfile && {
                  color: HasiColors.success,
                },
              ]}
            >
              {settings.advanced.safety.enrolledVoiceProfile ? '6/6 Ready' : 'Add Voice'}
            </Text>
          </View>
          {expandedSection === 'VoiceGuardian' ? (
            <ChevronDown size={18} color={HasiColors.deepPurple} />
          ) : (
            <ChevronRight size={18} color={HasiColors.textMuted} />
          )}
        </Pressable>

        {expandedSection === 'VoiceGuardian' && (
          <View style={styles.sectionBody}>
            <VoiceGuardianCard />
          </View>
        )}

        {/* 4C. VOICE CHANGE CARD (12 CUTE FEMALE VOICES ONLY) */}
        <Pressable
          onPress={() => toggleSection('VoiceChange')}
          style={[
            styles.sectionHeaderCard,
            expandedSection === 'VoiceChange' && styles.sectionHeaderCardActive,
          ]}
        >
          <View style={styles.sectionIconWrap}>
            <Volume2 size={19} color={HasiColors.hotPink} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>Voice Change (Female Only)</Text>
            <Text style={styles.sectionSub} numberOfLines={1}>
              12 Cute Female Voices • Tap to Preview & Select
            </Text>
          </View>
          <View style={styles.sectionBadge}>
            <Text style={styles.sectionBadgeText}>
              {settings.advanced.behaviour.voiceName}
            </Text>
          </View>
          {expandedSection === 'VoiceChange' ? (
            <ChevronDown size={18} color={HasiColors.deepPurple} />
          ) : (
            <ChevronRight size={18} color={HasiColors.textMuted} />
          )}
        </Pressable>

        {expandedSection === 'VoiceChange' && (
          <View style={styles.sectionBody}>
            <MithiTtsCard />
            <GlassCard strong style={styles.card}>
              <Text style={styles.cardTitle}>
                12 Cute Female Voices (Girlfriend Mode)
              </Text>
              <Text style={styles.hintText}>
                Tap any voice card below to instantly hear a preview and select it. Male voices are permanently disabled so Hasi always speaks in a sweet female voice.
              </Text>
              {!!voicePreviewMsg && (
                <View
                  style={[
                    styles.statusBanner,
                    { backgroundColor: 'rgba(233,30,140,0.08)' },
                  ]}
                >
                  {previewingVoice ? (
                    <ActivityIndicator size="small" color={HasiColors.hotPink} />
                  ) : (
                    <Volume2 size={15} color={HasiColors.hotPink} />
                  )}
                  <Text
                    style={[
                      styles.statusBannerText,
                      { color: HasiColors.deepPurple },
                    ]}
                  >
                    {voicePreviewMsg}
                  </Text>
                </View>
              )}

              <View style={{ gap: 8 }}>
                {VOICE_CATALOG.map((v) => {
                  const active = settings.advanced.behaviour.voiceName === v.name;
                  const playing = previewingVoice === v.name;
                  return (
                    <Pressable
                      key={v.name}
                      onPress={() => handlePreviewVoice(v.name, v.style)}
                      style={[
                        styles.sectionHeaderCard,
                        { paddingVertical: 12 },
                        active && styles.sectionHeaderCardActive,
                      ]}
                    >
                      <View
                        style={[
                          styles.sectionIconWrap,
                          active && { backgroundColor: HasiColors.hotPink },
                        ]}
                      >
                        {playing ? (
                          <ActivityIndicator
                            size="small"
                            color={active ? '#FFFFFF' : HasiColors.hotPink}
                          />
                        ) : (
                          <Volume2
                            size={17}
                            color={active ? '#FFFFFF' : HasiColors.hotPink}
                          />
                        )}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.sectionTitle}>
                          ♀ {v.name}
                        </Text>
                        <Text style={styles.sectionSub} numberOfLines={1}>
                          {v.style} • Cute Female Voice
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.sectionBadge,
                          active && { backgroundColor: HasiColors.hotPink },
                        ]}
                      >
                        <Text
                          style={[
                            styles.sectionBadgeText,
                            active && { color: '#FFFFFF' },
                          ]}
                        >
                          {playing ? 'Playing...' : active ? 'Selected' : 'Preview'}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </GlassCard>
          </View>
        )}

        {/* 4D. FACE LOCK CARD CONTAINER */}
        <Pressable
          onPress={() => toggleSection('FaceLock')}
          style={[
            styles.sectionHeaderCard,
            expandedSection === 'FaceLock' && styles.sectionHeaderCardActive,
          ]}
        >
          <View style={styles.sectionIconWrap}>
            <ScanFace size={19} color={HasiColors.hotPink} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>Face Lock</Text>
            <Text style={styles.sectionSub} numberOfLines={1}>
              Protect Chat & Memory Vault with Face Scanner
            </Text>
          </View>
          <View
            style={[
              styles.sectionBadge,
              settings.advanced.safety.faceChehre && styles.sectionBadgeOk,
            ]}
          >
            <Text
              style={[
                styles.sectionBadgeText,
                settings.advanced.safety.faceChehre && {
                  color: HasiColors.success,
                },
              ]}
            >
              {settings.advanced.safety.faceChehre ? 'Active' : 'Off'}
            </Text>
          </View>
          {expandedSection === 'FaceLock' ? (
            <ChevronDown size={18} color={HasiColors.deepPurple} />
          ) : (
            <ChevronRight size={18} color={HasiColors.textMuted} />
          )}
        </Pressable>

        {expandedSection === 'FaceLock' && (
          <View style={styles.sectionBody}>
            <GlassCard strong style={styles.card}>
              <View style={styles.cardHead}>
                <ScanFace size={19} color={HasiColors.hotPink} />
                <Text style={styles.cardTitle}>Face Lock (Chat & Memory)</Text>
              </View>
              <Text style={styles.hintText}>
                Enable Face Lock to protect your private Chat and Memory Vault. Uses Android Face / Biometric Scanner with safe device lock fallback.
              </Text>

              <ToggleRow
                icon={<ScanFace size={16} color={HasiColors.deepPurple} />}
                label="Enable Face Lock"
                sub="Master switch for Face / Biometric protection"
                value={settings.advanced.safety.faceChehre}
                onToggle={(faceChehre) =>
                  updateAdvancedSettings((prev) => ({
                    ...prev,
                    safety: { ...prev.safety, faceChehre },
                  }))
                }
              />

              <ToggleRow
                icon={<MessageSquare size={16} color={HasiColors.deepPurple} />}
                label="Lock Chat"
                sub="Require Face Scanner before opening Live Chat"
                value={Boolean(settings.advanced.safety.faceLockChat)}
                onToggle={(faceLockChat) =>
                  updateAdvancedSettings((prev) => ({
                    ...prev,
                    safety: {
                      ...prev.safety,
                      faceLockChat,
                      faceChehre: faceLockChat ? true : prev.safety.faceChehre,
                    },
                  }))
                }
              />

              <ToggleRow
                icon={<Brain size={16} color={HasiColors.deepPurple} />}
                label="Lock Memory"
                sub="Require Face Scanner before opening Memory Vault"
                value={Boolean(settings.advanced.safety.faceLockMemory)}
                onToggle={(faceLockMemory) =>
                  updateAdvancedSettings((prev) => ({
                    ...prev,
                    safety: {
                      ...prev.safety,
                      faceLockMemory,
                      faceChehre: faceLockMemory ? true : prev.safety.faceChehre,
                    },
                  }))
                }
              />

              {!!faceLockFeedback && (
                <Text style={styles.permFeedback}>{faceLockFeedback}</Text>
              )}

              <View style={styles.btnRow}>
                <PinkButton
                  label={
                    faceLockBusy
                      ? 'Opening Camera...'
                      : settings.advanced.safety.faceEnrolled
                      ? 'Re-Capture Face'
                      : 'Capture & Save Face'
                  }
                  onPress={handleScanFaceLock}
                  disabled={faceLockBusy}
                  icon={<ScanFace size={16} color="#FFFFFF" />}
                  style={{ flex: 1 }}
                />
                {Boolean(settings.advanced.safety.faceEnrolled) && (
                  <PinkButton
                    label="Reset"
                    variant="outline"
                    onPress={handleClearFaceLock}
                    icon={<Trash2 size={15} color={HasiColors.hotPink} />}
                  />
                )}
              </View>
            </GlassCard>
          </View>
        )}

        {/* 5. MEMORY VAULT (4 CARD CONTAINERS) */}
        <Pressable
          onPress={() => toggleSection('Memory')}
          style={[
            styles.sectionHeaderCard,
            expandedSection === 'Memory' && styles.sectionHeaderCardActive,
          ]}
        >
          <View style={styles.sectionIconWrap}>
            <Brain size={19} color={HasiColors.hotPink} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>Memory Vault (4 Cards)</Text>
            <Text style={styles.sectionSub} numberOfLines={1}>
              Personal, Preference, Fact & Reminder cards
            </Text>
          </View>
          <View style={styles.sectionBadge}>
            <Text style={styles.sectionBadgeText}>{memories.length}</Text>
          </View>
          {expandedSection === 'Memory' ? (
            <ChevronDown size={18} color={HasiColors.deepPurple} />
          ) : (
            <ChevronRight size={18} color={HasiColors.textMuted} />
          )}
        </Pressable>

        {expandedSection === 'Memory' && (
          <View style={styles.sectionBody}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {(['Personal', 'Preference', 'Fact', 'Reminder'] as const).map((cat) => {
                const count = memories.filter((m) => m.category === cat).length;
                return (
                  <Pressable
                    key={cat}
                    onPress={() => setActiveRoute('Memory')}
                    style={{ width: '48%' }}
                  >
                    <GlassCard strong style={styles.card}>
                      <Text style={styles.cardTitle}>{cat}</Text>
                      <Text style={styles.hintText}>{count} saved items</Text>
                    </GlassCard>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {/* 6. ABOUT HASI & FACEBOOK LINK */}
        <Pressable
          onPress={() => toggleSection('About')}
          style={[
            styles.sectionHeaderCard,
            expandedSection === 'About' && styles.sectionHeaderCardActive,
          ]}
        >
          <View style={styles.sectionIconWrap}>
            <Info size={19} color={HasiColors.hotPink} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>About Hasi</Text>
            <Text style={styles.sectionSub} numberOfLines={1}>
              Developer Profile & Facebook Page
            </Text>
          </View>
          {expandedSection === 'About' ? (
            <ChevronDown size={18} color={HasiColors.deepPurple} />
          ) : (
            <ChevronRight size={18} color={HasiColors.textMuted} />
          )}
        </Pressable>

        {expandedSection === 'About' && (
          <View style={styles.sectionBody}>
            <GlassCard strong style={styles.card}>
              <View style={styles.cardHead}>
                <Info size={18} color={HasiColors.hotPink} />
                <Text style={styles.cardTitle}>About Hasi AI Assistant</Text>
              </View>
              <Text style={styles.hintText}>
                Powered by Gemini 3.8 Live. Follow or connect with us on Facebook:
              </Text>
              <PinkButton
                label="Facebook"
                onPress={() =>
                  Linking.openURL('https://www.facebook.com/Khairamari.khairamari')
                }
                icon={<Link2 size={16} color="#FFFFFF" />}
              />
            </GlassCard>
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const ToggleRow: React.FC<{
  label: string;
  sub?: string;
  icon?: React.ReactNode;
  labelColor?: string;
  value: boolean;
  onToggle: (val: boolean) => void;
}> = ({ label, sub, icon, labelColor, value, onToggle }) => (
  <View style={styles.toggleRow}>
    {icon && <View style={styles.toggleIcon}>{icon}</View>}
    <View style={{ flex: 1 }}>
      <Text
        style={[
          styles.toggleLabel,
          labelColor ? { color: labelColor } : undefined,
        ]}
      >
        {label}
      </Text>
      {sub && <Text style={styles.toggleSub}>{sub}</Text>}
    </View>
    <Switch
      value={value}
      onValueChange={onToggle}
      trackColor={{ false: '#E2D4EC', true: HasiColors.hotPinkLight }}
      thumbColor={value ? HasiColors.hotPink : '#FFFFFF'}
    />
  </View>
);

const StatusRow: React.FC<{
  title: string;
  ok: boolean;
  onFix: () => void;
}> = ({ title, ok, onFix }) => (
  <View style={styles.statusCheckRow}>
    <Text style={styles.statusCheckText}>
      {ok ? '✅ ' : '⚠️ '}
      {title}
    </Text>
    {!ok && (
      <Pressable onPress={onFix} style={styles.fixPill}>
        <Text style={styles.fixPillText}>Fix</Text>
      </Pressable>
    )}
  </View>
);

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  tabsBar: {
    maxHeight: 46,
    marginBottom: 8,
  },
  tabsRow: {
    paddingHorizontal: 14,
    gap: 8,
    alignItems: 'center',
  },
  tabPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: HasiRadii.pill,
    backgroundColor: 'rgba(255,255,255,0.75)',
    borderWidth: 1,
    borderColor: HasiColors.glassBorder,
  },
  tabPillActive: {
    backgroundColor: HasiColors.hotPink,
    borderColor: HasiColors.hotPink,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '800',
    color: HasiColors.deepPurple,
  },
  scrollBody: {
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 28,
    gap: 10,
  },
  sectionHeaderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: HasiRadii.lg,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderWidth: 1,
    borderColor: 'rgba(233,30,140,0.16)',
    shadowColor: '#2D1640',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  sectionHeaderCardActive: {
    borderColor: HasiColors.hotPink,
    backgroundColor: 'rgba(255,255,255,0.96)',
  },
  sectionIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(233,30,140,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: HasiColors.deepPurple,
  },
  sectionSub: {
    fontSize: 12,
    fontWeight: '600',
    color: HasiColors.textMuted,
    marginTop: 2,
  },
  sectionBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: HasiRadii.pill,
    backgroundColor: 'rgba(233,30,140,0.1)',
  },
  sectionBadgeOk: {
    backgroundColor: 'rgba(16,185,129,0.12)',
  },
  sectionBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: HasiColors.hotPink,
  },
  sectionBody: {
    gap: 10,
    marginBottom: 4,
  },
  subCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: HasiRadii.md,
    backgroundColor: 'rgba(255,255,255,0.78)',
    borderWidth: 1,
    borderColor: 'rgba(233,30,140,0.14)',
  },
  subCardHeaderActive: {
    borderColor: HasiColors.hotPink,
    backgroundColor: 'rgba(255,255,255,0.95)',
  },
  subCardTitle: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '800',
    color: HasiColors.deepPurple,
  },
  subCardMeta: {
    fontSize: 11.5,
    fontWeight: '700',
    color: HasiColors.hotPink,
  },
  card: {
    gap: 10,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: HasiColors.deepPurple,
  },
  hintText: {
    fontSize: 12,
    color: HasiColors.textSecondary,
    lineHeight: 17,
  },
  keyInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: HasiRadii.md,
    borderWidth: 1,
    borderColor: HasiColors.glassBorder,
    paddingHorizontal: 12,
  },
  keyInput: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 13.5,
    color: HasiColors.textPrimary,
  },
  eyeBtn: {
    padding: 6,
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: HasiRadii.md,
  },
  statusBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
  },
  btnRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: HasiColors.deepPurple,
    marginTop: 2,
  },
  input: {
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderRadius: HasiRadii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: HasiColors.textPrimary,
    borderWidth: 1,
    borderColor: HasiColors.glassBorder,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: HasiRadii.pill,
    backgroundColor: 'rgba(255,255,255,0.78)',
    borderWidth: 1,
    borderColor: HasiColors.glassBorder,
  },
  chipActive: {
    backgroundColor: HasiColors.hotPink,
    borderColor: HasiColors.hotPink,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
    color: HasiColors.deepPurple,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: HasiRadii.pill,
    backgroundColor: 'rgba(233, 30, 140, 0.12)',
    borderWidth: 1,
    borderColor: HasiColors.hotPinkLight,
  },
  stepBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: HasiColors.hotPink,
  },
  stepValText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12.5,
    fontWeight: '700',
    color: HasiColors.deepPurple,
  },
  statusCheckRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(233, 30, 140, 0.08)',
  },
  statusCheckText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    color: HasiColors.textPrimary,
  },
  fixPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: HasiRadii.pill,
    backgroundColor: HasiColors.hotPink,
  },
  fixPillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(233, 30, 140, 0.08)',
  },
  toggleIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: HasiColors.textPrimary,
  },
  toggleSub: {
    fontSize: 11.5,
    color: HasiColors.textMuted,
  },
  permFeedback: {
    fontSize: 12,
    fontWeight: '700',
    color: HasiColors.deepPurple,
    backgroundColor: 'rgba(255,255,255,0.75)',
    padding: 8,
    borderRadius: HasiRadii.sm,
  },
});
