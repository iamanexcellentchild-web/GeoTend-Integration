import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';

const CAMPUS = [6.5158, 3.3898]; // where the map opens before a place is chosen
const PIN = L.divIcon({
  className: 'map-pin', iconSize: [36, 36], iconAnchor: [18, 34],
  html: '<svg viewBox="0 0 24 24" width="36" height="36"><path fill="#0055b3" stroke="#fff" d="M12 23s8-7 8-13a8 8 0 1 0-16 0c0 6 8 13 8 13Z"/><circle cx="12" cy="10" r="3" fill="#fff"/></svg>',
});

/** Tap the map or drag the pin to say where the class is. */
export default function ClassMap({ place, radius, onChange }) {
  const box = useRef(null);
  const layers = useRef(null);
  const change = useRef(onChange);
  change.current = onChange;

  useEffect(() => {
    const map = L.map(box.current).setView(CAMPUS, 15);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      referrerPolicy: 'strict-origin-when-cross-origin', // the map service asks for this
    }).addTo(map);
    const pick = ({ lat, lng }) => {
      const point = L.latLng(lat, lng).wrap();
      change.current({ latitude: point.lat, longitude: point.lng });
    };
    const pin = L.marker(CAMPUS, { icon: PIN, draggable: true, title: 'Class location' });
    pin.on('dragend', () => pick(pin.getLatLng()));
    map.on('click', (event) => pick(event.latlng));
    layers.current = { map, pin, area: L.circle(CAMPUS, { radius: 50, color: '#0f766e', weight: 2, interactive: false }) };
    return () => map.remove();
  }, []);

  useEffect(() => {
    if (!place) return;
    const { map, pin, area } = layers.current;
    const point = [place.latitude, place.longitude];
    pin.setLatLng(point).addTo(map);
    area.setLatLng(point).addTo(map);
    if (map.getZoom() < 17 || !map.getBounds().contains(point)) map.setView(point, 18);
  }, [place]);

  useEffect(() => { layers.current.area.setRadius(radius); }, [radius]);

  return <div ref={box} className="map" role="application" aria-label="Map of the class location" />;
}
