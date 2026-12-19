import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Plus, ScrollText, Trash2 } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard, PinkButton } from '../components/GlassCard';
import { HasiColors, HasiRadii } from '../theme/theme';

export const RulesScreen: React.FC = () => {
  const {
    rules,
    addRule,
    toggleRule,
    removeRule,
    settings,
    updateAdvancedSettings,
    resetPersonalityToDefault,
  } = useApp();
  const [title, setTitle] = useState('');
  const [instruction, setInstruction] = useState('');

  const handleAdd = () => {
    if (!title.trim() || !instruction.trim()) return;
    addRule(title.trim(), instruction.trim());
    setTitle('');
    setInstruction('');
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <GlassCard strong style={styles.card}>
        <View style={styles.headerRow}>
          <ScrollText size={20} color={HasiColors.hotPink} />
          <Text style={styles.title}>Core Personality (System Prompt)</Text>
        </View>
        <Text style={styles.sub}>
          Synced with Settings → Advanced. Sent directly in Gemini 3.8 Live&apos;s systemInstruction.
        </Text>
        <TextInput
          value={settings.advanced.behaviour.personality}
          onChangeText={(personality) =>
            updateAdvancedSettings((prev) => ({
              ...prev,
              behaviour: { ...prev.behaviour, personality },
            }))
          }
          placeholder="Hasi's core personality prompt..."
          placeholderTextColor={HasiColors.textMuted}
          multiline
          style={[styles.input, { minHeight: 74, textAlignVertical: 'top' }]}
        />
        <PinkButton
          label="Reset Personality to Default"
          variant="soft"
          onPress={resetPersonalityToDefault}
        />
      </GlassCard>

      <GlassCard strong style={styles.card}>
        <View style={styles.headerRow}>
          <ScrollText size={20} color={HasiColors.hotPink} />
          <Text style={styles.title}>Custom Hasi Rules</Text>
        </View>
        <Text style={styles.sub}>
          Active rules are combined with your Core Personality so Hasi always follows your boundaries and preferences.
        </Text>

        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Rule title (e.g., Speak in Bengali)"
          placeholderTextColor={HasiColors.textMuted}
          style={styles.input}
        />
        <TextInput
          value={instruction}
          onChangeText={setInstruction}
          placeholder="Exact rule instruction for Hasi..."
          placeholderTextColor={HasiColors.textMuted}
          multiline
          style={[styles.input, { minHeight: 60, textAlignVertical: 'top' }]}
        />
        <PinkButton
          label="Add Hasi Rule"
          onPress={handleAdd}
          icon={<Plus size={16} color="#FFFFFF" />}
        />
      </GlassCard>

      {rules.map((rule) => (
        <GlassCard key={rule.id} style={styles.ruleCard}>
          <View style={styles.ruleTop}>
            <Text style={styles.ruleTitle}>{rule.title}</Text>
            <View style={styles.ruleActions}>
              <Switch
                value={rule.enabled}
                onValueChange={() => toggleRule(rule.id)}
                trackColor={{ false: '#E2D4EC', true: HasiColors.hotPinkLight }}
                thumbColor={rule.enabled ? HasiColors.hotPink : '#FFFFFF'}
              />
              <Pressable onPress={() => removeRule(rule.id)}>
                <Trash2 size={16} color={HasiColors.error} />
              </Pressable>
            </View>
          </View>
          <Text style={styles.ruleInstruction}>{rule.instruction}</Text>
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
  ruleCard: {
    gap: 6,
  },
  ruleTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  ruleTitle: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '800',
    color: HasiColors.deepPurple,
  },
  ruleActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  ruleInstruction: {
    fontSize: 12.5,
    color: HasiColors.textSecondary,
    lineHeight: 18,
  },
});
