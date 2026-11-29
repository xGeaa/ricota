import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import type { ThemeColors, TypographyVariant } from '@/theme/tokens';

export interface TextProps extends RNTextProps {
  variant?: TypographyVariant;
  color?: keyof ThemeColors;
  align?: TextStyle['textAlign'];
  uppercase?: boolean;
}

const SCALE_LIMIT: Partial<Record<TypographyVariant, number>> = {
  hero: 1.3,
  title: 1.35,
  stat: 1.3,
  statSmall: 1.4,
  overline: 1.5,
};

export function Text({
  variant = 'body',
  color = 'text',
  align,
  uppercase,
  style,
  maxFontSizeMultiplier,
  ...rest
}: TextProps) {
  const theme = useTheme();
  return (
    <RNText
      maxFontSizeMultiplier={maxFontSizeMultiplier ?? SCALE_LIMIT[variant] ?? 1.8}
      style={[
        theme.typography[variant],
        { color: theme.colors[color] },
        align ? { textAlign: align } : null,
        uppercase ? { textTransform: 'uppercase' } : null,
        style,
      ]}
      {...rest}
    />
  );
}
