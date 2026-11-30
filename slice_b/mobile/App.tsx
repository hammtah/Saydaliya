import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { CoverageScreen } from './src/screens/CoverageScreen';
import { StatusScreen } from './src/screens/StatusScreen';
import { strings } from './src/strings';
import { colors } from './src/theme';

type Tab = 'status' | 'coverage';

/**
 * Minimal shell so Slice B can be demoed alone (rule 2: demo in one minute with fake data).
 * The team's real navigation (Home -> Result -> Coverage) will replace the tab bar below;
 * the screens and components in src/ stay as they are.
 */
function Shell() {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('status');

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar style="dark" />
      <View style={styles.content}>{tab === 'status' ? <StatusScreen /> : <CoverageScreen />}</View>

      <View style={[styles.tabBar, { paddingBottom: insets.bottom }]}>
        <TabButton label={strings.tabStatus} active={tab === 'status'} onPress={() => setTab('status')} />
        <TabButton label={strings.tabCoverage} active={tab === 'coverage'} onPress={() => setTab('coverage')} />
      </View>
    </View>
  );
}

function TabButton({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.tab}>
      <Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text>
      {active && <View style={styles.tabUnderline} />}
    </Pressable>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Shell />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.card },
  content: { flex: 1 },
  tabBar: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.card },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 14 },
  tabText: { fontSize: 15, fontWeight: '600', color: colors.muted },
  tabTextActive: { color: colors.green },
  tabUnderline: { position: 'absolute', top: 0, height: 3, width: 48, backgroundColor: colors.green, borderRadius: 2 },
});
