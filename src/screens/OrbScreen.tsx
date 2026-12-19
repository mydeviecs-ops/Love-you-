import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Heart,
  KeyRound,
  Mic,
  MicOff,
  PhoneOff,
  Radio,
  ShieldCheck,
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
import {
  ALL_GEMINI_VOICES,
  GEMINI_LIVE_MODEL_ID,
} from '../services/geminiLiveService';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

/**
 * Gemini 3.8 Live Real-Time Voice Orb Screen:
 * Bidirectional 16 kHz PCM voice input & 24 kHz PCM natural voice replies.
 * Tap Orb/Heart to talk, tap while speaking to interrupt, tap again to stop.
 */
export const OrbScreen: React.FC = () => {
  const {
    isAiReady,
    openSettings,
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
    disconnectLiveSession,
    startVoiceListening,
    handleHeartPress,
    toggleWakeWord,
    settings,
    updateAdvancedSettings,
  } = useApp();

  const pulseAnim = useRef(new Animated.Value(1)).current;
  const didAutoListenRef = useRef(false);
  const [wakeMsg, setWakeMsg] = useState('');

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
    if (didAutoListenRef.current) return;
    if (
      isAiReady &&
      settings.advanced.behaviour.autoListenOnOrb &&
      liveStatus === 'idle' &&
      liveState === 'disconnected'
    ) {
      didAutoListenRef.current = true;
      startVoiceListening({ fromWake: false }).catch(() => {});
    }
  }, [
    isAiReady,
    settings.advanced.behaviour.autoListenOnOrb,
    liveStatus,
    liveState,
    startVoiceListening,
  ]);

  const isServiceActive =
    liveStatus === 'standby' ||
    liveStatus === 'connecting' ||
    liveStatus === 'listening' ||
    liveStatus === 'thinking' ||
    liveStatus === 'speaking';

  const handleToggleWake = async (next: boolean) => {
    setWakeMsg('');
    if (next && !settings.advanced.behaviour.picovoiceAccessKey.trim()) {
      setWakeMsg('Add Picovoice AccessKey in Settings → Advanced first.');
      openSettings('Advanced');
      return;
    }
    const res = await toggleWakeWord(next);
    if (!res.ok) setWakeMsg(res.message);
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
            liveStatus === 'error'
              ? HasiColors.error
              : liveState === 'connected'
              ? HasiColors.success
              : HasiColors.hotPink
          }
        />
        <View style={{ flex: 1 }}>
          <Text style={styles.modelName}>
            Gemini 3.8 Live ({GEMINI_LIVE_MODEL_ID})
          </Text>
          <Text style={styles.modelDetail}>{liveDetail}</Text>
        </View>
        <View style={styles.echoPill}>
          <ShieldCheck size={12} color={HasiColors.deepPurple} />
          <Text style={styles.echoPillText}>
            Echo Guard {settings.advanced.behaviour.echoGuard ? 'ON' : 'OFF'}
          </Text>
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

      {!!liveError && (
        <GlassCard strong style={styles.errorCard}>
          <Text style={styles.errorText}>{liveError}</Text>
          <PinkButton label="OK" variant="soft" onPress={dismissLiveError} />
        </GlassCard>
      )}

      {/* Animated Central Voice Orb / Heart */}
      <View style={styles.orbSection}>
        <Animated.View
          style={[
            styles.outerHalo,
            { transform: [{ scale: pulseAnim }] },
          ]}
        >
          <Pressable
            onPress={handleHeartPress}
            style={({ pressed }) => [
              styles.orbPressable,
              pressed && { transform: [{ scale: 0.96 }] },
            ]}
          >
            <LinearGradient
              colors={
                liveStatus === 'error'
                  ? ['#8E24AA', '#4A148C', '#311B92']
                  : isModelSpeaking
                  ? ['#C084FC', '#E91E8C', '#FF8AC6']
                  : isMicStreaming
                  ? ['#FF2E93', '#D946EF', '#9333EA']
                  : liveStatus === 'standby'
                  ? ['#F06292', '#C2185B', '#880E4F']
                  : ['#FF85C6', HasiColors.hotPink, HasiColors.purpleMid]
              }
              start={{ x: 0.1, y: 0.1 }}
              end={{ x: 0.9, y: 0.9 }}
              style={[styles.orbCore, HasiShadows.glow]}
            >
              {isModelSpeaking ? (
                <Volume2 size={42} color="#FFFFFF" />
              ) : isMicStreaming ? (
                isMuted ? (
                  <MicOff size={42} color="#FFFFFF" />
                ) : (
                  <Mic size={42} color="#FFFFFF" />
                )
              ) : (
                <Heart size={42} color="#FFFFFF" fill="#FFFFFF" />
              )}
              <Text style={styles.orbStateText}>
                {!isAiReady
                  ? 'Tap to Add Key'
                  : liveStatus === 'connecting'
                  ? 'Connecting…'
                  : isModelSpeaking
                  ? 'Tap to Interrupt'
                  : isMicStreaming
                  ? isMuted
                    ? 'Mic Muted'
                    : 'Listening… (Tap Stop)'
                  : liveStatus === 'standby'
                  ? 'Say "Hey Hasi" / ♥'
                  : 'Tap ♥ to Talk'}
              </Text>
            </LinearGradient>
          </Pressable>
        </Animated.View>

        {/* Session Controls */}
        <View style={styles.controlsRow}>
          <PinkButton
            label={isMicStreaming ? 'Stop Voice' : 'Start Live Voice'}
            onPress={handleHeartPress}
            disabled={!isAiReady}
            icon={
              isMicStreaming ? (
                <PhoneOff size={16} color="#FFFFFF" />
              ) : (
                <Mic size={16} color="#FFFFFF" />
              )
            }
          />
          <PinkButton
            label={isMuted ? 'Unmute Mic' : 'Mute Mic'}
            variant={isMuted ? 'primary' : 'soft'}
            disabled={!isServiceActive}
            onPress={toggleMute}
            icon={
              isMuted ? (
                <MicOff size={16} color="#FFFFFF" />
              ) : (
                <Mic size={16} color={HasiColors.deepPurple} />
              )
            }
          />
          {liveState === 'connected' && (
            <PinkButton
              label="End Session"
              variant="outline"
              onPress={disconnectLiveSession}
              icon={<PhoneOff size={16} color={HasiColors.hotPink} />}
            />
          )}
        </View>

        {/* Hey Hasi Wake Word Row */}
        <GlassCard style={styles.wakeRowCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.wakeTitle}>&quot;Hey Hasi&quot; Wake Word</Text>
            <Text style={styles.wakeSub}>
              {wakeMsg ||
                'Listen in standby for "Hey Hasi" (requires Picovoice key + hey_hasi.ppn)'}
            </Text>
          </View>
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
        </GlassCard>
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

      {/* Voice Preset Selector (all 8 Gemini 3.8 Live voices from zip) */}
      <GlassCard style={styles.voiceCard}>
        <Text style={styles.captionHeader}>Hasi Voice (Gemini 3.8 Live)</Text>
        <Text style={styles.voiceNote}>
          New voice takes effect from the next session.
        </Text>
        <View style={styles.voiceChips}>
          {ALL_GEMINI_VOICES.map((voice) => {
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
  echoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: HasiRadii.pill,
    backgroundColor: 'rgba(255,255,255,0.85)',
  },
  echoPillText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: HasiColors.deepPurple,
  },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: HasiColors.errorBg,
  },
  errorText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: HasiColors.error,
  },
  wakeRowCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  wakeTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: HasiColors.deepPurple,
  },
  wakeSub: {
    fontSize: 11.5,
    color: HasiColors.textSecondary,
    marginTop: 2,
  },
  voiceNote: {
    fontSize: 11.5,
    color: HasiColors.textSecondary,
    marginBottom: 4,
  },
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
