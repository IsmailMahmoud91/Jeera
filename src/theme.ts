// Jeera design tokens: the "Balcony at dusk" identity.
// A building at sunset, where every neighbour who joins lights a window.
// Mirrors the "الهوية والديزاين سيستم" board in the mockup.
export const colors = {
  /** Window light. Primary actions and anything "lit". */
  primary: '#FFC24B',
  /** Accent text on the dusk ground (same hue as primary, kept as its own role). */
  primaryDark: '#FFC24B',
  /** Text and icons that sit on top of primary or accent fills. */
  onPrimary: '#1C1940',
  /** Coral: the one secondary action colour. */
  accent: '#FF8A6B',
  /** Dusk sky: the app ground. */
  bg: '#353166',
  /** Building facade: cards, inputs, sheets. */
  surface: '#433F7E',
  /** A step lighter than the facade: soft fills and notices. */
  mint: '#4C4890',
  /** An unlit window. */
  window: '#5F5BA3',
  /** Moonlight: main text. */
  ink: '#F7F5FF',
  /** Light shapes in illustrations. */
  paper: '#F7F5FF',
  muted: '#CFCBEF',
  border: '#5A569C',
  borderStrong: '#6D69B5',
  dashed: '#7F7BC2',
  amberBg: '#5C4F74',
  amberFg: '#FFD27A',
  danger: '#FF9D9D',
  dangerBg: '#6A3F63',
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
