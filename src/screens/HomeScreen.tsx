import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  Camera,
  CloudSun,
  FileText,
  Heart,
  ImagePlus,
  KeyRound,
  MessageSquare,
  Mic,
  MicOff,
  Music,
  NotebookPen,
  Paperclip,
  Phone,
  Send,
  Trash2,
  X,
  Zap,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard, PinkButton } from '../components/GlassCard';
import {
  executePhoneCall,
  executePlayMusic,
  executeSendSms,
} from '../services/phoneControlService';
import { HasiColors, HasiRadii, HasiShadows, HasiTypography } from '../theme/theme';
import { MoodType } from '../types/app';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';
const ENERGY_INTERVAL_MS = 90 * 60 * 1000; // changes every 1.5 hours (1..15)

const MOODS: Array<{ mood: MoodType; emoji: string; color: string }> = [
  { mood: 'Happy', emoji: '😊', color: '#EC4899' },
  { mood: 'Calm', emoji: '🌸', color: '#8B5CF6' },
  { mood: 'Focused', emoji: '✨', color: '#6366F1' },
  { mood: 'Sleepy', emoji: '🌙', color: '#A855F7' },
  { mood: 'Excited', emoji: '💖', color: '#F43F5E' },
];

function computeEnergyLevel(nowMs: number): number {
  return ((Math.floor(nowMs / ENERGY_INTERVAL_MS) + 12) % 15) + 1;
}

export const HomeScreen: React.FC = () => {
  const {
    settings,
    isAiReady,
    liveStatus,
    liveError,
    dismissLiveError,
    isModelSpeaking,
    isMuted,
    toggleMute,
    inputVolume,
    outputVolume,
    liveInputCaption,
    liveOutputCaption,
    handleHeartPress,
    toggleWakeWord,
    mood,
    setMood,
    journal,
    addJournalEntry,
    removeJournalEntry,
    openSettings,
    setActiveRoute,
    sendChatPrompt,
    documents,
    weather,
    weatherLoading,
    refreshWeather,
    triggerSosNow,
    requestAndTogglePermission,
    fontScale,
  } = useApp();

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [quickInput, setQuickInput] = useState('');
  const [wakeFeedback, setWakeFeedback] = useState('');
  const [activeSheet, setActiveSheet] = useState<
    null | 'gaane' | 'padhai' | 'journal' | 'phone' | 'attach'
  >(null);
  const [journalTitle, setJournalTitle] = useState('');
  const [journalBody, setJournalBody] = useState('');
  const [studyTopic, setStudyTopic] = useState('');
  const [phoneTarget, setPhoneTarget] = useState('');
  const [smsBody, setSmsBody] = useState('');
  const [phoneFeedback, setPhoneFeedback] = useState('');

  const heartScale = useRef(new Animated.Value(1)).current;

  // Refresh clock every 60s so greeting (Morning/Afternoon/Evening/Night) & Energy (1..15) stay accurate
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const energyValue = useMemo(() => computeEnergyLevel(nowMs), [nowMs]);

  const isLiveActive =
    liveStatus === 'connecting' ||
    liveStatus === 'listening' ||
    liveStatus === 'thinking' ||
    liveStatus === 'speaking';

  const isServiceActive = isLiveActive || liveStatus === 'standby';

  useEffect(() => {
    const level =
      liveStatus === 'speaking'
        ? outputVolume
        : liveStatus === 'listening'
        ? inputVolume
        : 0;
    const target = isLiveActive ? 1.05 + level * 0.2 : 1;
    Animated.spring(heartScale, {
      toValue: target,
      friction: 6,
      tension: 90,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  }, [liveStatus, inputVolume, outputVolume, isLiveActive, heartScale]);

  const greetingMeta = useMemo(() => {
    const d = new Date(nowMs);
    const hr = d.getHours();
    const prefix =
      hr >= 5 && hr < 12
        ? 'Good morning,'
        : hr >= 12 && hr < 17
        ? 'Good afternoon,'
        : hr >= 17 && hr < 21
        ? 'Good evening,'
        : 'Good night,';
    const name = settings.personal.name.trim() || 'Friend';
    return { prefix, name };
  }, [nowMs, settings.personal.name]);

  const dateInfo = useMemo(() => {
    const d = new Date(nowMs);
    return {
      dayNum: String(d.getDate()),
      sub: `${d.toLocaleDateString('en-US', {
        weekday: 'short',
      })}, ${d.toLocaleDateString('en-US', { month: 'short' })}`,
    };
  }, [nowMs]);

  const currentMoodMeta = MOODS.find((m) => m.mood === mood) || MOODS[0];

  const cycleMood = () => {
    const idx = MOODS.findIndex((m) => m.mood === mood);
    const next = MOODS[(idx + 1) % MOODS.length];
    setMood(next.mood);
  };

  const handleToggleWake = async (next: boolean) => {
    setWakeFeedback('');
    if (next && !settings.advanced.behaviour.picovoiceAccessKey.trim()) {
      setWakeFeedback('Add Picovoice AccessKey in Settings → Advanced first.');
      openSettings('Advanced');
      return;
    }
    const res = await toggleWakeWord(next);
    if (!res.ok) {
      setWakeFeedback(res.message);
    }
  };

  const handleQuickSend = async () => {
    const text = quickInput.trim();
    if (!text) return;
    setQuickInput('');
    setActiveRoute('Chat');
    await sendChatPrompt(text);
  };

  const handlePickPhotoAndAsk = async () => {
    setActiveSheet(null);
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      base64: true,
      quality: 0.75,
    });
    if (!res.canceled && res.assets[0]?.base64) {
      const a = res.assets[0];
      setActiveRoute('Chat');
      await sendChatPrompt(quickInput.trim() || 'Analyze this image for me.', {
        image: {
          base64: a.base64!,
          mimeType: a.mimeType || 'image/jpeg',
          uri: a.uri,
        },
        source: 'vision',
      });
      setQuickInput('');
    }
  };

  const handleCameraScanAndAsk = async () => {
    setActiveSheet(null);
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return;
    const res = await ImagePicker.launchCameraAsync({
      base64: true,
      quality: 0.75,
    });
    if (!res.canceled && res.assets[0]?.base64) {
      const a = res.assets[0];
      setActiveRoute('Chat');
      await sendChatPrompt(
        quickInput.trim() ||
          'Scan this photo or document and explain immediately what it is about.',
        {
          image: {
            base64: a.base64!,
            mimeType: a.mimeType || 'image/jpeg',
            uri: a.uri,
          },
          source: 'vision',
        }
      );
      setQuickInput('');
    }
  };

  const handleSaveJournal = () => {
    if (!journalTitle.trim() && !journalBody.trim()) return;
    addJournalEntry({
      date: new Date().toISOString().slice(0, 10),
      mood,
      title: journalTitle.trim() || 'Daily Reflection',
      body: journalBody.trim() || 'Feeling grateful today.',
    });
    setJournalTitle('');
    setJournalBody('');
  };

  const handleAskPadhai = async () => {
    const q =
      studyTopic.trim() ||
      'Create a 3-question quick study quiz from my uploaded documents or general study tips.';
    setActiveSheet(null);
    setStudyTopic('');
    setActiveRoute('Chat');
    await sendChatPrompt(q, { includeSelectedDocs: documents.length > 0 });
  };

  const handleWeatherTap = async () => {
    if (!settings.permissions.location) {
      await requestAndTogglePermission('location', true);
    }
    await refreshWeather();
  };

  const heartGradient: [string, string] =
    liveStatus === 'error'
      ? ['#8E24AA', '#4A148C']
      : liveStatus === 'standby'
      ? ['#F06292', '#C2185B']
      : isModelSpeaking
      ? ['#C084FC', '#E91E8C']
      : ['#EF5350', '#E91E8C'];

  return (
    <View style={styles.root}>
      {/* Upper Overlay: Greeting + Energy Pill */}
      <View style={styles.topOverlay}>
        <View style={styles.greetingCol}>
          <Text style={[styles.greetingPrefix, { fontSize: 19 * fontScale }]}>
            {greetingMeta.prefix}
          </Text>
          <Text
            style={[styles.greetingName, { fontSize: 28 * fontScale }]}
            numberOfLines={1}
          >
            {greetingMeta.name}
          </Text>
          {!isAiReady && (
            <Pressable
              onPress={() => openSettings('Personal')}
              style={styles.keyPill}
            >
              <KeyRound size={12} color="#FFFFFF" />
              <Text style={styles.keyPillText}>Set API Key</Text>
            </Pressable>
          )}
        </View>

        <Pressable
          onPress={handleHeartPress}
          style={[styles.energyCard, HasiShadows.card]}
          accessibilityLabel="Energy level and toggle voice"
        >
          <Zap size={16} color="#F59E0B" fill="#F59E0B" />
          <View style={styles.energyTextWrap}>
            <Text style={styles.energyNum}>{energyValue}</Text>
            <Text style={styles.energyLabel}>Energy</Text>
          </View>
        </Pressable>
      </View>

      {/* Center transparent area so full-screen Hasi photo stays clearly visible */}
      <View style={styles.centerStage} pointerEvents="box-none" />

      {/* Bottom Interactive Dock */}
      <View style={styles.bottomDock}>
        {/* Dismissible Error Banner */}
        {!!liveError && (
          <View style={styles.liveErrorBox}>
            <Text style={styles.liveErrorText} numberOfLines={2}>
              {liveError}
            </Text>
            <Pressable onPress={dismissLiveError} style={styles.liveErrorBtn}>
              <Text style={styles.liveErrorBtnText}>OK</Text>
            </Pressable>
          </View>
        )}

        {!!wakeFeedback && <Text style={styles.wakeWarn}>{wakeFeedback}</Text>}

        {/* Compact Voice Controls Row (Heart + Mute + Hey Hasi) */}
        <View style={styles.voiceBar}>
          <Animated.View style={{ transform: [{ scale: heartScale }] }}>
            <Pressable
              onPress={handleHeartPress}
              style={[styles.miniHeartWrap, HasiShadows.glow]}
              accessibilityLabel="Tap heart to talk, interrupt, or stop Hasi"
            >
              <LinearGradient
                colors={heartGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.miniHeartBtn}
              >
                <Heart size={16} color="#FFFFFF" fill="#FFFFFF" />
              </LinearGradient>
            </Pressable>
          </Animated.View>

          <Pressable onPress={handleHeartPress} style={{ flex: 1 }}>
            <Text style={styles.voiceBarText} numberOfLines={1}>
              {liveStatus === 'standby'
                ? 'Say "Hey Hasi" or tap ♥'
                : liveStatus === 'connecting'
                ? 'Connecting…'
                : liveStatus === 'listening'
                ? isMuted
                  ? 'Muted'
                  : 'Listening… (tap ♥ stop)'
                : liveStatus === 'thinking'
                ? 'Thinking…'
                : liveStatus === 'speaking'
                ? 'Speaking… (tap ♥ interrupt)'
                : isAiReady
                ? 'Tap ♥ to talk'
                : 'Set Key to talk'}
            </Text>
          </Pressable>

          <Pressable
            disabled={!isServiceActive}
            onPress={toggleMute}
            style={[
              styles.smallControlBtn,
              !isServiceActive && { opacity: 0.45 },
              isMuted && styles.smallControlBtnActive,
            ]}
          >
            {isMuted ? (
              <MicOff size={13} color="#FFFFFF" />
            ) : (
              <Mic size={13} color={HasiColors.deepPurple} />
            )}
          </Pressable>

          <View style={styles.wakeMiniWrap}>
            <Text style={styles.wakeMiniText}>Hey Hasi</Text>
            <Switch
              value={settings.advanced.behaviour.wakeEnabled}
              onValueChange={handleToggleWake}
              trackColor={{ false: '#E2D4EC', true: HasiColors.hotPinkLight }}
              thumbColor={
                settings.advanced.behaviour.wakeEnabled
                  ? HasiColors.hotPink
                  : '#FFFFFF'
              }
            />
          </View>
        </View>

        {/* Row 1: Gaane / Padhai / Journal */}
        <View style={styles.rowThree}>
          <Pressable
            onPress={() => setActiveSheet('gaane')}
            style={({ pressed }) => [
              styles.pillCard,
              HasiShadows.card,
              pressed && { opacity: 0.88 },
            ]}
          >
            <Music size={15} color={HasiColors.deepPurple} />
            <Text style={styles.pillTitle}>Gaane</Text>
          </Pressable>

          <Pressable
            onPress={() => setActiveSheet('padhai')}
            style={({ pressed }) => [
              styles.pillCard,
              HasiShadows.card,
              pressed && { opacity: 0.88 },
            ]}
          >
            <BookOpen size={15} color={HasiColors.deepPurple} />
            <Text style={styles.pillTitle}>Padhai</Text>
          </Pressable>

          <Pressable
            onPress={() => setActiveSheet('journal')}
            style={({ pressed }) => [
              styles.pillCard,
              HasiShadows.card,
              pressed && { opacity: 0.88 },
            ]}
          >
            <NotebookPen size={15} color={HasiColors.deepPurple} />
            <Text style={styles.pillTitle}>Journal</Text>
          </Pressable>
        </View>

        {/* Row 2: Mausam / Aaj / Mood */}
        <View style={styles.rowThree}>
          <Pressable
            onPress={handleWeatherTap}
            style={[styles.glanceCard, HasiShadows.card]}
          >
            <View style={styles.glanceHeader}>
              {weatherLoading ? (
                <ActivityIndicator size="small" color={HasiColors.deepPurple} />
              ) : (
                <CloudSun size={14} color={HasiColors.deepPurple} />
              )}
              <Text style={styles.glanceLabel}>Mausam</Text>
            </View>
            <Text style={styles.glanceValue} numberOfLines={1}>
              {weather ? `${weather.tempC}°C` : '—'}
            </Text>
            <Text style={styles.glanceSub} numberOfLines={1}>
              {weather ? weather.condition : 'Tap GPS'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setActiveSheet('journal')}
            style={[styles.glanceCard, HasiShadows.card]}
          >
            <View style={styles.glanceHeader}>
              <Calendar size={14} color={HasiColors.deepPurple} />
              <Text style={styles.glanceLabel}>Aaj</Text>
            </View>
            <Text style={styles.glanceValue}>{dateInfo.dayNum}</Text>
            <Text style={styles.glanceSub} numberOfLines={1}>
              {dateInfo.sub}
            </Text>
          </Pressable>

          <Pressable
            onPress={cycleMood}
            style={[styles.glanceCard, HasiShadows.card]}
          >
            <View style={styles.glanceHeader}>
              <Heart size={14} color={HasiColors.hotPink} fill={HasiColors.hotPink} />
              <Text style={styles.glanceLabel}>Mood</Text>
            </View>
            <Text style={styles.glanceValue} numberOfLines={1}>
              {currentMoodMeta.emoji} {mood}
            </Text>
            <Text style={styles.glanceSub} numberOfLines={1}>
              Sab badhiya
            </Text>
          </Pressable>
        </View>

        {/* Row 3: Chat Input Bar with Paperclip + Send */}
        <View style={[styles.inputBar, HasiShadows.card]}>
          <Pressable
            onPress={() => setActiveSheet('attach')}
            style={styles.attachBtn}
            accessibilityLabel="Attach photo, document, or phone action"
          >
            <Paperclip size={18} color={HasiColors.textSecondary} />
          </Pressable>

          <TextInput
            value={quickInput}
            onChangeText={setQuickInput}
            placeholder="Hasi se kuch bhi poochho..."
            placeholderTextColor={HasiColors.textMuted}
            style={styles.textInput}
            onSubmitEditing={
              settings.advanced.typing.autoSendOnEnter
                ? handleQuickSend
                : undefined
            }
          />

          <Pressable
            onPress={handleQuickSend}
            style={styles.sendPill}
            accessibilityLabel="Send message"
          >
            <Send size={16} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>

      {/* Interactive Modal Sheets */}
      <Modal
        visible={activeSheet !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setActiveSheet(null)}
      >
        <View style={styles.modalBackdrop}>
          <GlassCard strong style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {activeSheet === 'gaane'
                  ? '🎵 Gaane • Music Launcher'
                  : activeSheet === 'padhai'
                  ? '📚 Padhai • Study Buddy'
                  : activeSheet === 'phone'
                  ? '📱 Phone Control (Calls & SMS)'
                  : activeSheet === 'attach'
                  ? '📎 Send File or Quick Action'
                  : '📔 Personal Journal'}
              </Text>
              <Pressable
                onPress={() => setActiveSheet(null)}
                style={styles.modalClose}
              >
                <X size={18} color={HasiColors.deepPurple} />
              </Pressable>
            </View>

            {activeSheet === 'attach' && (
              <View style={{ gap: 10 }}>
                <PinkButton
                  label="Scan with Camera (Instant Explain)"
                  onPress={handleCameraScanAndAsk}
                  icon={<Camera size={16} color="#FFFFFF" />}
                />
                <PinkButton
                  label="Pick Photo to Ask Hasi"
                  variant="soft"
                  onPress={handlePickPhotoAndAsk}
                  icon={<ImagePlus size={16} color={HasiColors.deepPurple} />}
                />
                <PinkButton
                  label="Upload / Ask Documents (PDF/TXT/DOC)"
                  variant="soft"
                  onPress={() => {
                    setActiveSheet(null);
                    setActiveRoute('Documents');
                  }}
                  icon={<FileText size={16} color={HasiColors.deepPurple} />}
                />
                <PinkButton
                  label="Phone Call / Send SMS"
                  variant="outline"
                  onPress={() => {
                    setPhoneFeedback('');
                    setActiveSheet('phone');
                  }}
                  icon={<Phone size={16} color={HasiColors.hotPink} />}
                />
                {settings.advanced.safety.emergencySos && (
                  <PinkButton
                    label="Trigger Emergency SOS"
                    variant="outline"
                    onPress={async () => {
                      const msg = await triggerSosNow();
                      setPhoneFeedback(msg);
                      setActiveSheet('phone');
                    }}
                    icon={<AlertTriangle size={16} color={HasiColors.error} />}
                  />
                )}
              </View>
            )}

            {activeSheet === 'gaane' && (
              <View style={{ gap: 10 }}>
                <Text style={styles.modalSub}>
                  App: {settings.personal.musicApp || 'Spotify'} • Favorite:{' '}
                  {settings.personal.favoriteSong || 'Not set'}
                </Text>
                <PinkButton
                  label={`Open "${settings.personal.favoriteSong || 'Music'}" in ${settings.personal.musicApp || 'Spotify'}`}
                  onPress={async () => {
                    const res = await executePlayMusic(
                      settings.personal.musicApp,
                      settings.personal.favoriteSong,
                      settings.permissions
                    );
                    if (!res.ok) setPhoneFeedback(res.message);
                  }}
                />
                {[
                  'Lo-Fi Pastel Study Beats',
                  'Bollywood Romantic Acoustic',
                  'Midnight Dreamy Chill',
                ].map((track) => (
                  <Pressable
                    key={track}
                    onPress={() =>
                      executePlayMusic(
                        settings.personal.musicApp,
                        track,
                        settings.permissions
                      )
                    }
                    style={styles.listRow}
                  >
                    <Music size={16} color={HasiColors.hotPink} />
                    <Text style={styles.listRowText}>Play {track}</Text>
                  </Pressable>
                ))}
              </View>
            )}

            {activeSheet === 'padhai' && (
              <View style={{ gap: 10 }}>
                <Text style={styles.modalSub}>
                  Ask Hasi to explain concepts or quiz you from your uploaded documents.
                </Text>
                <TextInput
                  value={studyTopic}
                  onChangeText={setStudyTopic}
                  placeholder="Topic or question (e.g., Summarize chapter 1)"
                  placeholderTextColor={HasiColors.textMuted}
                  style={styles.modalInput}
                />
                <PinkButton label="Ask Hasi Now" onPress={handleAskPadhai} />
                <PinkButton
                  label="Manage Study Documents"
                  variant="soft"
                  onPress={() => {
                    setActiveSheet(null);
                    setActiveRoute('Documents');
                  }}
                />
              </View>
            )}

            {activeSheet === 'phone' && (
              <View style={{ gap: 10 }}>
                <Text style={styles.modalSub}>
                  Enter a phone number or contact name. Uses Phone, Contacts & SMS permissions.
                </Text>
                <TextInput
                  value={phoneTarget}
                  onChangeText={setPhoneTarget}
                  placeholder="Contact name or phone number..."
                  placeholderTextColor={HasiColors.textMuted}
                  style={styles.modalInput}
                />
                <TextInput
                  value={smsBody}
                  onChangeText={setSmsBody}
                  placeholder="SMS message (optional for Call)..."
                  placeholderTextColor={HasiColors.textMuted}
                  style={styles.modalInput}
                />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <PinkButton
                    label="Call"
                    onPress={async () => {
                      const res = await executePhoneCall(
                        phoneTarget,
                        settings.permissions
                      );
                      setPhoneFeedback(res.message);
                    }}
                    icon={<Phone size={15} color="#FFFFFF" />}
                    style={{ flex: 1 }}
                  />
                  <PinkButton
                    label="Send SMS"
                    variant="soft"
                    onPress={async () => {
                      const res = await executeSendSms(
                        phoneTarget,
                        smsBody,
                        settings.permissions
                      );
                      setPhoneFeedback(res.message);
                    }}
                    icon={<MessageSquare size={15} color={HasiColors.deepPurple} />}
                    style={{ flex: 1 }}
                  />
                </View>
                {!!phoneFeedback && (
                  <Text style={styles.modalSub}>{phoneFeedback}</Text>
                )}
              </View>
            )}

            {activeSheet === 'journal' && (
              <View style={{ gap: 10, maxHeight: 360 }}>
                <TextInput
                  value={journalTitle}
                  onChangeText={setJournalTitle}
                  placeholder="Entry title..."
                  placeholderTextColor={HasiColors.textMuted}
                  style={styles.modalInput}
                />
                <TextInput
                  value={journalBody}
                  onChangeText={setJournalBody}
                  placeholder="Write your thoughts..."
                  placeholderTextColor={HasiColors.textMuted}
                  multiline
                  style={[
                    styles.modalInput,
                    { minHeight: 72, textAlignVertical: 'top' },
                  ]}
                />
                <PinkButton
                  label="Save Journal Entry"
                  onPress={handleSaveJournal}
                />
                <ScrollView style={{ maxHeight: 150 }}>
                  {journal.map((entry) => (
                    <View key={entry.id} style={styles.journalRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.journalTitle}>
                          {entry.title} • {entry.date} ({entry.mood})
                        </Text>
                        <Text style={styles.journalBody}>{entry.body}</Text>
                      </View>
                      <Pressable onPress={() => removeJournalEntry(entry.id)}>
                        <Trash2 size={15} color={HasiColors.error} />
                      </Pressable>
                    </View>
                  ))}
                </ScrollView>
              </View>
            )}
          </GlassCard>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 6,
  },
  topOverlay: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingTop: 2,
    gap: 10,
  },
  greetingCol: {
    flex: 1,
  },
  greetingPrefix: {
    fontWeight: '700',
    color: '#2D1640',
    fontFamily: HasiTypography.roundedBold,
    textShadowColor: 'rgba(255,255,255,0.85)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  greetingName: {
    fontWeight: '900',
    color: '#1B254B',
    fontFamily: HasiTypography.roundedBold,
    textShadowColor: 'rgba(255,255,255,0.9)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  keyPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 6,
    backgroundColor: HasiColors.hotPink,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: HasiRadii.pill,
  },
  keyPillText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
  energyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.86)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  energyTextWrap: {
    alignItems: 'center',
  },
  energyNum: {
    fontSize: 15,
    fontWeight: '900',
    color: '#1B254B',
  },
  energyLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: HasiColors.textSecondary,
  },
  centerStage: {
    flex: 1,
  },
  bottomDock: {
    gap: 8,
  },
  voiceBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.84)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: HasiRadii.pill,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  miniHeartWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  miniHeartBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceBarText: {
    fontSize: 12,
    fontWeight: '800',
    color: HasiColors.deepPurple,
  },
  smallControlBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(233, 30, 140, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallControlBtnActive: {
    backgroundColor: HasiColors.hotPink,
  },
  wakeMiniWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  wakeMiniText: {
    fontSize: 11,
    fontWeight: '700',
    color: HasiColors.deepPurple,
  },
  wakeWarn: {
    fontSize: 11.5,
    fontWeight: '700',
    color: HasiColors.warning,
    backgroundColor: 'rgba(255,255,255,0.88)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: HasiRadii.sm,
  },
  liveErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 235, 238, 0.95)',
    borderRadius: HasiRadii.md,
    padding: 8,
  },
  liveErrorText: {
    flex: 1,
    fontSize: 11.5,
    color: HasiColors.error,
    fontWeight: '700',
  },
  liveErrorBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: HasiRadii.pill,
    backgroundColor: HasiColors.error,
  },
  liveErrorBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  liveCaptionBox: {
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderRadius: HasiRadii.md,
    padding: 8,
    gap: 2,
  },
  captionUser: {
    fontSize: 12,
    color: HasiColors.textPrimary,
  },
  captionHasi: {
    fontSize: 12,
    fontWeight: '700',
    color: HasiColors.deepPurple,
  },
  rowThree: {
    flexDirection: 'row',
    gap: 8,
  },
  pillCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: HasiRadii.pill,
    paddingVertical: 11,
    paddingHorizontal: 8,
  },
  pillTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#1B254B',
    fontFamily: HasiTypography.roundedBold,
  },
  glanceCard: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.86)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: 20,
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 3,
  },
  glanceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  glanceLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: HasiColors.textSecondary,
  },
  glanceValue: {
    fontSize: 17,
    fontWeight: '900',
    color: '#1B254B',
    fontFamily: HasiTypography.roundedBold,
  },
  glanceSub: {
    fontSize: 11,
    color: HasiColors.textMuted,
    fontWeight: '600',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: HasiRadii.pill,
    paddingVertical: 5,
    paddingHorizontal: 8,
    gap: 6,
  },
  attachBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    color: HasiColors.textPrimary,
    paddingVertical: 6,
    fontFamily: HasiTypography.roundedRegular,
  },
  sendPill: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: HasiColors.hotPink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(45, 22, 64, 0.35)',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    gap: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: HasiColors.deepPurple,
  },
  modalClose: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.8)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSub: {
    fontSize: 12.5,
    color: HasiColors.textSecondary,
  },
  modalInput: {
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderRadius: HasiRadii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: HasiColors.textPrimary,
    borderWidth: 1,
    borderColor: HasiColors.glassBorder,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: HasiRadii.md,
    backgroundColor: 'rgba(255,255,255,0.75)',
  },
  listRowText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: HasiColors.deepPurple,
  },
  journalRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(233,30,140,0.12)',
  },
  journalTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: HasiColors.deepPurple,
  },
  journalBody: {
    fontSize: 12,
    color: HasiColors.textSecondary,
    marginTop: 2,
  },
});
