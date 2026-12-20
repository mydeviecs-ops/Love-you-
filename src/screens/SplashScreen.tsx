import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Image,
  Platform,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { ThemeBackground } from '../components/ThemeBackground';
import { HasiWordmark } from '../components/HasiWordmark';
import { HasiColors, HasiTypography } from '../theme/theme';

const HASI_SPLASH_IMG = require('../../assets/hasi-home.png');

interface SplashScreenProps {
  onFinish: () => void;
}

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

/**
 * Launch-only animated Splash / Loading Screen featuring the new Hasi artwork
 * in a smooth glowing glass frame, keeping all existing titles and credits.
 */
export const SplashScreen: React.FC<SplashScreenProps> = ({ onFinish }) => {
  const { width, height } = useWindowDimensions();
  const floatAnim = useRef(new Animated.Value(0)).current;
  const glowScale = useRef(new Animated.Value(1)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;

  const portraitSize = Math.min(238, Math.max(178, Math.min(width * 0.56, height * 0.30)));

  useEffect(() => {
    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -8,
          duration: 1400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(floatAnim, {
          toValue: 4,
          duration: 1400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );
    const glowLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(glowScale, {
          toValue: 1.07,
          duration: 1300,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(glowScale, {
          toValue: 0.98,
          duration: 1300,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );
    floatLoop.start();
    glowLoop.start();

    Animated.timing(progressAnim, {
      toValue: 1,
      duration: 2100,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (finished) {
        onFinish();
      }
    });

    return () => {
      floatLoop.stop();
      glowLoop.stop();
    };
  }, [floatAnim, glowScale, progressAnim, onFinish]);

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['6%', '100%'],
  });

  return (
    <ThemeBackground mode="splash">
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centerColumn}>
          {/* Top-center glowing floating Hasi portrait */}
          <Animated.View
            style={{
              transform: [{ translateY: floatAnim }],
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 10,
            }}
          >
            <Animated.View
              style={[
                styles.auraRing,
                {
                  width: portraitSize + 24,
                  height: portraitSize + 24,
                  borderRadius: (portraitSize + 24) / 2,
                  transform: [{ scale: glowScale }],
                },
              ]}
            />
            <View
              style={[
                styles.portraitFrame,
                {
                  width: portraitSize,
                  height: portraitSize,
                  borderRadius: portraitSize / 2,
                },
              ]}
            >
              <Image
                source={HASI_SPLASH_IMG}
                style={{ width: portraitSize, height: portraitSize }}
                resizeMode="cover"
              />
            </View>
          </Animated.View>

          {/* App Wordmark & Subtitle */}
          <HasiWordmark />

          <Text style={styles.subtitle}>AI Personal Assistant</Text>

          <Text style={styles.tagline}>
            Your Smart Friend, Always With You 💕
          </Text>

          {/* Rounded Pink Progress Bar */}
          <View style={styles.progressTrack}>
            <Animated.View style={[styles.progressFillWrap, { width: progressWidth }]}>
              <LinearGradient
                colors={['#FF88C8', HasiColors.hotPink, '#C21875']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.progressFill}
              />
            </Animated.View>
          </View>
        </View>

        {/* Bottom Credit with Small Gold Crown */}
        <View style={styles.footer}>
          <Svg width={22} height={18} viewBox="0 0 24 20">
            <Path
              d="M2 16 L4 6 L9 11 L12 3 L15 11 L20 6 L22 16 Z"
              fill={HasiColors.goldCrown}
              stroke="#D99B16"
              strokeWidth={1.2}
              strokeLinejoin="round"
            />
            <Path
              d="M3 17.5 H21"
              stroke="#D99B16"
              strokeWidth={2}
              strokeLinecap="round"
            />
          </Svg>
          <Text style={styles.createdBy}>Created by</Text>
          <Text style={styles.creatorName}>Minarul Malitha</Text>
        </View>
      </SafeAreaView>
    </ThemeBackground>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 24,
  },
  centerColumn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    maxWidth: 420,
  },
  auraRing: {
    position: 'absolute',
    backgroundColor: 'rgba(255, 102, 178, 0.28)',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.72)',
  },
  portraitFrame: {
    overflow: 'hidden',
    borderWidth: 4,
    borderColor: 'rgba(255, 255, 255, 0.92)',
    backgroundColor: '#FFD6F0',
    elevation: 10,
    shadowColor: '#E91E8C',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.32,
    shadowRadius: 18,
  },
  subtitle: {
    marginTop: 4,
    fontSize: 19,
    fontWeight: '800',
    color: HasiColors.deepPurple,
    fontFamily: HasiTypography.roundedBold,
    letterSpacing: 0.4,
  },
  tagline: {
    marginTop: 8,
    fontSize: 15.5,
    fontStyle: 'italic',
    color: HasiColors.purpleMid,
    fontFamily: HasiTypography.handwritingItalic,
    textAlign: 'center',
  },
  progressTrack: {
    marginTop: 26,
    width: '74%',
    maxWidth: 260,
    height: 11,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.92)',
    overflow: 'hidden',
    padding: 1.5,
  },
  progressFillWrap: {
    height: '100%',
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    flex: 1,
    borderRadius: 999,
  },
  footer: {
    alignItems: 'center',
    gap: 2,
    paddingBottom: 6,
  },
  createdBy: {
    fontSize: 11.5,
    fontWeight: '600',
    color: HasiColors.darkNavy,
    opacity: 0.8,
    fontFamily: HasiTypography.roundedRegular,
  },
  creatorName: {
    fontSize: 14,
    fontWeight: '800',
    color: HasiColors.darkNavy,
    fontFamily: HasiTypography.roundedBold,
    letterSpacing: 0.3,
  },
});
