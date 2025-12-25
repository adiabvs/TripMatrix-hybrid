/**
 * Theme System
 */
import { lightColors, darkColors, type ColorScheme } from './colors';
import { useColorScheme } from 'react-native';

export const useTheme = () => {
  const systemColorScheme = useColorScheme();
  const isDark = systemColorScheme === 'dark';
  
  const colors: ColorScheme = isDark ? darkColors : lightColors;
  
  return {
    colors,
    isDark,
  };
};

export { lightColors, darkColors };
export type { ColorScheme };

