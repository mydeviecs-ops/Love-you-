import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { HasiColors, HasiTypography } from '../theme/theme';

/**
 * Splash-only "Hasi" glossy hot-pink calligraphy script title
 * with two small pink hearts floating at the top-right of the "i".
 */
export const HasiWordmark: React.FC = () => {
  return (
    <View style={styles.container}>
      <View style={styles.wordWrapper}>
        <Text style={styles.shadowText}>Hasi</Text>
        <Text style={styles.mainText}>Hasi</Text>

        {/* Two small pink hearts at the top-right of the "i" */}
        <View style={styles.heartsCluster}>
          <Svg width={28} height={24} viewBox="0 0 28 24">
            <Path
              d="M9 17 C9 17 2 12.2 2 7.5 C2 5.1 3.9 3.4 6.1 3.4 C7.5 3.4 8.5 4.2 9 5.2 C9.5 4.2 10.5 3.4 11.9 3.4 C14.1 3.4 16 5.1 16 7.5 C16 12.2 9 17 9 17 Z"
              fill="#FF4FA8"
            />
            <Path
              d="M21 11 C21 11 16.5 8 16.5 5.1 C16.5 3.6 17.7 2.5 19.1 2.5 C20 2.5 20.6 3 21 3.7 C21.4 3 22 2.5 22.9 2.5 C24.3 2.5 25.5 3.6 25.5 5.1 C25.5 8 21 11 21 11 Z"
              fill="#FF85C6"
            />
          </Svg>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  wordWrapper: {
    position: 'relative',
    paddingHorizontal: 18,
  },
  shadowText: {
    position: 'absolute',
    left: 20,
    top: 3,
    fontSize: 58,
    fontWeight: '700',
    fontStyle: 'italic',
    fontFamily: HasiTypography.scriptFont,
    color: 'rgba(255, 255, 255, 0.85)',
    letterSpacing: 1,
  },
  mainText: {
    fontSize: 58,
    fontWeight: '700',
    fontStyle: 'italic',
    fontFamily: HasiTypography.scriptFont,
    color: HasiColors.hotPink,
    letterSpacing: 1,
    ...(Platform.OS === 'web'
      ? {
          textShadow:
            '0px 3px 12px rgba(233, 30, 140, 0.32), 0px -1px 2px rgba(255,255,255,0.9)',
        }
      : {
          textShadowColor: 'rgba(233, 30, 140, 0.28)',
          textShadowOffset: { width: 0, height: 3 },
          textShadowRadius: 8,
        }),
  },
  heartsCluster: {
    position: 'absolute',
    top: 4,
    right: -4,
  },
});
