import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { sendConfirmation } from '../api';
import { strings } from '../strings';
import { colors } from '../theme';
import type { ConfirmationStatus } from '../types';

type Props = {
  pharmacyId: number;
  /** Called once the API accepted the report. The parent refreshes its data. */
  onSent?: (status: ConfirmationStatus) => void;
};

/**
 * Feature 5: the two buttons "It's open" / "It's closed".
 *
 * Self-contained on purpose: Slice C can drop <ConfirmationPanel pharmacyId={...} /> into the
 * result card without knowing anything about Kafka or the API.
 */
export function ConfirmationPanel({ pharmacyId, onSent }: Props) {
  const [sending, setSending] = useState<ConfirmationStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function send(status: ConfirmationStatus) {
    if (sending) return; // ignore a second tap while the first one is on its way
    setSending(status);
    setError(null);
    try {
      await sendConfirmation(pharmacyId, status);
      onSent?.(status);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSending(null);
    }
  }

  return (
    <View>
      <View style={styles.buttons}>
        <ReportButton
          label={sending === 'open' ? strings.sending : strings.itsOpen}
          color={colors.green}
          background={colors.greenSoft}
          disabled={sending !== null}
          onPress={() => send('open')}
        />
        <ReportButton
          label={sending === 'closed' ? strings.sending : strings.itsClosed}
          color={colors.red}
          background={colors.redSoft}
          disabled={sending !== null}
          onPress={() => send('closed')}
        />
      </View>
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

type ButtonProps = {
  label: string;
  color: string;
  background: string;
  disabled: boolean;
  onPress: () => void;
};

function ReportButton({ label, color, background, disabled, onPress }: ButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      android_ripple={{ color }}
      style={[styles.button, { backgroundColor: background, opacity: disabled ? 0.6 : 1 }]}
    >
      <Text style={[styles.buttonText, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  buttons: { flexDirection: 'row', gap: 10 },
  button: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    overflow: 'hidden',
  },
  buttonText: { fontSize: 15, fontWeight: '700' },
  error: { marginTop: 8, color: colors.red, fontSize: 13 },
});
