import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient as SvgGradient, Rect, Stop } from 'react-native-svg';
import { useApp } from '../context/AppContext';

const AnimatedRect = Animated.createAnimatedComponent(Rect);

export const LiquidEdgeLight: React.FC = () => {
  const { liveStatus, isMicStreaming, inputVolume, outputVolume } = useApp();
  const { width, height } = useWindowDimensions();

  const active =
    isMicStreaming ||
    liveStatus === 'connecting' ||
    liveStatus === 'listening' ||
    liveStatus === 'thinking' ||
    liveStatus === 'speaking';

  const flowAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: active ? 1 : 0,
      duration: 280,
      useNativeDriver: false,
    }).start();

    if (!active) {
      flowAnim.stopAnimation();
      return;
    }

    flowAnim.setValue(0);
    const loop = Animated.loop(
      Animated.timing(flowAnim, {
        toValue: 1,
        duration: 5400,
        easing: Easing.linear,
        useNativeDriver: false,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [active, flowAnim, fadeAnim]);

  if (!active || width <= 0 || height <= 0) {
    return null;
  }

  const perimeter = 2 * (width + height);
  const segLen = perimeter * 0.42;
  const gapLen = perimeter - segLen;
  // Ribbon 1 flows rightward / clockwise
  const dashOffset = flowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -perimeter],
  });
  // Ribbon 2 flows leftward / counter-clockwise
  const dashOffset2 = flowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, perimeter],
  });

  const level = Math.max(inputVolume, outputVolume);
  const glowWidth = 10 + level * 8;
  const coreWidth = 4.5 + level * 2.5;

  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { opacity: fadeAnim, zIndex: 99 }]}
    >
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width={width} height={height}>
          <Defs>
            <SvgGradient id="hasiLiquidGrad1" x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor="#FF2E93" stopOpacity="1" />
              <Stop offset="35%" stopColor="#A855F7" stopOpacity="1" />
              <Stop offset="70%" stopColor="#38BDF8" stopOpacity="1" />
              <Stop offset="100%" stopColor="#EC4899" stopOpacity="1" />
            </SvgGradient>
            <SvgGradient id="hasiLiquidGrad2" x1="100%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor="#F472B6" stopOpacity="0.95" />
              <Stop offset="50%" stopColor="#818CF8" stopOpacity="0.95" />
              <Stop offset="100%" stopColor="#2DD4BF" stopOpacity="0.95" />
            </SvgGradient>
          </Defs>

          {/* Soft outer liquid aura */}
          <AnimatedRect
            x={2}
            y={2}
            width={Math.max(10, width - 4)}
            height={Math.max(10, height - 4)}
            rx={26}
            ry={26}
            fill="none"
            stroke="url(#hasiLiquidGrad1)"
            strokeWidth={glowWidth}
            strokeOpacity={0.35}
            strokeDasharray={`${segLen} ${gapLen}`}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
          />

          {/* Primary liquid ribbon */}
          <AnimatedRect
            x={2}
            y={2}
            width={Math.max(10, width - 4)}
            height={Math.max(10, height - 4)}
            rx={26}
            ry={26}
            fill="none"
            stroke="url(#hasiLiquidGrad1)"
            strokeWidth={coreWidth}
            strokeOpacity={0.95}
            strokeDasharray={`${segLen} ${gapLen}`}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
          />

          {/* Counter-flowing secondary liquid ribbon */}
          <AnimatedRect
            x={2}
            y={2}
            width={Math.max(10, width - 4)}
            height={Math.max(10, height - 4)}
            rx={26}
            ry={26}
            fill="none"
            stroke="url(#hasiLiquidGrad2)"
            strokeWidth={coreWidth * 0.85}
            strokeOpacity={0.85}
            strokeDasharray={`${segLen * 0.7} ${perimeter - segLen * 0.7}`}
            strokeDashoffset={dashOffset2}
            strokeLinecap="round"
          />
        </Svg>
      </View>
    </Animated.View>
  );
};
