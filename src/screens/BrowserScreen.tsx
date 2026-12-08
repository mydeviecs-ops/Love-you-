import React, { useState } from 'react';
import {
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ExternalLink, Globe, Search, Sparkles } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard, PinkButton } from '../components/GlassCard';
import { HasiColors, HasiRadii } from '../theme/theme';

const BOOKMARKS = [
  { label: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Main_Page' },
  { label: 'Google AI Docs', url: 'https://ai.google.dev/gemini-api/docs/live' },
  { label: 'MDN Web Docs', url: 'https://developer.mozilla.org/' },
];

export const BrowserScreen: React.FC = () => {
  const { sendChatPrompt, setActiveRoute, isAiReady, openSettings } = useApp();
  const [urlInput, setUrlInput] = useState('https://en.wikipedia.org/wiki/Main_Page');
  const [activeUrl, setActiveUrl] = useState('https://en.wikipedia.org/wiki/Main_Page');

  const navigate = (raw?: string) => {
    const target = (raw ?? urlInput).trim();
    if (!target) return;
    const normalized =
      target.startsWith('http://') || target.startsWith('https://')
        ? target
        : target.includes('.')
        ? `https://${target}`
        : `https://www.google.com/search?q=${encodeURIComponent(target)}`;
    setUrlInput(normalized);
    setActiveUrl(normalized);
  };

  const handleSummarizeWithHasi = async () => {
    if (!isAiReady) {
      openSettings('Personal');
      return;
    }
    setActiveRoute('Chat');
    await sendChatPrompt(
      `Help me understand and summarize key topics related to this webpage/query: ${activeUrl}`
    );
  };

  return (
    <View style={styles.root}>
      <View style={styles.barWrap}>
        <GlassCard strong style={styles.addressCard}>
          <Globe size={16} color={HasiColors.hotPink} />
          <TextInput
            value={urlInput}
            onChangeText={setUrlInput}
            placeholder="Enter URL or search topic..."
            placeholderTextColor={HasiColors.textMuted}
            style={styles.urlInput}
            autoCapitalize="none"
            onSubmitEditing={() => navigate()}
          />
          <Pressable onPress={() => navigate()} style={styles.goBtn}>
            <Search size={15} color="#FFFFFF" />
          </Pressable>
          <Pressable
            onPress={() => Linking.openURL(activeUrl)}
            style={styles.extBtn}
          >
            <ExternalLink size={15} color={HasiColors.deepPurple} />
          </Pressable>
        </GlassCard>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.bookmarksRow}
        >
          {BOOKMARKS.map((bm) => (
            <Pressable
              key={bm.label}
              onPress={() => navigate(bm.url)}
              style={styles.bmChip}
            >
              <Text style={styles.bmText}>{bm.label}</Text>
            </Pressable>
          ))}
          <Pressable
            onPress={handleSummarizeWithHasi}
            style={[styles.bmChip, { backgroundColor: HasiColors.hotPink }]}
          >
            <Sparkles size={12} color="#FFFFFF" />
            <Text style={[styles.bmText, { color: '#FFFFFF' }]}>
              Ask Hasi About Page
            </Text>
          </Pressable>
        </ScrollView>
      </View>

      <View style={styles.frameWrap}>
        <GlassCard strong style={styles.frameCard}>
          {Platform.OS === 'web' ? (
            <iframe
              src={activeUrl}
              title="Hasi Browser"
              style={{
                width: '100%',
                height: '100%',
                border: 'none',
                borderRadius: 16,
                backgroundColor: '#FFFFFF',
              }}
            />
          ) : (
            <View style={styles.nativeFallback}>
              <Globe size={34} color={HasiColors.hotPink} />
              <Text style={styles.fallbackTitle}>Ready to Open Page</Text>
              <Text style={styles.fallbackUrl}>{activeUrl}</Text>
              <PinkButton
                label="Open in System Browser"
                onPress={() => Linking.openURL(activeUrl)}
              />
            </View>
          )}
        </GlassCard>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    gap: 8,
  },
  barWrap: {
    paddingHorizontal: 14,
    gap: 8,
  },
  addressCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: HasiRadii.pill,
  },
  urlInput: {
    flex: 1,
    fontSize: 13,
    color: HasiColors.textPrimary,
    paddingVertical: 6,
  },
  goBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: HasiColors.hotPink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  extBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookmarksRow: {
    gap: 8,
  },
  bmChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: HasiRadii.pill,
    backgroundColor: 'rgba(255,255,255,0.78)',
    borderWidth: 1,
    borderColor: HasiColors.glassBorder,
  },
  bmText: {
    fontSize: 12,
    fontWeight: '700',
    color: HasiColors.deepPurple,
  },
  frameWrap: {
    flex: 1,
    paddingHorizontal: 14,
    paddingBottom: 10,
  },
  frameCard: {
    flex: 1,
    padding: 6,
    overflow: 'hidden',
  },
  nativeFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 20,
  },
  fallbackTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: HasiColors.deepPurple,
  },
  fallbackUrl: {
    fontSize: 12,
    color: HasiColors.textSecondary,
    textAlign: 'center',
  },
});
