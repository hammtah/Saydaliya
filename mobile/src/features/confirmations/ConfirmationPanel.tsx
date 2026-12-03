import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ApiError, sendConfirmation } from '../../api/client';
import type { ConfirmationStatus } from '../../api/types';
import { colors, radii, spacing, typography } from '../../theme';

const reportColors = { open: '#207a45', closed: '#a8322a' };

export function ConfirmationPanel({ pharmacyId }: { pharmacyId: number }) {
  const [sending, setSending] = useState<ConfirmationStatus | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function send(status: ConfirmationStatus) {
    if (sending) return;
    setSending(status);
    setNotice(null);
    setError(null);
    try {
      await sendConfirmation(pharmacyId, status);
      setNotice('Signalement transmis. Il sera pris en compte après traitement.');
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : 'Le signalement n’a pas pu être envoyé.');
    } finally {
      setSending(null);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.label}>La pharmacie est-elle ouverte ?</Text>
      <View style={styles.buttons}>
        {(['open', 'closed'] as const).map((status) => {
          const label = status === 'open' ? 'Elle est ouverte' : 'Elle est fermée';
          return (
            <Pressable
              key={status}
              accessibilityRole="button"
              accessibilityState={{ disabled: sending !== null, busy: sending === status }}
              disabled={sending !== null}
              onPress={() => { void send(status); }}
              style={({ pressed }) => [
                styles.button,
                { borderColor: reportColors[status] },
                pressed && styles.pressed,
                sending !== null && styles.disabled,
              ]}
            >
              <Text style={[styles.buttonText, { color: reportColors[status] }]}>
                {sending === status ? 'Envoi…' : label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {notice ? <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text> : null}
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  label: { ...typography.label, color: colors.secondaryText },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  button: {
    flexGrow: 1, flexShrink: 1, flexBasis: 140, minHeight: 48, padding: spacing.md,
    borderRadius: radii.control, borderWidth: 1, backgroundColor: colors.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  pressed: { backgroundColor: colors.primarySoft },
  disabled: { opacity: 0.6 },
  buttonText: { ...typography.action, textAlign: 'center' },
  notice: { ...typography.caption, color: colors.primary },
  error: { ...typography.caption, color: colors.error },
});
