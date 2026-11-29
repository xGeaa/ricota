import Svg, { Circle, Defs, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';

import { useTheme } from '@/theme/ThemeProvider';
import { palette } from '@/theme/tokens';

import { facetPath, hexPath, triPath } from './logoGeometry';

interface LogoProps {
  size?: number;
  /** Show the "20" engraved on the top face. */
  numeral?: boolean;
}

export function Logo({ size = 96, numeral = true }: LogoProps) {
  const { colors } = useTheme();
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      accessibilityRole="image"
      accessibilityLabel="Ricota">
      <Defs>
        <LinearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={palette.amber300} />
          <Stop offset="0.55" stopColor={palette.amber500} />
          <Stop offset="1" stopColor={palette.amber700} />
        </LinearGradient>
      </Defs>
      <Circle cx={50} cy={50} r={46} fill="none" stroke="url(#gold)" strokeWidth={2.5} />
      <Circle
        cx={50}
        cy={50}
        r={41.5}
        fill="none"
        stroke={palette.amber600}
        strokeOpacity={0.45}
        strokeWidth={1}
        strokeDasharray="2 3"
      />
      <Path
        d={hexPath}
        fill={colors.surfaceRaised}
        stroke="url(#gold)"
        strokeWidth={3}
        strokeLinejoin="round"
      />
      <Path d={facetPath} stroke="url(#gold)" strokeWidth={1.6} strokeLinecap="round" />
      <Path
        d={triPath}
        fill="url(#gold)"
        fillOpacity={0.18}
        stroke="url(#gold)"
        strokeWidth={2.2}
        strokeLinejoin="round"
      />
      {numeral ? (
        <SvgText x={50} y={54.5} fontSize={11} fontWeight="700" fill={palette.amber400} textAnchor="middle">
          20
        </SvgText>
      ) : null}
    </Svg>
  );
}
