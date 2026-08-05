import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { useCharacterCreation } from '../../../store/characterCreation';
import { theme } from '../../../theme';
import { useTranslation } from 'react-i18next';
import { getAncestryById } from '../../../data/ancestries';
import { useState } from 'react';

const ABILITIES = ['strength', 'dexterity', 'constitution', 'intelligence', 'wisdom', 'charisma'];
const POINTS_TOTAL = 10;

function ProgressBar({ step, total }) {
  return (
    <View style={styles.progressContainer}>
      {Array.from({ length: total }).map((_, i) => (
        <View key={i} style={[styles.progressStep, i < step && styles.progressStepDone, i === step && styles.progressStepActive]} />
      ))}
    </View>
  );
}

export default function CreateStats() {
  const { t } = useTranslation();
  const { stats, setStats, ancestry } = useCharacterCreation();
  const [humanBonus, setHumanBonus] = useState(null);

  const ancestryData = getAncestryById(ancestry);
  const isFreeBonus = ancestryData?.freeBonus ?? false;
  const ancestryBonuses = isFreeBonus
    ? (humanBonus ? { [humanBonus]: 2 } : {})
    : (ancestryData?.bonuses ?? {});

  const pointsSpent = Object.values(stats).reduce((sum, v) => sum + (v - 10), 0);
  const pointsLeft = POINTS_TOTAL - pointsSpent;

  const adjust = (ability, delta) => {
    const current = stats[ability];
    const newVal = current + delta;
    if (newVal < 8 || newVal > 18) return;
    if (delta > 0 && pointsLeft <= 0) return;
    setStats({ ...stats, [ability]: newVal });
  };

  const finalScore = (ability) => stats[ability] + (ancestryBonuses[ability] ?? 0);

  const canProceed = !isFreeBonus || humanBonus !== null;

  return (
    <View style={styles.container}>
      <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
        <Text style={styles.backText}>‹ {t('common.back')}</Text>
      </TouchableOpacity>

      <ProgressBar step={3} total={4} />

      <Text style={styles.step}>{t('create.step', { current: 4, total: 4 })}</Text>
      <Text style={styles.title}>{t('create.stats.title')}</Text>
      <Text style={styles.subtitle}>{t('create.stats.subtitle')}</Text>

      <View style={styles.pointsLeft}>
        <Text style={styles.pointsNumber}>{pointsLeft}</Text>
        <Text style={styles.pointsLabel}>puntos restantes</Text>
      </View>

      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>

        {/* Selector de bono libre para humanos */}
        {isFreeBonus && (
          <View style={styles.freeBonusContainer}>
            <Text style={styles.freeBonusTitle}>Elige dónde poner tu +2 de ascendencia</Text>
            <View style={styles.freeBonusGrid}>
              {ABILITIES.map((ability) => (
                <TouchableOpacity
                  key={ability}
                  onPress={() => setHumanBonus(ability)}
                  style={[styles.freeBonusOption, humanBonus === ability && styles.freeBonusSelected]}
                >
                  <Text style={[styles.freeBonusText, humanBonus === ability && styles.freeBonusTextSelected]}>
                    {t(`character.stats.${ability}`)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {ABILITIES.map((ability) => {
          const base = stats[ability];
          const bonus = ancestryBonuses[ability] ?? 0;
          const final = finalScore(ability);
          const modifier = Math.floor((final - 10) / 2);

          return (
            <View key={ability} style={styles.abilityRow}>
              <Text style={styles.abilityLabel}>{t(`character.stats.${ability}`)}</Text>

              {bonus !== 0 && (
                <Text style={[styles.ancestryBonus, { color: bonus > 0 ? theme.colors.success : theme.colors.danger }]}>
                  {bonus > 0 ? `+${bonus}` : bonus}
                </Text>
              )}

              <View style={styles.abilityControls}>
                <TouchableOpacity
                  onPress={() => adjust(ability, -1)}
                  style={[styles.adjustButton, base <= 8 && styles.adjustButtonDisabled]}
                >
                  <Text style={styles.adjustButtonText}>−</Text>
                </TouchableOpacity>

                <View style={styles.abilityValue}>
                  <Text style={styles.abilityScore}>{final}</Text>
                  <Text style={styles.abilityModifier}>{modifier >= 0 ? `+${modifier}` : modifier}</Text>
                  {bonus !== 0 && <Text style={styles.abilityBase}>base {base}</Text>}
                </View>

                <TouchableOpacity
                  onPress={() => adjust(ability, 1)}
                  style={[styles.adjustButton, (base >= 18 || pointsLeft <= 0) && styles.adjustButtonDisabled]}
                >
                  <Text style={styles.adjustButtonText}>+</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })}
      </ScrollView>

      <TouchableOpacity
        onPress={() => { if (!canProceed) return; router.push('/(tabs)/create/summary'); }}
        style={[styles.nextButton, !canProceed && styles.nextButtonDisabled]}
        disabled={!canProceed}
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
  title: { fontSize: 28, fontWeight: '700', color: theme.colors.textPrimary, marginBottom: theme.spacing.sm },
  subtitle: { fontSize: 15, color: theme.colors.textSecondary, lineHeight: 22, marginBottom: theme.spacing.md },
  pointsLeft: { alignItems: 'center', marginBottom: theme.spacing.lg },
  pointsNumber: { fontSize: 48, fontWeight: '700', color: theme.colors.accent },
  pointsLabel: { fontSize: 13, color: theme.colors.textSecondary },
  freeBonusContainer: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1, borderColor: theme.colors.accent,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  freeBonusTitle: { fontSize: 13, color: theme.colors.accent, fontWeight: '600', marginBottom: theme.spacing.sm },
  freeBonusGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
  freeBonusOption: {
    paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.xs,
    borderWidth: 1, borderColor: theme.colors.border,
    borderRadius: theme.radius.full,
  },
  freeBonusSelected: { backgroundColor: theme.colors.accent, borderColor: theme.colors.accent },
  freeBonusText: { fontSize: 13, color: theme.colors.textSecondary, fontWeight: '600' },
  freeBonusTextSelected: { color: theme.colors.background },
  abilityRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: theme.spacing.md,
    borderBottomWidth: 1, borderBottomColor: theme.colors.border,
  },
  abilityLabel: { fontSize: 16, color: theme.colors.textPrimary, fontWeight: '600', flex: 1 },
  ancestryBonus: { fontSize: 13, fontWeight: '700', marginRight: theme.spacing.sm },
  abilityControls: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md },
  adjustButton: {
    width: 36, height: 36, borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surfaceElevated,
    borderWidth: 1, borderColor: theme.colors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  adjustButtonDisabled: { opacity: 0.3 },
  adjustButtonText: { fontSize: 20, color: theme.colors.textPrimary },
  abilityValue: { alignItems: 'center', width: 56 },
  abilityScore: { fontSize: 20, fontWeight: '700', color: theme.colors.textPrimary },
  abilityModifier: { fontSize: 12, color: theme.colors.accent },
  abilityBase: { fontSize: 10, color: theme.colors.textMuted },
  nextButton: { backgroundColor: theme.colors.accent, borderRadius: theme.radius.md, padding: theme.spacing.md, alignItems: 'center', marginTop: theme.spacing.md },
  nextButtonDisabled: { opacity: 0.4 },
  nextButtonText: { color: theme.colors.background, fontSize: 16, fontWeight: '700' },
});