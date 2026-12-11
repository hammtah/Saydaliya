import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NearestPharmacy } from '../../api/types';
import { DutyBadge } from '../../components/DutyBadge';
import { formatDistance } from './routeFormatting';
import { colors, radii, spacing, typography } from '../../theme';

export function NearestList({ pharmacies, selectedId, onSelect, busy, lockedUntil }: {
  pharmacies: readonly NearestPharmacy[]; selectedId: number | null;
  onSelect(id: number): boolean; busy: boolean; lockedUntil: number;
}) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    setNow(Date.now());
    if (lockedUntil <= Date.now()) return;
    const handle = setTimeout(() => setNow(Date.now()), lockedUntil - Date.now() + 1);
    return () => clearTimeout(handle); // UI only: never sends a request.
  }, [lockedUntil]);
  const locked = busy || lockedUntil > now;
  return <View style={styles.list}>
    <Text accessibilityRole="header" style={styles.title}>Les 3 plus proches</Text>
    <Text style={styles.caption}>Classement à vol d’oiseau</Text>
    {pharmacies.map((pharmacy, index) => {
      const selected = pharmacy.id === selectedId;
      return <Pressable key={pharmacy.id} accessibilityRole="button"
        accessibilityLabel={`${index + 1}. ${pharmacy.name}, ${formatDistance(pharmacy.distance_m)} à vol d’oiseau${pharmacy.has_active_24h_duty ? ', garde active de 24 heures' : ''}${selected ? ', sélectionnée' : ''}`}
        accessibilityState={{ selected, disabled: selected || locked }} disabled={selected || locked}
        onPress={() => { onSelect(pharmacy.id); }}
        style={({ pressed }) => [styles.row, selected && styles.selected, pressed && styles.pressed]}>
        <Text style={styles.number}>{index + 1}</Text>
        <View style={styles.details}>
          <Text style={styles.name}>{pharmacy.name}</Text>
          <Text style={styles.caption}>{formatDistance(pharmacy.distance_m)} à vol d’oiseau</Text>
          <DutyBadge active={pharmacy.has_active_24h_duty} />
          <Text style={styles.caption}>{selected ? 'Sélectionnée' : 'Trajet non calculé'}</Text>
        </View>
      </Pressable>;
    })}
    {locked ? <Text accessibilityLiveRegion="polite" style={styles.caption}>
      {busy ? 'Calcul ou actualisation en cours…' : 'Patientez un instant avant de choisir un autre trajet.'}
    </Text> : null}
  </View>;
}
const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  title: { ...typography.section, color: colors.text },
  row: { minHeight: 64, minWidth: 48, flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md,
    padding: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: radii.control, backgroundColor: colors.surface },
  selected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  pressed: { backgroundColor: colors.primarySoft },
  number: { ...typography.section, color: colors.primary, minWidth: 24 },
  details: { flex: 1, minWidth: 0, gap: spacing.xs },
  name: { ...typography.action, color: colors.text, flexShrink: 1 },
  caption: { ...typography.caption, color: colors.secondaryText, flexShrink: 1 },
});
