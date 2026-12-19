import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Brain, Home, MessageCircle, Mic, ScanLine } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { triggerHapticTap } from '../services/phoneControlService';
import { HasiColors, HasiRadii, HasiShadows, HasiTypography } from '../theme/theme';
import { BottomTabRoute } from '../types/app';

const TABS: Array<{
  route: BottomTabRoute;
  label: string;
}> = [
  { route: 'Home', label: 'Home' },
  { route: 'Scan', label: 'Scan' },
  { route: 'Orb', label: 'Orb' },
  { route: 'Memory', label: 'Memory' },
  { route: 'Chat', label: 'Chat' },
];

export const BottomNav: React.FC = () => {
  const {
    activeRoute,
    setActiveRoute,
    isMicStreaming,
    liveStatus,
    handleHeartPress,
    settings,
    recordUserActivity,
  } = useApp();

  const isOrbLive =
    isMicStreaming ||
    liveStatus === 'connecting' ||
    liveStatus === 'listening' ||
    liveStatus === 'thinking' ||
    liveStatus === 'speaking';

  const navigate = (route: BottomTabRoute) => {
    recordUserActivity();
    triggerHapticTap(settings.advanced.typing.typingFeedback);
    if (route === 'Orb') {
      // Turn on/off mic directly on the current page (especially Home) without opening Orb page
      handleHeartPress();
      return;
    }
    setActiveRoute(route);
  };

  const renderIcon = (route: BottomTabRoute, active: boolean) => {
    const color = active ? HasiColors.hotPink : HasiColors.textMuted;
    const size = 20;
    switch (route) {
      case 'Home':
        return <Home size={size} color={color} />;
      case 'Scan':
        return <ScanLine size={size} color={color} />;
      case 'Memory':
        return <Brain size={size} color={color} />;
      case 'Chat':
        return <MessageCircle size={size} color={color} />;
      case 'Orb':
        return <Mic size={22} color="#FFFFFF" />;
    }
  };

  return (
    <View style={styles.wrapper}>
      <View style={[styles.bar, HasiShadows.card]}>
        {TABS.map((tab) => {
          const active = activeRoute === tab.route;

          if (tab.route === 'Orb') {
            return (
              <Pressable
                key={tab.route}
                onPress={() => navigate('Orb')}
                style={({ pressed }) => [
                  styles.orbSlot,
                  pressed && { transform: [{ scale: 0.94 }] },
                ]}
              >
                <LinearGradient
                  colors={
                    isOrbLive
                      ? ['#FF2E93', '#A855F7']
                      : [HasiColors.hotPinkSoft, HasiColors.hotPink]
                  }
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[
                    styles.orbButton,
                    HasiShadows.glow,
                    isOrbLive && styles.orbActiveRing,
                  ]}
                >
                  {renderIcon('Orb', active)}
                </LinearGradient>
                <Text
                  style={[
                    styles.label,
                    isOrbLive && styles.labelActive,
                    { marginTop: 2 },
                  ]}
                >
                  {liveStatus === 'speaking'
                    ? 'Speaking'
                    : isOrbLive
                    ? 'Listening'
                    : 'Orb'}
                </Text>
              </Pressable>
            );
          }

          return (
            <Pressable
              key={tab.route}
              onPress={() => navigate(tab.route)}
              style={({ pressed }) => [
                styles.tabItem,
                active && styles.tabItemActive,
                pressed && { opacity: 0.78 },
              ]}
            >
              {renderIcon(tab.route, active)}
              <Text style={[styles.label, active && styles.labelActive]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: 12,
    paddingBottom: 8,
    paddingTop: 4,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: HasiColors.glassBgStrong,
    borderRadius: HasiRadii.xl,
    borderWidth: 1.2,
    borderColor: HasiColors.glassBorder,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    borderRadius: HasiRadii.md,
    gap: 2,
  },
  tabItemActive: {
    backgroundColor: 'rgba(233, 30, 140, 0.1)',
  },
  orbSlot: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -22,
    paddingHorizontal: 6,
  },
  orbButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  orbActiveRing: {
    borderColor: '#FFD6F0',
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    color: HasiColors.textMuted,
    fontFamily: HasiTypography.roundedRegular,
  },
  labelActive: {
    color: HasiColors.hotPink,
    fontWeight: '800',
    fontFamily: HasiTypography.roundedBold,
  },
});
