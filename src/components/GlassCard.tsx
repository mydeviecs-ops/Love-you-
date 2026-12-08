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
  return (
    <View
      style={[
        styles.card,
        strong && styles.cardStrong,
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
  if (variant === 'primary') {
    return (
      <Pressable
        onPress={onPress}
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
      onPress={onPress}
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
  cardStrong: {
    backgroundColor: HasiColors.glassBgStrong,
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
