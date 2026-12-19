import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

const HASI_AVATAR = require('../../assets/icon.png');
import {
  FileText,
  Gamepad2,
  Globe,
  Home,
  Image as ImageIcon,
  Lock,
  ScrollText,
  Settings,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { triggerHapticTap } from '../services/phoneControlService';
import { HasiColors, HasiRadii, HasiShadows, HasiTypography } from '../theme/theme';
import { ActiveRoute, SettingsTab } from '../types/app';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

const MAIN_DRAWER_ITEMS: Array<{
  route: ActiveRoute;
  label: string;
  subtitle: string;
  icon: (color: string) => React.ReactNode;
}> = [
  {
    route: 'Home',
    label: 'Home',
    subtitle: 'Dashboard, Gaane, Padhai & Journal',
    icon: (c) => <Home size={19} color={c} />,
  },
  {
    route: 'GeminiAI',
    label: 'Gemini AI',
    subtitle: 'Gemini 3.8 Live Voice & Chat Hub',
    icon: (c) => <Sparkles size={19} color={c} />,
  },
  {
    route: 'Documents',
    label: 'Documents',
    subtitle: 'PDF / TXT / DOC Reader & Q&A',
    icon: (c) => <FileText size={19} color={c} />,
  },
  {
    route: 'Photos',
    label: 'Photos',
    subtitle: 'Gallery & Visual Q&A',
    icon: (c) => <ImageIcon size={19} color={c} />,
  },
  {
    route: 'Browser',
    label: 'Browser',
    subtitle: 'Pastel Mini Browser & AI Summary',
    icon: (c) => <Globe size={19} color={c} />,
  },
  {
    route: 'Games',
    label: 'Games with Hasi',
    subtitle: 'Tic-Tac-Toe, Memory Match & Trivia',
    icon: (c) => <Gamepad2 size={19} color={c} />,
  },
  {
    route: 'Rules',
    label: 'Hasi Rules',
    subtitle: 'Custom Persona & Instructions',
    icon: (c) => <ScrollText size={19} color={c} />,
  },
];

const SETTINGS_SHORTCUTS: Array<{
  tab: SettingsTab;
  label: string;
  icon: (color: string) => React.ReactNode;
}> = [
  {
    tab: 'Personal',
    label: 'Settings (Personal & API Key)',
    icon: (c) => <Settings size={18} color={c} />,
  },
  {
    tab: 'AppLock',
    label: 'App Lock & Privacy',
    icon: (c) => <Lock size={18} color={c} />,
  },
  {
    tab: 'Permissions',
    label: 'App Permissions',
    icon: (c) => <ShieldCheck size={18} color={c} />,
  },
];

export const DrawerMenu: React.FC = () => {
  const {
    drawerOpen,
    setDrawerOpen,
    activeRoute,
    setActiveRoute,
    openSettings,
    settings,
    isAiReady,
    recordUserActivity,
  } = useApp();

  const slideX = useRef(new Animated.Value(-300)).current;

  useEffect(() => {
    Animated.timing(slideX, {
      toValue: drawerOpen ? 0 : -300,
      duration: 240,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  }, [drawerOpen, slideX]);

  const navigateTo = (route: ActiveRoute) => {
    recordUserActivity();
    triggerHapticTap(settings.advanced.typing.typingFeedback);
    setActiveRoute(route);
    setDrawerOpen(false);
  };

  return (
    <Modal
      visible={drawerOpen}
      transparent
      animationType="fade"
      onRequestClose={() => setDrawerOpen(false)}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => setDrawerOpen(false)}
        />

        <Animated.View
          style={[
            styles.drawerPanel,
            HasiShadows.card,
            { transform: [{ translateX: slideX }] },
          ]}
        >
          <View style={styles.drawerHeader}>
            <View style={styles.avatarCircle}>
              <Image source={HASI_AVATAR} style={styles.avatarImg} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.userName}>
                {settings.personal.name.trim() || 'Dear Friend'}
              </Text>
              <Text style={styles.modelStatus}>
                {isAiReady
                  ? 'Gemini 3.8 Live • Active'
                  : 'Gemini API Key Required'}
              </Text>
            </View>
            <Pressable
              onPress={() => setDrawerOpen(false)}
              style={styles.closeBtn}
            >
              <X size={18} color={HasiColors.deepPurple} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollBody}
          >
            <Text style={styles.sectionLabel}>EXPLORE</Text>
            {MAIN_DRAWER_ITEMS.map((item) => {
              const active = activeRoute === item.route;
              const color = active ? HasiColors.hotPink : HasiColors.deepPurple;
              return (
                <Pressable
                  key={item.route}
                  onPress={() => navigateTo(item.route)}
                  style={({ pressed }) => [
                    styles.navRow,
                    active && styles.navRowActive,
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <View
                    style={[
                      styles.iconWrap,
                      active && styles.iconWrapActive,
                    ]}
                  >
                    {item.icon(color)}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.navLabel,
                        active && { color: HasiColors.hotPink },
                      ]}
                    >
                      {item.label}
                    </Text>
                    <Text style={styles.navSubtitle}>{item.subtitle}</Text>
                  </View>
                </Pressable>
              );
            })}

            <Text style={[styles.sectionLabel, { marginTop: 14 }]}>
              CONTROLS & PRIVACY
            </Text>
            {SETTINGS_SHORTCUTS.map((sc) => (
              <Pressable
                key={sc.tab}
                onPress={() => {
                  recordUserActivity();
                  triggerHapticTap(settings.advanced.typing.typingFeedback);
                  openSettings(sc.tab);
                }}
                style={({ pressed }) => [
                  styles.navRow,
                  pressed && { opacity: 0.8 },
                ]}
              >
                <View style={styles.iconWrap}>
                  {sc.icon(HasiColors.purpleMid)}
                </View>
                <Text style={styles.navLabel}>{sc.label}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(45, 22, 64, 0.28)',
    flexDirection: 'row',
  },
  drawerPanel: {
    width: 292,
    maxWidth: '84%',
    height: '100%',
    backgroundColor: 'rgba(255, 240, 250, 0.96)',
    borderTopRightRadius: 28,
    borderBottomRightRadius: 28,
    borderRightWidth: 1.5,
    borderColor: HasiColors.glassBorder,
    paddingTop: 22,
    paddingHorizontal: 14,
    paddingBottom: 20,
  },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(233, 30, 140, 0.14)',
    marginBottom: 10,
  },
  avatarCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: HasiColors.hotPink,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  userName: {
    fontSize: 16,
    fontWeight: '800',
    color: HasiColors.deepPurple,
    fontFamily: HasiTypography.roundedBold,
  },
  modelStatus: {
    fontSize: 11.5,
    color: HasiColors.hotPink,
    fontWeight: '700',
    fontFamily: HasiTypography.roundedRegular,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.8)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    paddingBottom: 24,
    gap: 6,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    color: HasiColors.textMuted,
    marginLeft: 8,
    marginBottom: 4,
    fontFamily: HasiTypography.roundedBold,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: HasiRadii.md,
  },
  navRowActive: {
    backgroundColor: 'rgba(233, 30, 140, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(233, 30, 140, 0.22)',
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.82)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: {
    backgroundColor: 'rgba(255, 224, 244, 0.95)',
  },
  navLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: HasiColors.textPrimary,
    fontFamily: HasiTypography.roundedBold,
  },
  navSubtitle: {
    fontSize: 11,
    color: HasiColors.textMuted,
    fontFamily: HasiTypography.roundedRegular,
  },
});
