import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Card, Chip, Section, StatBadge, Text, TextField, Toggle } from '@/components/ui';
import { boostIssues, extraSkillAllowance, grantedSkills, previewSheet } from '@/features/characters/draft';
import { ANCESTRIES, ancestryById } from '@/rules/data/ancestries';
import { BACKGROUNDS, backgroundById } from '@/rules/data/backgrounds';
import { CLASSES, classById } from '@/rules/data/classes';
import { SKILL_ABILITY } from '@/rules/data/skills';
import { formatBonus } from '@/rules/sheet';
import { SKILLS, type Ability, type SkillId } from '@/rules/types';
import { useCharacterDraft } from '@/stores/characterDraft';
import { useTheme } from '@/theme/ThemeProvider';

import { CLASS_ICONS } from '../ClassEmblem';
import { AbilityPicker } from './AbilityPicker';
import { AbilityTable } from './AbilityTable';
import { OptionCard } from './OptionCard';

const useDraft = () => useCharacterDraft();

export function ConceptStep() {
  const { t } = useTranslation();
  const { draft, update } = useDraft();
  return (
    <View style={styles.gap}>
      <TextField
        label={t('wizard.name')}
        icon="feather"
        value={draft.name}
        onChangeText={(name) => update({ name })}
        maxLength={60}
        placeholder={t('wizard.namePlaceholder')}
        autoFocus
        error={draft.name.length > 60 ? t('validation.tooLong') : null}
      />
      <TextField
        label={t('sheet.pronouns')}
        value={draft.pronouns}
        onChangeText={(pronouns) => update({ pronouns })}
        maxLength={30}
      />
      <TextField
        label={t('sheet.deity')}
        value={draft.deity}
        onChangeText={(deity) => update({ deity })}
        maxLength={60}
        hint={t('wizard.deityHint')}
      />
    </View>
  );
}

export function AncestryStep() {
  const { t } = useTranslation();
  const { draft, update, updateBoosts } = useDraft();
  return (
    <View style={styles.gap}>
      {ANCESTRIES.map((a) => {
        const fixed = a.boosts.filter((b) => b !== 'free').map((b) => t(`rules.abilities.${b}.short`));
        const free = a.boosts.filter((b) => b === 'free').length;
        return (
          <OptionCard
            key={a.id}
            title={t(`rules.ancestries.${a.id}.name`)}
            summary={t(`rules.ancestries.${a.id}.summary`)}
            selected={draft.ancestryId === a.id}
            onPress={() => {
              if (draft.ancestryId === a.id) return;
              update({ ancestryId: a.id, heritageId: null });
              updateBoosts({ ancestryFree: [], alternateAncestry: false });
            }}
            meta={
              <>
                <Chip size="sm" icon="heart-outline" label={t('wizard.hpShort', { hp: a.hp })} />
                <Chip size="sm" icon="run" label={t('wizard.speed', { speed: a.speed })} />
                <Chip
                  size="sm"
                  tone="success"
                  icon="arrow-up-bold"
                  label={[...fixed, ...Array(free).fill(t('wizard.free'))].join(', ')}
                />
                {a.flaws.length ? (
                  <Chip
                    size="sm"
                    tone="danger"
                    icon="arrow-down-bold"
                    label={a.flaws.map((f) => t(`rules.abilities.${f}.short`)).join(', ')}
                  />
                ) : null}
                {a.vision !== 'normal' ? (
                  <Chip size="sm" tone="info" icon="eye-outline" label={t(`rules.vision.${a.vision}`)} />
                ) : null}
              </>
            }>
            <Text variant="label" color="textMuted">
              {t('wizard.heritage')}
            </Text>
            <View style={styles.chips}>
              {a.heritages.map((h) => (
                <Chip
                  key={h}
                  label={t(`rules.heritages.${h}`)}
                  selected={draft.heritageId === h}
                  onPress={() => update({ heritageId: h })}
                />
              ))}
            </View>
            {a.flaws.length || a.boosts.some((b) => b !== 'free') ? (
              <Toggle
                label={t('wizard.alternateBoosts')}
                description={t('wizard.alternateBoostsHint')}
                value={!!draft.boosts.alternateAncestry}
                onChange={(alternateAncestry) => updateBoosts({ alternateAncestry, ancestryFree: [] })}
              />
            ) : null}
          </OptionCard>
        );
      })}
    </View>
  );
}

export function BackgroundStep() {
  const { t } = useTranslation();
  const { draft, update, updateBoosts } = useDraft();
  return (
    <View style={styles.gap}>
      {BACKGROUNDS.map((b) => (
        <OptionCard
          key={b.id}
          title={t(`rules.backgrounds.${b.id}`)}
          selected={draft.backgroundId === b.id}
          onPress={() => {
            if (draft.backgroundId === b.id) return;
            update({ backgroundId: b.id, extraSkills: [] });
            updateBoosts({ backgroundChoice: null, backgroundFree: null });
          }}
          meta={
            <>
              <Chip
                size="sm"
                tone="success"
                icon="arrow-up-bold"
                label={b.boosts.map((a) => t(`rules.abilities.${a}.short`)).join(' / ')}
              />
              <Chip size="sm" icon="school-outline" label={t(`rules.skills.${b.skill}`)} />
              <Chip size="sm" icon="book-outline" label={t(`rules.lores.${b.lore}`)} />
            </>
          }
        />
      ))}
    </View>
  );
}

export function ClassStep() {
  const { t } = useTranslation();
  const { draft, update } = useDraft();
  return (
    <View style={styles.gap}>
      {CLASSES.map((c) => (
        <OptionCard
          key={c.id}
          icon={CLASS_ICONS[c.id]}
          title={t(`rules.classes.${c.id}.name`)}
          summary={t(`rules.classes.${c.id}.summary`)}
          selected={draft.classId === c.id}
          onPress={() => {
            if (draft.classId === c.id) return;
            update({
              classId: c.id,
              keyAbility: c.keyAbility.length === 1 ? (c.keyAbility[0] ?? null) : null,
              classSkillChoices: {},
              extraSkills: [],
            });
          }}
          meta={
            <>
              <Chip size="sm" icon="heart-outline" label={t('wizard.hpPerLevel', { hp: c.hp })} />
              <Chip
                size="sm"
                tone="accent"
                icon="key-outline"
                label={c.keyAbility.map((a) => t(`rules.abilities.${a}.short`)).join(' / ')}
              />
              {c.spellcasting && c.spellcasting.kind !== 'focus' ? (
                <Chip
                  size="sm"
                  tone="arcane"
                  icon="auto-fix"
                  label={
                    c.spellcasting.tradition === 'choice'
                      ? t('wizard.anyTradition')
                      : t(`rules.traditions.${c.spellcasting.tradition}`)
                  }
                />
              ) : null}
            </>
          }>
          {c.keyAbility.length > 1 ? (
            <AbilityPicker
              label={t('wizard.keyAbility')}
              hint={t('wizard.keyAbilityHint')}
              allowed={c.keyAbility}
              value={draft.keyAbility ? [draft.keyAbility] : []}
              max={1}
              onChange={(v) => update({ keyAbility: v[0] ?? null })}
            />
          ) : null}
        </OptionCard>
      ))}
    </View>
  );
}

export function AbilitiesStep() {
  const { t } = useTranslation();
  const { draft, updateBoosts, update } = useDraft();
  const ancestry = ancestryById(draft.ancestryId);
  const background = backgroundById(draft.backgroundId);
  const classData = classById(draft.classId);
  const sheet = previewSheet(draft);
  const fixedAncestry = draft.boosts.alternateAncestry
    ? []
    : (ancestry?.boosts.filter((b): b is Ability => b !== 'free') ?? []);
  const ancestryFreeCount = draft.boosts.alternateAncestry
    ? 2
    : (ancestry?.boosts.filter((b) => b === 'free').length ?? 0);
  const issues = boostIssues(draft);

  return (
    <View style={styles.gap}>
      <Card tone="sunken">
        <AbilityTable scores={sheet.scores} mods={sheet.mods} highlight={draft.keyAbility} />
      </Card>
      <Section
        title={t('wizard.ancestryBoosts')}
        caption={
          fixedAncestry.length
            ? t('wizard.fixedBoosts', {
                list: fixedAncestry.map((a) => t(`rules.abilities.${a}.short`)).join(', '),
              })
            : undefined
        }>
        <AbilityPicker
          label={t('wizard.freeBoosts')}
          value={draft.boosts.ancestryFree}
          max={ancestryFreeCount}
          excluded={fixedAncestry}
          onChange={(ancestryFree) => updateBoosts({ ancestryFree })}
        />
      </Section>
      {background ? (
        <Section title={t('wizard.backgroundBoosts')}>
          <AbilityPicker
            label={t('wizard.backgroundChoice')}
            allowed={background.boosts}
            value={draft.boosts.backgroundChoice ? [draft.boosts.backgroundChoice] : []}
            max={1}
            onChange={(v) =>
              updateBoosts({
                backgroundChoice: v[0] ?? null,
                backgroundFree: draft.boosts.backgroundFree === v[0] ? null : draft.boosts.backgroundFree,
              })
            }
          />
          <AbilityPicker
            label={t('wizard.backgroundFree')}
            value={draft.boosts.backgroundFree ? [draft.boosts.backgroundFree] : []}
            max={1}
            excluded={draft.boosts.backgroundChoice ? [draft.boosts.backgroundChoice] : []}
            onChange={(v) => updateBoosts({ backgroundFree: v[0] ?? null })}
          />
        </Section>
      ) : null}
      {classData && classData.keyAbility.length > 1 ? (
        <Section title={t('wizard.classBoost')}>
          <AbilityPicker
            label={t('wizard.keyAbility')}
            allowed={classData.keyAbility}
            value={draft.keyAbility ? [draft.keyAbility] : []}
            max={1}
            onChange={(v) => update({ keyAbility: v[0] ?? null })}
          />
        </Section>
      ) : null}
      <Section title={t('wizard.freeBoostsTitle')} caption={t('wizard.freeBoostsHint')}>
        <AbilityPicker
          label={t('wizard.freeBoosts')}
          value={draft.boosts.free}
          max={4}
          onChange={(free) => updateBoosts({ free })}
        />
      </Section>
      {issues.length && draft.boosts.free.length === 4 ? (
        <Text variant="caption" color="danger">
          {t(`wizard.issues.${issues[0]?.code}`)}
        </Text>
      ) : null}
    </View>
  );
}

export function SkillsStep() {
  const { t } = useTranslation();
  const { draft, update } = useDraft();
  const classData = classById(draft.classId);
  const sheet = previewSheet(draft);
  const { fixed } = grantedSkills(draft);
  const allowance = extraSkillAllowance(draft, sheet.mods.int);
  const extras = draft.extraSkills.filter((s) => !fixed.includes(s));

  const toggle = (skill: SkillId) => {
    if (extras.includes(skill)) update({ extraSkills: extras.filter((s) => s !== skill) });
    else if (extras.length < allowance) update({ extraSkills: [...extras, skill] });
  };

  return (
    <View style={styles.gap}>
      {classData?.trainedSkills.map((entry, index) =>
        typeof entry === 'string' ? null : (
          <Section key={index} title={t('wizard.classSkillChoice')}>
            <View style={styles.chips}>
              {entry.map((skill) => (
                <Chip
                  key={skill}
                  label={t(`rules.skills.${skill}`)}
                  selected={draft.classSkillChoices[index] === skill}
                  onPress={() =>
                    update({
                      classSkillChoices: { ...draft.classSkillChoices, [index]: skill },
                      extraSkills: draft.extraSkills.filter((s) => s !== skill),
                    })
                  }
                />
              ))}
            </View>
          </Section>
        ),
      )}
      <Section title={t('wizard.grantedSkills')}>
        <View style={styles.chips}>
          {fixed.map((s) => (
            <Chip key={s} tone="success" icon="lock-outline" label={t(`rules.skills.${s}`)} />
          ))}
        </View>
      </Section>
      <Section title={t('wizard.chooseSkills')} caption={t('wizard.chooseSkillsHint', { count: allowance })}>
        <Text variant="caption" color={extras.length === allowance ? 'success' : 'accentStrong'}>
          {t('wizard.picked', { count: extras.length, max: allowance })}
        </Text>
        <View style={styles.chips}>
          {SKILLS.filter((s) => !fixed.includes(s)).map((s) => (
            <Chip
              key={s}
              label={`${t(`rules.skills.${s}`)} · ${t(`rules.abilities.${SKILL_ABILITY[s]}.short`)}`}
              selected={extras.includes(s)}
              onPress={() => toggle(s)}
              style={!extras.includes(s) && extras.length >= allowance ? styles.blocked : undefined}
            />
          ))}
        </View>
      </Section>
    </View>
  );
}

export function SummaryStep() {
  const { t } = useTranslation();
  const { draft } = useDraft();
  const { spacing } = useTheme();
  const sheet = previewSheet(draft);
  const trained = SKILLS.filter((s) => sheet.skills[s].rank > 0);

  return (
    <View style={styles.gap}>
      <Card tone="accent">
        <Text variant="title">{draft.name.trim()}</Text>
        <Text color="textMuted">
          {[
            draft.heritageId ? t(`rules.heritages.${draft.heritageId}`) : '',
            t(`rules.backgrounds.${draft.backgroundId}`),
            t(`rules.classes.${draft.classId}.name`),
            t('common.levelShort', { level: 1 }),
          ]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      </Card>
      <View style={[styles.stats, { gap: spacing.sm }]}>
        <StatBadge icon="heart" label={t('sheet.hp')} value={sheet.hp.max} tone="success" />
        <StatBadge icon="shield-outline" label={t('sheet.ac')} value={sheet.ac.total} />
        <StatBadge
          icon="eye-outline"
          label={t('sheet.perception')}
          value={formatBonus(sheet.perception.total)}
        />
        <StatBadge
          icon="run"
          label={t('sheet.speed')}
          value={`${sheet.speed}`}
          sublabel={t('sheet.feet')}
          tone="text"
        />
      </View>
      <View style={[styles.stats, { gap: spacing.sm }]}>
        {(['fortitude', 'reflex', 'will'] as const).map((s) => (
          <StatBadge
            key={s}
            label={t(`rules.saves.${s}`)}
            value={formatBonus(sheet.saves[s].total)}
            tone="info"
          />
        ))}
        <StatBadge label={t('sheet.classDC')} value={sheet.classDC.dc} tone="text" />
      </View>
      <Card tone="sunken">
        <AbilityTable scores={sheet.scores} mods={sheet.mods} highlight={draft.keyAbility} />
      </Card>
      <Section title={t('sheet.tabs.skills')}>
        <View style={styles.chips}>
          {trained.map((s) => (
            <Chip key={s} label={`${t(`rules.skills.${s}`)} ${formatBonus(sheet.skills[s].total)}`} />
          ))}
        </View>
      </Section>
      {sheet.spellcasting ? (
        <Card>
          <Text variant="subheading">{t('sheet.spellcasting')}</Text>
          <Text color="textMuted">
            {t('wizard.spellSummary', {
              tradition: sheet.spellcasting.tradition
                ? t(`rules.traditions.${sheet.spellcasting.tradition}`)
                : t('wizard.anyTradition'),
              attack: formatBonus(sheet.spellcasting.attack.total),
              dc: sheet.spellcasting.dc.dc,
            })}
          </Text>
        </Card>
      ) : null}
      <Text variant="caption" color="textMuted">
        {t('wizard.afterCreate')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stats: { flexDirection: 'row', flexWrap: 'wrap' },
  blocked: { opacity: 0.4 },
});
