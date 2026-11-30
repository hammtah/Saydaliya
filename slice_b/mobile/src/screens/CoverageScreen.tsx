import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, Polygon } from 'react-native-maps';
import { getCoverage } from '../api';
import { ErrorBanner } from '../components/ErrorBanner';
import { COVERAGE_RADIUS_KM, REFRESH_MS } from '../config';
import { usePolling } from '../hooks/usePolling';
import { strings } from '../strings';
import { colors } from '../theme';
import { geometryToPolygons } from '../utils/geojson';

// Centre of Casablanca, until the first answer tells us where the zones really are.
const CASABLANCA = { latitude: 33.57, longitude: -7.6, latitudeDelta: 0.3, longitudeDelta: 0.3 };

const loadCoverage = () => getCoverage(COVERAGE_RADIUS_KM);

/**
 * Feature 7: the coverage map.
 * Green = within 3 km of an open pharmacy. Amber = not. The sentence at the bottom is the
 * "38% of the area has no on-duty pharmacy within 3 km tonight" of the brief.
 *
 * It refreshes by itself: report a pharmacy "closed" and the green zone shrinks.
 */
export function CoverageScreen() {
  const { data: coverage, error } = usePolling(loadCoverage, REFRESH_MS);
  const mapRef = useRef<MapView>(null);
  const fitted = useRef(false);

  const covered = useMemo(() => geometryToPolygons(coverage?.covered ?? null), [coverage]);
  const uncovered = useMemo(() => geometryToPolygons(coverage?.uncovered ?? null), [coverage]);

  // Zoom on the zones once, the first time we have them (not at every refresh: the user may
  // have moved the map).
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
      {error && <ErrorBanner message={error} />}

      <MapView ref={mapRef} style={styles.map} initialRegion={CASABLANCA}>
        {uncovered.map((shape, i) => (
          <Polygon
            key={`uncovered-${i}`}
            coordinates={shape.coordinates}
            holes={shape.holes}
            fillColor="rgba(240, 160, 32, 0.35)"
            strokeColor={colors.amber}
            strokeWidth={1}
          />
        ))}
        {covered.map((shape, i) => (
          <Polygon
            key={`covered-${i}`}
            coordinates={shape.coordinates}
            holes={shape.holes}
            fillColor="rgba(46, 158, 91, 0.30)"
            strokeColor={colors.green}
            strokeWidth={1}
          />
        ))}
        {coverage?.open_pharmacies.map((p) => (
          <Marker
            key={p.id}
            coordinate={{ latitude: p.lat, longitude: p.lon }}
            title={p.name}
            pinColor={colors.green}
          />
        ))}
      </MapView>

      <View style={styles.card}>
        <Text style={styles.title}>{strings.coverageTitle}</Text>
        {coverage ? (
          <>
            <Text style={styles.sentence}>
              {strings.uncoveredSentence(coverage.uncovered_pct, COVERAGE_RADIUS_KM)}
            </Text>
            <Text style={styles.count}>{strings.openCount(coverage.open_count)}</Text>
          </>
        ) : (
          <Text style={styles.count}>...</Text>
        )}
        <View style={styles.legendRow}>
          <View style={[styles.swatch, { backgroundColor: colors.green }]} />
          <Text style={styles.legend}>{strings.legendCovered(COVERAGE_RADIUS_KM)}</Text>
        </View>
        <View style={styles.legendRow}>
          <View style={[styles.swatch, { backgroundColor: colors.amber }]} />
          <Text style={styles.legend}>{strings.legendUncovered(COVERAGE_RADIUS_KM)}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  map: { flex: 1 },
  card: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 12,
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  title: { fontSize: 13, fontWeight: '700', color: colors.muted, textTransform: 'uppercase' },
  sentence: { fontSize: 17, fontWeight: '800', color: colors.text },
  count: { fontSize: 14, color: colors.muted, marginBottom: 6 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  legend: { fontSize: 13, color: colors.text },
});
