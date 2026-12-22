/**
 * Static shipping layers for the world map. Not live: lanes are approximate main container routes,
 * ports carry 2024 throughput (Lloyd's List / port authority figures, as compiled on Wikipedia's
 * "List of busiest container ports"). Live vessel positions need a paid AIS feed (see README).
 */
export const px = (lon: number) => ((lon + 180) / 360) * 1000;
export const py = (lat: number) => ((90 - lat) / 180) * 500;

type LonLat = [number, number];
export type Lane = { name: string; alt?: boolean; legs: LonLat[][] };

const ASIA_EUROPE_EAST: LonLat[] = [[121.9, 30.6], [122.5, 27], [119.8, 24.3], [116, 22], [114.2, 21.7], [110, 15], [106, 6], [104.3, 1.5], [103.4, 1.2], [101.5, 2.6], [98.5, 5], [95, 6.2], [88, 5.8], [80.5, 5.4], [72, 8.5], [60, 12.5], [51, 12.8], [45.5, 12.3], [43.4, 12.6]];
const RED_SEA_MED: LonLat[] = [[43.4, 12.6], [40, 17], [37, 22], [34.5, 26.5], [33.2, 28.2], [32.55, 29.9], [32.35, 31.3], [30, 32.5], [24, 33.6], [16, 35.5], [11.5, 37.4], [8, 37.8], [3, 37], [-2, 36.2], [-5.6, 35.95], [-9.5, 36.8], [-10, 40], [-9.8, 43.5], [-6, 48], [-3, 49.7], [1.3, 50.6], [3.5, 51.8], [4.05, 51.95]];

export const LANES: Lane[] = [
  { name: 'Asia to Europe via Suez', legs: [[...ASIA_EUROPE_EAST, ...RED_SEA_MED.slice(1)]] },
  // Split at the date line so the line doesn't cross the whole map.
  { name: 'Transpacific', legs: [[[121.9, 30.6], [126, 30.5], [131, 31], [136, 33], [141, 35], [155, 39], [170, 41.5], [180, 42.5]], [[-180, 42.5], [-165, 42.5], [-150, 40.5], [-135, 37.5], [-125, 34.5], [-118.3, 33.7]]] },
  { name: 'Transatlantic', legs: [[[4.05, 51.95], [1.3, 50.6], [-3, 49.7], [-8, 49], [-20, 47.5], [-40, 44.5], [-55, 42], [-67, 40.5], [-74.1, 40.4]]] },
  { name: 'Panama Canal', legs: [[[-118.3, 33.7], [-112, 25], [-105, 18], [-95, 13], [-86, 10.5], [-80.5, 7.8], [-79.6, 8.8], [-79.9, 9.4], [-77.5, 12], [-75, 15.5], [-74, 19.8], [-73.2, 21], [-72, 26], [-73.5, 34], [-74.1, 40.4]]] },
  { name: 'Gulf and India', legs: [[[60, 12.5], [60.5, 18], [58.8, 22.6], [56.6, 26.5], [55.0, 25.05]], [[72, 8.5], [70.5, 15], [69.7, 22.6]]] },
  { name: 'North Asia', legs: [[[121.9, 30.6], [123, 33], [126.5, 34], [129.0, 35.1]], [[121.9, 30.6], [123, 34], [122.7, 37], [120.3, 36.0]], [[122.7, 37], [121.5, 38.4], [117.8, 38.97]]] },
  { name: 'Cape of Good Hope (Red Sea diversions)', alt: true, legs: [[[80.5, 5.4], [72, -8], [60, -22], [50, -30], [35, -35.5], [25, -36], [18.4, -35.2], [12, -28], [5, -15], [-5, -2], [-15, 10], [-19, 20], [-15, 30], [-10.5, 36], [-9.5, 36.8]]] },
  { name: 'Asia to Australia', legs: [[[103.4, 1.2], [106.5, -3], [105.8, -6.2], [108, -12], [112, -22], [113.5, -30], [115, -36], [125, -36.5], [135, -36.8], [144, -40], [148.5, -38.5], [151.3, -33.9]]] },
  { name: 'South America', alt: true, legs: [[[-46.3, -24], [-40, -22], [-35, -9], [-30, 0], [-22, 10], [-19, 20]]] },
];

export const CHOKEPOINTS: { name: string; lon: number; lat: number; note: string }[] = [
  { name: 'Suez Canal', lon: 32.45, lat: 30.6, note: 'Asia to Europe shortcut' },
  { name: 'Bab el-Mandeb', lon: 43.4, lat: 12.6, note: 'Red Sea entrance' },
  { name: 'Strait of Hormuz', lon: 56.4, lat: 26.6, note: 'Gulf exit' },
  { name: 'Strait of Malacca', lon: 100.5, lat: 3.2, note: 'Busiest strait for containers' },
  { name: 'Taiwan Strait', lon: 119.6, lat: 24.3, note: 'China coast traffic' },
  { name: 'Panama Canal', lon: -79.7, lat: 9.1, note: 'Pacific to Atlantic' },
  { name: 'Strait of Gibraltar', lon: -5.6, lat: 35.95, note: 'Mediterranean gate' },
  { name: 'Cape of Good Hope', lon: 18.5, lat: -34.4, note: 'Detour when the Red Sea is avoided' },
];

/** 2024 container throughput, thousand TEU. */
export const PORTS: { name: string; country: string; lon: number; lat: number; teu: number; label?: boolean }[] = [
  { name: 'Shanghai', country: 'China', lon: 121.9, lat: 30.6, teu: 51506 },
  { name: 'Singapore', country: 'Singapore', lon: 103.8, lat: 1.26, teu: 41124, label: true },
  { name: 'Ningbo-Zhoushan', country: 'China', lon: 121.9, lat: 29.9, teu: 39308 },
  { name: 'Shenzhen', country: 'China', lon: 114.1, lat: 22.5, teu: 33380 },
  { name: 'Qingdao', country: 'China', lon: 120.3, lat: 36.0, teu: 30870 },
  { name: 'Guangzhou', country: 'China', lon: 113.6, lat: 22.7, teu: 26070 },
  { name: 'Busan', country: 'South Korea', lon: 129.0, lat: 35.1, teu: 24402 },
  { name: 'Tianjin', country: 'China', lon: 117.8, lat: 38.97, teu: 23290 },
  { name: 'Jebel Ali (Dubai)', country: 'UAE', lon: 55.03, lat: 25.0, teu: 15536, label: true },
  { name: 'Port Klang', country: 'Malaysia', lon: 101.3, lat: 3.0, teu: 14645 },
  { name: 'Rotterdam', country: 'Netherlands', lon: 4.05, lat: 51.95, teu: 13820, label: true },
  { name: 'Hong Kong', country: 'China', lon: 114.1, lat: 22.3, teu: 13668 },
  { name: 'Antwerp-Bruges', country: 'Belgium', lon: 4.3, lat: 51.3, teu: 13532 },
  { name: 'Xiamen', country: 'China', lon: 118.1, lat: 24.5, teu: 12255 },
  { name: 'Tanjung Pelepas', country: 'Malaysia', lon: 103.55, lat: 1.37, teu: 12253 },
  { name: 'Los Angeles', country: 'United States', lon: -118.27, lat: 33.73, teu: 10297, label: true },
  { name: 'Tanger Med', country: 'Morocco', lon: -5.5, lat: 35.9, teu: 10241 },
  { name: 'Taicang', country: 'China', lon: 121.1, lat: 31.6, teu: 9670 },
  { name: 'Long Beach', country: 'United States', lon: -118.2, lat: 33.75, teu: 9650 },
  { name: 'Laem Chabang', country: 'Thailand', lon: 100.9, lat: 13.1, teu: 9555 },
  { name: 'Kaohsiung', country: 'Taiwan', lon: 120.3, lat: 22.6, teu: 9228 },
  { name: 'Ho Chi Minh City', country: 'Vietnam', lon: 106.75, lat: 10.7, teu: 9158 },
  { name: 'Beibu Gulf', country: 'China', lon: 108.6, lat: 21.7, teu: 9020 },
  { name: 'New York / New Jersey', country: 'United States', lon: -74.15, lat: 40.67, teu: 8698 },
  { name: 'Mundra', country: 'India', lon: 69.7, lat: 22.75, teu: 8217 },
];
