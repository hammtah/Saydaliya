import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';

import type { NearestPharmacy } from '../../api/types';
import { createExternalActions } from './externalActions';

export function PharmacyCard({ pharmacy }: { pharmacy: NearestPharmacy }) {
  // A new result gets a new action state, including when the pharmacy ID is unchanged.
  const actions = useMemo(() => createExternalActions(pharmacy), [pharmacy]);
  const state = useSyncExternalStore(actions.subscribe, actions.getSnapshot, actions.getSnapshot);
  const phone = pharmacy.phone?.trim() || null;
  const busy = state.pending !== null;
  useEffect(() => {
    let previous = AppState.currentState;
    const subscription = AppState.addEventListener('change', next => {
      if (next === 'active' && (previous === 'background' || previous === 'inactive')) {
        actions.releasePending();
      }
      previous = next;
    });
    return () => { subscription.remove(); actions.releasePending(); };
  }, [actions]);
  const distance = pharmacy.distance_m < 1000
    ? `${Math.round(pharmacy.distance_m)} m`
    : `${(pharmacy.distance_m / 1000).toFixed(2).replace('.', ',')} km`;

  return (
    <View style={styles.card}>
      <Text style={styles.eyebrow}>LA PLUS PROCHE</Text>
      <Text accessibilityRole="header" style={styles.name}>{pharmacy.name}</Text>
      <View style={styles.distanceBlock}>
        <Text style={styles.distance}>{distance}</Text>
        <Text style={styles.caption}>à vol d’oiseau</Text>
      </View>
      <View style={styles.details}>
        <Text style={styles.label}>Adresse</Text>
        <Text selectable style={styles.value}>{pharmacy.address}</Text>
        <Text style={styles.label}>Téléphone</Text>
        <Text selectable style={styles.value}>{phone || 'non disponible'}</Text>
      </View>
      {phone === '0000000000' ? (
        <Text style={styles.caption}>Numéro fictif de démonstration : ne lancez pas l’appel.</Text>
      ) : null}
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" accessibilityLabel="Appeler la pharmacie"
          disabled={!phone || busy} accessibilityState={{ disabled: !phone || busy, busy: state.pending === 'call' }}
          onPress={() => { void actions.run('call'); }}
          style={({ pressed }) => [styles.button, (pressed || !phone || busy) && styles.dimmed]}>
          <Text style={styles.buttonText}>{state.pending === 'call' ? 'Ouverture…' : 'Appeler'}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Naviguer vers la pharmacie"
          disabled={busy} accessibilityState={{ disabled: busy, busy: state.pending === 'navigate' }}
          onPress={() => { void actions.run('navigate'); }}
          style={({ pressed }) => [styles.button, styles.secondaryButton, (pressed || busy) && styles.dimmed]}>
          <Text style={styles.secondaryText}>{state.pending === 'navigate' ? 'Ouverture…' : 'Naviguer'}</Text>
        </Pressable>
      </View>
      {state.error ? (
        <View style={styles.feedback} accessibilityLiveRegion="polite">
          <Text accessibilityRole="alert" style={styles.value}>{state.error.message}</Text>
          {state.error.value ? <Text selectable style={styles.value}>{state.error.value}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#ffffff', padding: 24, borderRadius: 16, gap: 16, borderTopWidth: 4, borderTopColor: '#176b58' },
  eyebrow: { color: '#41675c', fontSize: 12, fontWeight: '700', letterSpacing: 1.2 },
  name: { fontSize: 26, lineHeight: 32, fontWeight: '700', color: '#173b35' },
  distanceBlock: { borderBottomWidth: 1, borderBottomColor: '#e0e9e5', paddingBottom: 20, gap: 4 },
  distance: { color: '#176b58', fontSize: 36, fontWeight: '700' },
  caption: { fontSize: 15, color: '#4c625e' },
  details: { gap: 8 },
  label: { fontSize: 13, color: '#4c625e', fontWeight: '600', marginTop: 4 },
  value: { fontSize: 17, lineHeight: 25, color: '#233c37' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  button: { flexGrow: 1, minWidth: 120, minHeight: 52, padding: 14, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center', backgroundColor: '#176b58', borderWidth: 1, borderColor: '#176b58' },
  buttonText: { fontSize: 17, fontWeight: '600', color: '#ffffff' },
  secondaryButton: { backgroundColor: '#ffffff' },
  secondaryText: { fontSize: 17, fontWeight: '600', color: '#176b58' },
  dimmed: { opacity: 0.5 },
  feedback: { padding: 16, borderRadius: 12, backgroundColor: '#fff3e6', gap: 8 },
});
