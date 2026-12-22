export const defaultThemeTokens = {
  primary: '#0867AD',
  secondary: '#0EA5E9',
  darkBlue: '#104A8B',
  background: '#F8FAFC',
  card: '#FFFFFF',
  text: '#0F172A',
  secondaryText: '#64748B',
  success: '#16A34A',
  error: '#DC2626',
  warning: '#D97706',
} as const;

export type ThemeTokens = typeof defaultThemeTokens;
