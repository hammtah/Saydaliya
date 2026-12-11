import { StyleSheet, Text, View } from 'react-native';

import type { DrivingRoute } from '../../api/types';
import type { RouteState } from './SearchProvider';
import { formatDistance, formatMinutes } from './routeFormatting';
import { colors, spacing, typography } from '../../theme';

export function DistanceSummary({ airDistanceM, route, status = route ? 'ready' : 'idle' }: {
  airDistanceM: number; route?: DrivingRoute | null; status?: RouteState['status'];
}) {
  const ready = status === 'ready' && !!route;
  const loading = status === 'idle' || status === 'loading';
  return (
    <View style={styles.summary}>
      <View style={styles.road} accessibilityLiveRegion="polite" accessibilityState={{ busy: loading }}>
        <Text style={styles.caption}>Par la route · voiture</Text>
        <View style={styles.metric}>
          <Text testID="road-distance" style={ready ? styles.distance : styles.pending}>
            {ready ? formatDistance(route.distance_m) : loading ? 'Calcul en cours…' : 'Distance indisponible'}
          </Text>
        </View>
        <Text style={styles.duration}>{ready ? `${formatMinutes(route.duration_s)} · hors trafic`
          : loading ? 'Durée en cours de calcul…' : 'Temps indisponible'}</Text>
      </View>
      <Text testID="air-distance" style={styles.caption}>{formatDistance(airDistanceM)} à vol d’oiseau</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { gap: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: spacing.lg },
  road: { minHeight: 104, gap: spacing.xs },
  metric: { minHeight: typography.distance.lineHeight, justifyContent: 'center' },
  distance: { ...typography.distance, color: colors.primary, flexShrink: 1 },
  pending: { ...typography.body, color: colors.secondaryText, flexShrink: 1 },
  duration: { ...typography.body, color: colors.text, flexShrink: 1 },
  caption: { ...typography.small, color: colors.secondaryText, flexShrink: 1 },
});
