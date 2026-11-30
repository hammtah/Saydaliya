import { useRef, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { getOpenNow, getRecentReports } from '../api';
import { ConfirmationPanel } from '../components/ConfirmationPanel';
import { ErrorBanner } from '../components/ErrorBanner';
import { FreshnessLabel } from '../components/FreshnessLabel';
import { REFRESH_MS } from '../config';
import { usePolling } from '../hooks/usePolling';
import { strings } from '../strings';
import { colors } from '../theme';
import type { ConfirmationStatus, OpenPharmacy } from '../types';

// One request for both lists: the screen always shows a consistent picture.
const loadStatus = () => Promise.all([getOpenNow(), getRecentReports(8)]);

/**
 * Slice B demo screen: the pharmacies open now, each with its freshness label and the
 * "It's open / It's closed" buttons, then the latest reports.
 *
 * Send "closed" for a pharmacy: after a second it leaves the list (v_open_now no longer
 * contains it) and the report appears in "Latest reports".
 */
export function StatusScreen() {
  const { data, error, refresh } = usePolling(loadStatus, REFRESH_MS);
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [pharmacies, reports] = data ?? [[], []];

  function handleSent(pharmacy: OpenPharmacy, status: ConfirmationStatus) {
    setNotice(strings.thanks(pharmacy.name, status));
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(null), 4000);
    // The report goes API -> Kafka -> consumer -> database. Give it a moment, then look again.
    setTimeout(refresh, 800);
  }

  async function onPullToRefresh() {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.title}>{strings.statusTitle}</Text>
        <Text style={styles.subtitle}>{strings.openCount(pharmacies.length)}</Text>
      </View>

      {error && <ErrorBanner message={error} />}
      {notice && <Text style={styles.notice}>{notice}</Text>}

      <FlatList
        data={pharmacies}
        keyExtractor={(p) => String(p.id)}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onPullToRefresh} />}
        ListEmptyComponent={data ? <Text style={styles.empty}>{strings.nothingOpen}</Text> : undefined}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.name}>{item.name}</Text>
            <Text style={styles.address}>{item.address}</Text>
            <View style={styles.label}>
              <FreshnessLabel status={item.last_status} minutesAgo={item.minutes_ago} />
            </View>
            <ConfirmationPanel
              pharmacyId={item.id}
              onSent={(status) => handleSent(item, status)}
            />
          </View>
        )}
        ListFooterComponent={
          <View style={styles.reports}>
            <Text style={styles.sectionTitle}>{strings.latestReports}</Text>
            {data && reports.length === 0 && <Text style={styles.empty}>{strings.noReports}</Text>}
            {reports.map((r, i) => (
              <View key={`${r.id}-${i}`} style={styles.reportRow}>
                <View
                  style={[
                    styles.dot,
                    { backgroundColor: r.status === 'open' ? colors.green : colors.red },
                  ]}
                />
                <Text style={styles.reportText}>
                  <Text style={styles.reportName}>{r.name}</Text>{' '}
                  {strings.reported(r.status, r.minutes_ago)}
                </Text>
              </View>
            ))}
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
  title: { fontSize: 22, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 14, color: colors.muted, marginTop: 2 },
  notice: {
    backgroundColor: colors.greenSoft,
    color: colors.green,
    padding: 10,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  list: { padding: 16, gap: 12 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  name: { fontSize: 17, fontWeight: '700', color: colors.text },
  address: { fontSize: 14, color: colors.muted, marginTop: 2 },
  label: { marginTop: 8, marginBottom: 12 },
  empty: { color: colors.muted, textAlign: 'center', paddingVertical: 12 },
  reports: { marginTop: 8, gap: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  reportRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  reportText: { flex: 1, fontSize: 14, color: colors.muted },
  reportName: { color: colors.text, fontWeight: '600' },
});
