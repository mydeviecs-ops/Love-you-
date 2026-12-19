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
import { Code2, ExternalLink, Globe, Play, Search, Sparkles, Terminal } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard, PinkButton } from '../components/GlassCard';
import { HasiColors, HasiRadii } from '../theme/theme';

const BOOKMARKS = [
  { label: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Main_Page' },
  { label: 'Google AI Docs', url: 'https://ai.google.dev/gemini-api/docs/live' },
  { label: 'MDN Web Docs', url: 'https://developer.mozilla.org/' },
];

export const BrowserScreen: React.FC = () => {
  const {
    sendChatPrompt,
    setActiveRoute,
    isAiReady,
    openSettings,
    builtHtmlPreview,
    setBuiltHtmlPreview,
    browserUrl,
    setBrowserUrl,
  } = useApp();
  const [mode, setMode] = useState<'browser' | 'termux'>('browser');
  const [urlInput, setUrlInput] = useState(browserUrl || 'https://en.wikipedia.org/wiki/Main_Page');
  const [activeUrl, setActiveUrl] = useState(browserUrl || 'https://en.wikipedia.org/wiki/Main_Page');
  const [cmdInput, setCmdInput] = useState('');
  const [termLogs, setTermLogs] = useState<string[]>([
    '~/hasi-termux $ echo "Hasi In-Built Termux & App Builder Ready"',
    'Hasi In-Built Termux & App Builder Ready',
    'Type "help", "ls", "build <app idea>", or "preview" to open in Browser.',
  ]);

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
    setBrowserUrl(normalized);
    setBuiltHtmlPreview('');
  };

  const runTermuxCommand = () => {
    const raw = cmdInput.trim();
    if (!raw) return;
    setCmdInput('');
    const lower = raw.toLowerCase();
    const out: string[] = [`~/hasi-termux $ ${raw}`];
    if (lower === 'help') {
      out.push('Commands: ls, pwd, whoami, build <idea>, preview, clear');
    } else if (lower === 'clear') {
      setTermLogs(['~/hasi-termux $ clear']);
      return;
    } else if (lower === 'ls') {
      out.push('index.html   app.js   styles.css   package.json');
    } else if (lower === 'pwd') {
      out.push('/data/user/0/com.minarulmalitha.hasi/workspace');
    } else if (lower === 'whoami') {
      out.push('hasi-builder');
    } else if (lower.startsWith('build ')) {
      const idea = raw.slice(6).trim() || 'Hasi Mini App';
      const html = `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font-family:sans-serif;background:linear-gradient(135deg,#fce7f3,#ede9fe);color:#2d1640;padding:24px;text-align:center}button{background:#e91e8c;color:#fff;border:none;padding:12px 20px;border-radius:99px;font-weight:700}</style></head><body><h1>✨ ${idea}</h1><p>Built by Hasi In-Built Termux & Code Builder</p><button onclick="document.getElementById('out').innerText='Running! '+new Date().toLocaleTimeString()">Run Action</button><p id="out"></p></body></html>`;
      setBuiltHtmlPreview(html);
      out.push(`Built index.html for "${idea}"! Switching to Browser Preview...`);
      setMode('browser');
    } else if (lower === 'preview') {
      if (!builtHtmlPreview) {
        setBuiltHtmlPreview('<html><body style="font-family:sans-serif;padding:20px;background:#fdf2f8;color:#2d1640"><h2>✨ Hasi Local App Preview</h2><p>Type <b>build My Calculator</b> in Termux to generate and preview!</p></body></html>');
      }
      setMode('browser');
      out.push('Opened local preview in Hasi Browser.');
    } else {
      out.push(`Executed: ${raw} (use "build <idea>" to generate & preview an app)`);
    }
    setTermLogs((prev) => [...prev, ...out]);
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
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable
            onPress={() => setMode('browser')}
            style={[styles.bmChip, mode === 'browser' && { backgroundColor: HasiColors.hotPink }]}
          >
            <Globe size={13} color={mode === 'browser' ? '#FFFFFF' : HasiColors.deepPurple} />
            <Text style={[styles.bmText, mode === 'browser' && { color: '#FFFFFF' }]}>
              Browser
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setMode('termux')}
            style={[styles.bmChip, mode === 'termux' && { backgroundColor: HasiColors.hotPink }]}
          >
            <Terminal size={13} color={mode === 'termux' ? '#FFFFFF' : HasiColors.deepPurple} />
            <Text style={[styles.bmText, mode === 'termux' && { color: '#FFFFFF' }]}>
              Termux & Code Builder
            </Text>
          </Pressable>
        </View>

        {mode === 'browser' && (
          <>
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
          </>
        )}
      </View>

      <View style={styles.frameWrap}>
        <GlassCard strong style={styles.frameCard}>
          {mode === 'termux' ? (
            <View style={{ flex: 1, backgroundColor: '#1A1026', borderRadius: 14, padding: 12, gap: 8 }}>
              <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 4 }}>
                {termLogs.map((line, i) => (
                  <Text key={i} style={{ color: line.startsWith('~/') ? '#F472B6' : '#E9D5FF', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', fontSize: 12 }}>
                    {line}
                  </Text>
                ))}
              </ScrollView>
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <TextInput
                  value={cmdInput}
                  onChangeText={setCmdInput}
                  placeholder="build My Portfolio Website"
                  placeholderTextColor="#9CA3AF"
                  onSubmitEditing={runTermuxCommand}
                  style={{ flex: 1, backgroundColor: '#2D1B46', color: '#FFFFFF', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, fontSize: 12 }}
                />
                <Pressable onPress={runTermuxCommand} style={styles.goBtn}>
                  <Play size={14} color="#FFFFFF" />
                </Pressable>
              </View>
            </View>
          ) : Platform.OS === 'web' ? (
            <iframe
              src={builtHtmlPreview ? undefined : activeUrl}
              srcDoc={builtHtmlPreview || undefined}
              title="Hasi Browser"
              style={{
                width: '100%',
                height: '100%',
                border: 'none',
                borderRadius: 16,
                backgroundColor: '#FFFFFF',
              }}
            />
          ) : builtHtmlPreview ? (
            <View style={styles.nativeFallback}>
              <Code2 size={34} color={HasiColors.hotPink} />
              <Text style={styles.fallbackTitle}>Built App Preview Ready</Text>
              <Text style={styles.fallbackUrl} numberOfLines={6}>
                {builtHtmlPreview.replace(/<[^>]+>/g, ' ').trim()}
              </Text>
              <PinkButton
                label="Open in System Browser"
                onPress={() =>
                  Linking.openURL(
                    `data:text/html;charset=utf-8,${encodeURIComponent(builtHtmlPreview)}`
                  )
                }
              />
            </View>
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
