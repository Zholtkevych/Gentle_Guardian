import { View, StyleSheet } from 'react-native';
import { Colors, Spacing } from '@/theme';

interface StepDotsProps {
  total: number;
  current: number; // 0-indexed
}

export function StepDots({ total, current }: StepDotsProps) {
  return (
    <View style={styles.row}>
      {Array.from({ length: total }).map((_, i) => (
        <View
          key={i}
          style={[
            styles.dot,
            i === current ? styles.active : styles.inactive,
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing[2], alignItems: 'center' },
  dot: { height: 8, borderRadius: 4 },
  active: { width: 24, backgroundColor: Colors.primary[400] },
  inactive: { width: 8, backgroundColor: Colors.neutral[700] },
});
