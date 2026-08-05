import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { useCharacterCreation } from '../../../store/characterCreation';
import { theme } from '../../../theme';
import { useTranslation } from 'react-i18next';
import { CLASSES } from '../../../data/classes';

function ProgressBar({ step, total }) {
  return (
    <View style={styles.progressContainer}>
      {Array.from({ length: total }).map((_, i) => (
        <View key={i} style={[styles.progressStep, i < step && styles.progressStepDone, i === step && styles.progressStepActive]} />
      ))}
    </View>
  );
}

export default function CreateClass() {
  const { t } = useTranslation();
  const { char_class, setClass } = useCharacterCreation();

  return (
    <View style={styles.container}>
      <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
        <Text style={styles.backText}>‹ {t('common.back')}</Text>
      </TouchableOpacity>

      <ProgressBar step={2} total={4} />

      <Text style={styles.step}>{t('create.step', { current: 3, total: 4 })}</Text>
      <Text style={styles.title}>{t('create.class.title')}</Text>
      <Text style={styles.subtitle}>{t('create.class.subtitle')}</Text>

      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
        <View style={styles.grid}>
          {CLASSES.map((c) => (
            <TouchableOpacity
              key={c.id}
              onPress={() => setClass(c.id)}
              style={[styles.card, char_class === c.id && styles.cardSelected]}
            >
              <Text style={styles.cardEmoji}>{c.emoji}</Text>
              <Text style={[styles.cardName, char_class === c.id && styles.cardNameSelected]}>
                {t(`class.${c.id}.name`)}
              </Text>
              <Text style={styles.cardRole}>{t(`class.${c.id}.role`)}</Text>
              <Text style={styles.cardDescription}>{t(`class.${c.id}.description`)}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      <TouchableOpacity
        onPress={() => { if (!char_class) return; router.push('/(tabs)/create/stats'); }}
        style={[styles.nextButton, !char_class && styles.nextButtonDisabled]}
        disabled={!char_class}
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
  step: { fontSize: 12, fontWeight: '700', letterSpacing: 1.5, color: theme.colors.accent, textTransform: 'uppercase', marginBottom: theme.spacing.sm },
  title: { fontSize: 28, fontWeight: '700', color: theme.colors.textPrimary, marginBottom: theme.spacing.sm, lineHeight: 34 },
  subtitle: { fontSize: 15, color: theme.colors.textSecondary, lineHeight: 22, marginBottom: theme.spacing.lg },
  grid: { gap: theme.spacing.sm, paddingBottom: theme.spacing.lg },
  card: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius.md, padding: theme.spacing.md },
  cardSelected: { borderColor: theme.colors.accent, backgroundColor: theme.colors.accentDim },
  cardEmoji: { fontSize: 28, marginBottom: theme.spacing.xs },
  cardName: { fontSize: 18, fontWeight: '700', color: theme.colors.textPrimary, marginBottom: theme.spacing.xs },
  cardNameSelected: { color: theme.colors.accent },
  cardRole: { fontSize: 12, fontWeight: '600', color: theme.colors.accent, marginBottom: theme.spacing.sm, letterSpacing: 0.5 },
  cardDescription: { fontSize: 13, color: theme.colors.textSecondary, lineHeight: 18 },
  nextButton: { backgroundColor: theme.colors.accent, borderRadius: theme.radius.md, padding: theme.spacing.md, alignItems: 'center', marginTop: theme.spacing.md },
  nextButtonDisabled: { opacity: 0.4 },
  nextButtonText: { color: theme.colors.background, fontSize: 16, fontWeight: '700' },
}); 