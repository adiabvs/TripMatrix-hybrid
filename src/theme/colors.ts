/**
 * Theme Colors - Light and Dark Mode
 */

export const lightColors = {
  // Primary gradient (blue-teal)
  primary: '#1976d2',
  primaryLight: '#42a5f5',
  primaryDark: '#1565c0',
  secondary: '#00acc1', // Teal
  secondaryLight: '#4dd0e1',
  
  // Backgrounds
  background: '#f5f7fa',
  surface: '#ffffff',
  card: '#ffffff',
  
  // Text
  text: '#212121',
  textSecondary: '#757575',
  textTertiary: '#9e9e9e',
  
  // Borders & Dividers
  border: '#e0e0e0',
  divider: '#e0e0e0',
  
  // Status
  success: '#4caf50',
  error: '#f44336',
  warning: '#ff9800',
  info: '#2196f3',
  
  // Map/Gradient
  mapBackground: 'rgba(25, 118, 210, 0.05)',
  gradientStart: '#e3f2fd',
  gradientEnd: '#b2ebf2',
};

export const darkColors = {
  // Primary (Polarsteps dark mode - deep but not too dark)
  primary: '#5B9BD5',
  primaryLight: '#7BB3E0',
  primaryDark: '#4A7BA7',
  secondary: '#5EC8CC', // Soft teal
  secondaryLight: '#7ED4D8',
  
  // Backgrounds (Polarsteps dark aesthetic)
  background: '#0F172A',
  surface: '#1E293B',
  card: '#1E293B',
  
  // Text
  text: '#F1F5F9',
  textSecondary: '#CBD5E1',
  textTertiary: '#94A3B8',
  
  // Borders & Dividers
  border: '#334155',
  divider: '#334155',
  
  // Status
  success: '#34D399',
  error: '#F87171',
  warning: '#FBBF24',
  info: '#60A5FA',
  
  // Map/Gradient (Polarsteps dark gradient)
  mapBackground: 'rgba(91, 155, 213, 0.08)',
  gradientStart: '#0F172A',
  gradientEnd: '#1E293B',
};

export type ColorScheme = typeof lightColors;

