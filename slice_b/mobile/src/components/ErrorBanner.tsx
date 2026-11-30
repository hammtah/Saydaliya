import { StyleSheet, Text } from 'react-native';
import { strings } from '../strings';
import { colors } from '../theme';

export function ErrorBanner({ message }: { message: string }) {
  return <Text style={styles.banner}>{strings.serverError(message)}</Text>;
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: colors.redSoft,
    color: colors.red,
    padding: 10,
    fontSize: 13,
    textAlign: 'center',
  },
});
