import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Card, Chip, Section, StatBadge, Stepper, Text, TextField, Toggle } from '@/components/ui';
import {
  backgroundFeats,
  boostIssues,
  extraSkillAllowance,
  grantedSkills,
  previewSheet,
} from '@/features/characters/draft';
import { useRuleNames } from '@/i18n/names';
import {
  ANCESTRIES,
  RARITY_ORDER,
  VERSATILE_HERITAGES,
  ancestryById,
  heritagesFor,
} from '@/rules/data/ancestries';
import { BACKGROUNDS, backgroundById } from '@/rules/data/backgrounds';
import { allowedKeyAbilities, optionGroupsFor, optionsInGroup } from '@/rules/data/classOptions';
import { CLASSES, classById } from '@/rules/data/classes';
import { SKILL_ABILITY } from '@/rules/data/skills';
import { formatBonus } from '@/rules/sheet';
import { ABILITIES, SKILLS, type Ability, type SkillId } from '@/rules/types';
import { useCharacterDraft } from '@/stores/characterDraft';
import { useTheme } from '@/theme/ThemeProvider';

import {
  CatalogFilters,
  matches,
  passesRarity,
  usePaged,
  type RarityFilter,
} from '../catalog/CatalogFilters';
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
      <Card tone={draft.freeMode ? 'accent' : 'sunken'}>
        <Toggle
          icon="lock-open-variant-outline"
          label={t('wizard.freeMode')}
          description={t('wizard.freeModeHint')}
          value={draft.freeMode}
          onChange={(freeMode) => update({ freeMode })}
        />
      </Card>
    </View>
  );
}

export function AncestryStep() {
  const { t } = useTranslation();
  const names = useRuleNames();
  const { draft, update, updateBoosts } = useDraft();
  const [query, setQuery] = useState('');
  const [rarity, setRarity] = useState<RarityFilter>('all');
  const [showVersatile, setShowVersatile] = useState(
    () => !!draft.heritageId && VERSATILE_HERITAGES.some((h) => h.id === draft.heritageId),
  );

  const list = useMemo(
    () =>
      [...ANCESTRIES]
        .filter((a) => passesRarity(rarity, a.rarity))
        .filter((a) => !query || matches(query, names.ancestry(a.id), a.name, a.traits.join(' ')))
        .sort(
          (a, b) =>
            RARITY_ORDER[a.rarity] - RARITY_ORDER[b.rarity] ||
            names.ancestry(a.id).localeCompare(names.ancestry(b.id)),
        ),
    // names depends only on the language, which re-renders the screen anyway.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [query, rarity, t],
  );
  // Keep the chosen ancestry visible even when the filters would hide it.
  const selected = ancestryById(draft.ancestryId);
  const shown = selected && !list.includes(selected) ? [selected, ...list] : list;

  return (
    <View style={styles.gap}>
      <CatalogFilters
        query={query}
        onQuery={setQuery}
        rarity={rarity}
        onRarity={setRarity}
        placeholder={t('wizard.ancestrySearch')}
      />
      <Text variant="caption" color="textMuted">
        {t('catalog.results', { count: list.length })}
      </Text>
      {shown.map((a) => {
        const fixed = a.boosts.filter((b) => b !== 'free').map((b) => t(`rules.abilities.${b}.short`));
        const free = a.boosts.filter((b) => b === 'free').length;
        const summary = names.ancestrySummary(a.id);
        return (
          <OptionCard
            key={a.id}
            title={names.ancestry(a.id)}
            summary={summary || a.source}
            selected={draft.ancestryId === a.id}
            onPress={() => {
              if (draft.ancestryId === a.id) return;
              update({
                ancestryId: a.id,
                heritageId: null,
                feats: draft.feats.filter((f) => f.type !== 'ancestry'),
              });
              updateBoosts({ ancestryFree: [], alternateAncestry: false });
            }}
            meta={
              <>
                {a.rarity !== 'common' ? (
                  <Chip size="sm" tone="arcane" label={names.rarity(a.rarity)} />
                ) : null}
                <Chip size="sm" icon="heart-outline" label={t('wizard.hpShort', { hp: a.hp })} />
                <Chip size="sm" icon="run" label={t('wizard.speed', { speed: a.speed })} />
                {a.size !== 'medium' ? (
                  <Chip size="sm" icon="resize" label={t(`rules.sizes.${a.size}`)} />
                ) : null}
                <Chip
                  size="sm"
                  tone="success"
                  icon="arrow-up-bold"
                  label={[...fixed, ...Array<string>(free).fill(t('wizard.free'))].join(', ')}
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
              {heritagesFor(a).map((h) => (
                <Chip
                  key={h.id}
                  label={names.heritage(h.id)}
                  selected={draft.heritageId === h.id}
                  onPress={() => update({ heritageId: h.id })}
                />
              ))}
            </View>
            <Toggle
              label={t('wizard.versatileHeritages')}
              description={t('wizard.versatileHeritagesHint')}
              value={showVersatile}
              onChange={setShowVersatile}
            />
            {showVersatile ? (
              <View style={styles.chips}>
                {VERSATILE_HERITAGES.map((h) => (
                  <Chip
                    key={h.id}
                    tone="arcane"
                    label={names.heritage(h.id)}
                    selected={draft.heritageId === h.id}
                    onPress={() => update({ heritageId: h.id })}
                  />
                ))}
              </View>
            ) : null}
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
  const names = useRuleNames();
  const { draft, update, updateBoosts } = useDraft();
  const [query, setQuery] = useState('');
  const [rarity, setRarity] = useState<RarityFilter>('common');
  const list = useMemo(
    () =>
      BACKGROUNDS.filter((b) => passesRarity(rarity, b.rarity))
        .filter(
          (b) =>
            !query ||
            matches(
              query,
              names.background(b.id),
              b.name,
              b.skills.map((k) => t(`rules.skills.${k}`)).join(' '),
              b.lores.map((l) => l.name).join(' '),
            ),
        )
        .sort((a, b) => names.background(a.id).localeCompare(names.background(b.id))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [query, rarity, t],
  );
  const { visible, more, reset } = usePaged(list, 30);
  const selected = backgroundById(draft.backgroundId);
  const shown = selected && !visible.includes(selected) ? [selected, ...visible] : visible;

  return (
    <View style={styles.gap}>
      <CatalogFilters
        query={query}
        onQuery={(q) => {
          setQuery(q);
          reset();
        }}
        rarity={rarity}
        onRarity={(r) => {
          setRarity(r);
          reset();
        }}
        placeholder={t('wizard.backgroundSearch')}
      />
      <Text variant="caption" color="textMuted">
        {t('catalog.results', { count: list.length })}
      </Text>
      {shown.map((b) => (
        <OptionCard
          key={b.id}
          title={names.background(b.id)}
          summary={b.source}
          selected={draft.backgroundId === b.id}
          onPress={() => {
            if (draft.backgroundId === b.id) return;
            update({ backgroundId: b.id, extraSkills: [] });
            updateBoosts({ backgroundChoice: null, backgroundFree: null });
          }}
          meta={
            <>
              {b.rarity !== 'common' ? <Chip size="sm" tone="arcane" label={names.rarity(b.rarity)} /> : null}
              <Chip
                size="sm"
                tone="success"
                icon="arrow-up-bold"
                label={b.boosts.map((a) => t(`rules.abilities.${a}.short`)).join(' / ')}
              />
              {b.skills.length ? (
                b.skills.map((k) => (
                  <Chip key={k} size="sm" icon="school-outline" label={t(`rules.skills.${k}`)} />
                ))
              ) : (
                <Chip size="sm" icon="school-outline" label={t('wizard.skillOfChoice')} />
              )}
              {b.lores.map((l) => (
                <Chip key={l.id} size="sm" icon="book-outline" label={names.lore(l.id, l.name)} />
              ))}
              {b.feats.map((f) => (
                <Chip key={f} size="sm" tone="accent" icon="star-four-points-outline" label={f} />
              ))}
            </>
          }
        />
      ))}
      {more}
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
              options: {},
              feats: draft.feats.filter((f) => f.type !== 'class'),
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
          <ClassOptions />
          {allowedKeyAbilities(c, draft.options).length > 1 ? (
            <AbilityPicker
              label={t('wizard.keyAbility')}
              hint={t('wizard.keyAbilityHint')}
              allowed={allowedKeyAbilities(c, draft.options)}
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

/** Instinct, doctrine, bloodline… for the chosen class. */
function ClassOptions() {
  const { t } = useTranslation();
  const names = useRuleNames();
  const { draft, update } = useDraft();
  const classData = classById(draft.classId);
  const groups = optionGroupsFor(draft.classId);
  if (!classData || !groups.length) return null;
  return (
    <>
      {groups.map((group) => {
        const chosen = draft.options[group];
        const options = optionsInGroup(group);
        const current = options.find((o) => o.id === chosen);
        return (
          <View key={group} style={styles.gap}>
            <Text variant="label" color="textMuted">
              {t(`rules.optionGroups.${group}`)}
            </Text>
            <View style={styles.chips}>
              {options.map((o) => (
                <Chip
                  key={o.id}
                  label={names.option(o.id)}
                  tone={o.rarity === 'common' ? 'neutral' : 'arcane'}
                  selected={chosen === o.id}
                  onPress={() => {
                    const next = { ...draft.options, [group]: o.id };
                    const allowed = allowedKeyAbilities(classData, next);
                    update({
                      options: next,
                      keyAbility:
                        draft.keyAbility && allowed.includes(draft.keyAbility)
                          ? draft.keyAbility
                          : allowed.length === 1
                            ? (allowed[0] ?? null)
                            : null,
                      extraSkills: [],
                    });
                  }}
                />
              ))}
            </View>
            {current && (current.skills.length || current.tradition) ? (
              <Text variant="caption" color="textMuted">
                {[
                  current.skills.length
                    ? t('wizard.optionSkills', {
                        list: current.skills.map((k) => t(`rules.skills.${k}`)).join(', '),
                      })
                    : '',
                  current.tradition && current.tradition !== 'choice'
                    ? t('wizard.optionTradition', { tradition: t(`rules.traditions.${current.tradition}`) })
                    : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            ) : null}
          </View>
        );
      })}
    </>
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
      {classData && allowedKeyAbilities(classData, draft.options).length > 1 ? (
        <Section title={t('wizard.classBoost')}>
          <AbilityPicker
            label={t('wizard.keyAbility')}
            allowed={allowedKeyAbilities(classData, draft.options)}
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
      {issues.length && draft.boosts.free.length === 4 && !draft.freeMode ? (
        <Text variant="caption" color="danger">
          {t(`wizard.issues.${issues[0]?.code}`)}
        </Text>
      ) : null}
      {draft.freeMode ? (
        <Section title={t('wizard.manualScores')} caption={t('wizard.manualScoresHint')}>
          {ABILITIES.map((a) => (
            <Stepper
              key={a}
              label={`${t(`rules.abilities.${a}.name`)} (${sheet.scores[a]})`}
              value={draft.boosts.manual?.[a] ?? 0}
              min={-8}
              max={12}
              onChange={(v) => updateBoosts({ manual: { ...draft.boosts.manual, [a]: v } })}
            />
          ))}
        </Section>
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
    else if (extras.length < allowance || draft.freeMode) update({ extraSkills: [...extras, skill] });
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
              style={
                !extras.includes(s) && extras.length >= allowance && !draft.freeMode
                  ? styles.blocked
                  : undefined
              }
            />
          ))}
        </View>
      </Section>
    </View>
  );
}

export function SummaryStep() {
  const { t } = useTranslation();
  const names = useRuleNames();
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
            draft.heritageId ? names.heritage(draft.heritageId) : names.ancestry(draft.ancestryId),
            names.background(draft.backgroundId),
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
      {draft.freeMode ? (
        <Card tone="sunken">
          <Text variant="caption" color="accentStrong">
            {t('wizard.freeModeSummary')}
          </Text>
        </Card>
      ) : null}
      {Object.keys(draft.options).length ? (
        <Section title={t('wizard.classOptions')}>
          <View style={styles.chips}>
            {Object.values(draft.options).map((id) => (
              <Chip key={id} tone="accent" label={names.option(id)} />
            ))}
          </View>
        </Section>
      ) : null}
      <Section title={t('sheet.tabs.feats')}>
        <View style={styles.chips}>
          {[...backgroundFeats(draft), ...draft.feats].map((f) => (
            <Chip key={f.id} icon="star-four-points-outline" label={f.name} />
          ))}
        </View>
      </Section>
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
