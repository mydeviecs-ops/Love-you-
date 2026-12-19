import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  PanResponder,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { CheckCircle2, Lock, Mic, ShieldAlert, Square, Timer, Volume2 } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard, PinkButton } from './GlassCard';
import { audioStreamService } from '../services/audioStreamService';
import {
  playNativeEmergencySiren,
  stopNativeEmergencySiren,
} from '../services/nativeHasiBridge';
import {
  verifyVoiceEnrollmentLine,
  VOICE_GUARDIAN_LINES,
} from '../services/voiceGuardianService';
import { HasiColors, HasiRadii } from '../theme/theme';

const RECORD_SECONDS = 5;

export const VoiceGuardianCard: React.FC = () => {
  const { settings, updateAdvancedSettings, isAiReady, openSettings } = useApp();

  const [showEnroll, setShowEnroll] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [approvedSteps, setApprovedSteps] = useState<boolean[]>(
    Array(VOICE_GUARDIAN_LINES.length).fill(false)
  );
  const [stepPercents, setStepPercents] = useState<number[]>(
    Array(VOICE_GUARDIAN_LINES.length).fill(0)
  );
  const [recording, setRecording] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(RECORD_SECONDS);
  const [verifying, setVerifying] = useState(false);
  const [feedback, setFeedback] = useState('');

  const chunksRef = useRef<string[]>([]);
  const stepFeaturesRef = useRef<Array<{ pitchHz: number; avgZcr: number; rmsMean: number }>>([]);
  const stepScoresRef = useRef<number[]>([]);
  const autoStopRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const verifyingLockRef = useRef(false);
  const trackWidthRef = useRef(240);

  const enrolled = settings.advanced.safety.enrolledVoiceProfile;
  const sensitivity = Math.min(
    100,
    Math.max(1, settings.advanced.safety.voiceGuardianSensitivity ?? 75)
  );

  const setSensitivity = (val: number) => {
    const clamped = Math.min(100, Math.max(1, Math.round(val)));
    updateAdvancedSettings((prev) => ({
      ...prev,
      safety: { ...prev.safety, voiceGuardianSensitivity: clamped },
    }));
  };

  const updateFromLocationX = (x: number) => {
    const w = Math.max(1, trackWidthRef.current);
    const ratio = Math.min(1, Math.max(0, x / w));
    setSensitivity(1 + ratio * 99);
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => updateFromLocationX(evt.nativeEvent.locationX),
      onPanResponderMove: (evt) => updateFromLocationX(evt.nativeEvent.locationX),
    })
  ).current;

  const clearTimers = () => {
    if (autoStopRef.current) {
      clearTimeout(autoStopRef.current);
      autoStopRef.current = null;
    }
    if (countdownRef.current) {
      clearInterval(countdownRef.current);
      countdownRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearTimers();
      audioStreamService.stopCapture();
    };
  }, []);

  const stopAndVerify = async (stepIdx: number) => {
    if (verifyingLockRef.current) return;
    verifyingLockRef.current = true;
    clearTimers();
    audioStreamService.stopCapture();
    setRecording(false);
    setVerifying(true);
    setFeedback('Checking voice & words...');

    try {
      const res = await verifyVoiceEnrollmentLine({
        apiKey: settings.personal.geminiApiKey,
        expectedLine: VOICE_GUARDIAN_LINES[stepIdx],
        pcmChunks: chunksRef.current,
      });

      if (!res.approved) {
        setFeedback(`❌ ${res.reason}`);
        return;
      }

      const nextApproved = [...approvedSteps];
      nextApproved[stepIdx] = true;
      setApprovedSteps(nextApproved);

      const nextPercents = [...stepPercents];
      nextPercents[stepIdx] = res.matchPercent;
      setStepPercents(nextPercents);

      stepFeaturesRef.current[stepIdx] = res.features;
      stepScoresRef.current[stepIdx] = res.matchPercent;

      if (stepIdx + 1 < VOICE_GUARDIAN_LINES.length) {
        setCurrentStep(stepIdx + 1);
        setFeedback(
          `✅ Step ${stepIdx + 1} approved (${res.matchPercent}% • "${res.transcript}"). Now speak Step ${stepIdx + 2} within 5s!`
        );
      } else {
        const feats = stepFeaturesRef.current.filter(Boolean);
        const count = feats.length || 1;
        const pitchHz = Math.round(feats.reduce((s, f) => s + f.pitchHz, 0) / count);
        const avgZcr = feats.reduce((s, f) => s + f.avgZcr, 0) / count;
        const rmsMean = feats.reduce((s, f) => s + f.rmsMean, 0) / count;
        const scores = stepScoresRef.current.filter((n) => typeof n === 'number' && n > 0);
        const avgScore = scores.length
          ? Math.round(scores.reduce((s, n) => s + n, 0) / scores.length)
          : 95;
        const accuracyPercent = Math.min(99, Math.max(85, avgScore));

        updateAdvancedSettings((prev) => ({
          ...prev,
          safety: {
            ...prev.safety,
            voiceGuardian: true,
            enrolledVoiceProfile: {
              pitchHz,
              avgZcr,
              rmsMean,
              completedSteps: 6,
              accuracyPercent,
              enrolledAt: new Date().toISOString(),
            },
          },
        }));
        setFeedback(
          `✅ All 6 steps approved! Voice Enrolled: ${accuracyPercent}% Match. Voice Guardian is now protecting your phone.`
        );
      }
    } catch (err) {
      setFeedback(
        `❌ Rejected: ${err instanceof Error ? err.message : 'Verification failed. Please retry.'}`
      );
    } finally {
      setVerifying(false);
      verifyingLockRef.current = false;
    }
  };

  const startStepRecording = async (stepIdx: number) => {
    if (!isAiReady) {
      setFeedback('Please verify your Gemini API Key in Personal Details first.');
      openSettings('Personal');
      return;
    }
    clearTimers();
    verifyingLockRef.current = false;
    setFeedback('');
    chunksRef.current = [];
    setSecondsLeft(RECORD_SECONDS);

    try {
      await audioStreamService.startCapture({
        onPcmChunk: (b64) => {
          chunksRef.current.push(b64);
        },
        onError: (msg) => {
          clearTimers();
          setRecording(false);
          setFeedback(`Mic error: ${msg}`);
        },
      });
      setRecording(true);

      let remaining = RECORD_SECONDS;
      countdownRef.current = setInterval(() => {
        remaining -= 1;
        setSecondsLeft(Math.max(0, remaining));
        if (remaining <= 0 && countdownRef.current) {
          clearInterval(countdownRef.current);
          countdownRef.current = null;
        }
      }, 1000);

      autoStopRef.current = setTimeout(() => {
        stopAndVerify(stepIdx).catch(() => {});
      }, RECORD_SECONDS * 1000);
    } catch (err) {
      clearTimers();
      setRecording(false);
      setFeedback(err instanceof Error ? err.message : 'Unable to start mic.');
    }
  };

  const resetEnrollment = () => {
    clearTimers();
    audioStreamService.stopCapture();
    setRecording(false);
    setVerifying(false);
    verifyingLockRef.current = false;
    setApprovedSteps(Array(VOICE_GUARDIAN_LINES.length).fill(false));
    setStepPercents(Array(VOICE_GUARDIAN_LINES.length).fill(0));
    setCurrentStep(0);
    stepFeaturesRef.current = [];
    stepScoresRef.current = [];
    setFeedback('Enrollment reset. Tap Speak Step 1 and say the line within 5s.');
    updateAdvancedSettings((prev) => ({
      ...prev,
      safety: { ...prev.safety, enrolledVoiceProfile: null },
    }));
  };

  return (
    <GlassCard strong style={styles.card}>
      <View style={styles.rowBetween}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Enable Voice Guardian</Text>
          <Text style={styles.sub}>
            Recognizes your voice. Unknown voices get warned in Bengali/Hindi & trigger alarm + lock on 3rd strike.
          </Text>
        </View>
        <Switch
          value={settings.advanced.safety.voiceGuardian}
          onValueChange={(v) =>
            updateAdvancedSettings((prev) => ({
              ...prev,
              safety: { ...prev.safety, voiceGuardian: v },
            }))
          }
          trackColor={{ false: '#E2D4EC', true: HasiColors.hotPinkLight }}
          thumbColor={settings.advanced.safety.voiceGuardian ? HasiColors.hotPink : '#FFFFFF'}
        />
      </View>

      <View style={styles.statusBox}>
        <Text style={styles.statusText}>
          {enrolled
            ? `✅ Owner Voice Enrolled (6/6 steps • ${enrolled.accuracyPercent ?? 99}% Match • Pitch ${enrolled.pitchHz} Hz)`
            : '⚠️ No voice enrolled yet. Tap "Add Voice" below and speak all 6 lines (5s each).'}
        </Text>
      </View>

      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <PinkButton
          label={showEnroll ? 'Hide Add Voice' : 'Add Voice (6 Steps)'}
          onPress={() => setShowEnroll((v) => !v)}
          icon={<Mic size={15} color="#FFFFFF" />}
        />
        {enrolled && (
          <PinkButton
            label="Reset Voice"
            variant="soft"
            onPress={resetEnrollment}
          />
        )}
      </View>

      {showEnroll && (
        <View style={styles.stepsWrap}>
          {VOICE_GUARDIAN_LINES.map((line, idx) => {
            const done = approvedSteps[idx];
            const isCurrent = idx === currentStep && !done;
            const locked = idx > currentStep && !done;

            return (
              <View
                key={idx}
                style={[
                  styles.stepCard,
                  isCurrent && styles.stepCardActive,
                  done && styles.stepCardDone,
                ]}
              >
                <View style={styles.stepHead}>
                  <Text style={styles.stepNum}>Step {idx + 1}/6</Text>
                  {done ? (
                    <CheckCircle2 size={16} color={HasiColors.success} />
                  ) : locked ? (
                    <Lock size={15} color={HasiColors.textMuted} />
                  ) : null}
                </View>
                <Text style={styles.stepLine}>&quot;{line}&quot;</Text>

                {isCurrent && (
                  <View style={{ marginTop: 8, flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    {verifying ? (
                      <View style={styles.verifyingRow}>
                        <ActivityIndicator size="small" color={HasiColors.hotPink} />
                        <Text style={styles.verifyingText}>Checking voice & words...</Text>
                      </View>
                    ) : recording ? (
                      <>
                        <PinkButton
                          label={`Stop (${secondsLeft}s)`}
                          onPress={() => stopAndVerify(idx)}
                          icon={<Square size={14} color="#FFFFFF" />}
                        />
                        <View style={styles.verifyingRow}>
                          <Timer size={14} color={HasiColors.hotPink} />
                          <Text style={styles.verifyingText}>{secondsLeft}s left — Speak now!</Text>
                        </View>
                      </>
                    ) : (
                      <PinkButton
                        label={`Speak Step ${idx + 1} (5s)`}
                        onPress={() => startStepRecording(idx)}
                        icon={<Mic size={14} color="#FFFFFF" />}
                      />
                    )}
                  </View>
                )}
              </View>
            );
          })}

          {!!feedback && <Text style={styles.feedbackText}>{feedback}</Text>}
        </View>
      )}

      {enrolled && (
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLine}>
            🎙️ Voice Captured (Quiet Environment): {enrolled.accuracyPercent ?? 96}%
          </Text>
        </View>
      )}

      <View style={styles.sliderCard}>
        <View style={styles.rowBetween}>
          <Text style={styles.sliderLabel}>Voice Match Sensitivity</Text>
          <Text style={styles.sliderValue}>{sensitivity}%</Text>
        </View>
        <Text style={styles.sliderHint}>
          Drag 1–100: Keep around 50% in noisy places or soft voice so Hasi still understands & replies to you.
        </Text>
        <View style={styles.sliderRow}>
          <Pressable
            onPress={() => setSensitivity(sensitivity - 5)}
            style={styles.stepAdjustBtn}
          >
            <Text style={styles.stepAdjustText}>-</Text>
          </Pressable>
          <View
            style={styles.sliderTrack}
            onLayout={(e) => {
              trackWidthRef.current = e.nativeEvent.layout.width;
            }}
            {...panResponder.panHandlers}
          >
            <View style={[styles.sliderFill, { width: `${sensitivity}%` }]} />
            <View style={[styles.sliderThumb, { left: `${Math.min(94, Math.max(0, sensitivity - 3))}%` }]} />
          </View>
          <Pressable
            onPress={() => setSensitivity(sensitivity + 5)}
            style={styles.stepAdjustBtn}
          >
            <Text style={styles.stepAdjustText}>+</Text>
          </Pressable>
        </View>
        <View style={styles.rowBetween}>
          <Text style={styles.sliderScale}>1 (Relaxed)</Text>
          <Text style={styles.sliderScale}>50</Text>
          <Text style={styles.sliderScale}>100 (Strict)</Text>
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
        <PinkButton
          label="Test Emergency Siren"
          variant="soft"
          onPress={() => playNativeEmergencySiren(3500)}
          icon={<ShieldAlert size={15} color={HasiColors.deepPurple} />}
        />
        <PinkButton
          label="Stop Siren"
          variant="outline"
          onPress={() => stopNativeEmergencySiren()}
          icon={<Volume2 size={15} color={HasiColors.hotPink} />}
        />
      </View>
    </GlassCard>
  );
};

const styles = StyleSheet.create({
  card: { gap: 10 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontSize: 15, fontWeight: '800', color: HasiColors.deepPurple },
  sub: { fontSize: 12, color: HasiColors.textSecondary, marginTop: 2, lineHeight: 17 },
  statusBox: {
    padding: 10,
    borderRadius: HasiRadii.md,
    backgroundColor: 'rgba(233,30,140,0.08)',
  },
  statusText: { fontSize: 12.5, fontWeight: '700', color: HasiColors.deepPurple },
  stepsWrap: { gap: 8, marginTop: 4 },
  stepCard: {
    padding: 12,
    borderRadius: HasiRadii.md,
    backgroundColor: 'rgba(255,255,255,0.75)',
    borderWidth: 1,
    borderColor: 'rgba(45,22,64,0.1)',
  },
  stepCardActive: {
    borderColor: HasiColors.hotPink,
    backgroundColor: 'rgba(255,255,255,0.96)',
  },
  stepCardDone: {
    borderColor: HasiColors.success,
    backgroundColor: 'rgba(16,185,129,0.08)',
  },
  stepHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stepNum: { fontSize: 12, fontWeight: '800', color: HasiColors.hotPink },
  stepLine: { fontSize: 13.5, fontWeight: '700', color: HasiColors.deepPurple, marginTop: 4 },
  verifyingRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  verifyingText: { fontSize: 12.5, fontWeight: '700', color: HasiColors.hotPink },
  feedbackText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: HasiColors.deepPurple,
    padding: 10,
    borderRadius: HasiRadii.md,
    backgroundColor: 'rgba(255,255,255,0.9)',
  },
  summaryCard: {
    padding: 10,
    borderRadius: HasiRadii.md,
    backgroundColor: 'rgba(16,185,129,0.12)',
    borderWidth: 1,
    borderColor: HasiColors.success,
  },
  summaryLine: {
    fontSize: 13,
    fontWeight: '800',
    color: HasiColors.deepPurple,
  },
  sliderCard: {
    padding: 12,
    borderRadius: HasiRadii.md,
    backgroundColor: 'rgba(255,255,255,0.8)',
    borderWidth: 1,
    borderColor: 'rgba(233,30,140,0.18)',
    gap: 6,
  },
  sliderLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: HasiColors.deepPurple,
  },
  sliderValue: {
    fontSize: 13.5,
    fontWeight: '800',
    color: HasiColors.hotPink,
  },
  sliderHint: {
    fontSize: 11.5,
    color: HasiColors.textSecondary,
    lineHeight: 16,
  },
  sliderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  stepAdjustBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(233,30,140,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepAdjustText: {
    fontSize: 16,
    fontWeight: '800',
    color: HasiColors.hotPink,
  },
  sliderTrack: {
    flex: 1,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#E8D9F2',
    justifyContent: 'center',
    position: 'relative',
  },
  sliderFill: {
    height: 10,
    borderRadius: 5,
    backgroundColor: HasiColors.hotPink,
  },
  sliderThumb: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 3,
    borderColor: HasiColors.hotPink,
    top: -5,
  },
  sliderScale: {
    fontSize: 10.5,
    fontWeight: '700',
    color: HasiColors.textMuted,
  },
});
