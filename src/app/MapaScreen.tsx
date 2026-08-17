import { StyleSheet, View } from "react-native";
import { Camera, Map } from "@maplibre/maplibre-react-native";

export default function MapaScreen() {
  return (
    <View style={styles.container}>
      <Map 
        style={styles.map}
        mapStyle="asset://trujillo-style.json"
        logo={false}
        attribution={true}
      >
        <Camera
          initialViewState={{
            center: [-79.025, -8.09],
            zoom: 12.5,
          }}
        />
      </Map >
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  map: {
    flex: 1,
  },
});