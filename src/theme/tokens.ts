/**
 * Ricota design tokens.
 * Dark "charred parchment" by default, warm amber-gold accent.
 * Every text/background pair used by components is AA (4.5:1) or better;
 * see docs/DECISIONS.md for the measured ratios.
 */

export const palette = {
  ink950: '#0F0D0B',
  ink900: '#16130F',
  ink850: '#1C1814',
  ink800: '#231E19',
  ink700: '#2E2721',
  ink600: '#3D342C',
  ink500: '#5A4E42',
  parchment50: '#FBF7EE',
  parchment100: '#F4ECDD',
  parchment200: '#E9DCC4',
  parchment300: '#D9C7A6',
  parchment400: '#B8A584',
  parchment500: '#9A8A6E',
  amber300: '#F6D08A',
  amber400: '#EDB95C',
  amber500: '#E0A43F',
  amber600: '#B87F22',
  amber700: '#8A5D14',
  ember400: '#F08A73',
  ember500: '#E0644B',
  ember700: '#9C3423',
  moss400: '#9CCB8E',
  moss500: '#6FAE68',
  moss700: '#3F6E3B',
  sky400: '#8EC1DE',
  sky500: '#5E9EC4',
  sky700: '#2F5F7E',
  arcane400: '#C3A6EB',
  arcane500: '#9F7BD8',
  arcane700: '#5D3F92',
} as const;

export type ColorScheme = 'dark' | 'light';

export interface ThemeColors {
  background: string;
  backgroundAlt: string;
  surface: string;
  surfaceRaised: string;
  surfaceSunken: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  textOnAccent: string;
  accent: string;
  accentStrong: string;
  accentSoft: string;
  danger: string;
  dangerSoft: string;
  success: string;
  successSoft: string;
  info: string;
  infoSoft: string;
  arcane: string;
  arcaneSoft: string;
  hpHigh: string;
  hpMid: string;
  hpLow: string;
  hpTemp: string;
  overlay: string;
  highlight: string;
}

export const colors: Record<ColorScheme, ThemeColors> = {
  dark: {
    background: palette.ink900,
    backgroundAlt: palette.ink950,
    surface: palette.ink850,
    surfaceRaised: palette.ink800,
    surfaceSunken: palette.ink950,
    border: palette.ink700,
    borderStrong: palette.ink600,
    text: palette.parchment100,
    textMuted: palette.parchment300,
    textSubtle: palette.parchment500,
    textOnAccent: palette.ink950,
    accent: palette.amber500,
    accentStrong: palette.amber400,
    accentSoft: 'rgba(224, 164, 63, 0.16)',
    danger: palette.ember400,
    dangerSoft: 'rgba(224, 100, 75, 0.18)',
    success: palette.moss400,
    successSoft: 'rgba(111, 174, 104, 0.18)',
    info: palette.sky400,
    infoSoft: 'rgba(94, 158, 196, 0.18)',
    arcane: palette.arcane400,
    arcaneSoft: 'rgba(159, 123, 216, 0.18)',
    hpHigh: palette.moss500,
    hpMid: palette.amber500,
    hpLow: palette.ember500,
    hpTemp: palette.sky500,
    overlay: 'rgba(8, 6, 4, 0.72)',
    highlight: 'rgba(237, 185, 92, 0.28)',
  },
  light: {
    background: palette.parchment100,
    backgroundAlt: palette.parchment200,
    surface: palette.parchment50,
    surfaceRaised: '#FFFFFF',
    surfaceSunken: palette.parchment200,
    border: palette.parchment300,
    borderStrong: palette.parchment400,
    text: palette.ink900,
    textMuted: palette.ink600,
    textSubtle: palette.ink500,
    textOnAccent: palette.parchment50,
    accent: palette.amber700,
    accentStrong: '#74490C',
    accentSoft: 'rgba(184, 127, 34, 0.14)',
    danger: palette.ember700,
    dangerSoft: 'rgba(156, 52, 35, 0.12)',
    success: palette.moss700,
    successSoft: 'rgba(63, 110, 59, 0.12)',
    info: palette.sky700,
    infoSoft: 'rgba(47, 95, 126, 0.12)',
    arcane: palette.arcane700,
    arcaneSoft: 'rgba(93, 63, 146, 0.12)',
    hpHigh: palette.moss700,
    hpMid: palette.amber600,
    hpLow: palette.ember700,
    hpTemp: palette.sky700,
    overlay: 'rgba(22, 19, 15, 0.55)',
    highlight: 'rgba(184, 127, 34, 0.22)',
  },
};

export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

export const radii = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999,
} as const;

export const fonts = {
  display: 'Cinzel_700Bold',
  displaySemi: 'Cinzel_600SemiBold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemi: 'Inter_600SemiBold',
  bodyBold: 'Inter_700Bold',
} as const;

export const typography = {
  hero: { fontFamily: fonts.display, fontSize: 34, lineHeight: 42, letterSpacing: 0.5 },
  title: { fontFamily: fonts.display, fontSize: 26, lineHeight: 34, letterSpacing: 0.4 },
  heading: { fontFamily: fonts.displaySemi, fontSize: 20, lineHeight: 28, letterSpacing: 0.3 },
  subheading: { fontFamily: fonts.bodySemi, fontSize: 17, lineHeight: 24 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontFamily: fonts.bodySemi, fontSize: 16, lineHeight: 24 },
  label: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  overline: { fontFamily: fonts.bodySemi, fontSize: 12, lineHeight: 16, letterSpacing: 1.2 },
  stat: { fontFamily: fonts.display, fontSize: 28, lineHeight: 34 },
  statSmall: { fontFamily: fonts.displaySemi, fontSize: 20, lineHeight: 26 },
  mono: { fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 20, fontVariant: ['tabular-nums' as const] },
} as const;

export type TypographyVariant = keyof typeof typography;

export const shadows = {
  none: {},
  sm: {
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOpacity: 0.26,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  lg: {
    shadowColor: '#000',
    shadowOpacity: 0.34,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 12 },
    elevation: 14,
  },
  glow: {
    shadowColor: palette.amber500,
    shadowOpacity: 0.45,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 0 },
    elevation: 8,
  },
} as const;

/** Minimum touch target (Apple HIG 44pt, Material 48dp → we use 48). */
export const touch = { min: 48, comfortable: 56, large: 64 } as const;

export const motion = {
  fast: 140,
  base: 220,
  slow: 380,
  spring: { damping: 18, stiffness: 220, mass: 0.9 },
  springSoft: { damping: 22, stiffness: 140, mass: 1 },
} as const;

export const breakpoints = { tablet: 720, wide: 1100 } as const;

export interface Theme {
  scheme: ColorScheme;
  colors: ThemeColors;
  spacing: typeof spacing;
  radii: typeof radii;
  typography: typeof typography;
  shadows: typeof shadows;
  fonts: typeof fonts;
}

export const makeTheme = (scheme: ColorScheme): Theme => ({
  scheme,
  colors: colors[scheme],
  spacing,
  radii,
  typography,
  shadows,
  fonts,
});
