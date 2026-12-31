import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { colors } from '@/theme';

/** Jeera mark: a house shaped like a chat bubble with two neighbours inside. */
export function Logo({ size = 64, inverted = false }: { size?: number; inverted?: boolean }) {
  const tile = inverted ? colors.surface : colors.primary;
  const house = inverted ? colors.primary : colors.surface;
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" accessibilityLabel="شعار جيرة">
      <Rect width={48} height={48} rx={13} fill={tile} />
      <Path
        d="M24 9 L39 20.5 V32 a4 4 0 0 1 -4 4 H21 l-7 5 v-5 h-1 a4 4 0 0 1 -4 -4 V20.5 Z"
        fill={house}
      />
      <Circle cx={19} cy={26} r={2.6} fill={tile} />
      <Circle cx={29} cy={26} r={2.6} fill={tile} />
    </Svg>
  );
}
