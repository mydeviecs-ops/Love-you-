import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImagePlus, Sparkles, Trash2 } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard, PinkButton } from '../components/GlassCard';
import { HasiColors, HasiRadii } from '../theme/theme';

export const PhotosScreen: React.FC = () => {
  const {
    photos,
    addPhoto,
    removePhoto,
    sendChatPrompt,
    setActiveRoute,
    isAiReady,
    openSettings,
  } = useApp();

  const handleUploadPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      base64: true,
      quality: 0.75,
    });
    if (!res.canceled && res.assets[0]) {
      const a = res.assets[0];
      addPhoto({
        title: a.fileName || 'My Pastel Photo',
        uri: a.uri,
        base64: a.base64 || undefined,
        mimeType: a.mimeType || 'image/jpeg',
        accentColor: '#FFD6F0',
        caption: 'Uploaded to Hasi Photos',
      });
    }
  };

  const askAboutPhoto = async (photo: (typeof photos)[number]) => {
    if (!isAiReady) {
      openSettings('Personal');
      return;
    }
    setActiveRoute('Chat');
    if (photo.base64) {
      await sendChatPrompt(
        `Describe this photo ("${photo.title}") and share a sweet caption for it.`,
        {
          image: {
            base64: photo.base64,
            mimeType: photo.mimeType || 'image/jpeg',
            uri: photo.uri,
          },
          source: 'vision',
        }
      );
    } else {
      await sendChatPrompt(
        `Suggest 3 dreamy pastel photo captions for "${photo.title}: ${photo.caption}".`
      );
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <GlassCard strong style={styles.topCard}>
        <Text style={styles.title}>Photos & Visual Moments</Text>
        <Text style={styles.sub}>
          Save dreamy memories or upload a photo for Hasi (Gemini 3.8 Live) to describe and caption.
        </Text>
        <PinkButton
          label="Add Photo from Device"
          onPress={handleUploadPhoto}
          icon={<ImagePlus size={16} color="#FFFFFF" />}
        />
      </GlassCard>

      <View style={styles.grid}>
        {photos.map((p) => (
          <GlassCard key={p.id} style={styles.photoCard}>
            {p.uri ? (
              <Image source={{ uri: p.uri }} style={styles.photoImg} />
            ) : (
              <View
                style={[styles.moodTile, { backgroundColor: p.accentColor }]}
              >
                <Sparkles size={28} color={HasiColors.hotPink} />
              </View>
            )}
            <Text style={styles.photoTitle} numberOfLines={1}>
              {p.title}
            </Text>
            <Text style={styles.photoCaption} numberOfLines={2}>
              {p.caption}
            </Text>
            <View style={styles.photoActions}>
              <Pressable
                onPress={() => askAboutPhoto(p)}
                style={styles.askBtn}
              >
                <Sparkles size={12} color="#FFFFFF" />
                <Text style={styles.askBtnText}>Ask Hasi</Text>
              </Pressable>
              <Pressable onPress={() => removePhoto(p.id)}>
                <Trash2 size={15} color={HasiColors.error} />
              </Pressable>
            </View>
          </GlassCard>
        ))}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 14,
    paddingBottom: 20,
    gap: 12,
  },
  topCard: {
    gap: 8,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: HasiColors.deepPurple,
  },
  sub: {
    fontSize: 12.5,
    color: HasiColors.textSecondary,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  photoCard: {
    width: '48.3%',
    padding: 10,
    gap: 6,
  },
  photoImg: {
    width: '100%',
    height: 110,
    borderRadius: HasiRadii.md,
  },
  moodTile: {
    width: '100%',
    height: 110,
    borderRadius: HasiRadii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: HasiColors.deepPurple,
  },
  photoCaption: {
    fontSize: 11.5,
    color: HasiColors.textMuted,
  },
  photoActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  askBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: HasiColors.hotPink,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: HasiRadii.pill,
  },
  askBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
});
