// Jeera design tokens. Mirrors the "الهوية والديزاين سيستم" board in the mockup.
export const colors = {
  primary: '#0B6E4F',
  primaryDark: '#0B5A41',
  mint: '#DDEFE6',
  ink: '#12261F',
  muted: '#55635C',
  bg: '#F4F6F3',
  surface: '#FFFFFF',
  border: '#DDE4DF',
  borderStrong: '#C9D3CD',
  amberBg: '#FDF0D5',
  amberFg: '#7A4A00',
  danger: '#8A1C1C',
  dangerBg: '#F6DEDE',
} as const;

export const fonts = {
  regular: 'IBMPlexSansArabic_400Regular',
  medium: 'IBMPlexSansArabic_500Medium',
  semi: 'IBMPlexSansArabic_600SemiBold',
  bold: 'IBMPlexSansArabic_700Bold',
} as const;

export const radius = { sm: 12, md: 14, lg: 16, xl: 18, pill: 22 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 } as const;

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
/** 46 -> "٤٦" */
export const toArabicDigits = (n: number | string) =>
  String(n).replace(/\d/g, (d) => AR_DIGITS[Number(d)]);
