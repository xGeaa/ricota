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
        <Chip key={trait} size="sm" label={trait.replace(/-/g, ' ')} />
      ))}
    </View>
  );
}

function Header({ title, kicker, sub }: { title: string; kicker: string; sub?: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Text variant="overline" color="accentStrong" uppercase>
        {kicker}
      </Text>
      <Text variant="title" accessibilityRole="header">
        {title}
      </Text>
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
  const abilityNames = ['Str', 'Dex', 'Con', 'Int', 'Wis', 'Cha'];
  const byCategory = (cat: string) => (e.act ?? []).filter((a) => (a.c ?? 'offensive') === cat);
  const ability = (a: NonNullable<CreatureEntry['act']>[number]) => (
    <View key={a.n} style={{ gap: 2 }}>
      <Text>
        <Text style={{ fontFamily: fonts.bodySemi }}>{a.n}</Text>
        {a.a ? <Text color="accentStrong">{`  ${ACTION_GLYPH[a.a] ?? a.a}`}</Text> : null}
        {a.t?.length ? <Text color="textMuted">{` (${a.t.join(', ')})`}</Text> : null}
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
          <Line label="Perception">
            {formatBonus(e.per)}
            {e.sen?.length ? `; ${e.sen.join(', ')}` : ''}
            {e.perd ? ` (${e.perd})` : ''}
          </Line>
          <Line label="Languages">{e.lang?.join(', ')}</Line>
          <Line label="Skills">{e.sk?.map((s) => `${s.n} ${formatBonus(s.v)}`).join(', ')}</Line>
          <Text>{e.ab.map((v, i) => `${abilityNames[i]} ${formatBonus(v)}`).join(', ')}</Text>
          <Line label="Items">{e.gear?.join(', ')}</Line>
          <Divider />
          <Text>
            <Text style={{ fontFamily: fonts.bodySemi }}>AC </Text>
            {e.ac}
            {e.acd ? ` (${e.acd})` : ''}
            <Text style={{ fontFamily: fonts.bodySemi }}>; Fort </Text>
            {formatBonus(e.sv[0] ?? 0)}
            <Text style={{ fontFamily: fonts.bodySemi }}>, Ref </Text>
            {formatBonus(e.sv[1] ?? 0)}
            <Text style={{ fontFamily: fonts.bodySemi }}>, Will </Text>
            {formatBonus(e.sv[2] ?? 0)}
            {e.svd ? `; ${e.svd}` : ''}
          </Text>
          <Text>
            <Text style={{ fontFamily: fonts.bodySemi }}>HP </Text>
            {e.hp}
            {e.hpd ? `, ${e.hpd}` : ''}
            {e.imm?.length ? (
              <>
                <Text style={{ fontFamily: fonts.bodySemi }}>; Immunities </Text>
                {e.imm.join(', ')}
              </>
            ) : null}
            {e.weak?.length ? (
              <>
                <Text style={{ fontFamily: fonts.bodySemi }}>; Weaknesses </Text>
                {e.weak.join(', ')}
              </>
            ) : null}
            {e.res?.length ? (
              <>
                <Text style={{ fontFamily: fonts.bodySemi }}>; Resistances </Text>
                {e.res.join(', ')}
              </>
            ) : null}
          </Text>
          {byCategory('defensive').map(ability)}
          <Divider />
          <Line label="Speed">{e.sp}</Line>
          {(e.st ?? []).map((s) => (
            <Text key={`${s.n}-${s.b}`}>
              <Text style={{ fontFamily: fonts.bodySemi }}>{s.r ? 'Ranged ' : 'Melee '}</Text>
              <Text color="accentStrong">◆ </Text>
              {`${s.n} ${formatBonus(s.b)}`}
              {s.t?.length || s.ri ? (
                <Text color="textMuted">
                  {` (${[...(s.t ?? []), s.ri ? `range increment ${s.ri} feet` : ''].filter(Boolean).join(', ')})`}
                </Text>
              ) : null}
              {s.d ? (
                <>
                  <Text style={{ fontFamily: fonts.bodySemi }}>, Damage </Text>
                  {s.d}
                </>
              ) : null}
            </Text>
          ))}
          {(e.cast ?? []).map((c) => (
            <View key={c.n} style={{ gap: 2 }}>
              <Text>
                <Text style={{ fontFamily: fonts.bodySemi }}>{c.n}</Text>
                {c.dc ? ` DC ${c.dc}` : ''}
                {c.atk ? `, attack ${formatBonus(c.atk)}` : ''}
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
    const label = s.c ? `Cantrips (${ordinal(s.r)})` : ordinal(s.r);
    groups.set(label, [...(groups.get(label) ?? []), s]);
  }
  return [...groups.entries()];
}
const ordinal = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;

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
          <Line label="Traditions">{e.tr?.join(', ')}</Line>
          <Line label="Cast">{e.a ? (ACTION_GLYPH[e.a] ?? e.a) : null}</Line>
          <Line label="Cost">{e.cost}</Line>
          <Line label="Requirements">{e.req}</Line>
          <Line label="Range">{e.rng}</Line>
          <Line label="Area">{e.area}</Line>
          <Line label="Targets">{e.tgt}</Line>
          <Line label="Defense">{e.def}</Line>
          <Line label="Duration">{e.dur}</Line>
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
            <Line label="Prerequisites">{e.pr?.join('; ')}</Line>
            <Line label="Frequency">{e.freq}</Line>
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
          <Line label="Price">{priceText(e.p)}</Line>
          <Line label="Bulk">{bulkText(e.b)}</Line>
          <Line label="Usage">{e.use}</Line>
          {e.w ? (
            <Line label="Weapon">
              {[
                e.w.c,
                e.w.g,
                e.w.die ? `${e.w.dc ?? 1}d${e.w.die} ${e.w.dt ?? ''}` : '',
                e.w.rg ? `range ${e.w.rg} ft` : '',
                e.w.h === 2 ? 'two hands' : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </Line>
          ) : null}
          {e.ar ? (
            <Line label="Armor">
              {[
                e.ar.c,
                `+${e.ar.ac} AC`,
                e.ar.dx !== undefined ? `Dex cap +${e.ar.dx}` : '',
                e.ar.cp ? `check ${e.ar.cp}` : '',
                e.ar.sp ? `speed ${e.ar.sp} ft` : '',
                e.ar.st ? `Str ${e.ar.st}` : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </Line>
          ) : null}
          {e.sh ? <Line label="Shield">{`+${e.sh.ac} AC · Hardness ${e.sh.hd} · HP ${e.sh.hp}`}</Line> : null}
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
          <Line label="Divine font">{e.font?.join(', ')}</Line>
          <Line label="Sanctification">{e.san?.join(', ')}</Line>
          <Line label="Divine attribute">{e.attr?.join(', ')}</Line>
          <Line label="Divine skill">{e.sk?.join(', ')}</Line>
          <Line label="Favored weapon">{e.wp?.join(', ')}</Line>
          <Line label="Domains">{e.dom?.join(', ')}</Line>
          <Line label="Alternate domains">{e.alt?.join(', ')}</Line>
          {e.sp?.length ? (
            <Text>
              <Text style={{ fontFamily: fonts.bodySemi }}>Cleric spells </Text>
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
