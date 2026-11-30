import { StyleSheet, Text, View } from 'react-native';
import { strings } from '../strings';
import { colors } from '../theme';
import type { ConfirmationStatus } from '../types';

type Props = {
  status: ConfirmationStatus | null;
  minutesAgo: number | null;
};

// Under this many minutes a report is "fresh" (green). Older ones are still shown, in amber.
const FRESH_MINUTES = 30;

/** Feature 6: "Confirmed open 12 min ago" or "Not confirmed recently, call first". */
export function FreshnessLabel({ status, minutesAgo }: Props) {
  const confirmed = status !== null && minutesAgo !== null;
  const fresh = confirmed && minutesAgo < FRESH_MINUTES;

  const color = !confirmed ? colors.muted : fresh ? colors.green : colors.amber;
  const text = confirmed ? strings.confirmed(status, minutesAgo) : strings.notConfirmed;

  return (
    <View style={styles.row}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={[styles.text, { color }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { fontSize: 13, fontWeight: '600' },
});
