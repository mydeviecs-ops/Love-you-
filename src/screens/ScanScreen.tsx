import React, { useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Camera, ImagePlus, ScanLine, Sparkles } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard, PinkButton } from '../components/GlassCard';
import { HasiColors, HasiRadii, HasiTypography } from '../theme/theme';

export const ScanScreen: React.FC = () => {
  const { sendChatPrompt, setActiveRoute, isAiReady, openSettings, settings } =
    useApp();
  const [scannedImage, setScannedImage] = useState<{
    uri: string;
    base64: string;
    mimeType: string;
  } | null>(null);
  const [prompt, setPrompt] = useState(
    'Read any text in this scan and explain the key points clearly.'
  );
  const [statusMsg, setStatusMsg] = useState('');

  const pickFromGallery = async () => {
    setStatusMsg('');
    if (!settings.permissions.photosVideos) {
      setStatusMsg('Photos/Videos permission is disabled in Settings → App Permissions.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      base64: true,
      quality: 0.8,
    });
    if (!res.canceled && res.assets[0]?.base64) {
      const a = res.assets[0];
      setScannedImage({
        uri: a.uri,
        base64: a.base64!,
        mimeType: a.mimeType || 'image/jpeg',
      });
    }
  };

  const openCamera = async () => {
    setStatusMsg('');
    if (!settings.permissions.camera) {
      setStatusMsg('Camera permission is disabled in Settings → App Permissions.');
      return;
    }
    try {
      const res = await ImagePicker.launchCameraAsync({
        base64: true,
        quality: 0.8,
      });
      if (!res.canceled && res.assets[0]?.base64) {
        const a = res.assets[0];
        setScannedImage({
          uri: a.uri,
          base64: a.base64!,
          mimeType: a.mimeType || 'image/jpeg',
        });
      }
    } catch {
      setStatusMsg('Camera capture unavailable here — choose an image from gallery instead.');
    }
  };

  const analyzeScan = async () => {
    if (!isAiReady) {
      openSettings('Personal');
      return;
    }
    if (!scannedImage) return;
    setActiveRoute('Chat');
    await sendChatPrompt(prompt, {
      image: scannedImage,
      source: 'vision',
    });
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <GlassCard strong style={styles.heroCard}>
        <View style={styles.headerRow}>
          <View style={styles.badge}>
            <ScanLine size={22} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Smart Vision Scan</Text>
            <Text style={styles.subtitle}>
              Capture notes, pages, receipts, or photos and let Gemini 3.8 Live analyze them instantly.
            </Text>
          </View>
        </View>

        <View style={styles.btnRow}>
          <PinkButton
            label="Camera Scan"
            onPress={openCamera}
            icon={<Camera size={16} color="#FFFFFF" />}
            style={{ flex: 1 }}
          />
          <PinkButton
            label="Pick Image"
            variant="soft"
            onPress={pickFromGallery}
            icon={<ImagePlus size={16} color={HasiColors.deepPurple} />}
            style={{ flex: 1 }}
          />
        </View>

        {!!statusMsg && <Text style={styles.statusText}>{statusMsg}</Text>}
      </GlassCard>

      {scannedImage ? (
        <GlassCard strong style={styles.previewCard}>
          <Image source={{ uri: scannedImage.uri }} style={styles.previewImg} />
          <TextInput
            value={prompt}
            onChangeText={setPrompt}
            placeholder="What should Hasi look for?"
            placeholderTextColor={HasiColors.textMuted}
            style={styles.input}
          />
          <PinkButton
            label="Analyze with Gemini 3.8 Live"
            onPress={analyzeScan}
            icon={<Sparkles size={16} color="#FFFFFF" />}
          />
        </GlassCard>
      ) : (
        <GlassCard style={styles.placeholder}>
          <ScanLine size={36} color={HasiColors.hotPinkLight} />
          <Text style={styles.placeholderTitle}>No Scan Selected Yet</Text>
          <Text style={styles.placeholderSub}>
            Tap Camera Scan or Pick Image above, or switch to Documents to upload PDF/TXT/DOC files.
          </Text>
        </GlassCard>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 14,
    paddingBottom: 20,
    gap: 12,
  },
  heroCard: {
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  badge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: HasiColors.hotPink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: HasiColors.deepPurple,
    fontFamily: HasiTypography.roundedBold,
  },
  subtitle: {
    fontSize: 12,
    color: HasiColors.textSecondary,
    marginTop: 2,
    lineHeight: 17,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statusText: {
    fontSize: 12,
    color: HasiColors.warning,
    fontWeight: '700',
  },
  previewCard: {
    gap: 10,
  },
  previewImg: {
    width: '100%',
    height: 220,
    borderRadius: HasiRadii.md,
    resizeMode: 'cover',
  },
  input: {
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderRadius: HasiRadii.md,
    padding: 12,
    fontSize: 13.5,
    color: HasiColors.textPrimary,
    borderWidth: 1,
    borderColor: HasiColors.glassBorder,
  },
  placeholder: {
    alignItems: 'center',
    paddingVertical: 32,
    gap: 8,
  },
  placeholderTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: HasiColors.deepPurple,
  },
  placeholderSub: {
    fontSize: 12.5,
    color: HasiColors.textSecondary,
    textAlign: 'center',
    paddingHorizontal: 12,
  },
});
