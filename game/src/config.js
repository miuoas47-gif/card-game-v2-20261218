// Lanternfall Duels — table layout, balance constants and the four clans.
// A clan is told apart by colour AND shape, never by text alone: Ember is a
// red triangle, Tide a blue circle, Thorn a green star, Gloom a violet diamond.

export const VIEW = { width: 1280, height: 720 };
export const LANES = 3;
export const HERO_HP = 24;
export const ENERGY_CAP = 6;
export const HAND_LIMIT = 8;
export const STARTING_HAND = 5;

export const CLANS = {
  ember: { name: 'Ember', shape: '▲', color: '#ff7a3c', deep: '#8f2d12', pale: '#ffd9b8', motto: 'Burn bright, burn first' },
  tide: { name: 'Tide', shape: '●', color: '#39b6ff', deep: '#0d4d7a', pale: '#cdefff', motto: 'The deep always returns' },
  thorn: { name: 'Thorn', shape: '✦', color: '#5ed45e', deep: '#1d5c26', pale: '#d8ffd2', motto: 'Roots remember every wound' },
  gloom: { name: 'Gloom', shape: '◆', color: '#b678ff', deep: '#46206e', pale: '#ecd9ff', motto: 'The dark keeps its promises' },
};

export const KEYWORDS = {
  swift: { label: 'Swift', blurb: 'Attacks the turn it is played' },
  aegis: { label: 'Aegis', blurb: 'Blocks the first damage it takes' },
  venom: { label: 'Venom', blurb: 'Destroys any creature it wounds' },
  leech: { label: 'Leech', blurb: 'Heals its hero for the damage it deals' },
};

export const DIFFICULTIES = {
  novice: { label: 'Novice', blurb: 'The Keeper daydreams', noise: 7, blunder: 0.3 },
  adept: { label: 'Adept', blurb: 'A fair, sharp duel', noise: 2.2, blunder: 0.08 },
  master: { label: 'Master', blurb: 'The Keeper counts every lantern', noise: 0, blunder: 0 },
};

// Board geometry shared by render, input and the screenshot staging.
export const LAYOUT = {
  laneX: [300, 548, 796], // left edge of each lane column
  laneW: 216,
  keeperBoardY: 118,
  playerBoardY: 352,
  boardCardW: 140,
  boardCardH: 178,
  handY: 548,
  handCardW: 126,
  handCardH: 168,
  keeperHandY: 14,
  endTurn: { x: 1052, y: 596, w: 196, h: 64 },
};
