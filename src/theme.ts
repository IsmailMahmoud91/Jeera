// Jeera design tokens: the "Balcony" identity in a mid-tone early-evening palette.
// Every neighbour who joins lights a window; amber is kept for those windows.
// Mirrors the "الهوية والديزاين سيستم" board in the mockup.
export const colors = {
  /** Evening indigo. Primary actions, selected chips, links. */
  primary: '#3F3A8C',
  primaryDark: '#3F3A8C',
  /** Text and icons on top of primary. */
  onPrimary: '#FFFFFF',
  /** Window light. Only for lit windows and small highlights, never large fills. */
  light: '#FFB52E',
  /** Coral: the one secondary action colour. */
  accent: '#FF8A6B',
  /** The app ground: a quiet off-white with a hint of lavender, so white cards stand out. */
  bg: '#F3F1FA',
  /** Cards, inputs, sheets. */
  surface: '#FFFFFF',
  /** A step deeper than the ground: soft fills and notices. */
  mint: '#E9E6F7',
  /** An unlit window. */
  window: '#C9C4E8',
  /** An unlit window on the indigo logo tile. */
  windowOnPrimary: '#6F6AC0',
  ink: '#1C1940',
  /** Light shapes in illustrations. */
  paper: '#FFFFFF',
  muted: '#5B5784',
  border: '#DCD8F0',
  borderStrong: '#B4AEDF',
  dashed: '#A49DD6',
  amberBg: '#FFE7B3',
  amberFg: '#6B4500',
  danger: '#B3261E',
  dangerBg: '#F9D7D7',
} as const;

export const fonts = {
  regular: 'Tajawal_400Regular',
  medium: 'Tajawal_500Medium',
  semi: 'Tajawal_700Bold',
  bold: 'Tajawal_700Bold',
  /** Headlines only. */
  display: 'BalooBhaijaan2_800ExtraBold',
} as const;

export const radius = { sm: 16, md: 18, lg: 22, xl: 26, pill: 26 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 } as const;

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
/** 46 -> "٤٦" */
export const toArabicDigits = (n: number | string) =>
  String(n).replace(/\d/g, (d) => AR_DIGITS[Number(d)]);
