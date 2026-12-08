import React, { useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { Delete, Fingerprint, Lock, Mic, ScanFace } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { ThemeBackground } from './ThemeBackground';
import { GlassCard, PinkButton } from './GlassCard';
import { HasiColors, HasiRadii, HasiTypography } from '../theme/theme';

/**
 * Full-screen App Lock & Privacy overlay supporting PIN, Fingerprint, Face/Chehre Biometric, and Voice Passphrase.
 */
export const AppLockOverlay: React.FC = () => {
  const { settings, unlockApp } = useApp();
  const [pinEntry, setPinEntry] = useState('');
  const [voiceEntry, setVoiceEntry] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleDigit = (digit: string) => {
    setErrorMsg('');
    if (pinEntry.length >= 4) return;
    const next = pinEntry + digit;
    setPinEntry(next);
    if (next.length === 4) {
      if (next === settings.appLock.pinCode) {
        setPinEntry('');
        unlockApp();
      } else {
        setErrorMsg('Incorrect PIN. Check App Lock settings (default 1234).');
        setTimeout(() => setPinEntry(''), 350);
      }
    }
  };

  const handleBiometric = async (mode: 'fingerprint' | 'face') => {
    setErrorMsg('');
    if (Platform.OS === 'web') {
      unlockApp();
      return;
    }
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      if (!hasHardware || !enrolled) {
        setErrorMsg(
          mode === 'face'
            ? 'Face / Biometric unlock is not enrolled in Android Settings. Use PIN.'
            : 'Fingerprint is not enrolled on this device. Use PIN.'
        );
        return;
      }
      const res = await LocalAuthentication.authenticateAsync({
        promptMessage:
          mode === 'face'
            ? 'Face / Chehre Unlock — Hasi Assistant'
            : 'Fingerprint Unlock — Hasi Assistant',
        fallbackLabel: 'Use PIN',
      });
      if (res.success) {
        unlockApp();
      } else {
        setErrorMsg('Biometric verification cancelled or did not match.');
      }
    } catch {
      setErrorMsg('Biometric authentication unavailable.');
    }
  };

  const handleVoiceCheck = () => {
    setErrorMsg('');
    const target = settings.appLock.voicePassphrase.trim().toLowerCase();
    if (voiceEntry.trim().toLowerCase() === target) {
      setVoiceEntry('');
      unlockApp();
    } else {
      setErrorMsg(
        `Passphrase mismatch. Expected "${settings.appLock.voicePassphrase}".`
      );
    }
  };

  return (
    <View style={StyleSheet.absoluteFill}>
      <ThemeBackground mode="app" themePreset={settings.advanced.theme}>
        <View style={styles.container}>
          <GlassCard strong style={styles.card}>
            <View style={styles.lockBadge}>
              <Lock size={26} color="#FFFFFF" />
            </View>
            <Text style={styles.title}>App Locked</Text>
            <Text style={styles.subtitle}>
              Enter your PIN or use enabled Biometric / Face / Voice unlock
            </Text>

            {settings.appLock.pinEnabled && (
              <>
                <View style={styles.dotsRow}>
                  {[0, 1, 2, 3].map((idx) => (
                    <View
                      key={idx}
                      style={[
                        styles.dot,
                        idx < pinEntry.length && styles.dotFilled,
                      ]}
                    />
                  ))}
                </View>

                <View style={styles.keypad}>
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'].map(
                    (key, idx) => {
                      if (key === '') {
                        return <View key={idx} style={styles.keyEmpty} />;
                      }
                      if (key === 'del') {
                        return (
                          <Pressable
                            key={idx}
                            onPress={() =>
                              setPinEntry((p) => p.slice(0, Math.max(0, p.length - 1)))
                            }
                            style={styles.keyBtn}
                          >
                            <Delete size={19} color={HasiColors.deepPurple} />
                          </Pressable>
                        );
                      }
                      return (
                        <Pressable
                          key={idx}
                          onPress={() => handleDigit(key)}
                          style={({ pressed }) => [
                            styles.keyBtn,
                            pressed && { backgroundColor: 'rgba(233,30,140,0.16)' },
                          ]}
                        >
                          <Text style={styles.keyText}>{key}</Text>
                        </Pressable>
                      );
                    }
                  )}
                </View>
              </>
            )}

            {settings.appLock.voiceLockEnabled && (
              <View style={styles.voiceBox}>
                <View style={styles.voiceRow}>
                  <Mic size={16} color={HasiColors.hotPink} />
                  <Text style={styles.voiceLabel}>Voice Lock Passphrase</Text>
                </View>
                <View style={styles.voiceInputRow}>
                  <TextInput
                    value={voiceEntry}
                    onChangeText={setVoiceEntry}
                    placeholder={`Enter "${settings.appLock.voicePassphrase}"`}
                    placeholderTextColor={HasiColors.textMuted}
                    style={styles.voiceInput}
                  />
                  <PinkButton label="Verify" onPress={handleVoiceCheck} />
                </View>
              </View>
            )}

            {(settings.appLock.fingerprintEnabled ||
              settings.advanced.safety.faceChehre) && (
              <View style={styles.bioRow}>
                {settings.appLock.fingerprintEnabled && (
                  <PinkButton
                    label="Fingerprint"
                    variant="outline"
                    onPress={() => handleBiometric('fingerprint')}
                    icon={<Fingerprint size={17} color={HasiColors.hotPink} />}
                    style={{ flex: 1 }}
                  />
                )}
                {settings.advanced.safety.faceChehre && (
                  <PinkButton
                    label="Face / Chehre"
                    variant="outline"
                    onPress={() => handleBiometric('face')}
                    icon={<ScanFace size={17} color={HasiColors.hotPink} />}
                    style={{ flex: 1 }}
                  />
                )}
              </View>
            )}

            {!!errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}
          </GlassCard>
        </View>
      </ThemeBackground>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
  },
  lockBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: HasiColors.hotPink,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: HasiColors.deepPurple,
    fontFamily: HasiTypography.roundedBold,
  },
  subtitle: {
    fontSize: 12.5,
    color: HasiColors.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 16,
    fontFamily: HasiTypography.roundedRegular,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 18,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: HasiColors.hotPink,
    backgroundColor: 'transparent',
  },
  dotFilled: {
    backgroundColor: HasiColors.hotPink,
  },
  keypad: {
    width: 240,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  keyEmpty: {
    width: 68,
    height: 48,
  },
  keyBtn: {
    width: 68,
    height: 48,
    borderRadius: HasiRadii.md,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderColor: HasiColors.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyText: {
    fontSize: 19,
    fontWeight: '700',
    color: HasiColors.deepPurple,
    fontFamily: HasiTypography.roundedBold,
  },
  voiceBox: {
    width: '100%',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(233,30,140,0.15)',
  },
  voiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  voiceLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: HasiColors.deepPurple,
  },
  voiceInputRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  voiceInput: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderRadius: HasiRadii.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontSize: 13,
    color: HasiColors.textPrimary,
    borderWidth: 1,
    borderColor: HasiColors.glassBorder,
  },
  bioRow: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
    marginTop: 12,
  },
  errorText: {
    marginTop: 10,
    fontSize: 12,
    color: HasiColors.error,
    textAlign: 'center',
    fontWeight: '700',
  },
});
