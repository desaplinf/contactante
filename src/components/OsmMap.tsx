import { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import { ID_COLOR_HEX, type IdColor } from '../lib/idColor';

export type MapPoint = { id: string; lat: number; lng: number; color: string; label: string };

/**
 * Mapa de OpenStreetMap con Leaflet dentro de un WebView: gratis y sin clave de API.
 * Varias personas en la misma celda de ~500 m se separan un poco para poder tocarlas.
 */
export default function OsmMap({
  center,
  points,
  radiusM,
  onSelect,
}: {
  center: { lat: number; lng: number };
  points: MapPoint[];
  radiusM: number;
  onSelect: (id: string) => void;
}) {
  const html = useMemo(() => {
    const seen: Record<string, number> = {};
    const pts = points.map((p) => {
      const key = `${p.lat.toFixed(4)},${p.lng.toFixed(4)}`;
      const n = (seen[key] = (seen[key] ?? 0) + 1) - 1;
      const angle = n * 2.4;
      const off = n === 0 ? 0 : 0.0008 * Math.sqrt(n);
      return {
        ...p,
        lat: p.lat + off * Math.sin(angle),
        lng: p.lng + off * Math.cos(angle),
        hex: ID_COLOR_HEX[p.color as IdColor] ?? ID_COLOR_HEX.amarillo,
      };
    });
    return `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>html,body,#map{height:100%;margin:0}
.lbl{background:#fff;border-radius:6px;padding:2px 5px;font:700 11px sans-serif;border:2px solid}</style>
</head><body><div id="map"></div><script>
var map = L.map('map', {zoomControl:false}).setView([${center.lat}, ${center.lng}], 14);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 18,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
L.circle([${center.lat}, ${center.lng}], {radius: ${radiusM}, color:'#111', weight:1, fillOpacity:0.04}).addTo(map);
L.circleMarker([${center.lat}, ${center.lng}], {radius:7, color:'#fff', weight:3, fillColor:'#111', fillOpacity:1}).addTo(map);
var pts = ${JSON.stringify(pts)};
pts.forEach(function(p){
  var m = L.marker([p.lat, p.lng], {icon: L.divIcon({className:'', iconSize:null,
    html: '<div class="lbl" style="border-color:'+p.hex+';color:'+p.hex+'">'+p.label+'</div>'})}).addTo(map);
  m.on('click', function(){ window.ReactNativeWebView.postMessage(p.id); });
});
</script></body></html>`;
  }, [center.lat, center.lng, points, radiusM]);

  return (
    <WebView
      style={styles.map}
      originWhitelist={['*']}
      source={{ html }}
      onMessage={(e) => onSelect(e.nativeEvent.data)}
    />
  );
}

const styles = StyleSheet.create({ map: { flex: 1, minHeight: 360, borderRadius: 12 } });
