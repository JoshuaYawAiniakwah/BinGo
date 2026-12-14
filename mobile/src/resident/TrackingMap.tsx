import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { useColors } from '../theme';
import type { LatLng } from '../types';

// Shows the resident's pickup spot and, once known, the collector coming to it
export function TrackingMap({ resident, collector }: { resident: LatLng; collector: LatLng | null }) {
  const colors = useColors();
  const mapRef = useRef<MapView>(null);

  // Keep both markers in view as the collector moves
  useEffect(() => {
    if (!collector) return;
    mapRef.current?.fitToCoordinates([resident, collector], {
      edgePadding: { top: 60, right: 60, bottom: 60, left: 60 },
      animated: true,
    });
  }, [resident, collector]);

  return (
    <View style={{ height: 280, borderRadius: 12, overflow: 'hidden' }}>
      <MapView
        ref={mapRef}
        style={{ flex: 1 }}
        initialRegion={{
          latitude: resident.latitude,
          longitude: resident.longitude,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        }}>
        <Marker coordinate={resident} title="You" pinColor={colors.primary} />
        {collector ? (
          <Marker coordinate={collector} title="Your collector" pinColor="orange" />
        ) : null}
      </MapView>
    </View>
  );
}
