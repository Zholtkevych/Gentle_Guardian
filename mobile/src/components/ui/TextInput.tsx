import {
  TextInput as RNTextInput,
  View,
  Text,
  Pressable,
  StyleSheet,
  type TextInputProps,
} from 'react-native';
import { useState } from 'react';
import { Colors, Spacing, Typography } from '@/theme';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  hint?: string;
  secureToggle?: boolean;
}

export function TextInput({ label, error, hint, secureToggle, style, ...rest }: InputProps) {
  const [hidden, setHidden] = useState(!!rest.secureTextEntry);

  return (
    <View style={styles.wrapper}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={[styles.inputRow, error ? styles.inputError : styles.inputNormal]}>
        <RNTextInput
          {...rest}
          secureTextEntry={secureToggle ? hidden : rest.secureTextEntry}
          placeholderTextColor={Colors.text.tertiary}
          style={[styles.input, style]}
        />
        {secureToggle ? (
          <Pressable onPress={() => setHidden((h) => !h)} style={styles.eyeBtn} hitSlop={8}>
            <Text style={styles.eyeText}>{hidden ? 'Show' : 'Hide'}</Text>
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      {!error && hint ? <Text style={styles.hintText}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 6 },
  label: { ...Typography.labelSm, color: Colors.text.secondary },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Spacing.radius.md,
    borderWidth: 1.5,
    backgroundColor: Colors.background.secondary,
    paddingHorizontal: Spacing[4],
  },
  inputNormal: { borderColor: Colors.neutral[700] },
  inputError: { borderColor: Colors.danger[500] },
  input: {
    flex: 1,
    paddingVertical: Spacing[3],
    ...Typography.body,
    color: Colors.text.primary,
  },
  eyeBtn: { paddingLeft: Spacing[2] },
  eyeText: { ...Typography.labelSm, color: Colors.primary[400] },
  errorText: { ...Typography.caption, color: Colors.danger[400] },
  hintText: { ...Typography.caption, color: Colors.text.tertiary },
});
