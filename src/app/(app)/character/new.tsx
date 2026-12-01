import { usePreventRemove, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInRight, FadeOutLeft } from 'react-native-reanimated';

import {
  AbilitiesStep,
  AncestryStep,
  BackgroundStep,
  ClassStep,
  ConceptStep,
  SkillsStep,
  SummaryStep,
} from '@/components/character/wizard/WizardSteps';
import { EquipmentStep, FeatsStep } from '@/components/character/wizard/WizardCatalogSteps';
import { useEquipmentCatalog } from '@/features/catalog/api';
import { Button, ProgressBar, Screen, Text, useMotionReduced } from '@/components/ui';
import { useCreateCharacter } from '@/features/characters/api';
import { draftToInsert, stepIssues } from '@/features/characters/draft';
import { toAppError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { useCharacterDraft, WIZARD_STEPS } from '@/stores/characterDraft';
import { confirm, toast } from '@/stores/feedback';
import { useTheme } from '@/theme/ThemeProvider';

const STEP_COMPONENTS = {
  concept: ConceptStep,
  ancestry: AncestryStep,
  background: BackgroundStep,
  class: ClassStep,
  abilities: AbilitiesStep,
  skills: SkillsStep,
  feats: FeatsStep,
  equipment: EquipmentStep,
  summary: SummaryStep,
} as const;

export default function NewCharacter() {
  const { t } = useTranslation();
  const router = useRouter();
  const { spacing } = useTheme();
  const still = useMotionReduced();
  const { step, setStep, draft, reset } = useCharacterDraft();
  const create = useCreateCharacter();
  const equipment = useEquipmentCatalog();
  const [created, setCreated] = useState(false);
  const key = WIZARD_STEPS[step] ?? 'concept';
  const Step = STEP_COMPONENTS[key];
  const issues = stepIssues(draft, key, equipment.data ?? null);
  const last = step === WIZARD_STEPS.length - 1;
  const hasProgress = !!draft.name || !!draft.ancestryId;

  useEffect(() => {
    if (created) reset();
  }, [created, reset]);

  usePreventRemove(hasProgress && !created && !create.isPending, ({ repeat }) => {
    void confirm({
      title: t('wizard.discardTitle'),
      message: t('wizard.discardMessage'),
      confirmLabel: t('wizard.discard'),
      destructive: true,
      icon: 'delete-outline',
    }).then((ok) => {
      if (ok) {
        reset();
        repeat();
      }
    });
  });

  const next = () => {
    if (issues.length) {
      haptic('error');
      toast(t(`wizard.stepIssues.${issues[0]}`), { tone: 'warning' });
      return;
    }
    if (!last) {
      haptic('select');
      setStep(step + 1);
      return;
    }
    create.mutate(
      draftToInsert(
        draft,
        (lore, fallback) => t(`rules.lores.${lore}`, { defaultValue: fallback }),
        equipment.data ?? null,
      ),
      {
        onSuccess: (row) => {
          setCreated(true);
          haptic('success');
          toast(t('wizard.created', { name: row.name }), { tone: 'success', icon: 'party-popper' });
          router.replace({ pathname: '/character/[id]', params: { id: row.id } });
        },
        onError: (e) => {
          haptic('error');
          toast(t('errors.saveFailed'), { tone: 'danger', description: t(toAppError(e).key) });
        },
      },
    );
  };

  return (
    <Screen
      footer={
        <View style={[styles.footer, { gap: spacing.sm }]}>
          {step > 0 ? (
            <Button
              variant="secondary"
              icon="arrow-left"
              label={t('common.back')}
              onPress={() => setStep(step - 1)}
            />
          ) : null}
          <Button
            style={styles.grow}
            icon={last ? 'check' : undefined}
            iconRight={last ? undefined : 'arrow-right'}
            label={last ? t('wizard.create') : t('common.next')}
            onPress={next}
            loading={create.isPending}
            testID="wizard-next"
          />
        </View>
      }>
      <View style={{ gap: spacing.sm }}>
        <Text variant="overline" color="accentStrong" uppercase>
          {t('wizard.stepOf', { step: step + 1, total: WIZARD_STEPS.length })}
        </Text>
        <ProgressBar
          value={step + 1}
          max={WIZARD_STEPS.length}
          height={6}
          accessibilityLabel={t('wizard.progress')}
        />
        <Text variant="title" accessibilityRole="header">
          {t(`wizard.steps.${key}.title`)}
        </Text>
        <Text color="textMuted">{t(`wizard.steps.${key}.subtitle`)}</Text>
      </View>
      <Animated.View
        key={key}
        entering={still ? undefined : FadeInRight.duration(240)}
        exiting={still ? undefined : FadeOutLeft.duration(160)}>
        <Step />
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: { flexDirection: 'row' },
  grow: { flex: 1 },
});
