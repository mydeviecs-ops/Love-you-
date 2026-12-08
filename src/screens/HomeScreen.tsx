import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  CloudSun,
  Heart,
  KeyRound,
  MessageSquare,
  Mic,
  Music,
  NotebookPen,
  Phone,
  Send,
  Smile,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard, PinkButton } from '../components/GlassCard';
import {
  executePhoneCall,
  executePlayMusic,
  executeSendSms,
} from '../services/phoneControlService';
import { HasiColors, HasiRadii, HasiTypography } from '../theme/theme';
import { MoodType } from '../types/app';

const MOODS: Array<{ mood: MoodType; emoji: string; color: string }> = [
  { mood: 'Happy', emoji: '😊', color: '#EC4899' },
  { mood: 'Calm', emoji: '🌸', color: '#8B5CF6' },
  { mood: 'Focused', emoji: '✨', color: '#6366F1' },
  { mood: 'Sleepy', emoji: '🌙', color: '#A855F7' },
  { mood: 'Excited', emoji: '💖', color: '#F43F5E' },
];

export const HomeScreen: React.FC = () => {
  const {
    settings,
    isAiReady,
    liveState,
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
  } = useApp();

  const [quickInput, setQuickInput] = useState('');
  const [activeSheet, setActiveSheet] = useState<
    null | 'gaane' | 'padhai' | 'journal' | 'phone'
  >(null);
  const [journalTitle, setJournalTitle] = useState('');
  const [journalBody, setJournalBody] = useState('');
  const [studyTopic, setStudyTopic] = useState('');
  const [phoneTarget, setPhoneTarget] = useState('');
  const [smsBody, setSmsBody] = useState('');
  const [phoneFeedback, setPhoneFeedback] = useState('');

  const fontScale =
    settings.advanced.appearance.fontSize === 'Compact'
      ? 0.92
      : settings.advanced.appearance.fontSize === 'Large'
      ? 1.12
      : 1;

  const greetingText = useMemo(() => {
    const hr = new Date().getHours();
    const prefix =
      hr < 12 ? 'Good Morning' : hr < 17 ? 'Good Afternoon' : 'Good Evening';
    const name = settings.personal.name.trim();
    return name ? `${prefix}, ${name}!` : `${prefix}, Bestie!`;
  }, [settings.personal.name]);

  const dateInfo = useMemo(() => {
    const now = new Date();
    return {
      day: now.toLocaleDateString('en-US', { weekday: 'short' }),
      date: now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    };
  }, []);

  const currentMoodMeta = MOODS.find((m) => m.mood === mood) || MOODS[0];

  const cycleMood = () => {
    const idx = MOODS.findIndex((m) => m.mood === mood);
    const next = MOODS[(idx + 1) % MOODS.length];
    setMood(next.mood);
  };

  const handleQuickSend = async () => {
    const text = quickInput.trim();
    if (!text) return;
    setQuickInput('');
    setActiveRoute('Chat');
    await sendChatPrompt(text);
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

  return (
    <View style={styles.root}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Greeting + Live Status Banner */}
        <GlassCard strong style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.greeting, { fontSize: 21 * fontScale }]}>
                {greetingText}
              </Text>
              <Text style={[styles.subGreeting, { fontSize: 13 * fontScale }]}>
                {isAiReady
                  ? 'Gemini 3.8 Live is ready to listen, chat, read docs & control phone actions.'
                  : 'Add your Gemini API key in Settings to activate Gemini 3.8 Live.'}
              </Text>
            </View>
            <Pressable
              onPress={() => setActiveRoute('Orb')}
              style={styles.heroOrbMini}
            >
              <Sparkles size={20} color="#FFFFFF" />
            </Pressable>
          </View>

          <View style={styles.statusRow}>
            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor: isAiReady
                    ? HasiColors.successBg
                    : HasiColors.warningBg,
                },
              ]}
            >
              <View
                style={[
                  styles.statusDot,
                  {
                    backgroundColor: isAiReady
                      ? HasiColors.success
                      : HasiColors.warning,
                  },
                ]}
              />
              <Text
                style={[
                  styles.statusBadgeText,
                  {
                    color: isAiReady ? HasiColors.success : HasiColors.warning,
                  },
                ]}
              >
                {isAiReady
                  ? `Status: ${
                      liveState === 'connected'
                        ? 'Live Voice Connected'
                        : 'Gemini 3.8 Live Active'
                    }`
                  : 'Status: API Key Not Configured'}
              </Text>
            </View>

            {!isAiReady && (
              <Pressable
                onPress={() => openSettings('Personal')}
                style={styles.keyFixBtn}
              >
                <KeyRound size={13} color="#FFFFFF" />
                <Text style={styles.keyFixText}>Set Key</Text>
              </Pressable>
            )}
          </View>
        </GlassCard>

        {/* Gaane / Padhai / Journal Cards */}
        <Text style={styles.sectionTitle}>Daily Spaces</Text>
        <View style={styles.rowThree}>
          <Pressable
            onPress={() => setActiveSheet('gaane')}
            style={({ pressed }) => [
              styles.spaceCardWrap,
              pressed && { opacity: 0.88 },
            ]}
          >
            <GlassCard style={styles.spaceCard}>
              <View style={[styles.spaceIcon, { backgroundColor: '#FFE0F2' }]}>
                <Music size={20} color={HasiColors.hotPink} />
              </View>
              <Text style={styles.spaceTitle}>Gaane</Text>
              <Text style={styles.spaceDesc} numberOfLines={2}>
                {settings.personal.favoriteSong || 'Music & Vibes'}
              </Text>
            </GlassCard>
          </Pressable>

          <Pressable
            onPress={() => setActiveSheet('padhai')}
            style={({ pressed }) => [
              styles.spaceCardWrap,
              pressed && { opacity: 0.88 },
            ]}
          >
            <GlassCard style={styles.spaceCard}>
              <View style={[styles.spaceIcon, { backgroundColor: '#ECE0FF' }]}>
                <BookOpen size={20} color={HasiColors.deepPurple} />
              </View>
              <Text style={styles.spaceTitle}>Padhai</Text>
              <Text style={styles.spaceDesc} numberOfLines={2}>
                Study & Docs Q&A
              </Text>
            </GlassCard>
          </Pressable>

          <Pressable
            onPress={() => setActiveSheet('journal')}
            style={({ pressed }) => [
              styles.spaceCardWrap,
              pressed && { opacity: 0.88 },
            ]}
          >
            <GlassCard style={styles.spaceCard}>
              <View style={[styles.spaceIcon, { backgroundColor: '#FFE5EC' }]}>
                <NotebookPen size={20} color="#E11D48" />
              </View>
              <Text style={styles.spaceTitle}>Journal</Text>
              <Text style={styles.spaceDesc} numberOfLines={2}>
                {journal.length} entries saved
              </Text>
            </GlassCard>
          </Pressable>
        </View>

        {/* Weather / Date / Mood Cards */}
        <Text style={styles.sectionTitle}>Today at a Glance</Text>
        <View style={styles.rowThree}>
          <Pressable onPress={handleWeatherTap} style={styles.spaceCardWrap}>
            <GlassCard style={styles.infoCard}>
              {weatherLoading ? (
                <ActivityIndicator size="small" color="#F59E0B" />
              ) : (
                <CloudSun size={20} color="#F59E0B" />
              )}
              <Text style={styles.infoLabel}>Weather</Text>
              <Text style={styles.infoValue}>
                {weather ? `${weather.tempC}°C` : 'Tap GPS'}
              </Text>
              <Text style={styles.infoHint} numberOfLines={1}>
                {weather ? `${weather.condition} • ${weather.city}` : 'Live Forecast'}
              </Text>
            </GlassCard>
          </Pressable>

          <GlassCard style={styles.infoCard}>
            <Calendar size={20} color={HasiColors.hotPink} />
            <Text style={styles.infoLabel}>Date</Text>
            <Text style={styles.infoValue}>{dateInfo.date}</Text>
            <Text style={styles.infoHint}>{dateInfo.day}</Text>
          </GlassCard>

          <Pressable onPress={cycleMood} style={styles.spaceCardWrap}>
            <GlassCard style={styles.infoCard}>
              <Smile size={20} color={currentMoodMeta.color} />
              <Text style={styles.infoLabel}>Mood</Text>
              <Text style={styles.infoValue}>
                {currentMoodMeta.emoji} {mood}
              </Text>
              <Text style={styles.infoHint}>Tap to change</Text>
            </GlassCard>
          </Pressable>
        </View>

        {/* Phone Control & Safety Actions */}
        <Text style={styles.sectionTitle}>Phone Control & Quick Actions</Text>
        <View style={styles.actionsGrid}>
          <Pressable
            onPress={() => {
              setPhoneFeedback('');
              setActiveSheet('phone');
            }}
            style={styles.actionPill}
          >
            <Phone size={15} color={HasiColors.hotPink} />
            <Text style={styles.actionPillText}>Call / SMS</Text>
          </Pressable>

          <Pressable
            onPress={() =>
              executePlayMusic(
                settings.personal.musicApp,
                settings.personal.favoriteSong,
                settings.permissions
              )
            }
            style={styles.actionPill}
          >
            <Music size={15} color={HasiColors.deepPurple} />
            <Text style={styles.actionPillText}>Play Music</Text>
          </Pressable>

          {settings.advanced.safety.emergencySos && (
            <Pressable
              onPress={async () => {
                const msg = await triggerSosNow();
                setPhoneFeedback(msg);
                setActiveSheet('phone');
              }}
              style={[styles.actionPill, { borderColor: HasiColors.error }]}
            >
              <AlertTriangle size={15} color={HasiColors.error} />
              <Text style={[styles.actionPillText, { color: HasiColors.error }]}>
                SOS
              </Text>
            </Pressable>
          )}
        </View>

        {/* Quick Shortcuts */}
        <GlassCard style={styles.quickActionBanner}>
          <View style={styles.quickBannerLeft}>
            <Heart size={18} color={HasiColors.hotPink} />
            <View style={{ flex: 1 }}>
              <Text style={styles.bannerTitle}>Document Q&A & Live Voice</Text>
              <Text style={styles.bannerSub}>
                {documents.filter((d) => d.selectedForQA).length} document(s) active for Q&A
              </Text>
            </View>
          </View>
          <PinkButton
            label="Open Docs"
            variant="soft"
            onPress={() => setActiveRoute('Documents')}
          />
        </GlassCard>
      </ScrollView>

      {/* Home Chat Input Bar */}
      <View style={styles.inputBarWrap}>
        <GlassCard strong style={styles.inputBar}>
          <TextInput
            value={quickInput}
            onChangeText={setQuickInput}
            placeholder="Ask Hasi or say 'Call Mom', 'Play music'..."
            placeholderTextColor={HasiColors.textMuted}
            style={styles.textInput}
            onSubmitEditing={
              settings.advanced.typing.autoSendOnEnter
                ? handleQuickSend
                : undefined
            }
          />
          <Pressable
            onPress={() => setActiveRoute('Orb')}
            style={styles.micPill}
            accessibilityLabel="Open Live Voice Orb"
          >
            <Mic size={18} color={HasiColors.hotPink} />
          </Pressable>
          <Pressable
            onPress={handleQuickSend}
            style={styles.sendPill}
            accessibilityLabel="Send message"
          >
            <Send size={16} color="#FFFFFF" />
          </Pressable>
        </GlassCard>
      </View>

      {/* Interactive Modal Sheets for Gaane / Padhai / Journal / Phone Control */}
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
                  : '📔 Personal Journal'}
              </Text>
              <Pressable
                onPress={() => setActiveSheet(null)}
                style={styles.modalClose}
              >
                <X size={18} color={HasiColors.deepPurple} />
              </Pressable>
            </View>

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
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    gap: 12,
  },
  heroCard: {
    gap: 12,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  greeting: {
    fontSize: 21,
    fontWeight: '800',
    color: HasiColors.deepPurple,
    fontFamily: HasiTypography.roundedBold,
  },
  subGreeting: {
    marginTop: 4,
    fontSize: 13,
    color: HasiColors.textSecondary,
    fontFamily: HasiTypography.roundedRegular,
    lineHeight: 18,
  },
  heroOrbMini: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: HasiColors.hotPink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: HasiRadii.pill,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: HasiTypography.roundedBold,
  },
  keyFixBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: HasiColors.hotPink,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: HasiRadii.pill,
  },
  keyFixText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: HasiColors.deepPurple,
    marginLeft: 4,
    fontFamily: HasiTypography.roundedBold,
  },
  rowThree: {
    flexDirection: 'row',
    gap: 10,
  },
  spaceCardWrap: {
    flex: 1,
  },
  spaceCard: {
    flex: 1,
    alignItems: 'center',
    padding: 12,
    gap: 6,
  },
  spaceIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spaceTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: HasiColors.deepPurple,
    fontFamily: HasiTypography.roundedBold,
  },
  spaceDesc: {
    fontSize: 11,
    color: HasiColors.textMuted,
    textAlign: 'center',
    fontFamily: HasiTypography.roundedRegular,
  },
  infoCard: {
    flex: 1,
    alignItems: 'center',
    padding: 12,
    gap: 3,
  },
  infoLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: HasiColors.textMuted,
  },
  infoValue: {
    fontSize: 14.5,
    fontWeight: '800',
    color: HasiColors.deepPurple,
    textAlign: 'center',
  },
  infoHint: {
    fontSize: 10.5,
    color: HasiColors.textSecondary,
    textAlign: 'center',
  },
  actionsGrid: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.82)',
    borderWidth: 1,
    borderColor: HasiColors.glassBorder,
    borderRadius: HasiRadii.pill,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  actionPillText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: HasiColors.deepPurple,
  },
  quickActionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  quickBannerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bannerTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: HasiColors.deepPurple,
  },
  bannerSub: {
    fontSize: 11.5,
    color: HasiColors.textMuted,
  },
  inputBarWrap: {
    paddingHorizontal: 14,
    paddingBottom: 6,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: HasiRadii.pill,
    gap: 8,
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    color: HasiColors.textPrimary,
    paddingVertical: 6,
    paddingHorizontal: 6,
    fontFamily: HasiTypography.roundedRegular,
  },
  micPill: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(233, 30, 140, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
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
