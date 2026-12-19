// WGS84 anchors and sampled DEM heights in metres. See docs/nepal-terrain-map.md.
export interface TerrainDestination {
  name: string;
  point: [number, number, number];
  label: [number, number];
  photo: string;
  href: string;
}

const annapurna = '/destinations/annapurna-region';

export const terrainDestinations: TerrainDestination[] = [
  { name: 'Upper Mustang', point: [83.9563, 29.18284, 3800], label: [46, 12], photo: 'mustang', href: annapurna },
  { name: 'North Annapurna Base Camp', point: [83.78533, 28.64339, 4070], label: [21, 64], photo: 'destination-north-abc', href: annapurna },
  { name: 'Tilicho Lake', point: [83.85266, 28.69107, 4913], label: [58, 19], photo: 'destination-tilicho', href: annapurna },
  { name: 'Annapurna Base Camp', point: [83.8765, 28.52949, 4169], label: [30, 75], photo: 'destination-abc', href: annapurna },
  { name: 'Mardi Himal', point: [83.89503, 28.45999, 4036], label: [40, 85], photo: 'featured-mardi', href: '/treks/mardi-himal' },
  { name: 'Khumai Danda', point: [83.93435, 28.39063, 3207], label: [52, 93], photo: 'destination-khumai', href: annapurna },
  { name: 'Manaslu Circuit', point: [84.5203, 28.6639, 5068], label: [69, 30], photo: 'manaslu', href: '/booking' },
  { name: 'Langtang Valley', point: [85.56659, 28.21239, 3875], label: [80, 41], photo: 'langtang', href: '/booking' },
  { name: 'Everest Base Camp', point: [86.8488, 27.99967, 5253], label: [87, 51], photo: 'ama-dablam', href: '/treks/everest-base-camp' },
];

export const tilt = 0.59;
export const relief = 55;

// Orthographic projection of the same 1000 × 600 grid used by the GPU.
export function project([lon, lat, metres]: TerrainDestination['point'], flat = false) {
  const x = (lon - 79.95) / 8.4;
  const y = (30.59 - lat) / 4.44;
  const rise = flat ? 0 : metres / (255 * 35) * relief * Math.sin(tilt);
  return [100 * x, 50 + (y - 0.5) * 100 * Math.cos(tilt) - rise / 6];
}
