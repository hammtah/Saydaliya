import { useMemo } from 'react';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PharmacyCard } from '../features/nearest/PharmacyCard';
import { useNearest } from '../features/nearest/useNearest';
import { LocationSummary } from '../features/nearest/LocationSummary';
import { LocationError } from '../hooks/useLocation';
import { PharmacyMap } from '../components/PharmacyMap';
import { RouteDetails } from '../features/nearest/RouteDetails';
import { positionsFromGeoJson } from '../components/mapGeometry';
import { colors, radii, spacing, typography } from '../theme';
import { ConfirmationPanel } from '../features/confirmations/ConfirmationPanel';
import { SourceCredits, SourcesPrivacy } from '../features/nearest/SourcesPrivacy';
import { NearestList } from '../features/nearest/NearestList';

export default function ResultScreen() {
  const router = useRouter();
  const { state, search, searchDemo, retry, retryRoute, openSettings, selectPharmacy, acceptedConfirmation } = useNearest();
  const loading = state.status === 'loading' || state.status === 'locating' || state.settingsOpening;
  const first = state.status === 'success' ? state.results.find(row => row.id === state.selectedId) : undefined;
  const mapPharmacies = useMemo(() => state.results.map((row, index) => ({ id: row.id, name: row.name,
    latitude: row.latitude, longitude: row.longitude, rank: index + 1 })), [state.results]);
  const routeCoordinates = useMemo(() => state.route.data
    ? positionsFromGeoJson(state.route.data.geometry.coordinates) : undefined, [state.route.data]);

  return (
    <SafeAreaView style={styles.screen} edges={['bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content}>
        <LocationSummary location={state.location} />
        {state.reportNotice ? <Text accessibilityLiveRegion="polite" style={styles.body}>{state.reportNotice}</Text> : null}

        {state.status === 'loading' || state.status === 'locating' ? (
          <View style={styles.panel} accessibilityLiveRegion="polite">
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.title}>{state.status === 'locating'
              ? state.phase === 'permission' ? 'Autorisation de localisation…' : 'Localisation en cours…'
              : 'Recherche en cours…'}</Text>
            <Text style={styles.body}>{state.status === 'locating'
              ? state.phase === 'permission' ? 'Répondez à la demande du téléphone pour continuer.'
                : 'Obtention de votre position actuelle, pendant 15 secondes au maximum.'
              : 'Nous recherchons les pharmacies ouvertes les plus proches.'}</Text>
          </View>
        ) : state.status === 'idle' ? (
          <View style={styles.panel}>
            <Text accessibilityRole="header" style={styles.title}>Commencez une recherche</Text>
            <Text style={styles.body}>Aucune recherche n’est gardée en mémoire. Revenez à l’accueil pour commencer.</Text>
          </View>
        ) : state.status === 'error' ? (
          <View style={[styles.panel, styles.errorPanel]} accessibilityRole="alert" accessibilityLiveRegion="assertive">
            <Text accessibilityRole="header" style={[styles.title, styles.errorText]}>
              {state.error instanceof LocationError ? 'Localisation indisponible'
                : state.error.code === 'unavailable' ? 'Recherche indisponible' : 'Recherche non aboutie'}
            </Text>
            <Text style={[styles.body, styles.errorText]}>{state.error.message}</Text>
          </View>
        ) : first ? (
          <>
            <PharmacyCard pharmacy={first} route={state.route.data} routeStatus={state.route.status}
              isDemo={state.source === 'demo'} rank={state.results.findIndex(row => row.id === first.id) + 1} />
            <RouteDetails route={state.route} onRetry={retryRoute} compact />
            <NearestList pharmacies={state.results} selectedId={state.selectedId} onSelect={selectPharmacy}
              busy={state.route.status === 'loading' || state.refreshing}
              lockedUntil={Math.max(state.selectionReadyAt, state.route.retryAt ?? 0)} />
            <PharmacyMap origin={state.origin} pharmacy={first} pharmacyName={first.name} source={state.source}
              routeCoordinates={routeCoordinates} pharmacies={mapPharmacies} selectedPharmacyId={state.selectedId} compact />
            <SourceCredits />
            <ConfirmationPanel key={`${state.searchId}:${first.id}`} pharmacyId={first.id} onAccepted={acceptedConfirmation} />
          </>
        ) : (
          <View style={styles.panel} accessibilityLiveRegion="polite">
            <Text accessibilityRole="header" style={styles.title}>{state.filter === '24h'
              ? 'Aucune pharmacie en garde de 24 h trouvée' : 'Aucune pharmacie ouverte trouvée'}</Text>
            <Text style={styles.body}>Aucun résultat pour cette recherche. Vous pouvez réessayer dans un instant.</Text>
          </View>
        )}

        {state.status === 'idle' ? (
          <Pressable accessibilityRole="button" onPress={() => router.replace('/')} style={styles.button}>
            <Text style={styles.buttonText}>Revenir à l’accueil</Text>
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: loading, busy: loading }}
            disabled={loading}
            onPress={() => { retry(); }}
            style={({ pressed }) => [styles.button, pressed && styles.buttonPressed, loading && styles.buttonDisabled]}
          >
            <Text style={[styles.buttonText, loading && styles.disabledText]}>{loading ? 'Recherche en cours…' : first ? 'Rechercher à nouveau' : 'Réessayer'}</Text>
          </Pressable>
        )}
        {state.status === 'error' && state.error.code === 'permission_blocked' ? (
          <Pressable accessibilityRole="button" disabled={loading}
            accessibilityState={{ disabled: loading, busy: state.settingsOpening }}
            onPress={() => { void openSettings(); }}
            style={({ pressed }) => [styles.secondaryButton, pressed && styles.secondaryPressed, loading && styles.buttonDisabled]}>
            <Text style={[styles.secondaryText, loading && styles.disabledText]}>{state.settingsOpening ? 'Ouverture des réglages…' : 'Ouvrir les réglages'}</Text>
          </Pressable>
        ) : null}
        {state.settingsError ? <Text accessibilityRole="alert" style={[styles.body, styles.errorText]}>{state.settingsError}</Text> : null}
        <Pressable accessibilityRole="button" disabled={loading}
          accessibilityState={{ disabled: loading }}
          onPress={() => { if (state.source === 'demo') search(); else searchDemo(); }}
          style={({ pressed }) => [styles.secondaryButton, pressed && styles.secondaryPressed, loading && styles.buttonDisabled]}>
          <Text style={[styles.secondaryText, loading && styles.disabledText]}>{state.source === 'demo' ? 'Utiliser ma position' : 'Utiliser la position de démo'}</Text>
        </Pressable>
        {first ? <SourcesPrivacy showCredits={false} /> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, justifyContent: 'flex-start', padding: spacing.xl, gap: spacing.xl,
    maxWidth: 560, width: '100%', alignSelf: 'center' },
  panel: { padding: spacing.xl, borderRadius: radii.card, backgroundColor: colors.surface, gap: spacing.lg },
  errorPanel: { backgroundColor: colors.errorSurface, borderWidth: 1, borderColor: colors.error },
  errorText: { color: colors.error },
  title: { ...typography.heading, color: colors.text },
  body: { ...typography.body, color: colors.secondaryText },
  button: { minHeight: 52, padding: spacing.lg, borderRadius: radii.control, alignItems: 'center',
    justifyContent: 'center', backgroundColor: colors.primary },
  buttonPressed: { backgroundColor: colors.primaryPressed },
  buttonText: { ...typography.action, color: colors.surface, textAlign: 'center', flexShrink: 1, maxWidth: '100%' },
  secondaryButton: { minHeight: 52, padding: spacing.lg, borderRadius: radii.control, borderWidth: 1,
    borderColor: colors.primary, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  secondaryPressed: { backgroundColor: colors.primarySoft },
  secondaryText: { ...typography.action, color: colors.primary, textAlign: 'center', flexShrink: 1, maxWidth: '100%' },
  buttonDisabled: { backgroundColor: colors.disabledBackground, borderColor: colors.disabledText },
  disabledText: { color: colors.disabledText },
});
