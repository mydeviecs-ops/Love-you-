import React, { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import {
  CheckCircle2,
  Circle,
  Eye,
  FileText,
  FileUp,
  KeyRound,
  Send,
  Trash2,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard, PinkButton } from '../components/GlassCard';
import { parseDocumentBytes } from '../services/documentParser';
import { HasiColors, HasiRadii, HasiTypography } from '../theme/theme';

export const DocumentsScreen: React.FC = () => {
  const {
    documents,
    addDocument,
    toggleDocumentSelection,
    removeDocument,
    sendChatPrompt,
    setActiveRoute,
    isAiReady,
    openSettings,
  } = useApp();

  const [isParsing, setIsParsing] = useState(false);
  const [parseStatus, setParseStatus] = useState<string>('');
  const [expandedDocId, setExpandedDocId] = useState<string | null>(null);
  const [qaQuestion, setQaQuestion] = useState('');

  const handleUploadDocument = async () => {
    setParseStatus('');
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          'application/pdf',
          'text/plain',
          'text/markdown',
          'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          '*/*',
        ],
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets?.length) return;
      const asset = result.assets[0];
      setIsParsing(true);
      setParseStatus(`Reading ${asset.name}...`);

      let buffer: ArrayBuffer;
      if (Platform.OS === 'web' && asset.file) {
        buffer = await asset.file.arrayBuffer();
      } else {
        const resp = await fetch(asset.uri);
        buffer = await resp.arrayBuffer();
      }

      const ext = asset.name.split('.').pop()?.toLowerCase() || 'txt';
      const parsed = await parseDocumentBytes(
        asset.name,
        asset.mimeType || 'application/octet-stream',
        buffer
      );

      addDocument({
        id: `doc-${Date.now()}`,
        name: asset.name,
        mimeType: asset.mimeType || 'text/plain',
        extension: ext,
        sizeBytes: asset.size || buffer.byteLength,
        uploadedAt: new Date().toISOString(),
        extractedText: parsed.extractedText,
        pageCount: parsed.pageCount,
        wordCount: parsed.wordCount,
        selectedForQA: true,
      });

      setParseStatus(
        `Loaded "${asset.name}" (${parsed.wordCount} words${
          parsed.pageCount ? `, ${parsed.pageCount} pages` : ''
        }).`
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to read document.';
      setParseStatus(`Error: ${msg}`);
    } finally {
      setIsParsing(false);
    }
  };

  const handleAskAboutDocs = async () => {
    const q = qaQuestion.trim();
    if (!q) return;
    if (!isAiReady) {
      openSettings('Personal');
      return;
    }
    setQaQuestion('');
    setActiveRoute('Chat');
    await sendChatPrompt(q, {
      includeSelectedDocs: true,
      source: 'document',
    });
  };

  const selectedCount = documents.filter((d) => d.selectedForQA).length;

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      {/* Upload Card */}
      <GlassCard strong style={styles.uploadCard}>
        <View style={styles.uploadHeader}>
          <View style={styles.iconCircle}>
            <FileUp size={22} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Document Reader & Q&A</Text>
            <Text style={styles.subtitle}>
              Upload PDF, TXT, DOC, or DOCX files. Hasi extracts full text and answers accurately from your selected docs.
            </Text>
          </View>
        </View>

        <PinkButton
          label={isParsing ? 'Extracting Text...' : 'Upload PDF / TXT / DOC'}
          onPress={handleUploadDocument}
          disabled={isParsing}
          icon={
            isParsing ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <FileUp size={16} color="#FFFFFF" />
            )
          }
        />

        {!!parseStatus && <Text style={styles.parseStatus}>{parseStatus}</Text>}
      </GlassCard>

      {/* Direct Document Q&A Box */}
      <GlassCard strong style={styles.qaCard}>
        <Text style={styles.sectionHeader}>
          Ask Hasi About Selected Docs ({selectedCount})
        </Text>
        {!isAiReady && (
          <Pressable
            onPress={() => openSettings('Personal')}
            style={styles.keyWarning}
          >
            <KeyRound size={14} color={HasiColors.warning} />
            <Text style={styles.keyWarningText}>
              Gemini API Key needed for Document Q&A (Tap to configure)
            </Text>
          </Pressable>
        )}
        <View style={styles.qaInputRow}>
          <TextInput
            value={qaQuestion}
            onChangeText={setQaQuestion}
            placeholder="Ask a question grounded in your selected docs..."
            placeholderTextColor={HasiColors.textMuted}
            style={styles.qaInput}
            onSubmitEditing={handleAskAboutDocs}
          />
          <Pressable
            onPress={handleAskAboutDocs}
            style={[
              styles.qaSendBtn,
              selectedCount === 0 && { opacity: 0.45 },
            ]}
            disabled={selectedCount === 0}
          >
            <Send size={16} color="#FFFFFF" />
          </Pressable>
        </View>
      </GlassCard>

      {/* Documents List */}
      <Text style={styles.listHeading}>Uploaded Documents ({documents.length})</Text>
      {documents.map((doc) => {
        const expanded = expandedDocId === doc.id;
        return (
          <GlassCard key={doc.id} style={styles.docCard}>
            <View style={styles.docRow}>
              <Pressable
                onPress={() => toggleDocumentSelection(doc.id)}
                style={styles.selectToggle}
              >
                {doc.selectedForQA ? (
                  <CheckCircle2 size={21} color={HasiColors.hotPink} />
                ) : (
                  <Circle size={21} color={HasiColors.textMuted} />
                )}
              </Pressable>

              <View style={{ flex: 1 }}>
                <Text style={styles.docName}>{doc.name}</Text>
                <Text style={styles.docMeta}>
                  {doc.extension.toUpperCase()} • {doc.wordCount} words
                  {doc.pageCount ? ` • ${doc.pageCount} pages` : ''}
                </Text>
              </View>

              <Pressable
                onPress={() =>
                  setExpandedDocId(expanded ? null : doc.id)
                }
                style={styles.smallBtn}
              >
                <Eye size={16} color={HasiColors.deepPurple} />
              </Pressable>

              <Pressable
                onPress={() => removeDocument(doc.id)}
                style={styles.smallBtn}
              >
                <Trash2 size={16} color={HasiColors.error} />
              </Pressable>
            </View>

            {expanded && (
              <View style={styles.previewBox}>
                <View style={styles.previewHeader}>
                  <FileText size={13} color={HasiColors.hotPink} />
                  <Text style={styles.previewTitle}>Extracted Text Preview</Text>
                </View>
                <ScrollView style={styles.previewScroll} nestedScrollEnabled>
                  <Text style={styles.previewText}>{doc.extractedText}</Text>
                </ScrollView>
              </View>
            )}
          </GlassCard>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 14,
    paddingBottom: 22,
    gap: 12,
  },
  uploadCard: {
    gap: 12,
  },
  uploadHeader: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: HasiColors.hotPink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16.5,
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
  parseStatus: {
    fontSize: 12,
    color: HasiColors.deepPurple,
    fontWeight: '700',
  },
  qaCard: {
    gap: 8,
  },
  sectionHeader: {
    fontSize: 14,
    fontWeight: '800',
    color: HasiColors.deepPurple,
  },
  keyWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: HasiColors.warningBg,
    padding: 8,
    borderRadius: HasiRadii.sm,
  },
  keyWarningText: {
    fontSize: 12,
    color: HasiColors.warning,
    fontWeight: '700',
    flex: 1,
  },
  qaInputRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  qaInput: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.86)',
    borderRadius: HasiRadii.pill,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 13.5,
    color: HasiColors.textPrimary,
    borderWidth: 1,
    borderColor: HasiColors.glassBorder,
  },
  qaSendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: HasiColors.hotPink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listHeading: {
    fontSize: 13.5,
    fontWeight: '800',
    color: HasiColors.deepPurple,
    marginLeft: 4,
  },
  docCard: {
    gap: 10,
  },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  selectToggle: {
    padding: 2,
  },
  docName: {
    fontSize: 14,
    fontWeight: '800',
    color: HasiColors.deepPurple,
  },
  docMeta: {
    fontSize: 11.5,
    color: HasiColors.textMuted,
    marginTop: 2,
  },
  smallBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.8)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewBox: {
    backgroundColor: 'rgba(255,255,255,0.72)',
    borderRadius: HasiRadii.md,
    padding: 10,
    gap: 6,
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  previewTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: HasiColors.hotPink,
  },
  previewScroll: {
    maxHeight: 160,
  },
  previewText: {
    fontSize: 12,
    color: HasiColors.textPrimary,
    lineHeight: 17,
  },
});
