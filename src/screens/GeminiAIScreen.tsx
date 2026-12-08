import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  CheckCircle2,
  FileText,
  KeyRound,
  MessageCircle,
  Mic,
  Radio,
  Sparkles,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard, PinkButton } from '../components/GlassCard';
import { GEMINI_LIVE_MODEL } from '../services/geminiLiveService';
import { HasiColors, HasiRadii } from '../theme/theme';

export const GeminiAIScreen: React.FC = () => {
  const {
    isAiReady,
    apiKeyStatusMessage,
    liveState,
    liveDetail,
    settings,
    setActiveRoute,
    openSettings,
    connectLiveSession,
    disconnectLiveSession,
  } = useApp();

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <GlassCard strong style={styles.card}>
        <View style={styles.topRow}>
          <View style={styles.badge}>
            <Sparkles size={22} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Gemini 3.8 Live Hub</Text>
            <Text style={styles.modelId}>{GEMINI_LIVE_MODEL}</Text>
          </View>
        </View>

        <View
          style={[
            styles.statusBox,
            {
              backgroundColor: isAiReady
                ? HasiColors.successBg
                : HasiColors.warningBg,
            },
          ]}
        >
          {isAiReady ? (
            <CheckCircle2 size={18} color={HasiColors.success} />
          ) : (
            <KeyRound size={18} color={HasiColors.warning} />
          )}
          <Text
            style={[
              styles.statusText,
              { color: isAiReady ? HasiColors.success : HasiColors.warning },
            ]}
          >
            {apiKeyStatusMessage}
          </Text>
        </View>

        {!isAiReady ? (
          <PinkButton
            label="Configure Gemini API Key in Settings"
            onPress={() => openSettings('Personal')}
          />
        ) : (
          <View style={styles.actionRow}>
            <PinkButton
              label={liveState === 'connected' ? 'Disconnect Live' : 'Test Live Connect'}
              variant={liveState === 'connected' ? 'outline' : 'primary'}
              onPress={() =>
                liveState === 'connected'
                  ? disconnectLiveSession()
                  : connectLiveSession()
              }
              style={{ flex: 1 }}
            />
          </View>
        )}
      </GlassCard>

      <GlassCard style={styles.card}>
        <Text style={styles.sectionTitle}>Live Protocol Diagnostics</Text>
        <View style={styles.diagRow}>
          <Radio size={15} color={HasiColors.hotPink} />
          <Text style={styles.diagText}>State: {liveState} ({liveDetail})</Text>
        </View>
        <Text style={styles.diagSub}>
          Endpoint: v1beta BidiGenerateContent WebSocket • Audio In: 16 kHz PCM • Audio Out: 24 kHz PCM • Voice: {settings.advanced.behaviour.voiceName}
        </Text>
      </GlassCard>

      <GlassCard style={styles.card}>
        <Text style={styles.sectionTitle}>Launch AI Modes</Text>
        <PinkButton
          label="Open Live Voice Orb"
          onPress={() => setActiveRoute('Orb')}
          icon={<Mic size={16} color="#FFFFFF" />}
        />
        <PinkButton
          label="Open Gemini Live Chat"
          variant="soft"
          onPress={() => setActiveRoute('Chat')}
          icon={<MessageCircle size={16} color={HasiColors.deepPurple} />}
        />
        <PinkButton
          label="Document Reading & Q&A"
          variant="outline"
          onPress={() => setActiveRoute('Documents')}
          icon={<FileText size={16} color={HasiColors.hotPink} />}
        />
      </GlassCard>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 14,
    paddingBottom: 20,
    gap: 12,
  },
  card: {
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  badge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: HasiColors.hotPink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: HasiColors.deepPurple,
  },
  modelId: {
    fontSize: 12,
    color: HasiColors.hotPink,
    fontWeight: '700',
  },
  statusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: HasiRadii.md,
  },
  statusText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  sectionTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: HasiColors.deepPurple,
  },
  diagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  diagText: {
    fontSize: 13,
    fontWeight: '700',
    color: HasiColors.textPrimary,
    flex: 1,
  },
  diagSub: {
    fontSize: 12,
    color: HasiColors.textSecondary,
    lineHeight: 17,
  },
});
