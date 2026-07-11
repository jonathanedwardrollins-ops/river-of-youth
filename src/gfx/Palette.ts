/**
 * Color palette sampled from the RoY Assets reference sheets:
 * muted olive greens, deep desaturated river blues, warm frontier browns.
 */
export const C = {
  outline: '#241c12',
  black: '#15110b',

  waterDeep: '#1b3a50',
  water: '#245068',
  waterLight: '#2e6280',
  foam: '#c8dde2',
  foamDim: '#7fa3b0',

  grassDark: '#333f1e',
  grass: '#4a5a26',
  grassLight: '#66772f',
  bushDark: '#2c3a1a',
  flowerPink: '#c97a8a',
  flowerWhite: '#ddd6c0',
  flowerYellow: '#c9a53a',

  dirtDark: '#57432a',
  dirt: '#6e5636',
  dirtLight: '#8a6d46',
  sand: '#9c8354',

  woodDark: '#3f2f1c',
  wood: '#5d4527',
  woodMid: '#775a33',
  woodLight: '#94713f',
  woodHi: '#b08c52',
  rope: '#a8895a',

  stoneDark: '#4a4a44',
  stone: '#63645c',
  stoneLight: '#7f8076',

  skin: '#d9a066',
  skinShadow: '#b97f4e',
  hat: '#5d4426',
  hatHi: '#7a5c34',
  shirt: '#d5c9a8',
  shirtShadow: '#b0a483',
  vest: '#4c3a26',
  pants: '#3c3122',

  raccoon: '#8d8378',
  raccoonDark: '#5c544b',

  crocDark: '#3a4a20',
  croc: '#4e6128',
  crocLight: '#6a7d33',
  crocBelly: '#9aa063',
  mouthRed: '#8a3226',
  toothWhite: '#e8e2cf',

  piranhaDark: '#39454e',
  piranha: '#4e5a63',
  piranhaBelly: '#b0562e',
  finRed: '#8a3a26',
  eyeRed: '#c33b2b',

  mosquito: '#4a4038',
  wing: '#b9c2c4',

  coin: '#c9942e',
  coinHi: '#e8bf5e',

  cloth: '#cfc4a4',
  clothShadow: '#a89c7c',
  leafGreen: '#5d7a2e',
  berryRed: '#a83a2e',
  coconutHusk: '#6f8a3a',
  coconutDark: '#5a4630',

  metal: '#9aa0a4',
  metalDark: '#5f666b',

  fire: '#d8842e',
  fireHi: '#e8bf5e',

  uiWood: '#4a3826',
  uiWoodLight: '#6e5636',
  uiPaper: '#d8cdae',
  uiPaperDark: '#b3a686',
  uiRed: '#a83a2e',
  uiGreen: '#5d7a2e',
  night: '#0e1c33',

  heartRed: '#b0322a',
  heartHi: '#d85a4a'
} as const;

export type ColorName = keyof typeof C;

/** Parses '#rrggbb' to a Phaser-style integer. */
export function hexInt(hex: string): number {
  return parseInt(hex.slice(1), 16);
}
