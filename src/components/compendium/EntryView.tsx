import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Card, Chip, Divider, Text } from '@/components/ui';
import type {
  CompendiumKind,
  CreatureEntry,
  DeityEntry,
  EntryByKind,
  FeatEntry,
  ItemEntry,
  SpellEntry,
} from '@/features/compendium/types';
import { formatPrice } from '@/rules/data/catalog';
import { formatBonus } from '@/rules/sheet';
import { spanishNames } from '@/features/compendium/spanishNames';
import { damageText, phrase, skillLabel, traitLabel } from '@/i18n/pf2eTerms';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

import { Markdown } from './Markdown';

type OnLink = (kind: CompendiumKind, id: string) => void;

export const ACTION_GLYPH: Record<string, string> = {
  '1': '◆',
  '2': '◆◆',
  '3': '◆◆◆',
  reaction: '⟲',
  free: '◇',
};

/** "2 gp 5 sp" style price, in English units like the source text. */
export function priceText(cp: number | undefined): string {
  if (!cp) return '—';
  const p = formatPrice(cp);
  return [p.gp ? `${p.gp} gp` : '', p.sp ? `${p.sp} sp` : '', p.cp ? `${p.cp} cp` : '']
    .filter(Boolean)
    .join(' ');
}

const bulkText = (b: number | undefined) => (b === 0.1 ? 'L' : b ? String(b) : '—');

/** Bold label followed by its value, as in the printed stat blocks. */
function Line({ label, children }: { label: string; children: React.ReactNode }) {
  if (children === null || children === undefined || children === '') return null;
  return (
    <Text>
      <Text style={{ fontFamily: fonts.bodySemi }}>{label} </Text>
      {children}
    </Text>
  );
}

export function Traits({ traits, rarity }: { traits?: string[]; rarity?: string }) {
  const { t } = useTranslation();
  if (!traits?.length && (!rarity || rarity === 'common')) return null;
  return (
    <View style={styles.chips}>
      {rarity && rarity !== 'common' ? (
        <Chip size="sm" tone="arcane" label={t(`rules.rarity.${rarity}`)} />
      ) : null}
      {(traits ?? []).map((trait) => (
        <Chip key={trait} size="sm" label={traitLabel(trait)} />
      ))}
    </View>
  );
}

function Header({ title, kicker, sub }: { title: string; kicker: string; sub?: string }) {
  const spanish = (i18n.language ?? '').startsWith('es') ? spanishNames(title)[0] : undefined;
  return (
    <View style={{ gap: 2 }}>
      <Text variant="overline" color="accentStrong" uppercase>
        {kicker}
      </Text>
      <Text variant="title" accessibilityRole="header">
        {title}
      </Text>
      {spanish ? (
        <Text variant="subheading" color="textMuted">
          {spanish}
        </Text>
      ) : null}
      {sub ? (
        <Text variant="caption" color="textMuted">
          {sub}
        </Text>
      ) : null}
    </View>
  );
}

function CreatureView({ e, onLink }: { e: CreatureEntry; onLink: OnLink }) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const abilityNames = ['str', 'dex', 'con', 'int', 'wis', 'cha'].map((a) => t(`rules.abilities.${a}.short`));
  const L = (key: string) => t(`compendium.labels.${key}`);
  const byCategory = (cat: string) => (e.act ?? []).filter((a) => (a.c ?? 'offensive') === cat);
  const ability = (a: NonNullable<CreatureEntry['act']>[number]) => (
    <View key={a.n} style={{ gap: 2 }}>
      <Text>
        <Text style={{ fontFamily: fonts.bodySemi }}>{a.n}</Text>
        {a.a ? <Text color="accentStrong">{`  ${ACTION_GLYPH[a.a] ?? a.a}`}</Text> : null}
        {a.t?.length ? <Text color="textMuted">{` (${a.t.map(traitLabel).join(', ')})`}</Text> : null}
      </Text>
      <Markdown text={a.md} onLink={onLink} muted />
    </View>
  );
  return (
    <View style={{ gap: spacing.md }}>
      <Header
        title={e.n}
        kicker={t('compendium.creatureLevel', { level: e.l })}
        sub={[t(`rules.sizes.${e.z}`, { defaultValue: e.z }), e.src].filter(Boolean).join(' · ')}
      />
      <Traits traits={e.t} rarity={e.r} />
      <Card padding={spacing.md}>
        <View style={{ gap: 6 }}>
          <Line label={L('perception')}>
            {formatBonus(e.per)}
            {e.sen?.length ? `; ${e.sen.map(phrase).join(', ')}` : ''}
            {e.perd ? ` (${e.perd})` : ''}
          </Line>
          <Line label={L('languages')}>{e.lang?.join(', ')}</Line>
          <Line label={L('skills')}>
            {e.sk?.map((s) => `${skillLabel(s.n)} ${formatBonus(s.v)}`).join(', ')}
          </Line>
          <Text>{e.ab.map((v, i) => `${abilityNames[i]} ${formatBonus(v)}`).join(', ')}</Text>
          <Line label={L('items')}>{e.gear?.join(', ')}</Line>
          <Divider />
          <Text>
            <Text style={{ fontFamily: fonts.bodySemi }}>{`${L('ac')} `}</Text>
            {e.ac}
            {e.acd ? ` (${e.acd})` : ''}
            <Text style={{ fontFamily: fonts.bodySemi }}>{`; ${L('fort')} `}</Text>
            {formatBonus(e.sv[0] ?? 0)}
            <Text style={{ fontFamily: fonts.bodySemi }}>{`, ${L('ref')} `}</Text>
            {formatBonus(e.sv[1] ?? 0)}
            <Text style={{ fontFamily: fonts.bodySemi }}>{`, ${L('will')} `}</Text>
            {formatBonus(e.sv[2] ?? 0)}
            {e.svd ? `; ${e.svd}` : ''}
          </Text>
          <Text>
            <Text style={{ fontFamily: fonts.bodySemi }}>{`${L('hp')} `}</Text>
            {e.hp}
            {e.hpd ? `, ${e.hpd}` : ''}
            {e.imm?.length ? (
              <>
                <Text style={{ fontFamily: fonts.bodySemi }}>{`; ${L('immunities')} `}</Text>
                {e.imm.map(damageText).join(', ')}
              </>
            ) : null}
            {e.weak?.length ? (
              <>
                <Text style={{ fontFamily: fonts.bodySemi }}>{`; ${L('weaknesses')} `}</Text>
                {e.weak.map(damageText).join(', ')}
              </>
            ) : null}
            {e.res?.length ? (
              <>
                <Text style={{ fontFamily: fonts.bodySemi }}>{`; ${L('resistances')} `}</Text>
                {e.res.map(damageText).join(', ')}
              </>
            ) : null}
          </Text>
          {byCategory('defensive').map(ability)}
          <Divider />
          <Line label={L('speed')}>{phrase(e.sp)}</Line>
          {(e.st ?? []).map((s) => (
            <Text key={`${s.n}-${s.b}`}>
              <Text style={{ fontFamily: fonts.bodySemi }}>{`${s.r ? L('ranged') : L('melee')} `}</Text>
              <Text color="accentStrong">◆ </Text>
              {`${s.n} ${formatBonus(s.b)}`}
              {s.t?.length || s.ri ? (
                <Text color="textMuted">
                  {` (${[...(s.t ?? []).map(traitLabel), s.ri ? t('compendium.labels.rangeIncrement', { range: s.ri }) : ''].filter(Boolean).join(', ')})`}
                </Text>
              ) : null}
              {s.d ? (
                <>
                  <Text style={{ fontFamily: fonts.bodySemi }}>{`, ${L('damage')} `}</Text>
                  {damageText(s.d)}
                </>
              ) : null}
            </Text>
          ))}
          {(e.cast ?? []).map((c) => (
            <View key={c.n} style={{ gap: 2 }}>
              <Text>
                <Text style={{ fontFamily: fonts.bodySemi }}>{c.n}</Text>
                {c.dc ? ` ${L('dc')} ${c.dc}` : ''}
                {c.atk ? `, ${L('attack')} ${formatBonus(c.atk)}` : ''}
              </Text>
              <Text color="textMuted">
                {groupSpells(c.spells ?? []).map(([label, spells], i) => (
                  <Text key={label}>
                    {i > 0 ? '; ' : ''}
                    <Text style={{ fontFamily: fonts.bodySemi }}>{label} </Text>
                    {spells.map((s, j) => (
                      <Text key={`${s.n}-${j}`}>
                        {j > 0 ? ', ' : ''}
                        {s.id ? (
                          <Text
                            color="accentStrong"
                            style={styles.link}
                            onPress={() => onLink('spells', s.id ?? '')}>
                            {s.n}
                          </Text>
                        ) : (
                          s.n
                        )}
                      </Text>
                    ))}
                  </Text>
                ))}
              </Text>
            </View>
          ))}
          {[...byCategory('offensive'), ...byCategory('interaction')].map(ability)}
        </View>
      </Card>
      <Markdown text={e.md} onLink={onLink} />
    </View>
  );
}

function groupSpells(spells: NonNullable<NonNullable<CreatureEntry['cast']>[number]['spells']>) {
  const groups = new Map<string, typeof spells>();
  for (const s of spells) {
    const label = s.c ? `${i18n.t('compendium.labels.cantrips')} (${ordinal(s.r)})` : ordinal(s.r);
    groups.set(label, [...(groups.get(label) ?? []), s]);
  }
  return [...groups.entries()];
}
const ordinal = (n: number) =>
  (i18n.language ?? '').startsWith('es')
    ? `${n}.º`
    : `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;

function SpellView({ e, onLink }: { e: SpellEntry; onLink: OnLink }) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const kicker = e.c
    ? t('compendium.cantripRank', { rank: e.l })
    : e.f
      ? t('compendium.focusRank', { rank: e.l })
      : e.ri
        ? t('compendium.ritualRank', { rank: e.l })
        : t('compendium.spellRank', { rank: e.l });
  return (
    <View style={{ gap: spacing.md }}>
      <Header title={e.n} kicker={kicker} sub={e.src} />
      <Traits traits={e.t} rarity={e.r} />
      <Card padding={spacing.md}>
        <View style={{ gap: 4 }}>
          <Line label={t('compendium.labels.traditions')}>
            {e.tr?.map((x) => t(`rules.traditions.${x}`, { defaultValue: x })).join(', ')}
          </Line>
          <Line label={t('compendium.labels.cast')}>{e.a ? (ACTION_GLYPH[e.a] ?? e.a) : null}</Line>
          <Line label={t('compendium.labels.cost')}>{e.cost}</Line>
          <Line label={t('compendium.labels.requirements')}>{e.req}</Line>
          <Line label={t('compendium.labels.range')}>{phrase(e.rng)}</Line>
          <Line label={t('compendium.labels.area')}>{phrase(e.area)}</Line>
          <Line label={t('compendium.labels.targets')}>{phrase(e.tgt)}</Line>
          <Line label={t('compendium.labels.defense')}>{phrase(e.def)}</Line>
          <Line label={t('compendium.labels.duration')}>{phrase(e.dur)}</Line>
        </View>
      </Card>
      <Markdown text={e.md} onLink={onLink} />
    </View>
  );
}

function FeatView({ e, onLink }: { e: FeatEntry; onLink: OnLink }) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing.md }}>
      <Header
        title={`${e.n}${e.a && ACTION_GLYPH[e.a] ? `  ${ACTION_GLYPH[e.a]}` : ''}`}
        kicker={t('compendium.featLevel', {
          level: e.l,
          type: t(`compendium.featTypes.${e.ty ?? 'general'}`, { defaultValue: e.ty ?? '' }),
        })}
        sub={e.src}
      />
      <Traits traits={e.t} rarity={e.r} />
      {e.pr?.length || e.freq ? (
        <Card padding={spacing.md}>
          <View style={{ gap: 4 }}>
            <Line label={t('compendium.labels.prerequisites')}>{e.pr?.join('; ')}</Line>
            <Line label={t('compendium.labels.frequency')}>{e.freq}</Line>
          </View>
        </Card>
      ) : null}
      <Markdown text={e.md} onLink={onLink} />
    </View>
  );
}

function ItemView({ e, onLink }: { e: ItemEntry; onLink: OnLink }) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing.md }}>
      <Header
        title={e.n}
        kicker={t('compendium.itemLevel', {
          level: e.l,
          type: t(`compendium.itemTypes.${e.ty}`, { defaultValue: e.ty }),
        })}
        sub={e.src}
      />
      <Traits traits={e.t} rarity={e.r} />
      <Card padding={spacing.md}>
        <View style={{ gap: 4 }}>
          <Line label={t('compendium.labels.price')}>{priceText(e.p)}</Line>
          <Line label={t('compendium.labels.bulk')}>{bulkText(e.b)}</Line>
          <Line label={t('compendium.labels.usage')}>{phrase(e.use)}</Line>
          {e.w ? (
            <Line label={t('compendium.labels.weapon')}>
              {[
                t(`rules.weaponCategories.${e.w.c}`, { defaultValue: e.w.c }),
                e.w.g,
                e.w.die ? `${e.w.dc ?? 1}d${e.w.die} ${e.w.dt ?? ''}` : '',
                e.w.rg ? t('catalog.range', { range: e.w.rg }) : '',
                e.w.h === 2 ? t('catalog.twoHands') : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </Line>
          ) : null}
          {e.ar ? (
            <Line label={t('compendium.labels.armor')}>
              {[
                t(`rules.armorCategories.${e.ar.c}`, { defaultValue: e.ar.c }),
                t('catalog.acBonus', { value: e.ar.ac }),
                e.ar.dx !== undefined ? t('catalog.dexCap', { value: e.ar.dx }) : '',
                e.ar.cp ? t('compendium.labels.checkPenalty', { value: e.ar.cp }) : '',
                e.ar.sp ? t('compendium.labels.speedPenalty', { value: e.ar.sp }) : '',
                e.ar.st ? t('catalog.strength', { value: e.ar.st }) : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </Line>
          ) : null}
          {e.sh ? (
            <Line label={t('compendium.labels.shield')}>
              {[
                t('catalog.acBonus', { value: e.sh.ac }),
                t('catalog.hardness', { value: e.sh.hd }),
                t('catalog.shieldHp', { value: e.sh.hp }),
              ].join(' · ')}
            </Line>
          ) : null}
        </View>
      </Card>
      <Markdown text={e.md} onLink={onLink} />
    </View>
  );
}

function DeityView({ e, onLink }: { e: DeityEntry; onLink: OnLink }) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing.md }}>
      <Header title={e.n} kicker={t('compendium.kinds.deities')} sub={e.src} />
      <Card padding={spacing.md}>
        <View style={{ gap: 4 }}>
          <Line label={t('compendium.labels.divineFont')}>{e.font?.join(', ')}</Line>
          <Line label={t('compendium.labels.sanctification')}>{e.san?.map(traitLabel).join(', ')}</Line>
          <Line label={t('compendium.labels.divineAttribute')}>
            {e.attr?.map((x) => t(`rules.abilities.${x}.name`, { defaultValue: x })).join(', ')}
          </Line>
          <Line label={t('compendium.labels.divineSkill')}>
            {e.sk?.map((x) => t(`rules.skills.${x}`, { defaultValue: x })).join(', ')}
          </Line>
          <Line label={t('compendium.labels.favoredWeapon')}>{e.wp?.join(', ')}</Line>
          <Line label={t('compendium.labels.domains')}>{e.dom?.join(', ')}</Line>
          <Line label={t('compendium.labels.alternateDomains')}>{e.alt?.join(', ')}</Line>
          {e.sp?.length ? (
            <Text>
              <Text style={{ fontFamily: fonts.bodySemi }}>{`${t('compendium.labels.clericSpells')} `}</Text>
              {e.sp.map((s, i) => (
                <Text key={`${s.r}-${s.n}`}>
                  {i > 0 ? ', ' : ''}
                  {`${ordinal(s.r)}: `}
                  {s.id ? (
                    <Text
                      color="accentStrong"
                      style={styles.link}
                      onPress={() => onLink('spells', s.id ?? '')}>
                      {s.n}
                    </Text>
                  ) : (
                    s.n
                  )}
                </Text>
              ))}
            </Text>
          ) : null}
        </View>
      </Card>
      <Markdown text={e.md} onLink={onLink} />
    </View>
  );
}

function GenericView({
  kind,
  e,
  onLink,
}: {
  kind: CompendiumKind;
  e: EntryByKind[CompendiumKind];
  onLink: OnLink;
}) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const extra = e as unknown as Record<string, unknown>;
  const facts = [
    typeof extra.hp === 'number' ? `${extra.hp} HP` : '',
    typeof extra.z === 'string' ? t(`rules.sizes.${extra.z}`, { defaultValue: extra.z }) : '',
    typeof extra.sp === 'number' ? t('wizard.speed', { speed: extra.sp }) : '',
  ].filter(Boolean);
  const glyph = typeof extra.a === 'string' ? ACTION_GLYPH[extra.a] : undefined;
  return (
    <View style={{ gap: spacing.md }}>
      <Header
        title={`${e.n}${glyph ? `  ${glyph}` : ''}`}
        kicker={t(`compendium.kinds.${kind}`)}
        sub={e.src}
      />
      <Traits traits={e.t} rarity={e.r} />
      {facts.length ? <Text color="textMuted">{facts.join(' · ')}</Text> : null}
      <Markdown text={e.md} onLink={onLink} />
    </View>
  );
}

/** Full entry for any compendium kind. */
export function EntryView({
  kind,
  entry,
  onLink,
}: {
  kind: CompendiumKind;
  entry: EntryByKind[CompendiumKind];
  onLink: OnLink;
}) {
  switch (kind) {
    case 'creatures':
      return <CreatureView e={entry as CreatureEntry} onLink={onLink} />;
    case 'spells':
      return <SpellView e={entry as SpellEntry} onLink={onLink} />;
    case 'feats':
      return <FeatView e={entry as FeatEntry} onLink={onLink} />;
    case 'items':
      return <ItemView e={entry as ItemEntry} onLink={onLink} />;
    case 'deities':
      return <DeityView e={entry as DeityEntry} onLink={onLink} />;
    default:
      return <GenericView kind={kind} e={entry} onLink={onLink} />;
  }
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  link: { textDecorationLine: 'underline' },
});
