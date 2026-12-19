import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { CheckCircle2, Package, X } from 'lucide-react-native';
import { GlassCard, PinkButton } from './GlassCard';
import { ApkBuildBannerState } from '../services/creationEngineService';
import { installNativeApkFile } from '../services/nativeHasiBridge';
import { HasiColors, HasiRadii } from '../theme/theme';

interface ApkReadyBannerProps {
  banner: ApkBuildBannerState | null;
  onDismiss: () => void;
}

export const ApkReadyBanner: React.FC<ApkReadyBannerProps> = ({ banner, onDismiss }) => {
  const [showDetails, setShowDetails] = useState(false);

  if (!banner) return null;

  const handleInstall = async () => {
    if (!banner.apkPath) return;
    const res = await installNativeApkFile(banner.apkPath);
    if (res === 'NEED_INSTALL_PERMISSION') {
      Alert.alert(
        'Install Permission Needed',
        'Please allow "Install unknown apps" for Hasi, then tap Install APK again.'
      );
    } else if (res === 'INVALID_FILE' || res === 'INVALID_APK') {
      Alert.alert('Invalid APK', 'The APK file could not be verified.');
    }
  };

  const handleShare = async () => {
    if (!banner.apkPath) return;
    await Share.share({
      title: `${banner.appName}.apk`,
      message: `Hasi built ${banner.appName} APK`,
      url: banner.apkPath,
    }).catch(() => {});
  };

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <GlassCard strong style={styles.card}>
        <View style={styles.header}>
          <View style={styles.titleRow}>
            {banner.status === 'building' ? (
              <ActivityIndicator size="small" color={HasiColors.hotPink} />
            ) : (
              <CheckCircle2
                size={18}
                color={banner.status === 'ready' ? HasiColors.success : '#DC2626'}
              />
            )}
            <Text style={styles.title}>
              {banner.status === 'ready'
                ? 'APK Ready Successfully'
                : banner.status === 'building'
                ? 'Building Android APK...'
                : 'APK Build Failed'}
            </Text>
          </View>
          <Pressable onPress={onDismiss} hitSlop={8}>
            <X size={18} color={HasiColors.textMuted} />
          </Pressable>
        </View>

        <Text style={styles.meta}>
          App Name: {banner.appName} • {banner.stageText}
        </Text>

        {showDetails && (
          <View style={styles.detailsBox}>
            <Text style={styles.detailText}>
              Package: {banner.packageName || 'com.hasi.generatedapp'}
            </Text>
            {banner.sizeBytes ? (
              <Text style={styles.detailText}>
                Size: {(banner.sizeBytes / (1024 * 1024)).toFixed(2)} MB
              </Text>
            ) : null}
            {banner.errorMessage ? (
              <Text style={[styles.detailText, { color: '#DC2626' }]}>
                {banner.errorMessage}
              </Text>
            ) : null}
          </View>
        )}

        {banner.status === 'ready' && banner.apkPath && (
          <View style={styles.actions}>
            <PinkButton
              label="Install APK"
              onPress={handleInstall}
              icon={<Package size={14} color="#FFFFFF" />}
            />
            <PinkButton label="Share APK" variant="soft" onPress={handleShare} />
            <PinkButton
              label={showDetails ? 'Hide Details' : 'View Details'}
              variant="outline"
              onPress={() => setShowDetails((v) => !v)}
            />
          </View>
        )}
      </GlassCard>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: 56,
    left: 12,
    right: 12,
    zIndex: 50,
  },
  card: {
    gap: 8,
    borderRadius: HasiRadii.lg,
    borderWidth: 1.5,
    borderColor: HasiColors.hotPinkLight,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 14.5,
    fontWeight: '800',
    color: HasiColors.deepPurple,
  },
  meta: {
    fontSize: 12.5,
    fontWeight: '600',
    color: HasiColors.textSecondary,
  },
  detailsBox: {
    padding: 8,
    borderRadius: HasiRadii.sm,
    backgroundColor: 'rgba(255,255,255,0.7)',
    gap: 2,
  },
  detailText: {
    fontSize: 11.5,
    color: HasiColors.deepPurple,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 2,
  },
});
