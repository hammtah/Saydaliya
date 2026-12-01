import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import type { RouteState } from './SearchProvider';
import { openAttribution, ROUTE_ATTRIBUTION } from './externalActions';

export function RouteDetails({ route, onRetry }: { route: RouteState; onRetry(): boolean }) {
  const [now, setNow] = useState(Date.now());
  const [linkError, setLinkError] = useState<string | null>(null);
  useEffect(() => {
    setNow(Date.now());
    if (!route.retryAt || route.retryAt <= Date.now()) return;
    const timer = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= (route.retryAt ?? 0)) clearInterval(timer);
    }, 1000); // Only updates the countdown; never launches a request.
    return () => clearInterval(timer);
  }, [route.retryAt]);
  const seconds = Math.max(0, Math.ceil(((route.retryAt ?? 0) - now) / 1000));
  const disabled = seconds > 0;
  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>Trajet en voiture</Text>
      <Text accessibilityLiveRegion="polite" style={styles.body}>
        {route.status === 'loading' ? 'Calcul du trajet… La fiche reste disponible.'
          : route.status === 'ready' ? 'Durée estimée : le trafic en temps réel n’est pas pris en compte.'
            : 'Temps indisponible. La distance et la liaison à vol d’oiseau restent affichées.'}
      </Text>
      {route.status === 'loading' ? <ActivityIndicator color="#176b58" accessibilityLabel="Calcul du trajet en cours" /> : null}
      {route.reason === 'rate_limited' ? <Text style={styles.body}>
        {seconds ? `Limite atteinte. Réessai possible dans ${seconds} s.` : 'Vous pouvez demander un nouveau trajet.'}
      </Text> : null}
      {route.status === 'unavailable' ? (
        <Pressable accessibilityRole="button" disabled={disabled}
          accessibilityState={{ disabled }} onPress={() => { onRetry(); }}
          style={({ pressed }) => [styles.button, (pressed || disabled) && styles.dimmed]}>
          <Text style={styles.buttonText}>Réessayer le trajet</Text>
        </Pressable>
      ) : null}
      <Text style={styles.body}>Le calcul transmet la position et la pharmacie au serveur OSRM. Le serveur public de démo conserve des logs.</Text>
      <Text style={styles.body}>Données © contributeurs OpenStreetMap · Calcul d’itinéraire OSRM</Text>
      <View style={styles.links}>
        {([['osm', 'OpenStreetMap / licence'], ['osrm', 'OSRM'], ['fix', 'Corriger la carte']] as const).map(([kind, label]) => (
          <Pressable key={kind} accessibilityRole="link" style={styles.link}
            onPress={() => { setLinkError(null); void openAttribution(kind).then(ok => { if (!ok) setLinkError(ROUTE_ATTRIBUTION[kind]); }); }}>
            <Text style={styles.linkText}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {linkError ? <Text selectable accessibilityRole="alert" style={styles.body}>Impossible d’ouvrir le lien : {linkError}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 20, borderRadius: 16, backgroundColor: '#ffffff', gap: 12 },
  title: { fontSize: 20, fontWeight: '700', color: '#173b35' },
  body: { fontSize: 15, lineHeight: 22, color: '#4c625e' },
  button: { minHeight: 48, borderWidth: 1, borderColor: '#176b58', borderRadius: 12,
    padding: 12, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#176b58', fontSize: 16, fontWeight: '600' },
  dimmed: { opacity: 0.5 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  link: { minHeight: 44, justifyContent: 'center' },
  linkText: { color: '#176b58', fontSize: 15, textDecorationLine: 'underline' },
});
