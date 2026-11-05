import * as Device from 'expo-device';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AnimatedIcon } from '@/components/animated-icon';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { WebBadge } from '@/components/web-badge';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useState } from 'react';
import MapaScreen from './MapaScreen/MapaScreen';

function getDevMenuHint() {
  if (Platform.OS === 'web') {
    return <ThemedText type="small">use browser devtools</ThemedText>;
  }
  if (Device.isDevice) {
    return (
      <ThemedText type="small">
        shake device or press <ThemedText type="code">m</ThemedText> in terminal
      </ThemedText>
    );
  }
  const shortcut = Platform.OS === 'android' ? 'cmd+m (or ctrl+m)' : 'cmd+d';
  return (
    <ThemedText type="small">
      press <ThemedText type="code">{shortcut}</ThemedText>
    </ThemedText>
  );
}


export default function HomeScreen() {
  const [showPanel, setShowPanel] = useState(true);
  return (
    <ThemedView style={styles.container}>
      <View style={{ flex: 1, width: "100%" }}>
        <MapaScreen />
      </View>
      {showPanel &&
        <SafeAreaView style={styles.safeArea} edges={[]}>
          <ThemedView style={styles.heroSection}>
            <AnimatedIcon />
            <ThemedText type="title" style={styles.title}>
              Bienvenido a
            </ThemedText>
            <ThemedText type="title" style={styles.title}>
              Trujillo Ruta Segura
            </ThemedText>

            <Pressable
              style={styles.toggleButton}
              onPress={() => setShowPanel(!showPanel)}
            >
              <ThemedText type="code" style={styles.toggleText}>
                Empezar
              </ThemedText>
            </Pressable>
          </ThemedView>
          {Platform.OS === 'web' && <WebBadge />}
        </SafeAreaView>}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 0,
  },
  safeArea: {
    padding: 0,
    margin: 0,
    position: 'absolute',
    alignItems: 'center',
    maxWidth: MaxContentWidth - 200,
    borderRadius: Spacing.six,
  },
  heroSection: {
    //backgroundColor: 'transparent',
    margin: 0,
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.four,
    borderRadius: Spacing.six,
    gap: Spacing.four,
    height: 350
  },
  title: {
    textAlign: 'center',
  },
  toggleButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,

    borderRadius: 20,
    // Naranja de la marca con texto blanco: se ve igual en modo claro y oscuro
    // (con fondo blanco el texto del tema desaparecia en modo oscuro).
    backgroundColor: '#E8590C',
    elevation: 5,
  },

  toggleText: {
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'center',
  },
});
