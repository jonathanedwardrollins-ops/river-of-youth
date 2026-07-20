import Phaser from 'phaser';
import { C } from './Palette';
import { addMapSheet, addMapTexture, flipMap, makeCanvas, CharPalette } from './PixelArt';
import { Rng } from '../core/Rng';

/**
 * Generates every texture in the game at boot. Original placeholder pixel
 * art, palette-matched to the RoY Assets reference sheets.
 */

// ---------------------------------------------------------------- palettes

const PLAYER_PAL: CharPalette = {
  k: C.outline,
  h: C.hat,
  H: C.hatHi,
  s: C.skin,
  S: C.skinShadow,
  e: C.black,
  w: C.shirt,
  W: C.shirtShadow,
  v: C.vest,
  p: C.pants,
  b: C.black,
  f: C.foam,
  o: C.woodMid,
  O: C.woodLight
};

const CREATURE_PAL: CharPalette = {
  k: C.outline,
  d: C.piranhaDark,
  p: C.piranha,
  b: C.piranhaBelly,
  f: C.finRed,
  e: C.eyeRed,
  w: C.wing,
  m: C.mosquito,
  G: C.crocLight,
  g: C.croc,
  D: C.crocDark,
  y: C.crocBelly,
  r: C.mouthRed,
  t: C.toothWhite,
  F: C.foam
};

const ITEM_PAL: CharPalette = {
  k: C.outline,
  w: C.wood,
  m: C.woodMid,
  l: C.woodLight,
  h: C.woodHi,
  r: C.berryRed,
  g: C.leafGreen,
  G: C.coconutHusk,
  n: C.coconutDark,
  c: C.cloth,
  C: C.clothShadow,
  s: C.metal,
  S: C.metalDark,
  o: C.coin,
  O: C.coinHi,
  R: C.rope,
  f: C.flowerWhite
};

// ---------------------------------------------------------------- player

const PLAYER_DOWN_IDLE = [
  '...hhhhhh...',
  '..hHHHHHHh..',
  '..hHHHHHHh..',
  '.hhhhhhhhhh.',
  '..ssssssss..',
  '..seSssSes..',
  '..ssssssss..',
  '.wwwwwwwwww.',
  '.swvwwwwvws.',
  '.swvwwwwvws.',
  '..wvwwwwvw..',
  '..pppppppp..',
  '..ppp..ppp..',
  '..ppp..ppp..',
  '..bbb..bbb..',
  '............'
];

const PLAYER_DOWN_WALK_A = PLAYER_DOWN_IDLE.slice(0, 12).concat([
  '.ppp...ppp..',
  '.ppp....ppp.',
  '.bbb....bbb.',
  '............'
]);

const PLAYER_DOWN_WALK_B = PLAYER_DOWN_IDLE.slice(0, 12).concat([
  '..ppp...ppp.',
  '.ppp....ppp.',
  '.bbb....bbb.',
  '............'
]);

const PLAYER_UP_IDLE = [
  '...hhhhhh...',
  '..hHHHHHHh..',
  '..hHHHHHHh..',
  '.hhhhhhhhhh.',
  '..hhhhhhhh..',
  '..hhhhhhhh..',
  '..ssssssss..',
  '.wwwwwwwwww.',
  '.swvwwwwvws.',
  '.swvwwwwvws.',
  '..wvwwwwvw..',
  '..pppppppp..',
  '..ppp..ppp..',
  '..ppp..ppp..',
  '..bbb..bbb..',
  '............'
];

const PLAYER_UP_WALK_A = PLAYER_UP_IDLE.slice(0, 12).concat([
  '.ppp...ppp..',
  '.ppp....ppp.',
  '.bbb....bbb.',
  '............'
]);
const PLAYER_UP_WALK_B = PLAYER_UP_IDLE.slice(0, 12).concat([
  '..ppp...ppp.',
  '.ppp....ppp.',
  '.bbb....bbb.',
  '............'
]);

const PLAYER_SIDE_IDLE = [
  '...hhhhhh...',
  '..hHHHHHH...',
  '..hHHHHHH...',
  '..hhhhhhhhh.',
  '...ssssss...',
  '...sSssses..',
  '...ssssss...',
  '..wwwwwwww..',
  '..vwwwwwws..',
  '..vwwwwwws..',
  '...wwwwww...',
  '...pppppp...',
  '...pp.pp....',
  '...pp.pp....',
  '...bb.bb....',
  '............'
];

const PLAYER_SIDE_WALK_A = PLAYER_SIDE_IDLE.slice(0, 12).concat([
  '..pp...pp...',
  '..pp....pp..',
  '..bb....bb..',
  '............'
]);
const PLAYER_SIDE_WALK_B = PLAYER_SIDE_IDLE.slice(0, 12).concat([
  '....pppp....',
  '....pp.pp...',
  '....bb.bb...',
  '............'
]);

const PLAYER_SWIM_A = [
  '............',
  '............',
  '...hhhhhh...',
  '..hHHHHHHh..',
  '.hhhhhhhhhh.',
  '..ssssssss..',
  '..seSssSes..',
  'F.wwwwwwww.F',
  'FFwwwwwwwwFF',
  '.FFFFFFFFFF.',
  '..FF.FF.FF..',
  '............'
];

const PLAYER_SWIM_B = [
  '............',
  '............',
  '...hhhhhh...',
  '..hHHHHHHh..',
  '.hhhhhhhhhh.',
  '..ssssssss..',
  '..seSssSes..',
  '.FwwwwwwwwF.',
  'F.wwwwwwww.F',
  'FFFFFFFFFFFF',
  '.FF..FF..FF.',
  '............'
];

const PLAYER_DEAD = [
  '............',
  '............',
  '............',
  '............',
  '............',
  '..hhhh......',
  '.hHHHHhssww.',
  'hhhhhhhsswww',
  '.wwwwwwwwppb',
  '.wwwwwwwwppb',
  '............',
  '............'
];

// ---------------------------------------------------------------- creatures

const PIRANHA_A = [
  '..kkkk......',
  '.kppppk..k..',
  'kpdpppekkfk.',
  'kppppppkkfk.',
  '.kbbbbk..k..',
  '..kkkk......'
];
const PIRANHA_B = [
  '..kkkk......',
  '.kppppk.k...',
  'kpdpppekfk..',
  'kppppppkfk..',
  '.kbbbbk.k...',
  '..kkkk......'
];
const PIRANHA_BITE = [
  '..kkkk......',
  '.kpppptk.k..',
  'kpdppr.kkfk.',
  'kppppr.kkfk.',
  '.kbbbbtk.k..',
  '..kkkk......'
];

const MOSQUITO_A = [
  '.ww....ww.',
  '..ww..ww..',
  '...kmmk...',
  '..kmmmmk..',
  '...kmmk...',
  '....kk....',
  '....kk....',
  '.....k....',
  '..........',
  '..........'
];
const MOSQUITO_B = [
  '..........',
  '.ww....ww.',
  '..wwkmmkww',
  '..kmmmmk..',
  '...kmmk...',
  '....kk....',
  '....kk....',
  '.....k....',
  '..........',
  '..........'
];

const BOAR_A = [
  '................',
  '....kkkkkkkk....',
  '..kkhhhhhhhhkk..',
  '.khhHhhhhhhhhhk.',
  '.khhhhhhhhhhkek.',
  '.khhhhhhhhhhhhk.',
  '..khhhhhhhhhhkt.',
  '...khhk..khhk...',
  '...kkk...kkk....',
  '................'
];
const BOAR_B = [
  '................',
  '....kkkkkkkk....',
  '..kkhhhhhhhhkk..',
  '.khhHhhhhhhhhhk.',
  '.khhhhhhhhhhkek.',
  '.khhhhhhhhhhhhk.',
  '..khhhhhhhhhhkt.',
  '..khhk....khhk..',
  '..kkk.....kkk...',
  '................'
];

// Coiled tree snake (guards the timber), strike frame extends the head.
const SNAKE_A = [
  '..........',
  '..kkkk....',
  '.kggGgk...',
  '.kgkkggk..',
  '.kggggggk.',
  '..kkkkgek.',
  '......kk..',
  '..........'
];
const SNAKE_B = [
  '..........',
  '..kkkk....',
  '.kggGgk...',
  '.kgkkggk..',
  '.kgggggggk',
  '..kkkkkgek',
  '..........',
  '..........'
];

const FISH_A = [
  '..........',
  '...kkkkk..',
  '.kkyyyyyk.',
  'kyyyyyyek.',
  '.kkyyyyyk.',
  '...kkkkk..'
];
const FISH_B = [
  '..........',
  '...kkkkk..',
  '.kyyyyyyk.',
  'kkyyyyyek.',
  '.kyyyyyyk.',
  '...kkkkk..'
];

const CROC_SWIM_A = [
  '................................',
  '....GG..GG..GG..................',
  '..DggggggggggggggggggggDD.......',
  '.DgggGgggGgggGgggGgggggggDDkk...',
  '.DgggggggggggggggggggggggggggD..',
  '..DyyyyyyyyyyyyyyyyyyyyyyyyyD...',
  '...DDDDDDDDDDDDDDDDDDDDDDDD.....',
  '................................'
];
const CROC_SWIM_B = [
  '................................',
  '......GG..GG..GG................',
  '..DggggggggggggggggggggDD.......',
  '.DgggGgggGgggGgggGgggggggDDkk...',
  '.DgggggggggggggggggggggggggggD..',
  '..DyyyyyyyyyyyyyyyyyyyyyyyyyD...',
  '...DDDDDDDDDDDDDDDDDDDDDDDD.....',
  '................................'
];
const CROC_BITE = [
  '.........................ttt....',
  '....GG..GG..GG.........DDttt....',
  '..DggggggggggggggggggDDgggg.....',
  '.DgggGgggGgggGgggGgggggrrrr.....',
  '.DggggggggggggggggggggggrrrrD...',
  '..DyyyyyyyyyyyyyyyyyyyyDDttt....',
  '...DDDDDDDDDDDDDDDDDDDDD.ttt....',
  '................................'
];

// ---------------------------------------------------------------- trader

// Frontier trade stand (striped awning, counter, raccoon-capped trader)
// drawn procedurally for reliability.
function makeTraderStand(scene: Phaser.Scene): void {
  const w = 44,
    h = 36;
  const [canvas, ctx] = makeCanvas(w, h);
  // Rear posts
  ctx.fillStyle = C.woodDark;
  ctx.fillRect(3, 5, 3, 26);
  ctx.fillRect(w - 6, 5, 3, 26);
  // Awning
  for (let x = 1; x < w - 1; x++) {
    const stripe = Math.floor(x / 4) % 2 === 0;
    ctx.fillStyle = stripe ? C.foam : C.waterLight;
    ctx.fillRect(x, 1, 1, 6);
    if (x % 4 === 1) ctx.fillRect(x, 7, 1, 1); // scalloped edge
  }
  ctx.fillStyle = C.outline;
  ctx.fillRect(0, 0, w, 1);
  ctx.fillRect(0, 7, w, 1);
  // Back wall
  ctx.fillStyle = C.wood;
  ctx.fillRect(6, 8, w - 12, 14);
  ctx.fillStyle = C.woodDark;
  for (let y = 10; y < 22; y += 4) ctx.fillRect(6, y, w - 12, 1);
  // Trader: raccoon cap, face, vest
  const cx = Math.floor(w / 2);
  ctx.fillStyle = C.raccoonDark;
  ctx.fillRect(cx - 4, 9, 8, 2);
  ctx.fillStyle = C.raccoon;
  ctx.fillRect(cx - 4, 10, 8, 2);
  ctx.fillStyle = C.raccoonDark; // ears
  ctx.fillRect(cx - 5, 8, 2, 2);
  ctx.fillRect(cx + 3, 8, 2, 2);
  ctx.fillStyle = C.skin;
  ctx.fillRect(cx - 3, 12, 6, 5);
  ctx.fillStyle = C.black; // eyes
  ctx.fillRect(cx - 2, 13, 1, 1);
  ctx.fillRect(cx + 1, 13, 1, 1);
  ctx.fillStyle = C.vest;
  ctx.fillRect(cx - 4, 17, 8, 4);
  // Wares on the counter shelf
  ctx.fillStyle = C.coin;
  ctx.fillRect(9, 19, 2, 2);
  ctx.fillStyle = C.cloth;
  ctx.fillRect(w - 12, 19, 3, 2);
  ctx.fillStyle = C.berryRed;
  ctx.fillRect(13, 19, 2, 2);
  // Counter
  ctx.fillStyle = C.woodLight;
  ctx.fillRect(2, 22, w - 4, 2);
  ctx.fillStyle = C.woodMid;
  ctx.fillRect(2, 24, w - 4, 5);
  ctx.fillStyle = C.woodDark;
  ctx.fillRect(2, 29, w - 4, 2);
  for (let x = 6; x < w - 4; x += 6) ctx.fillRect(x, 24, 1, 5);
  // Legs
  ctx.fillStyle = C.woodDark;
  ctx.fillRect(4, 31, 3, 5);
  ctx.fillRect(w - 7, 31, 3, 5);
  // Hanging lantern
  ctx.fillStyle = C.woodDark;
  ctx.fillRect(1, 8, 1, 4);
  ctx.fillStyle = C.fireHi;
  ctx.fillRect(0, 12, 3, 3);
  ctx.fillStyle = C.fire;
  ctx.fillRect(1, 13, 1, 1);
  scene.textures.addCanvas('trader-stand', canvas);
}

// ---------------------------------------------------------------- items (10x10)

const ITEM_MAPS: Record<string, string[]> = {
  'item-wood': [
    '..........',
    '..kkkkkk..',
    '.kmllllmk.',
    'khwmmmmwlk',
    'khwmmmmwlk',
    '.kmllllmk.',
    '..kkkkkk..',
    '..........',
    '..........',
    '..........'
  ],
  'item-food': [
    '....g.....',
    '...gg.....',
    '..krrk....',
    '.krrrrk...',
    '.krrrrkk..',
    '..krrkrrk.',
    '...kkrrrk.',
    '.....krk..',
    '..........',
    '..........'
  ],
  'item-coconut': [
    '..........',
    '...kkkk...',
    '..kGGGGk..',
    '.kGGnGGGk.',
    '.kGnnnGGk.',
    '.kGGnGGGk.',
    '..kGGGGk..',
    '...kkkk...',
    '..........',
    '..........'
  ],
  'item-cloth': [
    '..........',
    '.kkkkkkk..',
    '.kcccccck.',
    '.kcCccCck.',
    '.kccCccck.',
    '.kcCccCck.',
    '.kcccccck.',
    '.kkkkkkk..',
    '..........',
    '..........'
  ],
  'item-oar': [
    '.......mm.',
    '......mm..',
    '.....mm...',
    '....mm....',
    '...mm.....',
    '..lll.....',
    '.lllll....',
    '.lllll....',
    '..lll.....',
    '..........'
  ],
  'item-sword': [
    '.......ss.',
    '......sss.',
    '.....sss..',
    '....sss...',
    '...sss....',
    '..sss.....',
    '.Rss......',
    'mR........',
    'km........',
    '..........'
  ],
  'item-arrow': [
    '.......ss.',
    '......ssk.',
    '.....mk...',
    '....mk....',
    '...mk.....',
    '..mk......',
    '.fk.......',
    'ff........',
    '..........',
    '..........'
  ],
  'item-bow': [
    '...mmm....',
    '..m...m...',
    '.m.....m..',
    '.m.....R..',
    '.m.....R..',
    '.m.....m..',
    '..m...m...',
    '...mmm....',
    '..........',
    '..........'
  ],
  'item-crossbow': [
    '..........',
    '.s..m..s..',
    '..s.m.s...',
    '...sms....',
    '.mmmmmmm..',
    '....m.....',
    '....m.....',
    '....m.....',
    '..........',
    '..........'
  ],
  'item-sail': [
    '.m........',
    '.mcc......',
    '.mcccc....',
    '.mcccccc..',
    '.mcCcCcc..',
    '.mcccc....',
    '.mcc......',
    '.m........',
    '.m........',
    '..........'
  ],
  'item-hatchet': [
    '..sss.....',
    '.sssss....',
    '.ssskm....',
    '..skm.....',
    '...mk.....',
    '....mk....',
    '.....mk...',
    '......mk..',
    '.......m..',
    '..........'
  ],
  'item-dynamite': [
    '....R.....',
    '...R......',
    '..kkk.....',
    '.krrrk....',
    '.krrrk....',
    '.krrrk....',
    '.krrrk....',
    '..kkk.....',
    '..........',
    '..........'
  ],
  'item-cannonball': [
    '..........',
    '...kkk....',
    '..kSSSk...',
    '.kSSsSSk..',
    '.kSSSSSk..',
    '..kSSSk...',
    '...kkk....',
    '..........',
    '..........',
    '..........'
  ],
  'item-gold': [
    '..........',
    '...kkk....',
    '..kOOok...',
    '.kOOOOok..',
    '.koOOoook.',
    '..kooook..',
    '...kkkk...',
    '..........',
    '..........',
    '..........'
  ],
  'item-lantern': [
    '...kkk....',
    '....R.....',
    '...kkk....',
    '..khhhk...',
    '..khhhk...',
    '..khhhk...',
    '...kkk....',
    '..........',
    '..........',
    '..........'
  ],
  'item-mast': [
    '....mm....',
    '.RRRmmRRR.',
    '....mm....',
    '....mm....',
    '....mm....',
    '....mm....',
    '....mm....',
    '....mm....',
    '....mm....',
    '..........'
  ],
  'item-cannon': [
    '..........',
    '..kkkkkk..',
    '.kSSSSSSk.',
    '.kSsSSSSkk',
    '.kSSSSSSk.',
    '..kkkkkk..',
    '...m..m...',
    '..mm..mm..',
    '..........',
    '..........'
  ],
  'item-coin': [
    '..........',
    '...kkkk...',
    '..koooOk..',
    '.koOooook.',
    '.koooOook.',
    '.kooooOok.',
    '..kooook..',
    '...kkkk...',
    '..........',
    '..........'
  ]
};

const PROJ_MAPS: Record<string, string[]> = {
  'proj-arrow': ['..........', 'ffmmmmmmss', '..........'],
  'proj-bolt': ['........', 'SSmmmmss', '........']
};

// Personal armor icons (hat / shirt / shoes), leather browns.
const ARMOR_MAPS: Record<string, string[]> = {
  'armor-hat': [
    '..........',
    '...mmmm...',
    '..mllllm..',
    '..mllllm..',
    '.mmmmmmmm.',
    'mllllllllm',
    '..........',
    '..........',
    '..........',
    '..........'
  ],
  'armor-shirt': [
    '..........',
    '.mm....mm.',
    'mllm..mllm',
    'mlllmmlllm',
    'ml.llll.lm',
    '..llllll..',
    '..llllll..',
    '..llllll..',
    '..mmmmmm..',
    '..........'
  ],
  'armor-shoes': [
    '..........',
    '..........',
    '..........',
    '.mm...mm..',
    '.mlm..mlm.',
    '.mlm..mlm.',
    '.mllm.mllm',
    '.kkkk.kkkk',
    '..........',
    '..........'
  ]
};

// ---------------------------------------------------------------- ui bits

const UI_PAL: CharPalette = {
  k: C.outline,
  r: C.heartRed,
  R: C.heartHi,
  o: C.coin,
  O: C.coinHi,
  y: C.fireHi,
  Y: C.fire,
  w: C.foam,
  n: '#c8cede',
  m: '#9aa7c4'
};

const HEART = [
  '.kk..kk.',
  'kRrkkrrk',
  'kRrrrrrk',
  'krrrrrrk',
  '.krrrrk.',
  '..krrk..',
  '...kk...',
  '........'
];

const HEART_EMPTY = [
  '.kk..kk.',
  'k..kk..k',
  'k......k',
  'k......k',
  '.k....k.',
  '..k..k..',
  '...kk...',
  '........'
];

const SUN = [
  '....y.....',
  '.y..Y..y..',
  '..yYYYy...',
  '..YYyYY...',
  'yYYyyyYYy.',
  '..YYyYY...',
  '..yYYYy...',
  '.y..Y..y..',
  '....y.....',
  '..........'
];

const MOON = [
  '..........',
  '...nnnn...',
  '..nnnm....',
  '.nnnm.....',
  '.nnnm.....',
  '.nnnnm....',
  '..nnnnmm..',
  '...nnnn...',
  '..........',
  '..........'
];

// ---------------------------------------------------------------- generation

export function generateAllTextures(scene: Phaser.Scene, seed: number): void {
  const rng = new Rng(seed ^ 0x9e3779b9);

  // Player (default look; armored looks are generated on demand)
  generatePlayerSet(scene, '');
  addMapTexture(scene, 'player-dead', PLAYER_DEAD, PLAYER_PAL);

  // Creatures
  addMapSheet(scene, 'piranha', [PIRANHA_A, PIRANHA_B, PIRANHA_BITE], { ...CREATURE_PAL, t: C.toothWhite });
  addMapSheet(scene, 'mosquito', [MOSQUITO_A, MOSQUITO_B], CREATURE_PAL);
  addMapSheet(scene, 'croc', [CROC_SWIM_A, CROC_SWIM_B, CROC_BITE], CREATURE_PAL);
  addMapSheet(scene, 'boar', [BOAR_A, BOAR_B], { ...CREATURE_PAL, h: C.hat, H: C.hatHi, t: C.toothWhite });
  addMapSheet(scene, 'fish', [FISH_A, FISH_B], CREATURE_PAL);
  addMapSheet(scene, 'snake', [SNAKE_A, SNAKE_B], CREATURE_PAL);

  // Trader
  makeTraderStand(scene);

  // Items + projectiles
  for (const [key, map] of Object.entries(ITEM_MAPS)) addMapTexture(scene, key, map, ITEM_PAL);
  for (const [key, map] of Object.entries(PROJ_MAPS)) addMapTexture(scene, key, map, ITEM_PAL);
  for (const [key, map] of Object.entries(ARMOR_MAPS)) addMapTexture(scene, key, map, ITEM_PAL);

  // Copper and silver nuggets: the gold shape in different metals.
  addMapTexture(scene, 'item-copper', ITEM_MAPS['item-gold'], {
    ...ITEM_PAL,
    o: '#a05a2c',
    O: '#c87d4a'
  });
  addMapTexture(scene, 'item-silver', ITEM_MAPS['item-gold'], {
    ...ITEM_PAL,
    o: '#9aa0a4',
    O: '#d2d8dc'
  });

  // Ore shimmer: a soft sparkle you can't identify until lantern light hits it.
  addMapSheet(
    scene,
    'shimmer',
    [
      [
        '....w....',
        '....w....',
        '.........',
        'w...s...w',
        '...sss...',
        'w...s...w',
        '.........',
        '....w....',
        '....w....'
      ],
      [
        '.........',
        '..w...w..',
        '.........',
        '....s....',
        '...sss...',
        '....s....',
        '.........',
        '..w...w..',
        '.........'
      ]
    ],
    { w: C.foam, s: C.fireHi }
  );

  // Armor display stand (Thayne's prop): a dressed mannequin.
  {
    const [c, ctx] = makeCanvas(14, 20);
    ctx.fillStyle = C.woodDark;
    ctx.fillRect(6, 4, 2, 12);
    ctx.fillRect(3, 16, 8, 2);
    ctx.fillStyle = C.hat;
    ctx.fillRect(3, 0, 8, 2);
    ctx.fillRect(5, 2, 4, 1);
    ctx.fillStyle = C.woodLight;
    ctx.fillRect(3, 5, 8, 6);
    ctx.fillStyle = C.woodMid;
    ctx.fillRect(3, 5, 2, 6);
    ctx.fillRect(9, 5, 2, 6);
    ctx.fillStyle = C.outline;
    ctx.fillRect(4, 12, 2, 3);
    ctx.fillRect(8, 12, 2, 3);
    scene.textures.addCanvas('armor-stand', c);
  }

  // UI
  addMapTexture(scene, 'ui-heart', HEART, UI_PAL);
  addMapTexture(scene, 'ui-heart-empty', HEART_EMPTY, UI_PAL);
  addMapTexture(scene, 'ui-sun', SUN, UI_PAL);
  addMapTexture(scene, 'ui-moon', MOON, UI_PAL);

  makeWaterTiles(scene, rng);
  makeLandTiles(scene, rng);
  makeRaftTiles(scene);
  makeStructures(scene);
  makeDoodads(scene, rng);
  makeParticlesAndFx(scene);
  makeNessie(scene);
  makeFountain(scene);
}

/** The Guardian of the Fountain: serpent humps, long neck, ancient head. */
function makeNessie(scene: Phaser.Scene): void {
  const frames = 2;
  const w = 72,
    h = 44;
  const [canvas, ctx] = makeCanvas(w * frames, h);
  for (let f = 0; f < frames; f++) {
    const ox = f * w;
    const waterline = 34;
    const humpShift = f === 0 ? 0 : 5;
    // Three body humps breaking the water.
    const humps: Array<[number, number]> = [
      [14 + humpShift, 9],
      [30 - humpShift / 2, 11],
      [45 + humpShift, 8]
    ];
    for (const [hx, hr] of humps) {
      ctx.fillStyle = C.outline;
      ctx.beginPath();
      ctx.arc(ox + hx, waterline, hr + 1, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = C.croc;
      ctx.beginPath();
      ctx.arc(ox + hx, waterline, hr, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = C.crocLight;
      ctx.beginPath();
      ctx.arc(ox + hx - 2, waterline - 1, hr - 4, Math.PI, 0);
      ctx.fill();
    }
    // Neck: rises from the last hump toward the head.
    ctx.strokeStyle = C.outline;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(ox + 55, waterline);
    ctx.quadraticCurveTo(ox + 62, 18, ox + 60, 10);
    ctx.stroke();
    ctx.strokeStyle = C.croc;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(ox + 55, waterline);
    ctx.quadraticCurveTo(ox + 62, 18, ox + 60, 10);
    ctx.stroke();
    // Head
    ctx.fillStyle = C.outline;
    ctx.fillRect(ox + 55, 3, 15, 9);
    ctx.fillStyle = C.croc;
    ctx.fillRect(ox + 56, 4, 13, 7);
    ctx.fillStyle = C.crocLight;
    ctx.fillRect(ox + 56, 4, 10, 3);
    ctx.fillStyle = C.eyeRed;
    ctx.fillRect(ox + 60, 5, 2, 2);
    // Little crest fins
    ctx.fillStyle = C.crocDark;
    ctx.fillRect(ox + 57, 1, 2, 3);
    ctx.fillRect(ox + 61, 0, 2, 3);
    // Foam at the waterline
    ctx.fillStyle = C.foam;
    for (let x = 4; x < 68; x += 4) {
      if ((x + f * 2) % 8 === 0) ctx.fillRect(ox + x, waterline, 2, 1);
    }
    ctx.fillStyle = C.foamDim;
    ctx.fillRect(ox + 4, waterline + 1, 62, 1);
  }
  const tex = scene.textures.addCanvas('nessie', canvas);
  if (tex) for (let i = 0; i < frames; i++) tex.add(i, 0, i * w, 0, w, h);
}

/** The Fountain of Youth, sprung from the deep. */
function makeFountain(scene: Phaser.Scene): void {
  const frames = 2;
  const w = 34,
    h = 40;
  const [canvas, ctx] = makeCanvas(w * frames, h);
  for (let f = 0; f < frames; f++) {
    const ox = f * w;
    // Stone basin
    ctx.fillStyle = C.outline;
    ctx.fillRect(ox + 3, 30, 28, 8);
    ctx.fillStyle = C.stoneDark;
    ctx.fillRect(ox + 4, 31, 26, 6);
    ctx.fillStyle = C.stone;
    ctx.fillRect(ox + 5, 31, 24, 3);
    ctx.fillStyle = C.stoneLight;
    for (let x = 6; x < 28; x += 5) ctx.fillRect(ox + x, 31, 2, 1);
    // Water column
    ctx.fillStyle = C.waterLight;
    ctx.fillRect(ox + 15, 8, 4, 24);
    ctx.fillStyle = C.foam;
    ctx.fillRect(ox + 16, 6, 2, 26);
    // Crown spray (alternates per frame)
    ctx.fillStyle = C.foam;
    const spread = f === 0 ? 6 : 9;
    for (let i = -2; i <= 2; i++) {
      ctx.fillRect(ox + 17 + i * (spread / 2), 4 + Math.abs(i) * 2, 2, 2);
    }
    // Golden glimmer (this is no ordinary spring)
    ctx.fillStyle = C.fireHi;
    ctx.fillRect(ox + (f === 0 ? 12 : 21), 14, 1, 1);
    ctx.fillRect(ox + (f === 0 ? 22 : 11), 22, 1, 1);
    ctx.fillRect(ox + 17, f === 0 ? 2 : 4, 1, 1);
    // Basin pool
    ctx.fillStyle = C.waterLight;
    ctx.fillRect(ox + 6, 32, 22, 2);
  }
  const tex = scene.textures.addCanvas('fountain', canvas);
  if (tex) for (let i = 0; i < frames; i++) tex.add(i, 0, i * w, 0, w, h);
}

// On-deck structures, drawn top-down.
function makeStructures(scene: Phaser.Scene): void {
  // Steering wheel: ring + spokes + hub.
  {
    const [c, ctx] = makeCanvas(14, 14);
    ctx.strokeStyle = C.woodHi;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(7, 7, 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = C.woodLight;
    ctx.lineWidth = 1;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(7 - Math.cos(a) * 6.4, 7 - Math.sin(a) * 6.4);
      ctx.lineTo(7 + Math.cos(a) * 6.4, 7 + Math.sin(a) * 6.4);
      ctx.stroke();
    }
    ctx.fillStyle = C.woodDark;
    ctx.fillRect(5.5, 5.5, 3, 3);
    scene.textures.addCanvas('structure-wheel', c);
  }
  // Mast: thick pole seen from above with a rope collar.
  {
    const [c, ctx] = makeCanvas(12, 12);
    ctx.fillStyle = C.outline;
    ctx.beginPath();
    ctx.arc(6, 6, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.woodMid;
    ctx.beginPath();
    ctx.arc(6, 6, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.woodHi;
    ctx.fillRect(4, 4, 2, 2);
    ctx.strokeStyle = C.rope;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(6, 6, 4.4, 0.4, 2.2);
    ctx.stroke();
    scene.textures.addCanvas('structure-mast', c);
  }
  // Mast + rigged sail: pole with a boom and cloth swept to one side.
  {
    const [c, ctx] = makeCanvas(18, 16);
    ctx.strokeStyle = C.wood;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(6, 8);
    ctx.lineTo(16, 4);
    ctx.stroke();
    ctx.fillStyle = C.cloth;
    ctx.beginPath();
    ctx.moveTo(6, 8);
    ctx.lineTo(16, 4);
    ctx.lineTo(15, 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = C.clothShadow;
    ctx.fillRect(10, 7, 3, 2);
    ctx.fillStyle = C.outline;
    ctx.beginPath();
    ctx.arc(6, 8, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.woodMid;
    ctx.beginPath();
    ctx.arc(6, 8, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.woodHi;
    ctx.fillRect(4, 6, 2, 2);
    scene.textures.addCanvas('structure-sailrig', c);
  }
  // Cannon: barrel on a wooden carriage, pointing downstream.
  {
    const [c, ctx] = makeCanvas(15, 11);
    ctx.fillStyle = C.wood;
    ctx.fillRect(2, 2, 6, 7);
    ctx.fillStyle = C.woodDark;
    ctx.fillRect(2, 2, 6, 1);
    ctx.fillRect(2, 8, 6, 1);
    ctx.fillStyle = C.outline;
    ctx.fillRect(3, 4, 11, 3);
    ctx.fillStyle = C.metalDark;
    ctx.fillRect(4, 4, 10, 2);
    ctx.fillStyle = C.metal;
    ctx.fillRect(4, 4, 8, 1);
    ctx.fillStyle = C.outline;
    ctx.fillRect(14, 4, 1, 3);
    scene.textures.addCanvas('structure-cannon', c);
  }
  // Lantern: short post with a warm-lit lamp box.
  {
    const [c, ctx] = makeCanvas(9, 12);
    ctx.fillStyle = C.outline;
    ctx.fillRect(3, 0, 3, 1);
    ctx.fillRect(2, 1, 5, 5);
    ctx.fillStyle = C.fireHi;
    ctx.fillRect(3, 2, 3, 3);
    ctx.fillStyle = C.fire;
    ctx.fillRect(4, 3, 1, 1);
    ctx.fillStyle = C.woodDark;
    ctx.fillRect(4, 6, 1, 4);
    ctx.fillRect(2, 10, 5, 2);
    scene.textures.addCanvas('structure-lantern', c);
  }
  // Auto crossbow: bow arms on a swivel base.
  {
    const [c, ctx] = makeCanvas(14, 12);
    ctx.fillStyle = C.woodDark;
    ctx.fillRect(4, 4, 5, 5);
    ctx.strokeStyle = C.woodMid;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(9, 6, 5, -Math.PI / 2.4, Math.PI / 2.4);
    ctx.stroke();
    ctx.strokeStyle = C.rope;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(10.5, 2);
    ctx.lineTo(10.5, 10);
    ctx.stroke();
    ctx.fillStyle = C.metal;
    ctx.fillRect(5, 5.5, 8, 1);
    ctx.fillStyle = C.woodHi;
    ctx.fillRect(5, 5, 2, 2);
    scene.textures.addCanvas('structure-autocrossbow', c);
  }
}

export interface PlayerLook {
  hat?: { main: string; hi: string };
  shirt?: { main: string; shadow: string };
  boots?: { main: string };
}

/**
 * Registers a full player sprite set (all directions, walk + swim) plus its
 * animations under `player-*{suffix}`. Armor purchases recolor the explorer
 * by generating a new suffixed set. Safe to call repeatedly.
 */
export function generatePlayerSet(scene: Phaser.Scene, suffix: string, look: PlayerLook = {}): void {
  if (scene.textures.exists(`player-down${suffix}`)) return;
  const pal: CharPalette = {
    ...PLAYER_PAL,
    h: look.hat?.main ?? PLAYER_PAL.h,
    H: look.hat?.hi ?? PLAYER_PAL.H,
    w: look.shirt?.main ?? PLAYER_PAL.w,
    W: look.shirt?.shadow ?? PLAYER_PAL.W,
    b: look.boots?.main ?? PLAYER_PAL.b
  };
  addMapSheet(scene, `player-down${suffix}`, [PLAYER_DOWN_IDLE, PLAYER_DOWN_WALK_A, PLAYER_DOWN_WALK_B], pal);
  addMapSheet(scene, `player-up${suffix}`, [PLAYER_UP_IDLE, PLAYER_UP_WALK_A, PLAYER_UP_WALK_B], pal);
  addMapSheet(scene, `player-side${suffix}`, [PLAYER_SIDE_IDLE, PLAYER_SIDE_WALK_A, PLAYER_SIDE_WALK_B], pal);
  addMapSheet(
    scene,
    `player-side-l${suffix}`,
    [flipMap(PLAYER_SIDE_IDLE), flipMap(PLAYER_SIDE_WALK_A), flipMap(PLAYER_SIDE_WALK_B)],
    pal
  );
  addMapSheet(scene, `player-swim${suffix}`, [PLAYER_SWIM_A, PLAYER_SWIM_B], { ...pal, F: C.foam });
  // Animations for this look.
  const mk = (key: string, tex: string, frames: number[], frameRate: number, repeat = -1) => {
    if (scene.anims.exists(key)) return;
    scene.anims.create({ key, frames: frames.map((f) => ({ key: tex, frame: f })), frameRate, repeat });
  };
  for (const dir of ['down', 'up', 'side', 'side-l']) {
    mk(`player-${dir}-walk${suffix}`, `player-${dir}${suffix}`, [1, 0, 2, 0], 8);
  }
  mk(`player-swim${suffix}`, `player-swim${suffix}`, [0, 1], 4);
}

// Water: 4 animation frames, streaks drift left.
function makeWaterTiles(scene: Phaser.Scene, rng: Rng): void {
  const frames = 4;
  const size = 16;
  const [canvas, ctx] = makeCanvas(size * frames, size);
  // Stable per-tile noise so frames only differ by streak offset.
  const speckles: Array<{ x: number; y: number; c: string }> = [];
  for (let i = 0; i < 26; i++) {
    speckles.push({
      x: rng.int(0, 15),
      y: rng.int(0, 15),
      c: rng.chance(0.5) ? C.waterDeep : C.waterLight
    });
  }
  const streaks: Array<{ x: number; y: number; len: number }> = [];
  for (let i = 0; i < 3; i++) {
    streaks.push({ x: rng.int(0, 15), y: rng.int(1, 14), len: rng.int(3, 6) });
  }
  for (let f = 0; f < frames; f++) {
    const ox = f * size;
    ctx.fillStyle = C.water;
    ctx.fillRect(ox, 0, size, size);
    for (const s of speckles) {
      ctx.fillStyle = s.c;
      ctx.fillRect(ox + s.x, s.y, 1, 1);
    }
    ctx.fillStyle = C.foamDim;
    for (const st of streaks) {
      for (let i = 0; i < st.len; i++) {
        const x = (st.x - f - i + 32) % 16;
        ctx.fillRect(ox + x, st.y, 1, 1);
      }
    }
  }
  const tex = scene.textures.addCanvas('water', canvas);
  if (tex) for (let i = 0; i < frames; i++) tex.add(i, 0, i * size, 0, size, size);

  // Foam edge strip for shorelines (horizontal, rotate when placing).
  const [ec, ectx] = makeCanvas(16, 4);
  for (let x = 0; x < 16; x++) {
    ectx.fillStyle = C.foam;
    if (x % 3 !== 0) ectx.fillRect(x, 0, 1, 1);
    ectx.fillStyle = C.foamDim;
    ectx.fillRect(x, 1, 1, 1);
    if (x % 4 === 0) ectx.fillRect(x, 2, 1, 1);
  }
  scene.textures.addCanvas('foam-edge', ec);
}

function makeLandTiles(scene: Phaser.Scene, rng: Rng): void {
  // Grass variants
  for (let v = 0; v < 3; v++) {
    const [c, ctx] = makeCanvas(16, 16);
    ctx.fillStyle = C.grass;
    ctx.fillRect(0, 0, 16, 16);
    for (let i = 0; i < 30; i++) {
      ctx.fillStyle = rng.chance(0.5) ? C.grassDark : C.grassLight;
      ctx.fillRect(rng.int(0, 15), rng.int(0, 15), 1, 1);
    }
    if (rng.chance(0.5)) {
      ctx.fillStyle = rng.pick([C.flowerPink, C.flowerWhite, C.flowerYellow]);
      ctx.fillRect(rng.int(2, 13), rng.int(2, 13), 1, 1);
    }
    scene.textures.addCanvas(`grass-${v}`, c);
  }
  // Dirt / sand shoreline strip tile
  for (let v = 0; v < 2; v++) {
    const [c, ctx] = makeCanvas(16, 16);
    ctx.fillStyle = C.dirt;
    ctx.fillRect(0, 0, 16, 16);
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = rng.chance(0.5) ? C.dirtDark : C.dirtLight;
      ctx.fillRect(rng.int(0, 15), rng.int(0, 15), 1, 1);
    }
    scene.textures.addCanvas(`dirt-${v}`, c);
  }
}

function makeRaftTiles(scene: Phaser.Scene): void {
  // 4 damage states: 0 = intact … 3 = heavy damage.
  const [canvas, ctx] = makeCanvas(16 * 4, 16);
  for (let state = 0; state < 4; state++) {
    const ox = state * 16;
    ctx.fillStyle = C.woodMid;
    ctx.fillRect(ox, 0, 16, 16);
    // Horizontal planks
    for (let p = 0; p < 4; p++) {
      const y = p * 4;
      ctx.fillStyle = C.woodDark;
      ctx.fillRect(ox, y, 16, 1);
      ctx.fillStyle = p % 2 === 0 ? C.woodLight : C.woodMid;
      ctx.fillRect(ox, y + 1, 16, 2);
      ctx.fillStyle = C.wood;
      ctx.fillRect(ox, y + 3, 16, 1);
      // Nail heads
      ctx.fillStyle = C.woodHi;
      ctx.fillRect(ox + (p % 2 === 0 ? 2 : 12), y + 1, 1, 1);
    }
    // Damage cracks
    ctx.fillStyle = C.outline;
    if (state >= 1) {
      ctx.fillRect(ox + 4, 2, 1, 3);
      ctx.fillRect(ox + 5, 4, 1, 2);
      ctx.fillRect(ox + 11, 9, 1, 3);
    }
    if (state >= 2) {
      ctx.fillRect(ox + 8, 5, 2, 1);
      ctx.fillRect(ox + 9, 6, 2, 2);
      ctx.fillRect(ox + 2, 11, 3, 1);
      ctx.fillRect(ox + 13, 3, 1, 4);
    }
    if (state >= 3) {
      ctx.fillRect(ox + 6, 8, 4, 3);
      ctx.fillRect(ox + 1, 1, 2, 2);
      ctx.fillRect(ox + 12, 12, 3, 2);
      ctx.fillStyle = C.woodDark;
      ctx.fillRect(ox + 7, 9, 2, 1);
    }
  }
  const tex = scene.textures.addCanvas('raft-tile', canvas);
  if (tex) for (let i = 0; i < 4; i++) tex.add(i, 0, i * 16, 0, 16, 16);

  // Reinforced planks: darker timber with iron strapping, same damage frames.
  const [sc2, sctx2] = makeCanvas(16 * 4, 16);
  for (let state = 0; state < 4; state++) {
    const ox = state * 16;
    sctx2.fillStyle = C.wood;
    sctx2.fillRect(ox, 0, 16, 16);
    for (let p = 0; p < 4; p++) {
      const y = p * 4;
      sctx2.fillStyle = C.woodDark;
      sctx2.fillRect(ox, y, 16, 1);
      sctx2.fillStyle = p % 2 === 0 ? C.woodMid : C.wood;
      sctx2.fillRect(ox, y + 1, 16, 2);
    }
    // Iron straps down both edges
    sctx2.fillStyle = C.metalDark;
    sctx2.fillRect(ox + 1, 0, 2, 16);
    sctx2.fillRect(ox + 13, 0, 2, 16);
    sctx2.fillStyle = C.metal;
    for (let y = 2; y < 16; y += 5) {
      sctx2.fillRect(ox + 1, y, 2, 1);
      sctx2.fillRect(ox + 13, y, 2, 1);
    }
    sctx2.fillStyle = C.outline;
    if (state >= 1) {
      sctx2.fillRect(ox + 5, 3, 1, 3);
      sctx2.fillRect(ox + 10, 9, 1, 3);
    }
    if (state >= 2) {
      sctx2.fillRect(ox + 7, 5, 2, 2);
      sctx2.fillRect(ox + 4, 11, 3, 1);
    }
    if (state >= 3) {
      sctx2.fillRect(ox + 6, 8, 4, 3);
      sctx2.fillRect(ox + 11, 2, 2, 2);
    }
  }
  const tex2 = scene.textures.addCanvas('raft-tile-strong', sc2);
  if (tex2) for (let i = 0; i < 4; i++) tex2.add(i, 0, i * 16, 0, 16, 16);

  // Edge trim (drawn on sides with no neighbor): dark lashed border.
  const [ec, ectx] = makeCanvas(16, 3);
  ectx.fillStyle = C.woodDark;
  ectx.fillRect(0, 0, 16, 2);
  ectx.fillStyle = C.rope;
  for (let x = 1; x < 16; x += 4) ectx.fillRect(x, 0, 2, 3);
  scene.textures.addCanvas('raft-edge', ec);

  // Core tile marker (subtle brass ring)
  const [cc, cctx] = makeCanvas(16, 16);
  cctx.strokeStyle = C.coin;
  cctx.strokeRect(4.5, 4.5, 7, 7);
  scene.textures.addCanvas('raft-core-mark', cc);

  // Storage crate structure
  addMapTexture(
    scene,
    'structure-crate',
    [
      '.kkkkkkkkkk.',
      'kmllllllllmk',
      'kmlwwwwwwlmk',
      'kmlwllllwlmk',
      'kmlwlkklwlmk',
      'kmlwlkklwlmk',
      'kmlwllllwlmk',
      'kmlwwwwwwlmk',
      'kmllllllllmk',
      '.kkkkkkkkkk.'
    ],
    ITEM_PAL
  );

  // Floating debris piece (detached tiles)
  const [dc, dctx] = makeCanvas(14, 10);
  dctx.fillStyle = C.wood;
  dctx.fillRect(1, 2, 12, 3);
  dctx.fillRect(3, 6, 9, 2);
  dctx.fillStyle = C.woodDark;
  dctx.fillRect(1, 4, 12, 1);
  dctx.fillRect(3, 7, 9, 1);
  scene.textures.addCanvas('debris', dc);
}

function makeDoodads(scene: Phaser.Scene, rng: Rng): void {
  // Trees: canopy blob over trunk, 3 variants
  for (let v = 0; v < 3; v++) {
    const w = 22,
      h = 26;
    const [c, ctx] = makeCanvas(w, h);
    ctx.fillStyle = C.woodDark;
    ctx.fillRect(w / 2 - 2, h - 7, 4, 7);
    const cx = w / 2,
      cy = 10,
      r = 9;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = x - cx,
          dy = (y - cy) * 1.15;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < r + rng.range(-1.2, 1.2)) {
          ctx.fillStyle = d < r - 4 ? C.grassLight : rng.chance(0.4) ? C.bushDark : C.grass;
          if (rng.chance(0.12)) ctx.fillStyle = C.grassDark;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    scene.textures.addCanvas(`tree-${v}`, c);
  }
  // Pine tree
  {
    const [c, ctx] = makeCanvas(18, 28);
    ctx.fillStyle = C.woodDark;
    ctx.fillRect(8, 23, 3, 5);
    for (let y = 0; y < 22; y++) {
      const half = Math.max(1, Math.floor((y / 22) * 8));
      ctx.fillStyle = y % 3 === 0 ? C.bushDark : C.grassDark;
      ctx.fillRect(9 - half, y + 2, half * 2, 1);
    }
    scene.textures.addCanvas('tree-pine', c);
  }
  // Bush
  for (let v = 0; v < 2; v++) {
    const [c, ctx] = makeCanvas(14, 10);
    for (let i = 0; i < 60; i++) {
      const x = rng.int(1, 12),
        y = rng.int(1, 8);
      const d = Math.abs(x - 7) / 6 + Math.abs(y - 5) / 4;
      if (d < 1) {
        ctx.fillStyle = rng.chance(0.3) ? C.bushDark : rng.chance(0.5) ? C.grass : C.grassLight;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    if (rng.chance(0.6)) {
      ctx.fillStyle = C.berryRed;
      ctx.fillRect(rng.int(3, 10), rng.int(2, 6), 1, 1);
    }
    scene.textures.addCanvas(`bush-${v}`, c);
  }
  // Rock
  for (let v = 0; v < 2; v++) {
    const [c, ctx] = makeCanvas(12, 9);
    ctx.fillStyle = C.stoneDark;
    ctx.fillRect(2, 3, 8, 5);
    ctx.fillRect(3, 2, 6, 1);
    ctx.fillStyle = C.stone;
    ctx.fillRect(3, 3, 6, 3);
    ctx.fillStyle = C.stoneLight;
    ctx.fillRect(4, 3, 3, 1);
    ctx.fillStyle = C.outline;
    ctx.fillRect(2, 7, 8, 1);
    scene.textures.addCanvas(`rock-${v}`, c);
  }
  // Reeds
  {
    const [c, ctx] = makeCanvas(10, 14);
    for (let i = 0; i < 4; i++) {
      const x = 1 + i * 2 + rng.int(0, 1);
      const hgt = rng.int(7, 12);
      ctx.fillStyle = C.grassLight;
      ctx.fillRect(x, 13 - hgt, 1, hgt);
      ctx.fillStyle = C.dirtLight;
      ctx.fillRect(x, 13 - hgt, 1, 2);
    }
    scene.textures.addCanvas('reeds', c);
  }
  // Lilypad
  {
    const [c, ctx] = makeCanvas(8, 6);
    ctx.fillStyle = C.leafGreen;
    ctx.fillRect(1, 1, 6, 4);
    ctx.fillRect(0, 2, 8, 2);
    ctx.fillStyle = C.grassDark;
    ctx.fillRect(4, 2, 3, 1);
    scene.textures.addCanvas('lilypad', c);
  }
  // Rapids: churning white water ringing each rock (2-frame shimmer).
  {
    const frames = 2;
    const w = 26,
      h = 18;
    const [c, ctx] = makeCanvas(w * frames, h);
    for (let f = 0; f < frames; f++) {
      const ox = f * w;
      const cx = w / 2,
        cy = h / 2;
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2;
        // Alternate dashes per frame so the ring appears to churn.
        if ((i + f) % 2 === 0) continue;
        const rx = 10 + ((i * 7) % 3);
        const ry = 6 + ((i * 5) % 2);
        ctx.fillStyle = i % 3 === 0 ? C.foam : C.foamDim;
        ctx.fillRect(Math.round(ox + cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry), 2, 1);
      }
    }
    const tex = scene.textures.addCanvas('rapids', c);
    if (tex) for (let i = 0; i < frames; i++) tex.add(i, 0, i * w, 0, w, h);
  }

  // Mid-river rock: stone crown with a foam collar (hull hazard).
  {
    const [c, ctx] = makeCanvas(18, 14);
    ctx.fillStyle = C.foamDim;
    ctx.fillRect(1, 9, 16, 3);
    ctx.fillStyle = C.foam;
    for (let x = 1; x < 17; x += 2) ctx.fillRect(x, 9, 1, 1);
    ctx.fillStyle = C.outline;
    ctx.fillRect(3, 3, 12, 7);
    ctx.fillRect(5, 2, 8, 1);
    ctx.fillStyle = C.stoneDark;
    ctx.fillRect(4, 3, 10, 6);
    ctx.fillStyle = C.stone;
    ctx.fillRect(5, 3, 8, 4);
    ctx.fillStyle = C.stoneLight;
    ctx.fillRect(6, 3, 4, 2);
    scene.textures.addCanvas('rock-water', c);
  }
  // Driftwood
  {
    const [c, ctx] = makeCanvas(18, 7);
    ctx.fillStyle = C.wood;
    ctx.fillRect(1, 2, 16, 3);
    ctx.fillStyle = C.woodLight;
    ctx.fillRect(2, 2, 14, 1);
    ctx.fillStyle = C.woodDark;
    ctx.fillRect(1, 4, 16, 1);
    ctx.fillStyle = C.outline;
    ctx.fillRect(0, 3, 1, 2);
    ctx.fillRect(17, 2, 1, 2);
    scene.textures.addCanvas('driftwood', c);
  }
}

function makeParticlesAndFx(scene: Phaser.Scene): void {
  const px = (key: string, color: string, size = 2) => {
    const [c, ctx] = makeCanvas(size, size);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, size, size);
    scene.textures.addCanvas(key, c);
  };
  px('p-wood', C.woodMid, 2);
  px('p-splash', C.foam, 2);
  px('p-leaf', C.leafGreen, 2);
  px('p-blood', C.mouthRed, 2);
  px('p-white', '#ffffff', 1);
  px('p-buzz', C.wing, 1);

  // Rain streak
  {
    const [c, ctx] = makeCanvas(1, 5);
    ctx.fillStyle = C.foamDim;
    ctx.fillRect(0, 0, 1, 5);
    scene.textures.addCanvas('p-rain', c);
  }

  // Lantern light: stepped radial alpha, erased out of the night overlay.
  {
    const size = 120;
    const [c, ctx] = makeCanvas(size, size);
    const cx = size / 2;
    const steps: Array<[number, number]> = [
      [52, 0.35],
      [42, 0.6],
      [30, 0.85],
      [18, 1]
    ];
    for (const [r, a] of steps) {
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      ctx.beginPath();
      ctx.arc(cx, cx, r, 0, Math.PI * 2);
      ctx.fill();
    }
    scene.textures.addCanvas('light-glow', c);
  }

  // Oar swing arc (quarter arc, will be rotated toward aim)
  const [c, ctx] = makeCanvas(24, 24);
  ctx.strokeStyle = 'rgba(230,225,200,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(2, 22, 18, -Math.PI / 2.6, Math.PI / 12);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(176,140,82,0.9)';
  ctx.beginPath();
  ctx.arc(2, 22, 15, -Math.PI / 2.8, Math.PI / 14);
  ctx.stroke();
  scene.textures.addCanvas('fx-swing', c);

  // Target ring for build preview handled with graphics at runtime.

  // Shadow blob
  const [sc, sctx] = makeCanvas(12, 5);
  sctx.fillStyle = 'rgba(10,10,5,0.35)';
  sctx.fillRect(2, 1, 8, 3);
  sctx.fillRect(1, 2, 10, 1);
  scene.textures.addCanvas('shadow', sc);
}
