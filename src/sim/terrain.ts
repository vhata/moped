import { clamp, HABITAT_HUES, hashSeed } from './genetics';
import type { Preset, Settings, Terrain, World } from './types';

export const PRESETS: Record<Preset, { name: string; subtitle: string; description: string; settings: Settings }> = {
  shore: { name: 'The living shore', subtitle: 'Where two worlds meet', description: 'Meadows, sheltered woods and open water. A little room for every strategy.', settings: { seaLevel: 0.42, fertility: 1.1, mutation: 0.12, predation: 1 } },
  wetland: { name: 'The flooded world', subtitle: 'Learn to live with water', description: 'Scattered islands in a wide lagoon. Fins and wings can open new feeding grounds.', settings: { seaLevel: 0.58, fertility: 1.2, mutation: 0.14, predation: 0.8 } },
  canopy: { name: 'The tangled garden', subtitle: 'Seen, or surviving', description: 'A lush refuge where cover and camouflage can make the difference.', settings: { seaLevel: 0.3, fertility: 1.05, mutation: 0.12, predation: 1.3 } },
};

/** Pure terrain sampling: never advances the simulation random stream. */
export function terrainAt(world: Pick<World, 'seed' | 'width' | 'height' | 'preset' | 'settings'>, x: number, y: number): Terrain {
  const phase = (hashSeed(world.seed) % 8192) / 1304;
  const nx = x / world.width, ny = y / world.height;
  const ridge = Math.sin(nx * 6.4 + phase) * 0.105 + Math.cos(ny * 7.1 - phase * 0.6) * 0.09;
  const detail = Math.sin(nx * 18 + ny * 9 + phase) * 0.035 + Math.cos(ny * 21 - nx * 12) * 0.025;
  // A winding lowland channel crosses the map, with sheltered peninsulas on both banks.
  const channelX = 0.57 + Math.sin(ny * 5.7 + phase * 0.25) * 0.15;
  const river = Math.exp(-Math.pow((nx - channelX) / 0.14, 2)) * 0.3;
  const elevation = clamp(0.64 + ridge + detail - river);
  const moisture = clamp(0.55 + Math.sin(nx * 8.5 - ny * 5.2 + phase) * 0.26 + (world.preset === 'canopy' ? 0.16 : 0));
  const habitat = elevation < world.settings.seaLevel ? 'water' : elevation > 0.77 ? 'highland' : moisture > 0.65 ? 'forest' : 'meadow';
  const cover = habitat === 'forest' ? 0.86 : habitat === 'water' ? 0.2 : habitat === 'highland' ? 0.35 : 0.25;
  return { elevation, moisture, habitat, cover, hue: HABITAT_HUES[habitat] };
}
