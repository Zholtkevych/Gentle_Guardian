export { colors } from './colors';
export { spacing, radius } from './spacing';
export { typography } from './typography';
export { rv, isTablet, isLargeTablet, maxContentWidth, screenPadding, cardColumns, screen, fontScale } from './responsive';

// Capitalised re-exports — used throughout the app as Colors, Spacing, etc.
import { colors } from './colors';
import { spacing, radius } from './spacing';
import { typography } from './typography';
import * as responsiveModule from './responsive';

export const Colors = colors;
export const Spacing = { ...spacing, radius };
export const Typography = typography;
export const responsive = {
  isTablet: responsiveModule.isTablet,
  isLargeTablet: responsiveModule.isLargeTablet,
  maxContentWidth: responsiveModule.maxContentWidth,
  screenPadding: responsiveModule.screenPadding,
  cardColumns: responsiveModule.cardColumns,
  rv: responsiveModule.rv,
};
