import { StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing, typography } from '../theme';

export function DutyBadge({ active }: { active: boolean }) {
  if (!active) return null;
  return <View style={styles.badge} accessible accessibilityLabel="Garde active de 24 heures">
    <Text style={styles.text}>Garde 24 h</Text>
  </View>;
}
const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', maxWidth: '100%', backgroundColor: colors.primarySoft,
    borderRadius: radii.control, paddingVertical: spacing.xs, paddingHorizontal: spacing.sm },
  text: { ...typography.caption, color: colors.primary, fontWeight: '600', flexShrink: 1 },
});
