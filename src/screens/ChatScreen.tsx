import React, { useRef, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {
  FileText,
  ImagePlus,
  KeyRound,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard, PinkButton } from '../components/GlassCard';
import { HasiColors, HasiRadii, HasiTypography } from '../theme/theme';

export const ChatScreen: React.FC = () => {
  const {
    isAiReady,
    openSettings,
    messages,
    clearMessages,
    sendChatPrompt,
    documents,
    isMicStreaming,
    startVoiceListening,
    stopVoiceListening,
    setActiveRoute,
    settings,
  } = useApp();

  const fontScale =
    settings.advanced.appearance.fontSize === 'Compact'
      ? 0.92
      : settings.advanced.appearance.fontSize === 'Large'
      ? 1.12
      : 1;

  const [inputText, setInputText] = useState('');
  const [useDocs, setUseDocs] = useState(true);
  const [pendingImage, setPendingImage] = useState<{
    base64: string;
    mimeType: string;
    uri: string;
  } | null>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const selectedDocsCount = documents.filter((d) => d.selectedForQA).length;

  const handlePickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      base64: true,
      quality: 0.75,
    });
    if (!result.canceled && result.assets[0]?.base64) {
      const asset = result.assets[0];
      setPendingImage({
        base64: asset.base64!,
        mimeType: asset.mimeType || 'image/jpeg',
        uri: asset.uri,
      });
    }
  };

  const handleSend = async () => {
    if (!inputText.trim() && !pendingImage) return;
    const text = inputText;
    const img = pendingImage;
    setInputText('');
    setPendingImage(null);
    await sendChatPrompt(text, {
      includeSelectedDocs: useDocs,
      image: img || undefined,
      source: img ? 'vision' : useDocs && selectedDocsCount > 0 ? 'document' : 'text',
    });
  };

  return (
    <View style={styles.root}>
      {/* Top Toolbar */}
      <View style={styles.topTools}>
        <Pressable
          onPress={() => setUseDocs((v) => !v)}
          style={[styles.toolChip, useDocs && styles.toolChipActive]}
        >
          <FileText
            size={13}
            color={useDocs ? '#FFFFFF' : HasiColors.deepPurple}
          />
          <Text
            style={[
              styles.toolChipText,
              useDocs && { color: '#FFFFFF' },
            ]}
          >
            Docs Context ({selectedDocsCount})
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setActiveRoute('Documents')}
          style={styles.toolChip}
        >
          <Text style={styles.toolChipText}>Manage Docs</Text>
        </Pressable>

        {messages.length > 0 && (
          <Pressable onPress={clearMessages} style={styles.toolChip}>
            <Trash2 size={13} color={HasiColors.error} />
          </Pressable>
        )}
      </View>

      {!isAiReady && (
        <GlassCard strong style={styles.keyAlert}>
          <KeyRound size={18} color={HasiColors.warning} />
          <Text style={styles.keyAlertText}>
            Save & verify your Gemini API key in Settings to activate Gemini 3.8 Live.
          </Text>
          <PinkButton
            label="Settings"
            onPress={() => openSettings('Personal')}
          />
        </GlassCard>
      )}

      {/* Messages Feed */}
      <ScrollView
        ref={scrollRef}
        onContentSizeChange={() =>
          scrollRef.current?.scrollToEnd({ animated: true })
        }
        contentContainerStyle={styles.messagesList}
        showsVerticalScrollIndicator={false}
      >
        {messages.length === 0 ? (
          <GlassCard style={styles.emptyCard}>
            <Sparkles size={26} color={HasiColors.hotPink} />
            <Text style={styles.emptyTitle}>Gemini 3.8 Live Chat</Text>
            <Text style={styles.emptySub}>
              Ask questions, hold real-time voice conversations, attach images, or query your uploaded PDF/TXT/DOC files.
            </Text>
          </GlassCard>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            const isSystem = msg.role === 'system';
            const isActionNote = isSystem && msg.text.startsWith('⚡');
            return (
              <View
                key={msg.id}
                style={[
                  styles.bubbleWrap,
                  isUser
                    ? styles.alignRight
                    : isSystem
                    ? styles.alignCenter
                    : styles.alignLeft,
                ]}
              >
                <View
                  style={[
                    styles.bubble,
                    isUser
                      ? styles.userBubble
                      : isActionNote
                      ? styles.actionBubble
                      : isSystem
                      ? styles.systemBubble
                      : styles.hasiBubble,
                  ]}
                >
                  {msg.imageUri && (
                    <Image
                      source={{ uri: msg.imageUri }}
                      style={styles.msgImage}
                    />
                  )}
                  {msg.attachedDocNames && msg.attachedDocNames.length > 0 && (
                    <Text style={styles.docTag}>
                      📎 {msg.attachedDocNames.join(', ')}
                    </Text>
                  )}
                  <Text
                    style={[
                      styles.msgText,
                      { fontSize: 13.5 * fontScale },
                      isUser && { color: '#FFFFFF' },
                      isActionNote && {
                        color: HasiColors.deepPurple,
                        fontSize: 12,
                        fontWeight: '700',
                      },
                      isSystem &&
                        !isActionNote && {
                          color: HasiColors.error,
                          fontSize: 12,
                        },
                    ]}
                  >
                    {msg.text}
                  </Text>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Pending Image Preview */}
      {pendingImage && (
        <View style={styles.previewRow}>
          <Image source={{ uri: pendingImage.uri }} style={styles.previewThumb} />
          <Text style={styles.previewLabel}>Image attached</Text>
          <Pressable onPress={() => setPendingImage(null)}>
            <Trash2 size={16} color={HasiColors.error} />
          </Pressable>
        </View>
      )}

      {/* Composer */}
      <View style={styles.composerWrap}>
        <GlassCard strong style={styles.composer}>
          <Pressable onPress={handlePickImage} style={styles.iconBtn}>
            <ImagePlus size={18} color={HasiColors.deepPurple} />
          </Pressable>

          <TextInput
            value={inputText}
            onChangeText={setInputText}
            placeholder="Message Gemini 3.8 Live..."
            placeholderTextColor={HasiColors.textMuted}
            style={styles.input}
            onSubmitEditing={
              settings.advanced.typing.autoSendOnEnter ? handleSend : undefined
            }
          />

          <Pressable
            onPress={() =>
              isMicStreaming ? stopVoiceListening() : startVoiceListening()
            }
            style={[
              styles.iconBtn,
              isMicStreaming && { backgroundColor: '#FFE0F2' },
            ]}
          >
            {isMicStreaming ? (
              <MicOff size={18} color={HasiColors.hotPink} />
            ) : (
              <Mic size={18} color={HasiColors.hotPink} />
            )}
          </Pressable>

          <Pressable onPress={handleSend} style={styles.sendBtn}>
            <Send size={16} color="#FFFFFF" />
          </Pressable>
        </GlassCard>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topTools: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingBottom: 6,
  },
  toolChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: HasiRadii.pill,
    backgroundColor: 'rgba(255,255,255,0.75)',
    borderWidth: 1,
    borderColor: HasiColors.glassBorder,
  },
  toolChipActive: {
    backgroundColor: HasiColors.hotPink,
    borderColor: HasiColors.hotPink,
  },
  toolChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: HasiColors.deepPurple,
  },
  keyAlert: {
    marginHorizontal: 14,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
  },
  keyAlertText: {
    flex: 1,
    fontSize: 12,
    color: HasiColors.textPrimary,
    fontWeight: '600',
  },
  messagesList: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 10,
  },
  emptyCard: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 26,
    marginTop: 20,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: HasiColors.deepPurple,
  },
  emptySub: {
    fontSize: 12.5,
    color: HasiColors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  bubbleWrap: {
    width: '100%',
    flexDirection: 'row',
  },
  alignRight: {
    justifyContent: 'flex-end',
  },
  alignLeft: {
    justifyContent: 'flex-start',
  },
  alignCenter: {
    justifyContent: 'center',
  },
  bubble: {
    maxWidth: '84%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 5,
  },
  userBubble: {
    backgroundColor: HasiColors.hotPink,
    borderBottomRightRadius: 6,
  },
  hasiBubble: {
    backgroundColor: HasiColors.glassBgStrong,
    borderWidth: 1,
    borderColor: HasiColors.glassBorder,
    borderBottomLeftRadius: 6,
  },
  systemBubble: {
    backgroundColor: 'rgba(255, 235, 238, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(220, 38, 38, 0.25)',
  },
  actionBubble: {
    backgroundColor: 'rgba(243, 232, 255, 0.94)',
    borderWidth: 1,
    borderColor: 'rgba(124, 58, 237, 0.28)',
  },
  msgText: {
    fontSize: 13.5,
    color: HasiColors.textPrimary,
    lineHeight: 19,
    fontFamily: HasiTypography.roundedRegular,
  },
  docTag: {
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.9)',
  },
  msgImage: {
    width: 170,
    height: 120,
    borderRadius: 12,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 6,
    padding: 6,
    borderRadius: HasiRadii.md,
    backgroundColor: 'rgba(255,255,255,0.85)',
  },
  previewThumb: {
    width: 34,
    height: 34,
    borderRadius: 8,
  },
  previewLabel: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: HasiColors.deepPurple,
  },
  composerWrap: {
    paddingHorizontal: 14,
    paddingBottom: 6,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: HasiRadii.pill,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: HasiColors.textPrimary,
    paddingVertical: 6,
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: HasiColors.hotPink,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
