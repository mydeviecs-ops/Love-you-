import React from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useApp } from '../context/AppContext';
import { triggerHapticTap } from '../services/phoneControlService';
import {
  HasiColors,
  HasiRadii,
  HasiShadows,
  HasiSpacing,
  HasiTypography,
} from '../theme/theme';

interface GlassCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  strong?: boolean;
}

export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  style,
  strong = false,
}) => {
  const { settings } = useApp();
  const intensity = settings.advanced.appearance.glassIntensity;

  const bgOverride =
    intensity === 'Soft'
      ? strong
        ? 'rgba(255, 255, 255, 0.66)'
        : 'rgba(255, 255, 255, 0.44)'
      : intensity === 'Crystal'
      ? strong
        ? 'rgba(255, 255, 255, 0.9)'
        : 'rgba(255, 255, 255, 0.72)'
      : strong
      ? HasiColors.glassBgStrong
      : HasiColors.glassBg;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: bgOverride },
        HasiShadows.card,
        style,
      ]}
    >
      {children}
    </View>
  );
};

interface PinkButtonProps {
  label: string;
  onPress: () => void;
  icon?: React.ReactNode;
  variant?: 'primary' | 'soft' | 'outline';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const PinkButton: React.FC<PinkButtonProps> = ({
  label,
  onPress,
  icon,
  variant = 'primary',
  disabled = false,
  style,
}) => {
  const { settings, recordUserActivity } = useApp();

  const handlePress = () => {
    recordUserActivity();
    triggerHapticTap(settings.advanced.typing.typingFeedback);
    onPress();
  };

  if (variant === 'primary') {
    return (
      <Pressable
        onPress={handlePress}
        disabled={disabled}
        style={({ pressed }) => [
          styles.btnWrap,
          HasiShadows.glow,
          pressed && { opacity: 0.9, transform: [{ scale: 0.985 }] },
          disabled && { opacity: 0.5 },
          style,
        ]}
      >
        <LinearGradient
          colors={[HasiColors.hotPinkSoft, HasiColors.hotPink]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.btnGradient}
        >
          {icon}
          <Text style={styles.btnPrimaryText}>{label}</Text>
        </LinearGradient>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.btnSecondary,
        variant === 'outline' && styles.btnOutline,
        pressed && { opacity: 0.85 },
        disabled && { opacity: 0.5 },
        style,
      ]}
    >
      {icon}
      <Text
        style={[
          styles.btnSecondaryText,
          variant === 'outline' && { color: HasiColors.hotPink },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: HasiColors.glassBg,
    borderWidth: 1.2,
    borderColor: HasiColors.glassBorder,
    borderRadius: HasiRadii.lg,
    padding: HasiSpacing.md,
  },
  btnWrap: {
    borderRadius: HasiRadii.pill,
    overflow: 'hidden',
  },
  btnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: HasiRadii.pill,
  },
  btnPrimaryText: {
    color: HasiColors.textWhite,
    fontSize: 14,
    fontWeight: '700',
    fontFamily: HasiTypography.roundedBold,
  },
  btnSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: HasiRadii.pill,
    backgroundColor: HasiColors.glassPink,
    borderWidth: 1,
    borderColor: HasiColors.glassBorder,
  },
  btnOutline: {
    backgroundColor: 'rgba(255,255,255,0.6)',
    borderColor: HasiColors.hotPinkLight,
  },
  btnSecondaryText: {
    color: HasiColors.deepPurple,
    fontSize: 13.5,
    fontWeight: '700',
    fontFamily: HasiTypography.roundedBold,
  },
});
