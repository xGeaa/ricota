/**
 * Release notes shown in Settings → What's new and once after each update.
 * Newest first. Keep each line short and written for players, not developers.
 */
export interface ReleaseNote {
  version: string;
  date: string;
  es: { title: string; items: string[] };
  en: { title: string; items: string[] };
}

export const RELEASE_NOTES: ReleaseNote[] = [
  {
    version: '2.3.0',
    date: '2026-12-02',
    es: {
      title: 'Diario, botín y notas privadas',
      items: [
        'Diario de sesión: el máster escribe un resumen de cada partida y toda la mesa lo lee en la pestaña «Diario».',
        'Botín: el máster da objetos del compendio y monedas a cualquier personaje de su mesa.',
        'Notas privadas: lo que escribes en tus notas solo lo ves tú y el máster. Se acabaron las trampas fuera de rol 😉',
        'Busca en español: «bola de fuego», «espada larga» o «dragón rojo joven» ya encuentran lo que buscas, y ves el nombre en español junto al original.',
      ],
    },
    en: {
      title: 'Diary, loot and private notes',
      items: [
        'Session diary: the GM writes a recap of each game and the whole table reads it in the "Diary" tab.',
        'Loot: the GM gives compendium items and coins to any character at their table.',
        'Private notes: only you and your GM can read your notes.',
        'Spanish search: Spanish names of common spells, actions and gear now find their entries.',
      ],
    },
  },
  {
    version: '2.2.1',
    date: '2026-12-01',
    es: {
      title: 'Todo en español y el máster al mando',
      items: [
        'Solo el máster sube de nivel: los jugadores completan sus elecciones cuando reciben la experiencia.',
        'Rasgos, daño, salvaciones y etiquetas del compendio ya salen en español.',
        'Botón «Traducir al español» en cada entrada (traducción automática compartida con toda la mesa).',
        'Favoritos: marca con ★ cualquier entrada y la tendrás a mano en el inicio del compendio.',
        'Al subir de nivel eliges dotes y conjuros directamente de la lista oficial.',
        'El compendio funciona sin conexión una vez visitado.',
        'Cuando publiquemos una versión nueva, la app te avisará para actualizar.',
        'Esta ventana de novedades 🙂',
      ],
    },
    en: {
      title: 'GM in charge, and more Spanish',
      items: [
        'Only the GM levels characters up; players complete their choices once they get the XP.',
        'Compendium traits, damage, saves and labels are now shown in Spanish.',
        '"Translate to Spanish" button on every entry (machine translation shared with the table).',
        'Favorites: star any entry to keep it at hand on the compendium home.',
        'Pick feats and spells straight from the official list when leveling up.',
        'The compendium works offline once visited.',
        'When a new version is published, the app will prompt you to update.',
        "This what's new window 🙂",
      ],
    },
  },
  {
    version: '2.2.0',
    date: '2026-12-01',
    es: {
      title: 'Compendio y cuaderno del máster',
      items: [
        'Compendio con criaturas, conjuros, dotes, objetos, ascendencias y más, con buscador.',
        'Cuaderno del máster con pestañas (PNJ, tramas, misiones, enemigos…) y notas compartidas.',
        'Experiencia oficial: el máster reparte PX y la barra muestra el progreso.',
        'Sin simulación de combate: la app es tu hoja y tu referencia en la mesa.',
      ],
    },
    en: {
      title: 'Compendium and GM notebook',
      items: [
        'Searchable compendium of creatures, spells, feats, items, ancestries and more.',
        'GM notebook with tabs (NPCs, plots, quests, enemies…) and shared notes.',
        'Official XP: the GM awards XP and the bar shows progress.',
        'No combat simulation: the app is your sheet and reference at the table.',
      ],
    },
  },
  {
    version: '2.1.0',
    date: '2026-11-30',
    es: {
      title: 'Más ascendencias y creación a tu gusto',
      items: [
        'Todas las ascendencias y herencias abiertas, tanuki incluido.',
        'Creación más personalizable: dotes, opciones de clase, equipo inicial y modo libre.',
      ],
    },
    en: {
      title: 'More ancestries, custom creation',
      items: [
        'Every open ancestry and heritage, tanuki included.',
        'More customizable creation: feats, class options, starting gear and free mode.',
      ],
    },
  },
];

export const notesFor = (note: ReleaseNote, language: string) =>
  language.startsWith('es') ? note.es : note.en;
