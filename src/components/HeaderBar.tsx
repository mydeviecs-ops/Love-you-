import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Bell, Lock, Menu, Settings, Sparkles, X } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard, PinkButton } from './GlassCard';
import { triggerHapticTap } from '../services/phoneControlService';
import { HasiColors, HasiRadii, HasiShadows, HasiTypography } from '../theme/theme';

interface HeaderBarProps {
  title: string;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({ title }) => {
  const {
    activeRoute,
    setDrawerOpen,
    isAiReady,
    liveState,
    liveStatus,
    liveDetail,
    openSettings,
    setActiveRoute,
    settings,
    batteryOptExempt,
    lockApp,
  } = useApp();

  const [notifOpen, setNotifOpen] = useState(false);

  const haptic = () => triggerHapticTap(settings.advanced.typing.typingFeedback);

  const statusLabel = !isAiReady
    ? 'API Key Needed'
    : liveStatus === 'standby'
    ? 'Hey Hasi • Standby'
    : liveStatus === 'speaking'
    ? '3.8 Live • Speaking'
    : liveStatus === 'listening'
    ? '3.8 Live • Listening'
    : liveStatus === 'thinking'
    ? '3.8 Live • Thinking'
    : liveStatus === 'error'
    ? '3.8 Live • Error'
    : liveState === 'connecting' || liveStatus === 'connecting'
    ? 'Connecting...'
    : liveState === 'connected'
    ? '3.8 Live • On'
    : '3.8 Live • Ready';

  const statusColor = !isAiReady
    ? HasiColors.warning
    : liveStatus === 'error'
    ? HasiColors.error
    : liveState === 'connected' ||
      liveStatus === 'standby' ||
      liveStatus === 'listening' ||
      liveStatus === 'speaking'
    ? HasiColors.success
    : HasiColors.hotPink;

  const isHome = activeRoute === 'Home';

  return (
    <>
      <View style={styles.container}>
        <Pressable
          onPress={() => {
            haptic();
            setDrawerOpen(true);
          }}
          style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
          accessibilityLabel="Open navigation drawer"
        >
          <Menu size={20} color={HasiColors.deepPurple} />
        </Pressable>

        <Text style={[styles.title, isHome && styles.homeTitle]} numberOfLines={1}>
          {title}
        </Text>

        <View style={styles.rightRow}>
          {!isHome && (
            <Pressable
              onPress={() => {
                haptic();
                if (isAiReady) setActiveRoute('Orb');
                else openSettings('Personal');
              }}
              style={({ pressed }) => [
                styles.statusPill,
                { borderColor: statusColor },
                pressed && styles.pressed,
              ]}
            >
              <View style={[styles.dot, { backgroundColor: statusColor }]} />
              <Sparkles size={12} color={statusColor} />
              <Text style={[styles.statusText, { color: statusColor }]}>
                {statusLabel}
              </Text>
            </Pressable>
          )}

          {settings.appLock.enabled && (
            <Pressable
              onPress={() => {
                haptic();
                lockApp();
              }}
              style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
              accessibilityLabel="Lock app"
            >
              <Lock size={17} color={HasiColors.deepPurple} />
            </Pressable>
          )}

          {isHome ? (
            <Pressable
              onPress={() => {
                haptic();
                setNotifOpen(true);
              }}
              style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
              accessibilityLabel="Open notifications and status"
            >
              <Bell size={19} color={HasiColors.deepPurple} />
              {!isAiReady && <View style={styles.notifDot} />}
            </Pressable>
          ) : (
            <Pressable
              onPress={() => {
                haptic();
                openSettings('Personal');
              }}
              style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
              accessibilityLabel="Open settings"
            >
              <Settings size={19} color={HasiColors.deepPurple} />
            </Pressable>
          )}
        </View>
      </View>

      {/* Notifications & Live Status Modal */}
      <Modal
        visible={notifOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setNotifOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <GlassCard strong style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>🔔 Notifications & Status</Text>
              <Pressable
                onPress={() => setNotifOpen(false)}
                style={styles.closeBtn}
              >
                <X size={16} color={HasiColors.deepPurple} />
              </Pressable>
            </View>
            <Text style={styles.modalLine}>
              AI Status: {statusLabel} ({liveDetail})
            </Text>
            <Text style={styles.modalLine}>
              Echo Guard: {settings.advanced.behaviour.echoGuard ? 'ON' : 'OFF'} • Voice: {settings.advanced.behaviour.voiceName}
            </Text>
            <Text style={styles.modalLine}>
              &quot;Hey Hasi&quot;: {settings.advanced.behaviour.wakeEnabled ? 'ON' : 'OFF'} • Battery Exempt: {batteryOptExempt ? 'Yes' : 'Needs Fix'}
            </Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
              <PinkButton
                label="Voice Orb"
                onPress={() => {
                  setNotifOpen(false);
                  setActiveRoute('Orb');
                }}
                style={{ flex: 1 }}
              />
              <PinkButton
                label="Settings"
                variant="soft"
                onPress={() => {
                  setNotifOpen(false);
                  openSettings('Personal');
                }}
                style={{ flex: 1 }}
              />
            </View>
          </GlassCard>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: HasiColors.glassBgStrong,
    borderWidth: 1,
    borderColor: HasiColors.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
    ...HasiShadows.card,
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.96 }],
  },
  title: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
    color: HasiColors.deepPurple,
    fontFamily: HasiTypography.roundedBold,
    marginLeft: 4,
  },
  homeTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#2D1640',
  },
  notifDot: {
    position: 'absolute',
    top: 8,
    right: 9,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: HasiColors.hotPink,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(45, 22, 64, 0.35)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    alignSelf: 'center',
    gap: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: HasiColors.deepPurple,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalLine: {
    fontSize: 12.5,
    color: HasiColors.textPrimary,
    lineHeight: 18,
  },
  rightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: HasiRadii.pill,
    backgroundColor: 'rgba(255,255,255,0.82)',
    borderWidth: 1,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 11.5,
    fontWeight: '700',
    fontFamily: HasiTypography.roundedBold,
  },
});
