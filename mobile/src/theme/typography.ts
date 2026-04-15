import { Platform } from 'react-native';

const fontFamily = Platform.select({
  ios: {
    regular: 'System',
    medium:  'System',
    semibold: 'System',
    bold:    'System',
  },
  android: {
    regular:  'sans-serif',
    medium:   'sans-serif-medium',
    semibold: 'sans-serif-medium',
    bold:     'sans-serif',
  },
  default: {
    regular:  'System',
    medium:   'System',
    semibold: 'System',
    bold:     'System',
  },
});

export const typography = {
  // Display — large hero text
  display: {
    fontSize: 40,
    lineHeight: 48,
    fontFamily: fontFamily?.bold,
    fontWeight: '700' as const,
    letterSpacing: -0.5,
  },

  // Heading levels
  h1: {
    fontSize: 32,
    lineHeight: 40,
    fontFamily: fontFamily?.bold,
    fontWeight: '700' as const,
    letterSpacing: -0.3,
  },
  h2: {
    fontSize: 24,
    lineHeight: 32,
    fontFamily: fontFamily?.semibold,
    fontWeight: '600' as const,
    letterSpacing: -0.2,
  },
  h3: {
    fontSize: 20,
    lineHeight: 28,
    fontFamily: fontFamily?.semibold,
    fontWeight: '600' as const,
  },
  h4: {
    fontSize: 17,
    lineHeight: 24,
    fontFamily: fontFamily?.semibold,
    fontWeight: '600' as const,
  },

  // Body
  bodyLg: {
    fontSize: 17,
    lineHeight: 26,
    fontFamily: fontFamily?.regular,
    fontWeight: '400' as const,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    fontFamily: fontFamily?.regular,
    fontWeight: '400' as const,
  },
  bodySm: {
    fontSize: 13,
    lineHeight: 20,
    fontFamily: fontFamily?.regular,
    fontWeight: '400' as const,
  },

  // Labels
  label: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: fontFamily?.medium,
    fontWeight: '500' as const,
    letterSpacing: 0.1,
  },
  labelSm: {
    fontSize: 11,
    lineHeight: 16,
    fontFamily: fontFamily?.medium,
    fontWeight: '500' as const,
    letterSpacing: 0.2,
    textTransform: 'uppercase' as const,
  },

  // Caption
  caption: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: fontFamily?.regular,
    fontWeight: '400' as const,
  },

  // Child-facing (large, friendly, rounded feel)
  childDisplay: {
    fontSize: 48,
    lineHeight: 56,
    fontFamily: fontFamily?.bold,
    fontWeight: '800' as const,
    letterSpacing: -1,
  },
  childHeading: {
    fontSize: 28,
    lineHeight: 36,
    fontFamily: fontFamily?.bold,
    fontWeight: '700' as const,
  },
  childBody: {
    fontSize: 20,
    lineHeight: 30,
    fontFamily: fontFamily?.medium,
    fontWeight: '500' as const,
  },
} as const;
