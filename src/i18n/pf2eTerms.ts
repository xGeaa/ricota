/**
 * Spanish names for the short, fixed PF2e terms that appear in the compendium
 * (traits, damage types, senses, areas, durations…). Long rules text is
 * translated separately (machine translation with a shared cache).
 * Terms follow the Spanish edition where one exists; anything missing falls
 * back to the English term.
 */
import i18n from '@/i18n';

import { TRAITS } from './pf2eTraits';

const DAMAGE: Record<string, string> = {
  slashing: 'cortante',
  piercing: 'perforante',
  bludgeoning: 'contundente',
  fire: 'fuego',
  cold: 'frío',
  electricity: 'electricidad',
  acid: 'ácido',
  sonic: 'sónico',
  poison: 'veneno',
  mental: 'mental',
  force: 'fuerza',
  vitality: 'vitalidad',
  void: 'vacío',
  spirit: 'espíritu',
  bleed: 'sangrado',
  persistent: 'persistente',
  precision: 'precisión',
  splash: 'salpicadura',
  plus: 'más',
  and: 'y',
  or: 'o',
  damage: 'daño',
  grab: 'Agarrar',
  'improved grab': 'Agarrar mejorado',
  knockdown: 'Derribo',
  'improved knockdown': 'Derribo mejorado',
  push: 'Empujón',
  'improved push': 'Empujón mejorado',
  constrict: 'Constreñir',
  'drain blood': 'Drenar sangre',
};

/** Short phrases used in senses, speeds, ranges, areas, durations and defenses. */
const PHRASES: [RegExp, string][] = [
  [/\bgreater darkvision\b/gi, 'visión en la oscuridad mejorada'],
  [/\bdarkvision\b/gi, 'visión en la oscuridad'],
  [/\blow[- ]light vision\b/gi, 'visión en penumbra'],
  [/\bscent\b/gi, 'olfato'],
  [/\btremorsense\b/gi, 'sentido de la vibración'],
  [/\bwavesense\b/gi, 'sentido de las ondas'],
  [/\blifesense\b/gi, 'sentido de la vida'],
  [/\bthoughtsense\b/gi, 'sentido del pensamiento'],
  [/\becholocation\b/gi, 'ecolocalización'],
  [/\btruesight\b/gi, 'visión verdadera'],
  [/\bsee invisibility\b/gi, 'ver lo invisible'],
  [/\bspiritsense\b/gi, 'sentido de los espíritus'],
  [/\bimprecise\b/gi, 'impreciso'],
  [/\bprecise\b/gi, 'preciso'],
  [/\bvague\b/gi, 'vago'],
  [
    /(\d+)-foot (burst|cone|line|emanation|cube|square|cylinder|wall)/gi,
    (_m: string, n: string, shape: string) => `${SHAPES[shape.toLowerCase()] ?? shape} de ${n} pies`,
  ] as unknown as [RegExp, string],
  [/\bfeet\b/gi, 'pies'],
  [/\bfoot\b/gi, 'pie'],
  [/\bmiles?\b/gi, 'millas'],
  [/\bfly\b/gi, 'volar'],
  [/\bswim\b/gi, 'nadar'],
  [/\bclimb\b/gi, 'trepar'],
  [/\bburrow\b/gi, 'excavar'],
  [/\btouch\b/gi, 'toque'],
  [/\bplanetary\b/gi, 'planetario'],
  [/\bunlimited\b/gi, 'ilimitado'],
  [/\bvaries\b/gi, 'variable'],
  [/\bsustained\b/gi, 'mantenido'],
  [/\buntil the start of your next turn\b/gi, 'hasta el inicio de tu siguiente turno'],
  [/\buntil the end of your next turn\b/gi, 'hasta el final de tu siguiente turno'],
  [/\buntil the end of your turn\b/gi, 'hasta el final de tu turno'],
  [/\buntil your next daily preparations\b/gi, 'hasta tus siguientes preparativos diarios'],
  [
    /\b(\d+) rounds?\b/gi,
    (_m: string, n: string) => `${n} ${n === '1' ? 'asalto' : 'asaltos'}`,
  ] as unknown as [RegExp, string],
  [
    /\b(\d+) minutes?\b/gi,
    (_m: string, n: string) => `${n} ${n === '1' ? 'minuto' : 'minutos'}`,
  ] as unknown as [RegExp, string],
  [/\b(\d+) hours?\b/gi, (_m: string, n: string) => `${n} ${n === '1' ? 'hora' : 'horas'}`] as unknown as [
    RegExp,
    string,
  ],
  [/\b(\d+) days?\b/gi, (_m: string, n: string) => `${n} ${n === '1' ? 'día' : 'días'}`] as unknown as [
    RegExp,
    string,
  ],
  [
    /\b(\d+) weeks?\b/gi,
    (_m: string, n: string) => `${n} ${n === '1' ? 'semana' : 'semanas'}`,
  ] as unknown as [RegExp, string],
  [
    /\b(\d+) creatures?\b/gi,
    (_m: string, n: string) => `${n} ${n === '1' ? 'criatura' : 'criaturas'}`,
  ] as unknown as [RegExp, string],
  [/\bwilling\b/gi, 'voluntaria'],
  [/\bobject\b/gi, 'objeto'],
  [/\bbasic\b/gi, 'básica'],
  [/\bfortitude\b/gi, 'Fortaleza'],
  [/\breflex\b/gi, 'Reflejos'],
  [/\bwill\b/gi, 'Voluntad'],
  [/\bac\b/gi, 'CA'],
  [/\bheld in one hand\b/gi, 'sujetado con una mano'],
  [/\bheld in two hands\b/gi, 'sujetado con dos manos'],
  [/\bheld in 1 hand\b/gi, 'sujetado con una mano'],
  [/\bheld in 2 hands\b/gi, 'sujetado con dos manos'],
  [/\bworn armor\b/gi, 'armadura llevada'],
  [/\bworn\b/gi, 'llevado'],
  [/\baffixed to\b/gi, 'acoplado a'],
  [/\betched onto\b/gi, 'grabado en'],
  [/\bapplied to\b/gi, 'aplicado a'],
];

const SHAPES: Record<string, string> = {
  burst: 'explosión',
  cone: 'cono',
  line: 'línea',
  emanation: 'emanación',
  cube: 'cubo',
  square: 'cuadrado',
  cylinder: 'cilindro',
  wall: 'muro',
};

const SKILLS = new Set([
  'acrobatics',
  'arcana',
  'athletics',
  'crafting',
  'deception',
  'diplomacy',
  'intimidation',
  'medicine',
  'nature',
  'occultism',
  'performance',
  'religion',
  'society',
  'stealth',
  'survival',
  'thievery',
]);

const isSpanish = () => (i18n.language ?? '').startsWith('es');

/** A trait as shown on a chip: "deadly-d10" → "letal d10" in Spanish. */
export function traitLabel(trait: string): string {
  const plain = trait.replace(/-/g, ' ');
  if (!isSpanish()) return plain;
  if (TRAITS[trait]) return TRAITS[trait];
  const m = /^(.*?)-((?:\d*d\d+)|\d+|[bps])$/.exec(trait);
  if (m && m[1] && TRAITS[m[1]]) {
    const value = m[2] ?? '';
    const suffix = /^[bps]$/.test(value)
      ? value.toUpperCase()
      : /^\d+$/.test(value) && ['thrown', 'volley', 'reach'].includes(m[1])
        ? `${value} pies`
        : value;
    return `${TRAITS[m[1]]} ${suffix}`;
  }
  // Ancestry and class traits reuse the app's own names.
  const ancestry = i18n.t(`rules.ancestries.${trait}.name`, { defaultValue: '' });
  if (ancestry) return ancestry.toLowerCase();
  return plain;
}

/** "1d6 slashing plus Grab" → "1d6 cortante más Agarrar". */
export function damageText(text: string | undefined): string {
  if (!text || !isSpanish()) return text ?? '';
  return text.replace(/\b(improved (?:grab|knockdown|push)|drain blood|[a-z]+)\b/gi, (word) => {
    const hit = DAMAGE[word.toLowerCase()];
    return hit ?? word;
  });
}

/** Senses, speeds, ranges, areas, durations, defenses and usage. */
export function phrase(text: string | undefined): string {
  if (!text || !isSpanish()) return text ?? '';
  let out = text;
  for (const [re, rep] of PHRASES) out = out.replace(re, rep as never);
  return out;
}

/** Creature skill or lore: "Athletics" → "Atletismo", "Warfare Lore" → "Saber (Warfare)". */
export function skillLabel(name: string): string {
  if (!isSpanish()) return name;
  const key = name.toLowerCase();
  if (SKILLS.has(key)) return i18n.t(`rules.skills.${key}`);
  const lore = /^(.*) Lore$/.exec(name);
  return lore ? `Saber (${lore[1]})` : name;
}
