import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
  Bell,
  Bluetooth,
  Camera,
  CheckCircle2,
  Contact,
  Eye,
  EyeOff,
  ExternalLink,
  Fingerprint,
  Hand,
  Image as ImageIcon,
  KeyRound,
  Lock,
  MapPin,
  MessageSquare,
  Mic,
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
import { openSystemAppSettings } from '../services/permissionsService';
import { HasiColors, HasiRadii } from '../theme/theme';
import {
  AdvancedSettings,
  GeminiVoiceName,
  PermissionKey,
  PersonalSettings,
  SettingsTab,
  ThemePreset,
} from '../types/app';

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
  'English',
  'Hinglish',
  'Friendly Bilingual',
];

const VOICES: GeminiVoiceName[] = ['Kore', 'Aoede', 'Puck', 'Charon', 'Zephyr'];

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
    syncOsPermissions,
    requestAndTogglePermission,
    updatePersonalSettings,
    updateAdvancedSettings,
    updateAppLockSettings,
    apiKeyStatus,
    apiKeyStatusMessage,
    saveAndValidateApiKey,
    clearApiKey,
    lockApp,
    triggerSosNow,
  } = useApp();

  const [apiKeyDraft, setApiKeyDraft] = useState(
    settings.personal.geminiApiKey
  );
  const [showKey, setShowKey] = useState(false);
  const [permFeedback, setPermFeedback] = useState('');
  const [sosFeedback, setSosFeedback] = useState('');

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

  return (
    <View style={styles.root}>
      {/* Sub-Tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabsRow}
        style={styles.tabsBar}
      >
        {TABS.map((t) => {
          const active = settingsTab === t.key;
          return (
            <Pressable
              key={t.key}
              onPress={() => setSettingsTab(t.key)}
              style={[styles.tabPill, active && styles.tabPillActive]}
            >
              <Text style={[styles.tabText, active && { color: '#FFFFFF' }]}>
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView
        contentContainerStyle={styles.scrollBody}
        showsVerticalScrollIndicator={false}
      >
        {/* PERSONAL SETTINGS */}
        {settingsTab === 'Personal' && (
          <>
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

              <Text style={styles.fieldLabel}>Music App</Text>
              <TextInput
                value={settings.personal.musicApp}
                onChangeText={(musicApp) => updatePersonalSettings({ musicApp })}
                placeholder="Spotify / YouTube Music / Apple Music"
                placeholderTextColor={HasiColors.textMuted}
                style={styles.input}
              />

              <Text style={styles.fieldLabel}>Favorite Song</Text>
              <TextInput
                value={settings.personal.favoriteSong}
                onChangeText={(favoriteSong) =>
                  updatePersonalSettings({ favoriteSong })
                }
                placeholder="Your favorite track"
                placeholderTextColor={HasiColors.textMuted}
                style={styles.input}
              />
            </GlassCard>
          </>
        )}

        {/* ADVANCED SETTINGS */}
        {settingsTab === 'Advanced' && (
          <>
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

            <GlassCard strong style={styles.card}>
              <Text style={styles.cardTitle}>Behaviour & Typing</Text>
              <Text style={styles.fieldLabel}>Gemini 3.8 Live Voice</Text>
              <View style={styles.chipsRow}>
                {VOICES.map((v) => {
                  const active = settings.advanced.behaviour.voiceName === v;
                  return (
                    <Pressable
                      key={v}
                      onPress={() =>
                        updateAdvancedSettings((prev) => ({
                          ...prev,
                          behaviour: { ...prev.behaviour, voiceName: v },
                        }))
                      }
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text
                        style={[styles.chipText, active && { color: '#FFFFFF' }]}
                      >
                        {v}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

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
          </>
        )}

        {/* APP LOCK & PRIVACY */}
        {settingsTab === 'AppLock' && (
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
        )}

        {/* APP PERMISSIONS */}
        {settingsTab === 'Permissions' && (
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
    paddingBottom: 24,
    gap: 12,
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
