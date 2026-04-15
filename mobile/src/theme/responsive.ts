import { Dimensions, Platform } from 'react-native';

const { width, height } = Dimensions.get('window');

// iPad breakpoints
export const isTablet = Platform.OS === 'ios'
  ? (width >= 768 || height >= 768)
  : width >= 600;

export const isLargeTablet = width >= 1024 || height >= 1024;

// Responsive value helper: phone value | tablet value
export function rv<T>(phone: T, tablet: T): T {
  return isTablet ? tablet : phone;
}

// Responsive font scale
export const fontScale = isTablet ? 1.15 : 1;

// Max content width for tablet (centered layout)
export const maxContentWidth = isTablet ? 600 : width;

// Horizontal padding — wider on tablet
export const screenPadding = rv(16, 32);

// Card grid columns
export const cardColumns = isLargeTablet ? 3 : isTablet ? 2 : 1;

// Dynamic dimensions
export const screen = {
  width,
  height,
  isTablet,
  isLargeTablet,
};
