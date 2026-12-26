import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Download, Trash2, Volume2, CheckCircle2, AlertCircle } from 'lucide-react-native';
import { GlassCard, PinkButton } from './GlassCard';
import {
  clearMithiModelCache,
  downloadAndCacheMithiModel,
  getMithiPreviewSample,
  getMithiStatus,
  getSavedMithiModel,
  getSavedMithiVoice,
  MITHI_FEMALE_VOICES,
  MITHI_MODELS,
  MithiEngineStatus,
  MithiLangCode,
  MithiModelVariant,
  MithiVoiceId,
  saveMithiModel,
  saveMithiVoice,
} from '../services/mithiTtsService';
import { speakWithLangNative } from '../services/nativeHasiBridge';
import { HasiColors, HasiRadii } from '../theme/theme';

export const MithiTtsCard: React.FC = () => {
  const [selectedModel, setSelectedModel] = useState<MithiModelVariant>('mithi-v1-edge');
  const [selectedVoice, setSelectedVoice] = useState<MithiVoiceId>('charvi');
  const [previewLang, setPreviewLang] = useState<MithiLangCode>('bn');
  const [status, setStatus] = useState<MithiEngineStatus | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [progressPct, setProgressPct] = useState(0);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    (async () => {
      const [m, v, st] = await Promise.all([
        getSavedMithiModel(),
        getSavedMithiVoice(),
        getMithiStatus(),
      ]);
      setSelectedModel(m);
      setSelectedVoice(v);
      setStatus(st);
    })();
  }, []);

  const handleSelectModel = async (variant: MithiModelVariant) => {
    setSelectedModel(variant);
    await saveMithiModel(variant);
  };

  const handleSelectVoice = async (voice: MithiVoiceId) => {
    setSelectedVoice(voice);
    await saveMithiVoice(voice);
  };

  const handleDownload = async () => {
    setDownloading(true);
    setProgressPct(0);
    setFeedback('');
    setProgressText(`Preparing ${MITHI_MODELS[selectedModel].label}...`);
    try {
      const res = await downloadAndCacheMithiModel(selectedModel, (evt) => {
        setProgressPct(evt.percent);
        setProgressText(`Downloading ${evt.file} (${evt.index}/${evt.total}) — ${evt.percent}%`);
      });
      setStatus(res.status);
      setFeedback(res.message);
    } finally {
      setDownloading(false);
    }
  };

  const handleClear = async () => {
    await clearMithiModelCache();
    const st = await getMithiStatus();
    setStatus(st);
    setProgressPct(0);
    setProgressText('');
    setFeedback('Local Mithi model cache cleared.');
  };

  const handlePreview = async () => {
    const sample = getMithiPreviewSample(selectedVoice, previewLang);
    const voiceMeta = MITHI_FEMALE_VOICES.find((v) => v.id === selectedVoice);
    setFeedback(
      `Previewing ${voiceMeta?.name || selectedVoice} (${previewLang.toUpperCase()}) via Android TTS fallback (offline Mithi synthesis awaits native espeak-ng + SentencePiece NDK libs).`
    );
    await speakWithLangNative(sample, previewLang);
  };

  return (
    <GlassCard strong style={styles.card}>
      <Text style={styles.title}>Oomni Mithi v1 Edge (Open-Source • Apache-2.0)</Text>
      <Text style={styles.hint}>
        Female voices only (Charvi, Ahana, Vaidehi, Malini, Jahnavi) for Bengali, Hindi & English. Downloads official ONNX weights from Hugging Face and verifies sessions on ONNX Runtime 1.20.0.
      </Text>

      {/* Model Variant Selector */}
      <Text style={styles.label}>Model Variant</Text>
      <View style={styles.row}>
        {(['mithi-v1-edge', 'mithi-tiny'] as MithiModelVariant[]).map((variant) => {
          const info = MITHI_MODELS[variant];
          const active = selectedModel === variant;
          return (
            <Pressable
              key={variant}
              onPress={() => handleSelectModel(variant)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && { color: '#FFFFFF' }]}>
                {variant === 'mithi-v1-edge' ? 'Mithi v1 Edge (38.9 MB)' : 'Mithi Tiny (12.2 MB)'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Status Banner */}
      {status && (
        <View
          style={[
            styles.statusBox,
            {
              backgroundColor: status.downloaded
                ? 'rgba(16,185,129,0.1)'
                : 'rgba(233,30,140,0.08)',
            },
          ]}
        >
          {status.downloaded ? (
            <CheckCircle2 size={16} color={HasiColors.success} />
          ) : (
            <AlertCircle size={16} color={HasiColors.hotPink} />
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.statusTitle}>
              {status.downloaded
                ? `Cached: ${status.variant} • ${status.totalSizeMb} MB • ${status.loadedSessions} ONNX sessions verified`
                : `Not downloaded yet • ONNX Runtime 1.20.0: ${status.onnxRuntimeReady ? 'Ready' : 'Android only'}`}
            </Text>
            <Text style={styles.statusSub}>{status.pipelineNote}</Text>
          </View>
        </View>
      )}

      {/* Download / Progress / Clear */}
      {downloading && (
        <View style={{ gap: 6 }}>
          <View style={styles.progressRow}>
            <ActivityIndicator size="small" color={HasiColors.hotPink} />
            <Text style={styles.progressLabel}>{progressText}</Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.max(4, progressPct)}%` }]} />
          </View>
        </View>
      )}

      <View style={styles.row}>
        <PinkButton
          label={downloading ? 'Downloading...' : status?.downloaded ? 'Re-verify / Update' : 'Download & Cache Model'}
          onPress={handleDownload}
          disabled={downloading}
          icon={<Download size={15} color="#FFFFFF" />}
          style={{ flex: 1 }}
        />
        {status?.downloaded && (
          <PinkButton
            label="Clear"
            variant="outline"
            onPress={handleClear}
            disabled={downloading}
            icon={<Trash2 size={15} color={HasiColors.hotPink} />}
          />
        )}
      </View>

      {/* Female Voices Only */}
      <Text style={styles.label}>Female Voices (5)</Text>
      <View style={{ gap: 6 }}>
        {MITHI_FEMALE_VOICES.map((v) => {
          const active = selectedVoice === v.id;
          return (
            <Pressable
              key={v.id}
              onPress={() => handleSelectVoice(v.id)}
              style={[styles.voiceRow, active && styles.voiceRowActive]}
            >
              <Volume2 size={16} color={active ? '#FFFFFF' : HasiColors.hotPink} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.voiceName, active && { color: '#FFFFFF' }]}>
                  ♀ {v.name}
                </Text>
                <Text style={[styles.voiceStyle, active && { color: 'rgba(255,255,255,0.9)' }]}>
                  {v.style}
                </Text>
              </View>
              <Text style={[styles.voiceBadge, active && { color: '#FFFFFF' }]}>
                {active ? 'Selected' : 'Select'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Preview Language Selector */}
      <Text style={styles.label}>Preview Language</Text>
      <View style={styles.row}>
        {([
          { code: 'bn' as const, label: 'Bengali' },
          { code: 'hi' as const, label: 'Hindi' },
          { code: 'en' as const, label: 'English' },
        ]).map((l) => {
          const active = previewLang === l.code;
          return (
            <Pressable
              key={l.code}
              onPress={() => setPreviewLang(l.code)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && { color: '#FFFFFF' }]}>{l.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <PinkButton
        label={`Preview ${MITHI_FEMALE_VOICES.find((v) => v.id === selectedVoice)?.name || 'Voice'} (${previewLang.toUpperCase()})`}
        variant="soft"
        onPress={handlePreview}
        icon={<Volume2 size={15} color={HasiColors.deepPurple} />}
      />

      {!!feedback && <Text style={styles.feedback}>{feedback}</Text>}
    </GlassCard>
  );
};

const styles = StyleSheet.create({
  card: { gap: 10 },
  title: { fontSize: 15.5, fontWeight: '800', color: HasiColors.deepPurple },
  hint: { fontSize: 12, color: HasiColors.textSecondary, lineHeight: 17 },
  label: { fontSize: 12, fontWeight: '800', color: HasiColors.deepPurple, marginTop: 2 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: HasiRadii.pill,
    backgroundColor: 'rgba(255,255,255,0.8)',
    borderWidth: 1,
    borderColor: HasiColors.glassBorder,
  },
  chipActive: {
    backgroundColor: HasiColors.hotPink,
    borderColor: HasiColors.hotPink,
  },
  chipText: { fontSize: 12, fontWeight: '700', color: HasiColors.deepPurple },
  statusBox: {
    flexDirection: 'row',
    gap: 8,
    padding: 10,
    borderRadius: HasiRadii.md,
    alignItems: 'flex-start',
  },
  statusTitle: { fontSize: 12, fontWeight: '800', color: HasiColors.deepPurple },
  statusSub: { fontSize: 11.5, color: HasiColors.textSecondary, marginTop: 2, lineHeight: 16 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  progressLabel: { fontSize: 11.5, fontWeight: '700', color: HasiColors.deepPurple, flex: 1 },
  progressTrack: {
    height: 7,
    borderRadius: 99,
    backgroundColor: 'rgba(233,30,140,0.14)',
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: HasiColors.hotPink, borderRadius: 99 },
  voiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: HasiRadii.md,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderColor: 'rgba(233,30,140,0.15)',
  },
  voiceRowActive: {
    backgroundColor: HasiColors.hotPink,
    borderColor: HasiColors.hotPink,
  },
  voiceName: { fontSize: 13.5, fontWeight: '800', color: HasiColors.deepPurple },
  voiceStyle: { fontSize: 11.5, color: HasiColors.textMuted },
  voiceBadge: { fontSize: 11, fontWeight: '800', color: HasiColors.hotPink },
  feedback: { fontSize: 11.5, color: HasiColors.deepPurple, lineHeight: 16, fontWeight: '600' },
});
