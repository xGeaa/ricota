import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { useCharacterCreation } from '../../../store/characterCreation';
import { theme } from '../../../theme';
import { useTranslation } from 'react-i18next';

function ProgressBar({ step, total }) {
  return (
    <View style={styles.progressContainer}>
      {Array.from({ length: total }).map((_, i) => (
        <View
          key={i}
          style={[
            styles.progressStep,
            i < step && styles.progressStepDone,
            i === step && styles.progressStepActive,
          ]}
        />
      ))}
    </View>
  );
}

export default function CreateName() {
  const { t } = useTranslation();
  const { name, setName } = useCharacterCreation();

  return (
    <View style={styles.container}>
      <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
        <Text style={styles.backText}>‹ {t('common.cancel')}</Text>
      </TouchableOpacity>

      <ProgressBar step={0} total={4} />

      <View style={styles.content}>
        <Text style={styles.step}>{t('create.step', { current: 1, total: 4 })}</Text>
        <Text style={styles.title}>{t('create.name.title')}</Text>
        <Text style={styles.subtitle}>{t('create.name.subtitle')}</Text>

        <TextInput
          style={styles.input}
          placeholder={t('create.name.placeholder')}
          placeholderTextColor={theme.colors.textMuted}
          value={name}
          onChangeText={setName}
          autoFocus
          maxLength={40}
        />

        <Text style={styles.counter}>{name.length}/40</Text>
      </View>

      <TouchableOpacity
        onPress={() => { if (!name.trim()) return; router.push('/(tabs)/create/ancestry'); }}
        style={[styles.nextButton, !name.trim() && styles.nextButtonDisabled]}
        disabled={!name.trim()}
      >
        <Text style={styles.nextButtonText}>{t('common.next')}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background, padding: theme.spacing.lg, paddingTop: 60 },
  backButton: { marginBottom: theme.spacing.lg },
  backText: { color: theme.colors.accent, fontSize: 16 },
  progressContainer: { flexDirection: 'row', gap: theme.spacing.sm, marginBottom: theme.spacing.xl },
  progressStep: { flex: 1, height: 4, borderRadius: theme.radius.full, backgroundColor: theme.colors.border },
  progressStepDone: { backgroundColor: theme.colors.accentDim },
  progressStepActive: { backgroundColor: theme.colors.accent },
  content: { flex: 1 },
  step: { fontSize: 12, fontWeight: '700', letterSpacing: 1.5, color: theme.colors.accent, textTransform: 'uppercase', marginBottom: theme.spacing.sm },
  title: { fontSize: 28, fontWeight: '700', color: theme.colors.textPrimary, marginBottom: theme.spacing.md, lineHeight: 34 },
  subtitle: { fontSize: 15, color: theme.colors.textSecondary, lineHeight: 22, marginBottom: theme.spacing.xl },
  input: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1, borderColor: theme.colors.accent,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    color: theme.colors.textPrimary,
    fontSize: 20, fontWeight: '600',
  },
  counter: { textAlign: 'right', color: theme.colors.textMuted, fontSize: 12, marginTop: theme.spacing.xs },
  nextButton: { backgroundColor: theme.colors.accent, borderRadius: theme.radius.md, padding: theme.spacing.md, alignItems: 'center' },
  nextButtonDisabled: { opacity: 0.4 },
  nextButtonText: { color: theme.colors.background, fontSize: 16, fontWeight: '700' },
});