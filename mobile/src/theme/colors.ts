export const colors = {
  // Primary — calm sky blue (friendly, trustworthy)
  primary: {
    50:  '#EFF6FF',
    100: '#DBEAFE',
    200: '#BFDBFE',
    300: '#93C5FD',
    400: '#60A5FA',
    500: '#3B82F6',
    600: '#2563EB',
    700: '#1D4ED8',
    800: '#1E40AF',
    900: '#1E3A8A',
  },

  // Success — fresh green (safe distance)
  success: {
    50:  '#F0FDF4',
    100: '#DCFCE7',
    300: '#86EFAC',
    400: '#4ADE80',
    500: '#22C55E',
    600: '#16A34A',
    700: '#15803D',
    900: '#14532D',
  },

  // Warning — warm amber (attention)
  warning: {
    50:  '#FFFBEB',
    100: '#FEF3C7',
    300: '#FCD34D',
    400: '#FBBF24',
    500: '#F59E0B',
    600: '#D97706',
    900: '#78350F',
  },

  // Danger — soft red (pause state — not scary for children)
  danger: {
    50:  '#FFF5F5',
    100: '#FED7D7',
    300: '#FC8181',
    400: '#F87171',
    500: '#EF4444',
    600: '#DC2626',
    900: '#7F1D1D',
  },

  // Purple — premium accent
  premium: {
    50:  '#FAF5FF',
    100: '#F3E8FF',
    300: '#D8B4FE',
    400: '#C084FC',
    500: '#A855F7',
    600: '#9333EA',
    700: '#7C3AED',
    900: '#4C1D95',
  },

  // Neutrals
  neutral: {
    0:   '#FFFFFF',
    50:  '#F8FAFC',
    100: '#F1F5F9',
    200: '#E2E8F0',
    300: '#CBD5E1',
    400: '#94A3B8',
    500: '#64748B',
    600: '#475569',
    700: '#334155',
    800: '#1E293B',
    900: '#0F172A',
  },

  // Background
  background: {
    primary:   '#F0F7FF',
    secondary: '#FFFFFF',
    card:      '#FFFFFF',
    overlay:   'rgba(0, 0, 0, 0.5)',
  },

  // Semantic
  text: {
    primary:   '#1E293B',
    secondary: '#64748B',
    tertiary:  '#94A3B8',
    inverse:   '#FFFFFF',
    link:      '#2563EB',
  },

  // Child-facing pause overlays
  pauseDistance: '#3B82F6', // blue — calm, not alarming
  pauseEating:   '#F59E0B', // amber — snack break feel
} as const;
