import { MapConfig, TileType, Vec2 } from '../game/types';

/**
 * Extended, multi-winding 24 x 14 zoomed-out tactical maps with long varied paths,
 * rivers, trenches, landmarks, and open off-road placement!
 */

export const EASTERN_PLAINS_MAP: MapConfig = {
  id: 'eastern_plains',
  name: 'Eastern Plains',
  sector: 'Sector 04 — Grand Steppe Serpentine',
  difficulty: 'Standard',
  biome: 'steppe',
  defaultWeather: 'rain',
  description: 'Long 11-bend serpentine canyon highway snaking across twin valleys, streams, and woods.',
  cols: 24,
  rows: 14,
  tileSize: 48,
  roadWaypoints: [
    { col: 0, row: 2 },
    { col: 4, row: 2 },
    { col: 4, row: 11 },
    { col: 8, row: 11 },
    { col: 8, row: 2 },
    { col: 12, row: 2 },
    { col: 12, row: 8 },
    { col: 15, row: 8 },
    { col: 15, row: 3 },
    { col: 19, row: 3 },
    { col: 19, row: 11 },
    { col: 22, row: 11 },
    { col: 22, row: 6 },
    { col: 23, row: 6 },
  ],
  airCorridors: [
    [
      { x: -0.4, y: 1.5 },
      { x: 9.0, y: 3.5 },
      { x: 16.5, y: 4.8 },
      { x: 23.5, y: 6.5 },
    ],
    [
      { x: -0.4, y: 12.2 },
      { x: 9.5, y: 10.5 },
      { x: 17.5, y: 8.6 },
      { x: 23.5, y: 6.5 },
    ],
  ],
  obstacles: [
    { col: 1, row: 5, kind: 'forest' },
    { col: 2, row: 5, kind: 'forest' },
    { col: 1, row: 6, kind: 'forest' },
    { col: 1, row: 9, kind: 'water' },
    { col: 2, row: 9, kind: 'water' },
    { col: 2, row: 10, kind: 'water' },
    { col: 1, row: 12, kind: 'ruins' },
    { col: 6, row: 4, kind: 'crater' },
    { col: 6, row: 7, kind: 'forest' },
    { col: 6, row: 8, kind: 'ruins' },
    { col: 10, row: 5, kind: 'water' },
    { col: 10, row: 6, kind: 'water' },
    { col: 10, row: 7, kind: 'water' },
    { col: 10, row: 12, kind: 'forest' },
    { col: 13, row: 11, kind: 'forest' },
    { col: 14, row: 11, kind: 'crater' },
    { col: 17, row: 6, kind: 'ruins' },
    { col: 17, row: 7, kind: 'crater' },
    { col: 17, row: 12, kind: 'forest' },
    { col: 21, row: 1, kind: 'forest' },
    { col: 22, row: 1, kind: 'forest' },
    { col: 21, row: 2, kind: 'ruins' },
  ],
};

export const DANUBE_CROSSING_MAP: MapConfig = {
  id: 'danube_crossing',
  name: 'Danube Valley',
  sector: 'Sector 06 — Twin River Spirals',
  difficulty: 'Standard',
  biome: 'steppe',
  defaultWeather: 'clear',
  description: 'Epic double-horseshoe river valley route looping around twin lakes and fortified woodlands.',
  cols: 24,
  rows: 14,
  tileSize: 48,
  roadWaypoints: [
    { col: 0, row: 1 },
    { col: 7, row: 1 },
    { col: 7, row: 5 },
    { col: 2, row: 5 },
    { col: 2, row: 12 },
    { col: 10, row: 12 },
    { col: 10, row: 2 },
    { col: 16, row: 2 },
    { col: 16, row: 6 },
    { col: 13, row: 6 },
    { col: 13, row: 11 },
    { col: 20, row: 11 },
    { col: 20, row: 4 },
    { col: 23, row: 4 },
  ],
  airCorridors: [
    [
      { x: -0.4, y: 3.5 },
      { x: 11.5, y: 4.0 },
      { x: 23.5, y: 4.5 },
    ],
    [
      { x: -0.4, y: 11.5 },
      { x: 12.0, y: 8.2 },
      { x: 23.5, y: 4.5 },
    ],
    [
      { x: 9.0, y: 13.8 },
      { x: 17.5, y: 9.0 },
      { x: 23.5, y: 4.5 },
    ],
  ],
  obstacles: [
    { col: 4, row: 3, kind: 'forest' },
    { col: 5, row: 3, kind: 'crater' },
    { col: 5, row: 8, kind: 'water' },
    { col: 6, row: 8, kind: 'water' },
    { col: 7, row: 8, kind: 'water' },
    { col: 6, row: 9, kind: 'water' },
    { col: 7, row: 9, kind: 'water' },
    { col: 12, row: 4, kind: 'forest' },
    { col: 14, row: 4, kind: 'crater' },
    { col: 16, row: 8, kind: 'water' },
    { col: 17, row: 8, kind: 'water' },
    { col: 17, row: 9, kind: 'water' },
    { col: 18, row: 5, kind: 'ruins' },
    { col: 18, row: 2, kind: 'forest' },
    { col: 19, row: 1, kind: 'forest' },
    { col: 22, row: 9, kind: 'forest' },
    { col: 22, row: 10, kind: 'ruins' },
    { col: 22, row: 12, kind: 'forest' },
  ],
};

export const ARCTIC_RIDGE_MAP: MapConfig = {
  id: 'arctic_ridge',
  name: 'Arctic Ridge',
  sector: 'Sector 09 — Alpine Glacier Switchbacks',
  difficulty: 'Hard',
  biome: 'winter',
  defaultWeather: 'snow',
  description: 'Four-tier snowy mountain switchback staircase spanning the entire glacial ridge.',
  cols: 24,
  rows: 14,
  tileSize: 48,
  roadWaypoints: [
    { col: 0, row: 1 },
    { col: 20, row: 1 },
    { col: 20, row: 4 },
    { col: 3, row: 4 },
    { col: 3, row: 8 },
    { col: 19, row: 8 },
    { col: 19, row: 12 },
    { col: 23, row: 12 },
  ],
  airCorridors: [
    [
      { x: -0.4, y: 3.0 },
      { x: 12.0, y: 7.5 },
      { x: 23.5, y: 12.5 },
    ],
    [
      { x: -0.4, y: 11.2 },
      { x: 11.5, y: 11.8 },
      { x: 23.5, y: 12.5 },
    ],
    [
      { x: 8.5, y: -0.4 },
      { x: 16.5, y: 6.5 },
      { x: 23.5, y: 12.5 },
    ],
  ],
  obstacles: [
    { col: 1, row: 5, kind: 'forest' },
    { col: 1, row: 6, kind: 'forest' },
    { col: 1, row: 10, kind: 'water' },
    { col: 2, row: 10, kind: 'water' },
    { col: 1, row: 11, kind: 'water' },
    { col: 2, row: 11, kind: 'water' },
    { col: 7, row: 2, kind: 'crater' },
    { col: 14, row: 2, kind: 'forest' },
    { col: 8, row: 6, kind: 'water' },
    { col: 9, row: 6, kind: 'water' },
    { col: 14, row: 6, kind: 'forest' },
    { col: 15, row: 6, kind: 'ruins' },
    { col: 6, row: 10, kind: 'forest' },
    { col: 7, row: 11, kind: 'crater' },
    { col: 11, row: 10, kind: 'water' },
    { col: 12, row: 10, kind: 'water' },
    { col: 15, row: 11, kind: 'ruins' },
    { col: 22, row: 2, kind: 'forest' },
    { col: 22, row: 6, kind: 'crater' },
    { col: 22, row: 8, kind: 'forest' },
  ],
};

export const RED_SAND_GORGE_MAP: MapConfig = {
  id: 'red_sand_gorge',
  name: 'Red Sand Gorge',
  sector: 'Sector 12 — Crimson Canyon Maze',
  difficulty: 'Hard',
  biome: 'desert',
  defaultWeather: 'sandstorm',
  description: 'Twisting 12-turn desert gorge with sunken canyon bends, oases, and sweeping sandstorms.',
  cols: 24,
  rows: 14,
  tileSize: 48,
  roadWaypoints: [
    { col: 0, row: 11 },
    { col: 3, row: 11 },
    { col: 3, row: 2 },
    { col: 7, row: 2 },
    { col: 7, row: 12 },
    { col: 11, row: 12 },
    { col: 11, row: 2 },
    { col: 15, row: 2 },
    { col: 15, row: 11 },
    { col: 19, row: 11 },
    { col: 19, row: 4 },
    { col: 23, row: 4 },
  ],
  airCorridors: [
    [
      { x: -0.4, y: 1.8 },
      { x: 11.5, y: 3.2 },
      { x: 23.5, y: 4.5 },
    ],
    [
      { x: -0.4, y: 12.0 },
      { x: 12.5, y: 8.5 },
      { x: 23.5, y: 4.5 },
    ],
  ],
  obstacles: [
    { col: 1, row: 2, kind: 'crater' },
    { col: 1, row: 5, kind: 'ruins' },
    { col: 1, row: 7, kind: 'crater' },
    { col: 5, row: 5, kind: 'ruins' },
    { col: 5, row: 8, kind: 'crater' },
    { col: 9, row: 4, kind: 'crater' },
    { col: 9, row: 7, kind: 'water' },
    { col: 9, row: 8, kind: 'water' },
    { col: 13, row: 5, kind: 'ruins' },
    { col: 13, row: 9, kind: 'crater' },
    { col: 17, row: 4, kind: 'crater' },
    { col: 17, row: 7, kind: 'ruins' },
    { col: 21, row: 1, kind: 'crater' },
    { col: 21, row: 9, kind: 'water' },
    { col: 22, row: 9, kind: 'water' },
    { col: 22, row: 10, kind: 'water' },
    { col: 21, row: 12, kind: 'ruins' },
  ],
};

export const METRO_BRIDGEHEAD_MAP: MapConfig = {
  id: 'metro_bridgehead',
  name: 'Metro Bridgehead',
  sector: 'Sector 01 — Ruined Capital Grid',
  difficulty: 'Extreme',
  biome: 'urban',
  defaultWeather: 'clear',
  description: 'War-torn capital highway weaving through city blocks under 3 converging jet strike lanes.',
  cols: 24,
  rows: 14,
  tileSize: 48,
  roadWaypoints: [
    { col: 0, row: 7 },
    { col: 4, row: 7 },
    { col: 4, row: 2 },
    { col: 9, row: 2 },
    { col: 9, row: 11 },
    { col: 13, row: 11 },
    { col: 13, row: 3 },
    { col: 18, row: 3 },
    { col: 18, row: 10 },
    { col: 21, row: 10 },
    { col: 21, row: 7 },
    { col: 23, row: 7 },
  ],
  airCorridors: [
    [
      { x: -0.4, y: 1.5 },
      { x: 11.5, y: 3.6 },
      { x: 23.5, y: 7.5 },
    ],
    [
      { x: -0.4, y: 7.2 },
      { x: 11.5, y: 7.4 },
      { x: 23.5, y: 7.5 },
    ],
    [
      { x: -0.4, y: 12.6 },
      { x: 13.5, y: 9.8 },
      { x: 23.5, y: 7.5 },
    ],
  ],
  obstacles: [
    { col: 1, row: 1, kind: 'ruins' },
    { col: 2, row: 1, kind: 'ruins' },
    { col: 1, row: 3, kind: 'crater' },
    { col: 1, row: 10, kind: 'ruins' },
    { col: 2, row: 10, kind: 'ruins' },
    { col: 2, row: 11, kind: 'crater' },
    { col: 6, row: 5, kind: 'ruins' },
    { col: 7, row: 6, kind: 'ruins' },
    { col: 6, row: 10, kind: 'water' },
    { col: 7, row: 10, kind: 'water' },
    { col: 11, row: 5, kind: 'ruins' },
    { col: 11, row: 7, kind: 'crater' },
    { col: 15, row: 6, kind: 'ruins' },
    { col: 16, row: 7, kind: 'ruins' },
    { col: 15, row: 12, kind: 'ruins' },
    { col: 20, row: 1, kind: 'ruins' },
    { col: 22, row: 1, kind: 'ruins' },
    { col: 22, row: 12, kind: 'ruins' },
  ],
};

export const MAP_LIST: MapConfig[] = [
  EASTERN_PLAINS_MAP,
  DANUBE_CROSSING_MAP,
  ARCTIC_RIDGE_MAP,
  RED_SAND_GORGE_MAP,
  METRO_BRIDGEHEAD_MAP,
];

export function buildMapGrid(map: MapConfig): {
  grid: TileType[][];
  roadPathPixels: Vec2[];
  airPathsPixels: Vec2[][];
} {
  const grid: TileType[][] = Array.from({ length: map.rows }, () =>
    Array.from({ length: map.cols }, () => 'build_zone' as TileType)
  );

  for (const obs of map.obstacles) {
    if (obs.row >= 0 && obs.row < map.rows && obs.col >= 0 && obs.col < map.cols) {
      grid[obs.row][obs.col] = 'terrain';
    }
  }

  for (let i = 0; i < map.roadWaypoints.length - 1; i++) {
    const a = map.roadWaypoints[i];
    const b = map.roadWaypoints[i + 1];
    const dc = Math.sign(b.col - a.col);
    const dr = Math.sign(b.row - a.row);
    let c = a.col;
    let r = a.row;
    while (true) {
      grid[r][c] = 'road';
      if (c === b.col && r === b.row) break;
      c += dc;
      r += dr;
    }
  }

  const start = map.roadWaypoints[0];
  const end = map.roadWaypoints[map.roadWaypoints.length - 1];
  grid[start.row][start.col] = 'spawn';
  grid[end.row][end.col] = 'hq';

  const half = map.tileSize / 2;
  const roadPathPixels: Vec2[] = [
    { x: -map.tileSize * 0.35, y: start.row * map.tileSize + half },
    ...map.roadWaypoints.map((wp) => ({
      x: wp.col * map.tileSize + half,
      y: wp.row * map.tileSize + half,
    })),
  ];

  const airPathsPixels: Vec2[][] = map.airCorridors.map((corridor) =>
    corridor.map((pt) => ({
      x: pt.x * map.tileSize,
      y: pt.y * map.tileSize,
    }))
  );

  return { grid, roadPathPixels, airPathsPixels };
}
