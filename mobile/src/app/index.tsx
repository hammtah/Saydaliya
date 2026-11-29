import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getHealth } from '../api/client';

export default function HomeScreen() {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("Appuyez pour vérifier la connexion à l'API.");

  async function checkApi() {
    setLoading(true);
    setMessage('Vérification en cours…');
    try {
      await getHealth();
      setMessage("L'API répond. Le socle commun est prêt.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Une erreur est survenue.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen} edges={['bottom', 'left', 'right']}>
      <View style={styles.content}>
        <Text style={styles.title}>Night Pharmacy Finder</Text>
        <Text style={styles.description}>Socle commun de l’application mobile</Text>
        <View style={styles.card}>
          <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: loading, busy: loading }}
            disabled={loading}
            onPress={checkApi}
            style={({ pressed }) => [styles.button, (pressed || loading) && styles.buttonDimmed]}
          >
            {loading ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.buttonText}>Tester l’API</Text>}
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f4f7f6' },
  content: { flex: 1, justifyContent: 'center', padding: 24, maxWidth: 560, width: '100%', alignSelf: 'center', gap: 16 },
  title: { fontSize: 28, fontWeight: '700', color: '#173b35' },
  description: { fontSize: 16, color: '#4c625e' },
  card: { padding: 24, backgroundColor: '#ffffff', borderRadius: 16, gap: 24 },
  message: { fontSize: 16, lineHeight: 24, color: '#233c37' },
  button: { minHeight: 48, borderRadius: 10, backgroundColor: '#176b58', alignItems: 'center', justifyContent: 'center', padding: 12 },
  buttonDimmed: { opacity: 0.65 },
  buttonText: { fontSize: 16, fontWeight: '600', color: '#ffffff' },
});
