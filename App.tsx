import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, AppState, Image, Platform, StyleSheet, Text, View } from 'react-native';

const HASI_HOME_BG = require('./assets/hasi-home.png');
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as LocalAuthentication from 'expo-local-authentication';
import { AlertTriangle, Hand, ScanFace } from 'lucide-react-native';
import { AppProvider, useApp } from './src/context/AppContext';
import { ThemeBackground } from './src/components/ThemeBackground';
import { HeaderBar } from './src/components/HeaderBar';
import { BottomNav } from './src/components/BottomNav';
import { DrawerMenu } from './src/components/DrawerMenu';
import { AppLockOverlay } from './src/components/AppLockOverlay';
import { LiquidEdgeLight } from './src/components/LiquidEdgeLight';
import { StartupPermissionsModal } from './src/components/StartupPermissionsModal';
import { ApkReadyBanner } from './src/components/ApkReadyBanner';
import { GlassCard, PinkButton } from './src/components/GlassCard';
import { SplashScreen } from './src/screens/SplashScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { ScanScreen } from './src/screens/ScanScreen';
import { OrbScreen } from './src/screens/OrbScreen';
import { MemoryScreen } from './src/screens/MemoryScreen';
import { ChatScreen } from './src/screens/ChatScreen';
import { GeminiAIScreen } from './src/screens/GeminiAIScreen';
import { DocumentsScreen } from './src/screens/DocumentsScreen';
import { PhotosScreen } from './src/screens/PhotosScreen';
import { BrowserScreen } from './src/screens/BrowserScreen';
import { GamesScreen } from './src/screens/GamesScreen';
import { RulesScreen } from './src/screens/RulesScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { HasiColors } from './src/theme/theme';
import {
  hasEnrolledFaceNative,
  openFaceScannerNative,
  subscribeFaceEvents,
} from './src/services/nativeHasiBridge';
import { ActiveRoute } from './src/types/app';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

const SCREEN_TITLES: Record<ActiveRoute, string> = {
  Home: 'Hasi',
  Scan: 'Smart Scan',
  Orb: 'Live Voice Orb',
  Memory: 'Memory Vault',
  Chat: 'Live Chat',
  GeminiAI: 'Gemini AI',
  Documents: 'Documents Q&A',
  Photos: 'Photos',
  Browser: 'Mini Browser',
  Games: 'Games with Hasi',
  Rules: 'Hasi Rules',
  Settings: 'Settings',
};

const MainShell: React.FC = () => {
  const {
    activeRoute,
    settings,
    updateAdvancedSettings,
    isLocked,
    guardianAlertActive,
    dismissGuardianAlert,
    triggerSosNow,
    recordUserActivity,
    apkBanner,
    setApkBanner,
  } = useApp();

  const [chatUnlocked, setChatUnlocked] = useState(false);
  const [memoryUnlocked, setMemoryUnlocked] = useState(false);
  const [faceScanError, setFaceScanError] = useState('');
  const [bossBadge, setBossBadge] = useState(false);
  const pendingFaceTargetRef = useRef<'Chat' | 'Memory' | null>(null);

  useEffect(() => {
    if (activeRoute !== 'Chat') setChatUnlocked(false);
    if (activeRoute !== 'Memory') setMemoryUnlocked(false);
    setFaceScanError('');
  }, [activeRoute]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        setChatUnlocked(false);
        setMemoryUnlocked(false);
      }
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    const unsub = subscribeFaceEvents((evt) => {
      const target = pendingFaceTargetRef.current;
      if (!target) return;
      if (evt.action === 'verified' && evt.ok) {
        if (target === 'Chat') setChatUnlocked(true);
        else setMemoryUnlocked(true);
        setFaceScanError('');
        setBossBadge(true);
        pendingFaceTargetRef.current = null;
        setTimeout(() => setBossBadge(false), 2200);
      } else if (evt.action === 'not_enrolled') {
        setFaceScanError(
          'No face captured yet! Go to Settings → Face Lock → Capture & Save Face.'
        );
        pendingFaceTargetRef.current = null;
      } else if (evt.action === 'verify_cancelled' || evt.action === 'failed') {
        setFaceScanError('Face not recognized or cancelled. Tap Scan Face to try again.');
        pendingFaceTargetRef.current = null;
      } else if (evt.action === 'permission_denied') {
        setFaceScanError('Camera permission is required for Face Lock scanner.');
        pendingFaceTargetRef.current = null;
      }
    });
    return () => unsub();
  }, []);

  const unlockWithFaceScanner = useCallback(async (target: 'Chat' | 'Memory') => {
    setFaceScanError('');
    pendingFaceTargetRef.current = target;
    try {
      const enrolled = await hasEnrolledFaceNative();
      if (enrolled) {
        const opened = await openFaceScannerNative('verify');
        if (opened) return;
      } else {
        setFaceScanError(
          'First capture your face in Settings → Face Lock → Capture & Save Face.'
        );
        pendingFaceTargetRef.current = null;
        return;
      }
      // Fallback if native scanner unavailable (web / non-android)
      const res = await LocalAuthentication.authenticateAsync({
        promptMessage: `Scan Face to open ${target === 'Chat' ? 'Live Chat' : 'Memory Vault'}`,
        fallbackLabel: 'Use Device Lock',
        cancelLabel: 'Cancel',
        disableDeviceFallback: false,
      });
      if (res.success) {
        if (target === 'Chat') setChatUnlocked(true);
        else setMemoryUnlocked(true);
        setBossBadge(true);
        setTimeout(() => setBossBadge(false), 2200);
      } else {
        setFaceScanError('Face not recognized or cancelled. Please try again.');
      }
    } catch {
      setFaceScanError('Scanner error. Please try again.');
    } finally {
      if (pendingFaceTargetRef.current === target) {
        // leave ref set while native scanner activity is open
      }
    }
  }, []);

  // Automatically open front-camera scanner the moment user enters locked Chat or Memory
  useEffect(() => {
    if (
      activeRoute === 'Chat' &&
      settings.advanced.safety.faceChehre &&
      settings.advanced.safety.faceLockChat &&
      !chatUnlocked &&
      !pendingFaceTargetRef.current
    ) {
      unlockWithFaceScanner('Chat');
    } else if (
      activeRoute === 'Memory' &&
      settings.advanced.safety.faceChehre &&
      settings.advanced.safety.faceLockMemory &&
      !memoryUnlocked &&
      !pendingFaceTargetRef.current
    ) {
      unlockWithFaceScanner('Memory');
    }
  }, [
    activeRoute,
    chatUnlocked,
    memoryUnlocked,
    settings.advanced.safety.faceChehre,
    settings.advanced.safety.faceLockChat,
    settings.advanced.safety.faceLockMemory,
    unlockWithFaceScanner,
  ]);

  const renderFaceLockGate = (target: 'Chat' | 'Memory') => (
    <View style={{ flex: 1, justifyContent: 'center', padding: 22 }}>
      <GlassCard strong style={styles.overlayCard}>
        <ScanFace size={42} color={HasiColors.hotPink} />
        <Text style={styles.overlayTitle}>
          {target === 'Chat' ? 'Chat is Face Locked' : 'Memory Vault is Face Locked'}
        </Text>
        <Text style={styles.overlaySub}>
          Opening front camera scanner to verify your face...
        </Text>
        {!!faceScanError && (
          <Text style={[styles.overlaySub, { color: HasiColors.error }]}>
            {faceScanError}
          </Text>
        )}
        <PinkButton
          label="Scan Face Now"
          onPress={() => unlockWithFaceScanner(target)}
          icon={<ScanFace size={16} color="#FFFFFF" />}
        />
      </GlassCard>
    </View>
  );

  const renderScreen = () => {
    switch (activeRoute) {
      case 'Home':
        return <HomeScreen />;
      case 'Scan':
        return <ScanScreen />;
      case 'Orb':
        return <OrbScreen />;
      case 'Memory':
        if (
          settings.advanced.safety.faceChehre &&
          settings.advanced.safety.faceLockMemory &&
          !memoryUnlocked
        ) {
          return renderFaceLockGate('Memory');
        }
        return <MemoryScreen />;
      case 'Chat':
        if (
          settings.advanced.safety.faceChehre &&
          settings.advanced.safety.faceLockChat &&
          !chatUnlocked
        ) {
          return renderFaceLockGate('Chat');
        }
        return <ChatScreen />;
      case 'GeminiAI':
        return <GeminiAIScreen />;
      case 'Documents':
        return <DocumentsScreen />;
      case 'Photos':
        return <PhotosScreen />;
      case 'Browser':
        return <BrowserScreen />;
      case 'Games':
        return <GamesScreen />;
      case 'Rules':
        return <RulesScreen />;
      case 'Settings':
        return <SettingsScreen />;
    }
  };

  return (
    <ThemeBackground
      mode="app"
      themePreset={settings.advanced.theme}
      showSparkles={settings.advanced.appearance.showSparkles}
      showClouds={settings.advanced.appearance.showClouds}
    >
      {activeRoute === 'Home' && (
        <View style={styles.homeBgContainer} pointerEvents="none">
          <Image
            source={HASI_HOME_BG}
            style={styles.homeBgImage}
            resizeMode="cover"
            blurRadius={24}
          />
          <Image
            source={HASI_HOME_BG}
            style={styles.homeBgImage}
            resizeMode="contain"
          />
        </View>
      )}
      <SafeAreaView
        style={styles.safeArea}
        onTouchStart={recordUserActivity}
      >
        <HeaderBar title={SCREEN_TITLES[activeRoute]} />
        <View style={styles.screenBody}>{renderScreen()}</View>
        <BottomNav />
      </SafeAreaView>

      <DrawerMenu />
      <LiquidEdgeLight />
      <StartupPermissionsModal />
      <ApkReadyBanner banner={apkBanner} onDismiss={() => setApkBanner(null)} />
      {bossBadge && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 64,
            alignSelf: 'center',
            backgroundColor: '#00C853',
            paddingHorizontal: 26,
            paddingVertical: 10,
            borderRadius: 999,
            elevation: 10,
            shadowColor: '#00E676',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.45,
            shadowRadius: 12,
            zIndex: 999,
          }}
        >
          <Text style={{ color: '#FFFFFF', fontSize: 22, fontWeight: '900' }}>
            বস ✓
          </Text>
        </View>
      )}
      {isLocked && <AppLockOverlay />}

      {/* Touch Guard Pocket Shield */}
      {settings.advanced.safety.touchGuard && !isLocked && (
        <View style={styles.touchGuardOverlay}>
          <GlassCard strong style={styles.overlayCard}>
            <Hand size={30} color={HasiColors.hotPink} />
            <Text style={styles.overlayTitle}>Touch Guard Active</Text>
            <Text style={styles.overlaySub}>
              Accidental touch protection is enabled. Tap below to unlock the screen.
            </Text>
            <PinkButton
              label="Disable Touch Guard"
              onPress={() =>
                updateAdvancedSettings((prev) => ({
                  ...prev,
                  safety: { ...prev.safety, touchGuard: false },
                }))
              }
            />
          </GlassCard>
        </View>
      )}

      {/* Voice Guardian Keyword Alert */}
      {guardianAlertActive && (
        <View style={styles.touchGuardOverlay}>
          <GlassCard strong style={styles.overlayCard}>
            <AlertTriangle size={32} color={HasiColors.error} />
            <Text style={[styles.overlayTitle, { color: HasiColors.error }]}>
              Voice Guardian Triggered!
            </Text>
            <Text style={styles.overlaySub}>
              Detected guardian keyword &quot;
              {settings.advanced.safety.voiceGuardianKeyword}&quot;.
            </Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <PinkButton
                label="Send SOS"
                onPress={async () => {
                  await triggerSosNow();
                  dismissGuardianAlert();
                }}
              />
              <PinkButton
                label="Dismiss"
                variant="soft"
                onPress={dismissGuardianAlert}
              />
            </View>
          </GlassCard>
        </View>
      )}
    </ThemeBackground>
  );
};

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const splashOpacity = useRef(new Animated.Value(1)).current;
  const mainOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const id = 'hasi-google-fonts';
    if (document.getElementById(id)) return;
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href =
      'https://fonts.googleapis.com/css2?family=Dancing+Script:ital,wght@0,600;1,700&family=Pacifico&family=Quicksand:wght@500;600;700&display=swap';
    document.head.appendChild(link);
  }, []);

  const handleSplashFinish = useCallback(() => {
    Animated.parallel([
      Animated.timing(splashOpacity, {
        toValue: 0,
        duration: 600,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(mainOpacity, {
        toValue: 1,
        duration: 600,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start(() => {
      setShowSplash(false);
    });
  }, [splashOpacity, mainOpacity]);

  return (
    <SafeAreaProvider>
      <AppProvider>
        <StatusBar style="dark" />
        <View style={styles.root}>
          <Animated.View
            style={[StyleSheet.absoluteFill, { opacity: mainOpacity }]}
          >
            <MainShell />
          </Animated.View>

          {showSplash && (
            <Animated.View
              style={[StyleSheet.absoluteFill, { opacity: splashOpacity }]}
            >
              <SplashScreen onFinish={handleSplashFinish} />
            </Animated.View>
          )}
        </View>
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  homeBgContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    overflow: 'hidden',
  },
  homeBgImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  safeArea: {
    flex: 1,
  },
  screenBody: {
    flex: 1,
  },
  touchGuardOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(45, 22, 64, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  overlayCard: {
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
    gap: 10,
  },
  overlayTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: HasiColors.deepPurple,
  },
  overlaySub: {
    fontSize: 13,
    color: HasiColors.textSecondary,
    textAlign: 'center',
  },
});
