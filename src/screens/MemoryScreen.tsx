import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Brain, Plus, Search, Trash2 } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard, PinkButton } from '../components/GlassCard';
import { HasiColors, HasiRadii } from '../theme/theme';
import { MemoryItem } from '../types/app';

const CATEGORIES: MemoryItem['category'][] = [
  'Personal',
  'Preference',
  'Fact',
  'Reminder',
];

export const MemoryScreen: React.FC = () => {
  const { memories, addMemory, removeMemory } = useApp();
  const [search, setSearch] = useState('');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<MemoryItem['category']>('Personal');

  const handleAdd = () => {
    if (!title.trim() || !content.trim()) return;
    addMemory({
      title: title.trim(),
      content: content.trim(),
      category,
    });
    setTitle('');
    setContent('');
  };

  const filtered = memories.filter(
    (m) =>
      m.title.toLowerCase().includes(search.toLowerCase()) ||
      m.content.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <GlassCard strong style={styles.card}>
        <View style={styles.headerRow}>
          <Brain size={20} color={HasiColors.hotPink} />
          <Text style={styles.title}>Hasi Memory Vault</Text>
        </View>
        <Text style={styles.sub}>
          Memories saved here are automatically included in Gemini 3.8 Live context so Hasi remembers what matters to you.
        </Text>

        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Memory title (e.g., Exam Date)"
          placeholderTextColor={HasiColors.textMuted}
          style={styles.input}
        />
        <TextInput
          value={content}
          onChangeText={setContent}
          placeholder="Details Hasi should remember..."
          placeholderTextColor={HasiColors.textMuted}
          multiline
          style={[styles.input, { minHeight: 62, textAlignVertical: 'top' }]}
        />

        <View style={styles.catRow}>
          {CATEGORIES.map((cat) => (
            <Pressable
              key={cat}
              onPress={() => setCategory(cat)}
              style={[
                styles.catChip,
                category === cat && styles.catChipActive,
              ]}
            >
              <Text
                style={[
                  styles.catText,
                  category === cat && { color: '#FFFFFF' },
                ]}
              >
                {cat}
              </Text>
            </Pressable>
          ))}
        </View>

        <PinkButton
          label="Save Memory"
          onPress={handleAdd}
          icon={<Plus size={16} color="#FFFFFF" />}
        />
      </GlassCard>

      <GlassCard style={styles.searchBar}>
        <Search size={16} color={HasiColors.textMuted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search memories..."
          placeholderTextColor={HasiColors.textMuted}
          style={styles.searchInput}
        />
      </GlassCard>

      {filtered.map((mem) => (
        <GlassCard key={mem.id} style={styles.memCard}>
          <View style={styles.memTop}>
            <View style={styles.catBadge}>
              <Text style={styles.catBadgeText}>{mem.category}</Text>
            </View>
            <Pressable onPress={() => removeMemory(mem.id)}>
              <Trash2 size={16} color={HasiColors.error} />
            </Pressable>
          </View>
          <Text style={styles.memTitle}>{mem.title}</Text>
          <Text style={styles.memContent}>{mem.content}</Text>
        </GlassCard>
      ))}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 14,
    paddingBottom: 20,
    gap: 12,
  },
  card: {
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: HasiColors.deepPurple,
  },
  sub: {
    fontSize: 12,
    color: HasiColors.textSecondary,
    lineHeight: 17,
  },
  input: {
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderRadius: HasiRadii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: HasiColors.textPrimary,
    borderWidth: 1,
    borderColor: HasiColors.glassBorder,
  },
  catRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: HasiRadii.pill,
    backgroundColor: 'rgba(255,255,255,0.75)',
    borderWidth: 1,
    borderColor: HasiColors.glassBorder,
  },
  catChipActive: {
    backgroundColor: HasiColors.hotPink,
    borderColor: HasiColors.hotPink,
  },
  catText: {
    fontSize: 12,
    fontWeight: '700',
    color: HasiColors.deepPurple,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: HasiColors.textPrimary,
  },
  memCard: {
    gap: 6,
  },
  memTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  catBadge: {
    backgroundColor: 'rgba(233, 30, 140, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: HasiRadii.pill,
  },
  catBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: HasiColors.hotPink,
  },
  memTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: HasiColors.deepPurple,
  },
  memContent: {
    fontSize: 13,
    color: HasiColors.textSecondary,
    lineHeight: 18,
  },
});
