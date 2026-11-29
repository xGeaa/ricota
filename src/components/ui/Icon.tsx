import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';

import { useTheme } from '@/theme/ThemeProvider';
import type { ThemeColors } from '@/theme/tokens';

/** The app uses a single icon family: Material Community Icons. */
export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

interface IconProps {
  name: IconName;
  size?: number;
  color?: keyof ThemeColors;
  rawColor?: string;
}

export function Icon({ name, size = 22, color = 'text', rawColor }: IconProps) {
  const theme = useTheme();
  return (
    <MaterialCommunityIcons
      name={name}
      size={size}
      color={rawColor ?? theme.colors[color]}
      accessible={false}
      importantForAccessibility="no"
    />
  );
}
