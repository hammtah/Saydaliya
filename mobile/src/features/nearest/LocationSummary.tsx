import { StyleSheet, Text, View } from 'react-native';

import type { SearchLocation } from './SearchProvider';

export function LocationSummary({ location }: { location: SearchLocation | null }) {
  return (
    <View style={styles.card} accessibilityLiveRegion="polite">
      <Text style={styles.title}>
        {location?.source === 'demo' ? 'Position de démonstration'
          : location ? location.approximate ? 'Position approximative' : 'Position actuelle'
            : 'Localisation à la demande'}
      </Text>
      {location?.source === 'demo' ? (
        <Text style={styles.body}>Latitude {location.position.latitude} · Longitude {location.position.longitude}</Text>
      ) : location ? (
        <Text style={styles.body}>
          {location.accuracy_m === null ? 'Précision inconnue : les distances restent indicatives.'
            : `Précision estimée : ± ${Math.max(1, Math.round(location.accuracy_m))} m.`}
          {location.approximate ? ' La localisation est approximative.' : ''}
        </Text>
      ) : (
        <Text style={styles.body}>Votre position sera demandée uniquement au lancement de la recherche.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 20, backgroundColor: '#ffffff', borderRadius: 16, gap: 8 },
  title: { fontSize: 15, fontWeight: '600', color: '#233c37' },
  body: { fontSize: 14, lineHeight: 21, color: '#4c625e' },
});
