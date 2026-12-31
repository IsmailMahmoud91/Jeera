import Svg, { Rect } from 'react-native-svg';

import { colors } from '@/theme';

/** Fixed order in which windows light up, so a facade never looks like a progress bar. */
const LIGHT_ORDER = [3, 4, 0, 8, 1, 5, 7, 2, 6];

/** How many of the nine windows are lit for a member count. 0 members = a dark building. */
export function litWindows(members: number): number {
  if (members <= 0) return 0;
  return Math.min(9, Math.max(1, Math.round(members / 6)));
}

/**
 * A building facade of nine windows. Lit windows stand for neighbours in the group:
 * the brand's one recurring image, used for the logo and on every building card.
 */
export function Facade({
  lit,
  size = 60,
  ground = colors.bg,
  unlit = colors.window,
  label,
}: {
  lit: number;
  size?: number;
  ground?: string;
  unlit?: string;
  /** Read by screen readers. Omit when the text beside it says the same thing. */
  label?: string;
}) {
  const on = new Set(LIGHT_ORDER.slice(0, lit));
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 60 60"
      accessibilityLabel={label}
      accessibilityElementsHidden={!label}
      importantForAccessibility={label ? 'yes' : 'no'}
    >
      <Rect width={60} height={60} rx={13} fill={ground} />
      {LIGHT_ORDER.map((_, i) => (
        <Rect
          key={i}
          x={6 + (i % 3) * 17}
          y={6 + Math.floor(i / 3) * 17}
          width={14}
          height={14}
          rx={3}
          fill={on.has(i) ? colors.light : unlit}
        />
      ))}
    </Svg>
  );
}

/** Jeera mark: two neighbouring windows lit in an indigo building. */
export function Logo({ size = 64 }: { size?: number }) {
  return (
    <Facade
      lit={2}
      size={size}
      ground={colors.primary}
      unlit={colors.windowOnPrimary}
      label="شعار جيرة"
    />
  );
}
