import {
  Pressable,
  Text,
  ActivityIndicator,
  StyleSheet,
  type PressableProps,
  type ViewStyle,
  type TextStyle,
} from 'react-native';
import { Colors, Spacing, Typography } from '@/theme';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

interface ButtonProps extends Omit<PressableProps, 'style'> {
  label: string;
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  style?: ViewStyle;
}

const variantStyles: Record<Variant, { container: ViewStyle; text: TextStyle }> = {
  primary: {
    container: { backgroundColor: Colors.primary[500] },
    text: { color: '#FFFFFF' },
  },
  secondary: {
    container: {
      backgroundColor: 'transparent',
      borderWidth: 1.5,
      borderColor: Colors.primary[500],
    },
    text: { color: Colors.primary[500] },
  },
  ghost: {
    container: { backgroundColor: 'transparent' },
    text: { color: Colors.primary[400] },
  },
  danger: {
    container: { backgroundColor: Colors.danger[500] },
    text: { color: '#FFFFFF' },
  },
};

const sizeStyles: Record<Size, { container: ViewStyle; text: TextStyle }> = {
  sm: {
    container: { paddingVertical: Spacing[2], paddingHorizontal: Spacing[4], borderRadius: Spacing.radius.md },
    text: { ...Typography.labelSm },
  },
  md: {
    container: { paddingVertical: Spacing[3], paddingHorizontal: Spacing[6], borderRadius: Spacing.radius.md },
    text: { ...Typography.label },
  },
  lg: {
    container: { paddingVertical: Spacing[4], paddingHorizontal: Spacing[8], borderRadius: Spacing.radius.lg },
    text: { ...Typography.label, fontSize: 17 },
  },
};

export function Button({ label, variant = 'primary', size = 'md', loading, style, disabled, ...rest }: ButtonProps) {
  const v = variantStyles[variant];
  const s = sizeStyles[size];
  const isDisabled = disabled || loading;

  return (
    <Pressable
      {...rest}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        v.container,
        s.container,
        pressed && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' || variant === 'danger' ? '#fff' : Colors.primary[500]} />
      ) : (
        <Text style={[styles.text, v.text, s.text]}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  text: {
    fontWeight: '600',
  },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.45 },
});
