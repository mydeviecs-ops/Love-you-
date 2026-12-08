import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  KeyRound,
  Mic,
  MicOff,
  PhoneOff,
  Radio,
  Volume2,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard, PinkButton } from '../components/GlassCard';
import {
  HasiColors,
  HasiRadii,
  HasiShadows,
  HasiTypography,
} from '../theme/theme';
import { GeminiVoiceName } from '../types/app';
import { GEMINI_LIVE_MODEL_ID } from '../services/geminiLiveService';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';
const VOICES: GeminiVoiceName[] = ['Kore', 'Aoede', 'Puck', 'Charon', 'Zephyr'];

/**
 * Gemini 3.8 Live Real-Time Voice Orb Screen:
 * Bidirectional 16 kHz PCM voice input & 24 kHz PCM natural voice replies.
 */
export const OrbScreen: React.FC = () => {
  const {
    isAiReady,
    openSettings,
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
    settings,
    updateAdvancedSettings,
  } = useApp();

  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const activity = Math.max(inputVolume, outputVolume);
    const targetScale =
      isMicStreaming || isModelSpeaking ? 1.05 + activity * 0.25 : 1;

    Animated.spring(pulseAnim, {
      toValue: targetScale,
      friction: 6,
      tension: 90,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  }, [inputVolume, outputVolume, isMicStreaming, isModelSpeaking, pulseAnim]);

  useEffect(() => {
    if (
      isAiReady &&
      settings.advanced.behaviour.autoListenOnOrb &&
      liveState === 'disconnected'
    ) {
      connectLiveSession().catch(() => {});
    }
  }, [
    isAiReady,
    settings.advanced.behaviour.autoListenOnOrb,
    liveState,
    connectLiveSession,
  ]);

  const handleToggleMic = async () => {
    if (!isAiReady) {
      openSettings('Personal');
      return;
    }
    if (isMicStreaming) {
      stopVoiceListening();
    } else {
      await startVoiceListening();
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      {/* Model Badge */}
      <GlassCard strong style={styles.modelBanner}>
        <Radio
          size={16}
          color={
            liveState === 'connected' ? HasiColors.success : HasiColors.hotPink
          }
        />
        <View style={{ flex: 1 }}>
          <Text style={styles.modelName}>
            Gemini 3.8 Live ({GEMINI_LIVE_MODEL_ID})
          </Text>
          <Text style={styles.modelDetail}>{liveDetail}</Text>
        </View>
      </GlassCard>

      {!isAiReady && (
        <GlassCard strong style={styles.gateCard}>
          <KeyRound size={22} color={HasiColors.warning} />
          <Text style={styles.gateTitle}>API Key Required</Text>
          <Text style={styles.gateDesc}>
            Hasi Live Voice requires a verified Gemini API key saved in Settings → Personal.
          </Text>
          <PinkButton
            label="Enter Gemini API Key"
            onPress={() => openSettings('Personal')}
          />
        </GlassCard>
      )}

      {/* Animated Central Voice Orb */}
      <View style={styles.orbSection}>
        <Animated.View
          style={[
            styles.outerHalo,
            { transform: [{ scale: pulseAnim }] },
          ]}
        >
          <Pressable
            onPress={handleToggleMic}
            style={({ pressed }) => [
              styles.orbPressable,
              pressed && { transform: [{ scale: 0.96 }] },
            ]}
          >
            <LinearGradient
              colors={
                isModelSpeaking
                  ? ['#C084FC', '#E91E8C', '#FF8AC6']
                  : isMicStreaming
                  ? ['#FF2E93', '#D946EF', '#9333EA']
                  : ['#FF85C6', HasiColors.hotPink, HasiColors.purpleMid]
              }
              start={{ x: 0.1, y: 0.1 }}
              end={{ x: 0.9, y: 0.9 }}
              style={[styles.orbCore, HasiShadows.glow]}
            >
              {isModelSpeaking ? (
                <Volume2 size={42} color="#FFFFFF" />
              ) : isMicStreaming ? (
                <Mic size={42} color="#FFFFFF" />
              ) : (
                <MicOff size={38} color="rgba(255,255,255,0.92)" />
              )}
              <Text style={styles.orbStateText}>
                {!isAiReady
                  ? 'Tap to Add Key'
                  : isModelSpeaking
                  ? 'Hasi Speaking...'
                  : isMicStreaming
                  ? 'Listening Live...'
                  : 'Tap to Talk'}
              </Text>
            </LinearGradient>
          </Pressable>
        </Animated.View>

        {/* Session Controls */}
        <View style={styles.controlsRow}>
          <PinkButton
            label={isMicStreaming ? 'Mute Mic' : 'Start Live Voice'}
            onPress={handleToggleMic}
            disabled={!isAiReady}
            icon={
              isMicStreaming ? (
                <MicOff size={16} color="#FFFFFF" />
              ) : (
                <Mic size={16} color="#FFFFFF" />
              )
            }
          />
          {liveState === 'connected' ? (
            <PinkButton
              label="End Session"
              variant="outline"
              onPress={disconnectLiveSession}
              icon={<PhoneOff size={16} color={HasiColors.hotPink} />}
            />
          ) : (
            <PinkButton
              label="Connect"
              variant="soft"
              disabled={!isAiReady}
              onPress={() => {
                connectLiveSession();
              }}
            />
          )}
        </View>
      </View>

      {/* Live Captions */}
      {settings.advanced.typing.showLiveCaptions && (
        <GlassCard strong style={styles.captionsCard}>
          <Text style={styles.captionHeader}>Live Captions</Text>
          <Text style={styles.captionLabel}>You:</Text>
          <Text style={styles.captionBody}>
            {liveInputCaption || 'Speak into your microphone when live...'}
          </Text>
          <Text style={[styles.captionLabel, { marginTop: 8 }]}>Hasi:</Text>
          <Text style={styles.captionBody}>
            {liveOutputCaption ||
              'Natural 24 kHz voice replies & captions appear here.'}
          </Text>
        </GlassCard>
      )}

      {/* Voice Preset Selector */}
      <GlassCard style={styles.voiceCard}>
        <Text style={styles.captionHeader}>Hasi Voice (Gemini 3.8 Live)</Text>
        <View style={styles.voiceChips}>
          {VOICES.map((voice) => {
            const active = settings.advanced.behaviour.voiceName === voice;
            return (
              <Pressable
                key={voice}
                onPress={() =>
                  updateAdvancedSettings((prev) => ({
                    ...prev,
                    behaviour: { ...prev.behaviour, voiceName: voice },
                  }))
                }
                style={[styles.voiceChip, active && styles.voiceChipActive]}
              >
                <Text
                  style={[
                    styles.voiceChipText,
                    active && { color: '#FFFFFF' },
                  ]}
                >
                  {voice}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </GlassCard>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 14,
    paddingBottom: 18,
    gap: 12,
  },
  modelBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  modelName: {
    fontSize: 13.5,
    fontWeight: '800',
    color: HasiColors.deepPurple,
    fontFamily: HasiTypography.roundedBold,
  },
  modelDetail: {
    fontSize: 11.5,
    color: HasiColors.textSecondary,
    marginTop: 2,
  },
  gateCard: {
    alignItems: 'center',
    gap: 8,
  },
  gateTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: HasiColors.deepPurple,
  },
  gateDesc: {
    fontSize: 12.5,
    color: HasiColors.textSecondary,
    textAlign: 'center',
  },
  orbSection: {
    alignItems: 'center',
    paddingVertical: 14,
    gap: 18,
  },
  outerHalo: {
    width: 210,
    height: 210,
    borderRadius: 105,
    backgroundColor: 'rgba(255, 182, 226, 0.45)',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbPressable: {
    width: 174,
    height: 174,
    borderRadius: 87,
  },
  orbCore: {
    flex: 1,
    borderRadius: 87,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  orbStateText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
    fontFamily: HasiTypography.roundedBold,
  },
  controlsRow: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  captionsCard: {
    gap: 4,
  },
  captionHeader: {
    fontSize: 13.5,
    fontWeight: '800',
    color: HasiColors.deepPurple,
    marginBottom: 4,
  },
  captionLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: HasiColors.hotPink,
  },
  captionBody: {
    fontSize: 13,
    color: HasiColors.textPrimary,
    lineHeight: 18,
  },
  voiceCard: {
    gap: 8,
  },
  voiceChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  voiceChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: HasiRadii.pill,
    backgroundColor: 'rgba(255,255,255,0.78)',
    borderWidth: 1,
    borderColor: HasiColors.glassBorder,
  },
  voiceChipActive: {
    backgroundColor: HasiColors.hotPink,
    borderColor: HasiColors.hotPink,
  },
  voiceChipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: HasiColors.deepPurple,
  },
});
