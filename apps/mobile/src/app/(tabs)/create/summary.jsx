import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { useCharacterCreation } from '../../../store/characterCreation';
import { useAuth } from '../../../store/AuthContext';
import { api } from '../../../services/api';
import { theme } from '../../../theme';
import { useTranslation } from 'react-i18next';
import { getAncestryById } from '../../../data/ancestries';

const ABILITIES = ['strength', 'dexterity', 'constitution', 'intelligence', 'wisdom', 'charisma'];

export default function CreateSummary() {
  const { t } = useTranslation();
  const { name, ancestry, char_class, stats, reset } = useCharacterCreation();
  const { token } = useAuth();

  const ancestryData = getAncestryById(ancestry);
  const ancestryBonuses = ancestryData?.bonuses ?? {};

  const finalScore = (ability) => stats[ability] + (ancestryBonuses[ability] ?? 0);

  const pointsSpent = Object.values(stats).reduce((sum, v) => sum + (v - 10), 0);
  const allPointsSpent = pointsSpent >= 10;
  const pointsLeft = 10 - pointsSpent;

  const handleCreate = async () => {
    if (!allPointsSpent) return;

    const data = await api.post('/characters', { name, ancestry, char_class }, token);

    if (data.character) {
      const finalStats = {};
      ABILITIES.forEach(ability => {
        finalStats[ability] = finalScore(ability);
      });

      await api.patch(`/characters/${data.character.id}`, {
        character_ability_scores: finalStats,
      }, token);

      reset();
      router.replace('/(tabs)');
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
        <Text style={styles.title}>{t('create.summary.title')}</Text>
        <Text style={styles.subtitle}>{t('create.summary.subtitle')}</Text>

        {/* Nombre */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Nombre</Text>
          <Text style={styles.sectionValue}>{name}</Text>
        </View>

        {/* Ascendencia */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Ascendencia</Text>
          <Text style={styles.sectionValue}>{t(`ancestry.${ancestry}.name`)}</Text>
          <Text style={styles.sectionMeta}>{t(`ancestry.${ancestry}.bonus`)}</Text>
        </View>

        {/* Clase */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Clase</Text>
          <Text style={styles.sectionValue}>{t(`class.${char_class}.name`)}</Text>
          <Text style={styles.sectionMeta}>{t(`class.${char_class}.role`)}</Text>
        </View>

        {/* Stats finales */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Características finales</Text>
          <View style={styles.statsGrid}>
            {ABILITIES.map((ability) => {
              const bonus = ancestryBonuses[ability] ?? 0;
              const final = finalScore(ability);
              const modifier = Math.floor((final - 10) / 2);
              return (
                <View key={ability} style={styles.statBadge}>
                  <Text style={styles.statLabel}>{t(`character.stats.${ability}`)}</Text>
                  <Text style={styles.statValue}>{modifier >= 0 ? `+${modifier}` : modifier}</Text>
                  <Text style={styles.statScore}>{final}</Text>
                  {bonus !== 0 && (
                    <Text style={[styles.statBonus, { color: bonus > 0 ? theme.colors.success : theme.colors.danger }]}>
                      {bonus > 0 ? `+${bonus}` : bonus} asc
                    </Text>
                  )}
                </View>
              );
            })}
          </View>
        </View>

        {/* Aviso si quedan puntos */}
        {!allPointsSpent && (
          <View style={styles.warning}>
            <Text style={styles.warningText}>
              ⚠️ Te quedan {pointsLeft} {pointsLeft === 1 ? 'punto' : 'puntos'} por repartir
            </Text>
            <Text style={styles.warningSubtext}>
              Vuelve al paso anterior para distribuirlos
            </Text>
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backText}>‹ {t('common.back')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={handleCreate}
          style={[styles.createButton, !allPointsSpent && styles.createButtonDisabled]}
          disabled={!allPointsSpent}
        >
          <Text style={styles.createButtonText}>
            {allPointsSpent ? t('create.summary.createButton') : 'Reparte todos los puntos'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background, padding: theme.spacing.lg, paddingTop: 60 },
  title: { fontSize: 28, fontWeight: '700', color: theme.colors.accent, marginBottom: theme.spacing.sm },
  subtitle: { fontSize: 15, color: theme.colors.textSecondary, marginBottom: theme.spacing.xl },
  section: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1, borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  sectionLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 1.5, color: theme.colors.accent, textTransform: 'uppercase', marginBottom: theme.spacing.xs },
  sectionValue: { fontSize: 20, fontWeight: '700', color: theme.colors.textPrimary },
  sectionMeta: { fontSize: 13, color: theme.colors.textSecondary, marginTop: 2 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm, marginTop: theme.spacing.sm },
  statBadge: {
    width: '30%', alignItems: 'center',
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.radius.sm, padding: theme.spacing.sm,
  },
  statLabel: { fontSize: 11, color: theme.colors.textMuted },
  statValue: { fontSize: 20, fontWeight: '700', color: theme.colors.textPrimary },
  statScore: { fontSize: 11, color: theme.colors.textSecondary },
  statBonus: { fontSize: 10, fontWeight: '600', marginTop: 2 },
  warning: {
    backgroundColor: theme.colors.dangerBg,
    borderWidth: 1, borderColor: theme.colors.danger,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginTop: theme.spacing.sm,
    alignItems: 'center',
  },
  warningText: { color: theme.colors.danger, fontWeight: '700', fontSize: 14 },
  warningSubtext: { color: theme.colors.danger, fontSize: 12, marginTop: 4, opacity: 0.8 },
  footer: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    flexDirection: 'row', gap: theme.spacing.sm,
    padding: theme.spacing.lg,
    backgroundColor: theme.colors.background,
    borderTopWidth: 1, borderTopColor: theme.colors.border,
  },
  backButton: {
    flex: 1, borderWidth: 1, borderColor: theme.colors.border,
    borderRadius: theme.radius.md, padding: theme.spacing.md, alignItems: 'center',
  },
  backText: { color: theme.colors.textSecondary, fontWeight: '600' },
  createButton: {
    flex: 2, backgroundColor: theme.colors.accent,
    borderRadius: theme.radius.md, padding: theme.spacing.md, alignItems: 'center',
  },
  createButtonDisabled: {
    flex: 2, backgroundColor: theme.colors.border,
    borderRadius: theme.radius.md, padding: theme.spacing.md, alignItems: 'center',
  },
  createButtonText: { color: theme.colors.background, fontSize: 15, fontWeight: '700' },
});