import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Platform,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import { HasiColors } from '../theme/theme';
import { ThemePreset } from '../types/app';

interface ThemeBackgroundProps {
  children: React.ReactNode;
  mode?: 'splash' | 'app';
  themePreset?: ThemePreset;
  showSparkles?: boolean;
  showClouds?: boolean;
}

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

/**
 * Reusable dreamy pastel gradient background with soft fluffy clouds,
 * twinkling sparkles, and pulsing glowing heart outlines.
 * Used identically across Splash (vibrant) and all inner screens (subtle).
 */
export const ThemeBackground: React.FC<ThemeBackgroundProps> = ({
  children,
  mode = 'app',
  themePreset = 'pastelPink',
  showSparkles = true,
  showClouds = true,
}) => {
  const { width, height } = useWindowDimensions();
  const isSplash = mode === 'splash';

  const twinkleAnim = useRef(new Animated.Value(0.35)).current;
  const heartPulseAnim = useRef(new Animated.Value(0.92)).current;
  const cloudDriftAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const twinkleLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(twinkleAnim, {
          toValue: 1,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(twinkleAnim, {
          toValue: 0.35,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );

    const heartLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(heartPulseAnim, {
          toValue: 1.12,
          duration: 1600,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(heartPulseAnim, {
          toValue: 0.92,
          duration: 1600,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );

    const cloudLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(cloudDriftAnim, {
          toValue: 14,
          duration: 5000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(cloudDriftAnim, {
          toValue: -14,
          duration: 5000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );

    twinkleLoop.start();
    heartLoop.start();
    cloudLoop.start();

    return () => {
      twinkleLoop.stop();
      heartLoop.stop();
      cloudLoop.stop();
    };
  }, [twinkleAnim, heartPulseAnim, cloudDriftAnim]);

  const gradientColors = HasiColors.themes[themePreset] || HasiColors.themes.pastelPink;
  const decorOpacity = isSplash ? 1 : 0.34;

  const sparklePoints = [
    { top: height * 0.08, left: width * 0.12, size: 18 },
    { top: height * 0.14, left: width * 0.84, size: 22 },
    { top: height * 0.27, left: width * 0.09, size: 14 },
    { top: height * 0.33, left: width * 0.88, size: 16 },
    { top: height * 0.56, left: width * 0.11, size: 20 },
    { top: height * 0.64, left: width * 0.86, size: 15 },
    { top: height * 0.78, left: width * 0.18, size: 17 },
    { top: height * 0.82, left: width * 0.78, size: 19 },
  ];

  const heartPoints = [
    { top: height * 0.11, left: width * 0.18, size: 26 },
    { top: height * 0.19, left: width * 0.78, size: 30 },
    { top: height * 0.44, left: width * 0.06, size: 22 },
    { top: height * 0.48, left: width * 0.85, size: 24 },
    { top: height * 0.74, left: width * 0.82, size: 28 },
  ];

  return (
    <LinearGradient
      colors={[gradientColors[0], gradientColors[1], gradientColors[2]]}
      locations={[0, 0.5, 1]}
      style={styles.root}
    >
      {/* Decorative Background Layer */}
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { opacity: decorOpacity }]}
      >
        {/* Soft Fluffy Clouds */}
        {showClouds && (
          <>
            <Animated.View
              style={[
                styles.cloudWrapper,
                {
                  top: height * 0.05,
                  left: -30,
                  transform: [{ translateX: cloudDriftAnim }],
                },
              ]}
            >
              <FluffyCloud width={180} height={82} opacity={isSplash ? 0.72 : 0.48} />
            </Animated.View>

            <Animated.View
              style={[
                styles.cloudWrapper,
                {
                  top: height * 0.22,
                  right: -35,
                  transform: [
                    { translateX: Animated.multiply(cloudDriftAnim, -0.8) },
                  ],
                },
              ]}
            >
              <FluffyCloud width={200} height={88} opacity={isSplash ? 0.68 : 0.45} />
            </Animated.View>

            <Animated.View
              style={[
                styles.cloudWrapper,
                {
                  bottom: height * 0.08,
                  left: -20,
                  transform: [
                    { translateX: Animated.multiply(cloudDriftAnim, 0.7) },
                  ],
                },
              ]}
            >
              <FluffyCloud width={230} height={96} opacity={isSplash ? 0.76 : 0.42} />
            </Animated.View>

            <Animated.View
              style={[
                styles.cloudWrapper,
                {
                  bottom: height * 0.03,
                  right: -25,
                  transform: [
                    { translateX: Animated.multiply(cloudDriftAnim, -0.6) },
                  ],
                },
              ]}
            >
              <FluffyCloud width={190} height={84} opacity={isSplash ? 0.72 : 0.4} />
            </Animated.View>
          </>
        )}

        {/* Twinkling Sparkles */}
        {showSparkles &&
          sparklePoints.map((sp, idx) => (
            <Animated.View
              key={`sp-${idx}`}
              style={[
                styles.floatingItem,
                {
                  top: sp.top,
                  left: sp.left,
                  opacity: twinkleAnim,
                  transform: [
                    {
                      scale: idx % 2 === 0 ? twinkleAnim : heartPulseAnim,
                    },
                  ],
                },
              ]}
            >
              <SparkleStar size={sp.size} />
            </Animated.View>
          ))}

        {/* Pulsing Glowing Heart Outlines */}
        {heartPoints.map((hp, idx) => (
          <Animated.View
            key={`ht-${idx}`}
            style={[
              styles.floatingItem,
              {
                top: hp.top,
                left: hp.left,
                opacity: isSplash ? 0.85 : 0.5,
                transform: [{ scale: heartPulseAnim }],
              },
            ]}
          >
            <GlowingHeartOutline size={hp.size} />
          </Animated.View>
        ))}
      </View>

      {/* Main Content */}
      <View style={styles.content}>{children}</View>
    </LinearGradient>
  );
};

const FluffyCloud: React.FC<{
  width: number;
  height: number;
  opacity: number;
}> = ({ width, height, opacity }) => (
  <Svg width={width} height={height} viewBox="0 0 200 90">
    <Path
      d="M34 74 C16 74, 6 60, 14 45 C18 35, 32 32, 42 36 C48 18, 70 10, 88 20 C98 8, 124 8, 136 24 C150 20, 168 28, 170 44 C184 46, 192 60, 182 70 C176 75, 166 74, 154 74 Z"
      fill={`rgba(255, 255, 255, ${opacity})`}
    />
  </Svg>
);

const SparkleStar: React.FC<{ size: number }> = ({ size }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path
      d="M12 1 L14.4 9.6 L23 12 L14.4 14.4 L12 23 L9.6 14.4 L1 12 L9.6 9.6 Z"
      fill="#FFFFFF"
      opacity={0.92}
    />
  </Svg>
);

const GlowingHeartOutline: React.FC<{ size: number }> = ({ size }) => (
  <Svg width={size} height={size} viewBox="0 0 36 36">
    <Defs>
      <RadialGradient id="heartGlowGrad" cx="50%" cy="50%" r="50%">
        <Stop offset="0%" stopColor="#FF6EC7" stopOpacity="0.48" />
        <Stop offset="100%" stopColor="#FF6EC7" stopOpacity="0" />
      </RadialGradient>
    </Defs>
    <Circle cx="18" cy="18" r="16" fill="url(#heartGlowGrad)" />
    <Path
      d="M18 28.5 C18 28.5 7 21.3 7 13.8 C7 10.2 9.8 7.6 13.1 7.6 C15.2 7.6 17 8.7 18 10.4 C19 8.7 20.8 7.6 22.9 7.6 C26.2 7.6 29 10.2 29 13.8 C29 21.3 18 28.5 18 28.5 Z"
      fill="none"
      stroke="#FF4FA8"
      strokeWidth={1.8}
      strokeLinejoin="round"
    />
  </Svg>
);

const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  content: {
    flex: 1,
  },
  cloudWrapper: {
    position: 'absolute',
  },
  floatingItem: {
    position: 'absolute',
  },
});
