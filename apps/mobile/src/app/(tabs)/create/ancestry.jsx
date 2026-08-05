import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { useCharacterCreation } from '../../../store/characterCreation';
import { theme } from '../../../theme';
import { useTranslation } from 'react-i18next';
import { ANCESTRIES } from '../../../data/ancestries';

function ProgressBar({ step, total }) {
  return (
    <View style={styles.progressContainer}>
      {Array.from({ length: total }).map((_, i) => (
        <View key={i} style={[styles.progressStep, i < step && styles.progressStepDone, i === step && styles.progressStepActive]} />
      ))}
    </View>
  );
}

export default function CreateAncestry() {
  const { t } = useTranslation();
  const { ancestry, setAncestry } = useCharacterCreation();

  return (
    <View style={styles.container}>
      <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
        <Text style={styles.backText}>‹ {t('common.back')}</Text>
      </TouchableOpacity>

      <ProgressBar step={1} total={4} />

      <Text style={styles.step}>{t('create.step', { current: 2, total: 4 })}</Text>
      <Text style={styles.title}>{t('create.ancestry.title')}</Text>
      <Text style={styles.subtitle}>{t('create.ancestry.subtitle')}</Text>

      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
        <View style={styles.grid}>
          {ANCESTRIES.map((a) => (
            <TouchableOpacity
              key={a.id}
              onPress={() => setAncestry(a.id)}
              style={[styles.card, ancestry === a.id && styles.cardSelected]}
            >
              <Text style={styles.cardEmoji}>{a.emoji}</Text>
              <Text style={[styles.cardName, ancestry === a.id && styles.cardNameSelected]}>
                {t(`ancestry.${a.id}.name`)}
              </Text>
              <Text style={styles.cardBonus}>{t(`ancestry.${a.id}.bonus`)}</Text>
              <Text style={styles.cardDescription}>{t(`ancestry.${a.id}.description`)}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      <TouchableOpacity
        onPress={() => { if (!ancestry) return; router.push('/(tabs)/create/class'); }}
        style={[styles.nextButton, !ancestry && styles.nextButtonDisabled]}
        disabled={!ancestry}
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
  cardBonus: { fontSize: 12, fontWeight: '600', color: theme.colors.accent, marginBottom: theme.spacing.sm, letterSpacing: 0.5 },
  cardDescription: { fontSize: 13, color: theme.colors.textSecondary, lineHeight: 18 },
  nextButton: { backgroundColor: theme.colors.accent, borderRadius: theme.radius.md, padding: theme.spacing.md, alignItems: 'center', marginTop: theme.spacing.md },
  nextButtonDisabled: { opacity: 0.4 },
  nextButtonText: { color: theme.colors.background, fontSize: 16, fontWeight: '700' },
});