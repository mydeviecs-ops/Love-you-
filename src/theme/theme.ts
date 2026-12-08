import { Platform } from 'react-native';

/**
 * Single source of truth for Hasi's soft pastel pink dreamy palette,
 * typography, spacing, border radii, and glassmorphic panel styles.
 */
export const HasiColors = {
  // Primary Splash & ThemeBackground Gradient
  gradientTop: '#FFD6F0',
  gradientMiddle: '#F8B8E8',
  gradientBottom: '#FCE4F6',

  // Alternate theme presets (configurable in Advanced Settings)
  themes: {
    pastelPink: ['#FFD6F0', '#F8B8E8', '#FCE4F6'] as const,
    lavenderDream: ['#EAD6FF', '#DFC0FA', '#F4E8FF'] as const,
    peachBlossom: ['#FFE0D6', '#F8C4C8', '#FFF0EC'] as const,
  },

  // Brand & Accent Colors
  hotPink: '#E91E8C',
  hotPinkSoft: '#F45BA8',
  hotPinkLight: '#FF8AC6',
  deepPurple: '#4A148C',
  purpleMid: '#6A1B9A',
  purpleSoft: '#8E44AD',
  darkNavy: '#1B254B',
  goldCrown: '#F5B82E',
  goldGlow: '#FFD966',

  // Glassmorphic & Card Surfaces
  glassBg: 'rgba(255, 255, 255, 0.56)',
  glassBgStrong: 'rgba(255, 255, 255, 0.78)',
  glassPink: 'rgba(255, 224, 244, 0.65)',
  glassBorder: 'rgba(255, 255, 255, 0.72)',
  glassShadow: 'rgba(233, 30, 140, 0.14)',

  // Text Colors
  textPrimary: '#2D1640',
  textSecondary: '#5D3D75',
  textMuted: '#8B6BA3',
  textWhite: '#FFFFFF',

  // Semantic Status Colors
  success: '#16A34A',
  successBg: 'rgba(22, 163, 74, 0.14)',
  warning: '#D97706',
  warningBg: 'rgba(217, 119, 6, 0.14)',
  error: '#DC2626',
  errorBg: 'rgba(220, 38, 38, 0.14)',
  info: '#7C3AED',
  infoBg: 'rgba(124, 58, 237, 0.14)',

  // Decorative Elements
  cloudWhite: 'rgba(255, 255, 255, 0.78)',
  cloudSoft: 'rgba(255, 245, 252, 0.65)',
  sparkleWhite: '#FFFFFF',
  heartGlow: '#FF6EC7',
};

export const HasiTypography = {
  // Rounded UI font stack across web, iOS, and Android
  roundedRegular: Platform.select({
    web: '"Quicksand", "Nunito", "Segoe UI", system-ui, sans-serif',
    ios: 'Avenir Next',
    android: 'sans-serif',
    default: 'sans-serif',
  }),
  roundedBold: Platform.select({
    web: '"Quicksand", "Nunito", "Segoe UI", system-ui, sans-serif',
    ios: 'AvenirNext-Bold',
    android: 'sans-serif-medium',
    default: 'sans-serif',
  }),
  scriptFont: Platform.select({
    web: '"Pacifico", "Great Vibes", "Brush Script MT", cursive',
    ios: 'Snell Roundhand',
    android: 'cursive',
    default: 'cursive',
  }),
  handwritingItalic: Platform.select({
    web: '"Dancing Script", "Georgia", cursive',
    ios: 'SnellRoundhand-Bold',
    android: 'serif',
    default: 'serif',
  }),
};

export const HasiRadii = {
  sm: 12,
  md: 18,
  lg: 24,
  xl: 30,
  pill: 999,
};

export const HasiSpacing = {
  xs: 6,
  sm: 10,
  md: 16,
  lg: 22,
  xl: 28,
};

export const HasiShadows = {
  card: Platform.select({
    web: {
      boxShadow: '0px 8px 24px rgba(233, 30, 140, 0.12)',
    },
    default: {
      shadowColor: '#E91E8C',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.14,
      shadowRadius: 14,
      elevation: 5,
    },
  }),
  glow: Platform.select({
    web: {
      boxShadow: '0px 6px 22px rgba(233, 30, 140, 0.34)',
    },
    default: {
      shadowColor: '#E91E8C',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.32,
      shadowRadius: 16,
      elevation: 8,
    },
  }),
};
