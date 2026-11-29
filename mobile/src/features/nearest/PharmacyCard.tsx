import { StyleSheet, Text, View } from 'react-native';

import type { NearestPharmacy } from '../../api/types';

export function PharmacyCard({ pharmacy }: { pharmacy: NearestPharmacy }) {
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
        <Text selectable style={styles.value}>{pharmacy.phone?.trim() || 'non disponible'}</Text>
      </View>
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
});
