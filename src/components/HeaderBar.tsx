import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Lock, Menu, Settings, Sparkles } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { HasiColors, HasiRadii, HasiShadows, HasiTypography } from '../theme/theme';

interface HeaderBarProps {
  title: string;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({ title }) => {
  const {
    setDrawerOpen,
    isAiReady,
    liveState,
    openSettings,
    setActiveRoute,
    settings,
    lockApp,
  } = useApp();

  const statusLabel = !isAiReady
    ? 'API Key Needed'
    : liveState === 'connected'
    ? '3.8 Live • On'
    : liveState === 'connecting'
    ? 'Connecting...'
    : '3.8 Live • Ready';

  const statusColor = !isAiReady
    ? HasiColors.warning
    : liveState === 'connected'
    ? HasiColors.success
    : HasiColors.hotPink;

  return (
    <View style={styles.container}>
      <Pressable
        onPress={() => setDrawerOpen(true)}
        style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
        accessibilityLabel="Open navigation drawer"
      >
        <Menu size={20} color={HasiColors.deepPurple} />
      </Pressable>

      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>

      <View style={styles.rightRow}>
        <Pressable
          onPress={() =>
            isAiReady ? setActiveRoute('Orb') : openSettings('Personal')
          }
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

        {settings.appLock.enabled && (
          <Pressable
            onPress={lockApp}
            style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
            accessibilityLabel="Lock app"
          >
            <Lock size={17} color={HasiColors.deepPurple} />
          </Pressable>
        )}

        <Pressable
          onPress={() => openSettings('Personal')}
          style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
          accessibilityLabel="Open settings"
        >
          <Settings size={19} color={HasiColors.deepPurple} />
        </Pressable>
      </View>
    </View>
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
