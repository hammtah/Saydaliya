import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, Polygon } from 'react-native-maps';

import { getCoverage } from '../../api/client';
import { colors, radii, spacing, typography } from '../../theme';
import { usePolling } from '../../hooks/usePolling';
import { ErrorBanner } from '../confirmations/ErrorBanner';
import { geometryToPolygons } from './geojson';

const REFRESH_MS = 5000;
const COVERAGE_RADIUS_KM = 3;
const CASABLANCA = { latitude: 33.57, longitude: -7.6, latitudeDelta: 0.3, longitudeDelta: 0.3 };
const coveredColor = '#207a45';
const uncoveredColor = '#bd7900';
const loadCoverage = () => getCoverage(COVERAGE_RADIUS_KM);

export function CoverageScreen() {
  const { data: coverage, error } = usePolling(loadCoverage, REFRESH_MS);
  const mapRef = useRef<MapView>(null);
  const fitted = useRef(false);

  const covered = useMemo(() => geometryToPolygons(coverage?.covered ?? null), [coverage]);
  const uncovered = useMemo(() => geometryToPolygons(coverage?.uncovered ?? null), [coverage]);

  useEffect(() => {
    if (fitted.current || (covered.length === 0 && uncovered.length === 0)) return;
    const points = [...covered, ...uncovered].flatMap((shape) => shape.coordinates);
    mapRef.current?.fitToCoordinates(points, {
      edgePadding: { top: 40, right: 40, bottom: 200, left: 40 },
      animated: false,
    });
    fitted.current = true;
  }, [covered, uncovered]);

  return (
    <View style={styles.screen}>
      {error ? <ErrorBanner message={error} /> : null}
      <MapView ref={mapRef} style={styles.map} initialRegion={CASABLANCA}>
        {uncovered.map((shape, index) => (
          <Polygon key={`uncovered-${index}`} coordinates={shape.coordinates} holes={shape.holes}
            fillColor="rgba(189, 121, 0, 0.22)" strokeColor={uncoveredColor} strokeWidth={1} />
        ))}
        {covered.map((shape, index) => (
          <Polygon key={`covered-${index}`} coordinates={shape.coordinates} holes={shape.holes}
            fillColor="rgba(32, 122, 69, 0.22)" strokeColor={coveredColor} strokeWidth={1} />
        ))}
        {coverage?.open_pharmacies.map((pharmacy) => (
          <Marker key={pharmacy.id} coordinate={{ latitude: pharmacy.lat, longitude: pharmacy.lon }}
            title={pharmacy.name} pinColor={coveredColor} />
        ))}
      </MapView>

      <View style={styles.card}>
        <Text style={styles.eyebrow}>COUVERTURE DE GARDE</Text>
        {coverage ? (
          <>
            <Text style={styles.sentence}>
              {coverage.uncovered_pct}% de la zone est à plus de {COVERAGE_RADIUS_KM} km d’une pharmacie ouverte.
            </Text>
            <Text style={styles.count}>
              {coverage.open_count} pharmacie{coverage.open_count === 1 ? '' : 's'} ouverte{coverage.open_count === 1 ? '' : 's'}
            </Text>
          </>
        ) : <Text style={styles.count}>Chargement de la couverture…</Text>}
        <View style={styles.legendRow}>
          <View style={[styles.swatch, { backgroundColor: coveredColor }]} />
          <Text style={styles.legend}>À moins de {COVERAGE_RADIUS_KM} km d’une pharmacie ouverte</Text>
        </View>
        <View style={styles.legendRow}>
          <View style={[styles.swatch, { backgroundColor: uncoveredColor }]} />
          <Text style={styles.legend}>Aucune pharmacie ouverte à moins de {COVERAGE_RADIUS_KM} km</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  map: { flex: 1 },
  card: { position: 'absolute', left: spacing.md, right: spacing.md, bottom: spacing.md,
    backgroundColor: colors.surface, borderRadius: radii.card, padding: spacing.lg,
    borderWidth: 1, borderColor: colors.border, gap: spacing.xs },
  eyebrow: { ...typography.eyebrow, color: colors.secondaryText },
  sentence: { ...typography.action, color: colors.text },
  count: { ...typography.caption, color: colors.secondaryText, marginBottom: spacing.xs },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  legend: { ...typography.small, color: colors.text, flex: 1 },
});
