import React, { useEffect, useRef, useState } from 'react';
import {
  AppState,
  Modal,
  PermissionsAndroid,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ShieldCheck } from 'lucide-react-native';
import { GlassCard, PinkButton } from './GlassCard';
import { useApp } from '../context/AppContext';
import {
  isNativeAccessibilityEnabled,
  isNativeNotificationListenerEnabled,
  openNativeAccessibilitySettings,
  openNativeNotificationListenerSettings,
} from '../services/nativeHasiBridge';
import { HasiColors, HasiRadii } from '../theme/theme';

const ONBOARDING_DONE_KEY = 'hasi_startup_perms_done_v2';

type ModalStep = 'hidden' | 'running_runtime' | 'notification_listener' | 'accessibility';

export const StartupPermissionsModal: React.FC = () => {
  const { hydrated, syncOsPermissions } = useApp();
  const [step, setStep] = useState<ModalStep>('hidden');
  const [statusText, setStatusText] = useState('');
  const startedRef = useRef(false);

  const checkSpecialServices = async () => {
    const nlEnabled = await isNativeNotificationListenerEnabled();
    if (!nlEnabled) {
      setStep('notification_listener');
      return;
    }
    const accEnabled = await isNativeAccessibilityEnabled();
    if (!accEnabled) {
      setStep('accessibility');
      return;
    }
    await AsyncStorage.setItem(ONBOARDING_DONE_KEY, '1').catch(() => {});
    setStep('hidden');
  };

  useEffect(() => {
    if (!hydrated || Platform.OS !== 'android' || startedRef.current) return;
    startedRef.current = true;

    (async () => {
      const doneFlag = await AsyncStorage.getItem(ONBOARDING_DONE_KEY).catch(() => null);
      if (doneFlag === '1') {
        return;
      }

      const runtimeQueue: Array<{ perm: string; label: string }> = [
        { perm: PermissionsAndroid.PERMISSIONS.RECORD_AUDIO, label: 'Microphone (Voice)' },
        { perm: PermissionsAndroid.PERMISSIONS.CAMERA, label: 'Camera (Scan & Vision)' },
        { perm: PermissionsAndroid.PERMISSIONS.READ_CONTACTS, label: 'Contacts (Call & SMS)' },
        { perm: PermissionsAndroid.PERMISSIONS.CALL_PHONE, label: 'Phone Calls' },
        { perm: PermissionsAndroid.PERMISSIONS.READ_SMS, label: 'Read SMS' },
        { perm: PermissionsAndroid.PERMISSIONS.SEND_SMS, label: 'Send SMS' },
        { perm: PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION, label: 'Location (Weather & SOS)' },
      ];

      if (Number(Platform.Version) >= 33) {
        runtimeQueue.push(
          { perm: 'android.permission.READ_MEDIA_IMAGES', label: 'Gallery Photos' },
          { perm: 'android.permission.READ_MEDIA_VIDEO', label: 'Gallery Videos' },
          { perm: 'android.permission.POST_NOTIFICATIONS', label: 'Notifications' }
        );
      } else {
        runtimeQueue.push({
          perm: PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE,
          label: 'Gallery & Storage',
        });
      }

      // Check if any runtime permission is missing
      const missing: Array<{ perm: string; label: string }> = [];
      for (const item of runtimeQueue) {
        try {
          const has = await PermissionsAndroid.check(
            item.perm as Parameters<typeof PermissionsAndroid.check>[0]
          );
          if (!has) missing.push(item);
        } catch {
          // ignore unsupported permission on older OS
        }
      }

      if (missing.length > 0) {
        setStep('running_runtime');
        for (let i = 0; i < missing.length; i++) {
          const item = missing[i];
          setStatusText(`Requesting (${i + 1}/${missing.length}): ${item.label}`);
          try {
            await PermissionsAndroid.request(
              item.perm as Parameters<typeof PermissionsAndroid.request>[0]
            );
          } catch {
            // continue to next permission
          }
        }
        await syncOsPermissions();
      }

      await AsyncStorage.setItem(ONBOARDING_DONE_KEY, '1').catch(() => {});
      setStep('hidden');
    })();
  }, [hydrated, syncOsPermissions]);

  useEffect(() => {
    if (step !== 'notification_listener' && step !== 'accessibility') return;
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        checkSpecialServices().catch(() => {});
      }
    });
    return () => sub.remove();
  }, [step]);

  if (step === 'hidden') return null;

  return (
    <Modal visible transparent animationType="fade">
      <View style={styles.backdrop}>
        <GlassCard strong style={styles.card}>
          <View style={styles.iconRow}>
            <ShieldCheck size={24} color={HasiColors.hotPink} />
            <Text style={styles.title}>
              {step === 'running_runtime'
                ? 'Setting Up Hasi Permissions'
                : step === 'notification_listener'
                ? 'SMS & WhatsApp Announcer'
                : 'Last Step: Full Phone Control'}
            </Text>
          </View>

          {step === 'running_runtime' && (
            <Text style={styles.body}>
              {statusText || 'Granting permissions one by one...'}
            </Text>
          )}

          {step === 'notification_listener' && (
            <>
              <Text style={styles.body}>
                Allow Notification Access for &quot;Hasi Message Announcer&quot; so Hasi can read incoming SMS & WhatsApp messages aloud with contact names.
              </Text>
              <View style={styles.btnRow}>
                <PinkButton
                  label="Allow Message Access"
                  onPress={() => openNativeNotificationListenerSettings()}
                />
                <PinkButton
                  label="Next (Skip)"
                  variant="soft"
                  onPress={async () => {
                    const acc = await isNativeAccessibilityEnabled();
                    setStep(acc ? 'hidden' : 'accessibility');
                  }}
                />
              </View>
            </>
          )}

          {step === 'accessibility' && (
            <>
              <Text style={styles.body}>
                Final Step! Enable &quot;Hasi AI Full Control&quot; in Accessibility Settings so Hasi can control YouTube, scroll, click buttons, lock screen & automate your phone by voice.
              </Text>
              <View style={styles.btnRow}>
                <PinkButton
                  label="Enable Accessibility"
                  onPress={() => openNativeAccessibilitySettings()}
                />
                <PinkButton
                  label="Later"
                  variant="soft"
                  onPress={async () => {
                    await AsyncStorage.setItem(ONBOARDING_DONE_KEY, '1').catch(() => {});
                    setStep('hidden');
                  }}
                />
              </View>
            </>
          )}
        </GlassCard>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(28, 12, 42, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    gap: 12,
    borderRadius: HasiRadii.lg,
  },
  iconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: HasiColors.deepPurple,
    flex: 1,
  },
  body: {
    fontSize: 13.5,
    lineHeight: 20,
    color: HasiColors.textSecondary,
    fontWeight: '600',
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
    marginTop: 4,
  },
});
