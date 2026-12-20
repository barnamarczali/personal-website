/**
 * The skyline's colours, one set for night and one for day. Both sets have the
 * same shape, so the scene draws the same city in either; only the paint changes.
 *
 * Window lists (`warm`, `cool`, ...) hold lit windows at night and glass by day,
 * so a lit window at night is simply a window by day.
 */

export type Palette = {
  sky: string;
  star: { bright: string; mid: string; dim: string };
  /** The moon at night, the sun by day. */
  orb: { body: string; shade: string; mark: string };
  cloud: { base: string; body: string; top: string; rim: string };
  plane: { body: string; nav: string; strobe: string };

  hill: string;
  hillTree: string;
  hillTop: string;
  hillFar: string;
  hillFarTree: string;

  water: string;
  waterHi: string;
  glitter: string;
  /** Opacity of the city's reflection: at the waterline, and how much it fades below. */
  reflect: [number, number];
  quay: string;
  quayEdge: string;
  lampPost: string;
  lampWarm: string;
  lampCool: string;
  accent: string;

  // Budapest.
  pest: string[];
  pestRoof: string[];
  pestTrim: string;
  pestShade: string;
  pestShop: string;
  pestSpire: [string, string, string];
  warm: string[];
  pestBank: string;

  parliament: {
    lit: string;
    hi: string;
    shade: string;
    roof: string;
    roofHi: string;
    roofDark: string;
    win: string;
    embank: string;
    embankTop: string;
    dome: string;
    domeShade: string;
    lantern: string;
    tip: string;
  };

  castle: {
    bastion: string;
    bastionShade: string;
    bastionWin: string;
    church: string;
    churchShade: string;
    churchWin: string;
    tiles: string[];
    tower: string;
    towerShade: string;
    towerWin: string;
    towerCap: string;
    towerHi: string;
    spireTip: string;
    stone: string;
    stoneHi: string;
    stoneShade: string;
    terrace: string;
    roofline: string;
    win: string;
    drumWin: string;
    dome: string;
    domeShade: string;
    domeHi: string;
    finial: string;
  };

  liberty: { citadel: string; base: string; body: string; shade: string; figure: string };

  // New York.
  /** Tower bodies as [face, lit edge, shaded edge]. */
  nyc: [string, string, string][];
  nycFar: [string, string, string];
  cool: string[];
  coolDim: string[];
  mullion: string;
  antenna: string;
  waterTower: [string, string, string];
  aviation: string;
  nycBank: string;
  fdr: [string, string];

  wtc: { base: string; lit: string; mid: string; shade: string; win: string; crown: string; spire: string; beacon: string };
  empire: {
    body: string;
    pier: string;
    shade: string;
    crown: [string, string, string];
    mast: string;
    spire: string;
  };
  chrysler: { body: string; shade: string; crown: string; crownShade: string; crownWin: string; spire: string };
  parkAve: { body: string; shade: string; cap: string };
  statue: {
    plinth: string;
    pedestal: string;
    base: string;
    baseShade: string;
    baseTop: string;
    green: string;
    greenShade: string;
    crown: string;
    face: string;
    torch: [string, string];
    torchTop: string;
  };

  /** The Dohány Street Synagogue: striped brick, a rose window, and two onion-domed towers. */
  synagogue: {
    brick: string;
    band: string;
    shade: string;
    trim: string;
    dome: string;
    domeHi: string;
    domeRib: string;
    /** The Star of David on each tower: a gold that stands out against the palace behind. */
    star: string;
    win: string;
    door: string;
  };

  bridge: {
    chainStone: string;
    chainStoneShade: string;
    chainStoneHi: string;
    chain: string;
    chainHanger: string;
    bulbWarm: string;
    brookStone: string;
    brookStoneShade: string;
    brookStoneHi: string;
    cable: string;
    suspender: string;
    stay: string;
    bulbCool: string;
    pier: string;
    pierNyc: string;
    pierHi: string;
    deck: string;
    deckTop: string;
    deckUnderBp: string;
    deckUnderNyc: string;
    deckLampWarm: string;
    deckLampCool: string;
    abutment: string;
    abutmentTop: string;
    lion: string;
    lionHi: string;
    lionShade: string;
    anchorage: string;
    anchorageTop: string;
    flagPole: string;
    flagFinial: string;
    glint: string;
    leadWarm: string;
    leadCool: string;
    sparkle: string;
  };

  boat: {
    hull: string;
    deck: string;
    roof: string;
    win: string;
    ferry: string;
    ferryTop: string;
    stack: string;
    ferryWin: string;
    waterline: string;
  };
  tram: { roof: string; body: string; pole: string; win: string; light: string; wheel: string };
  cab: { roof: string; body: string; wheel: string; head: string; tail: string };
};

export const NIGHT: Palette = {
  sky: '#070c18',
  star: { bright: '#dfe5f2', mid: '#9aa6bf', dim: '#4e5a73' },
  orb: { body: '#ece6cf', shade: '#cbc4a8', mark: '#b9b296' },
  cloud: { base: '#131a28', body: '#1c2536', top: '#283246', rim: '#3d4961' },
  plane: { body: '#5b6578', nav: '#ff5d4f', strobe: '#ffffff' },

  hill: '#121c2b',
  hillTree: '#0e1724',
  hillTop: '#1a2638',
  hillFar: '#0c1422',
  hillFarTree: '#0a111d',

  water: '#091224',
  waterHi: '#22324e',
  glitter: '#ece6cf',
  reflect: [0.12, 0.42],
  quay: '#05090f',
  quayEdge: '#1a2333',
  lampPost: '#252f42',
  lampWarm: '#ffd27a',
  lampCool: '#e2ebff',
  accent: '#e58f65',

  pest: ['#221f2b', '#27232f', '#1f1c27', '#2b2633'],
  pestRoof: ['#33252e', '#382a31', '#2d222b'],
  pestTrim: '#3b3443',
  pestShade: '#15121a',
  pestShop: '#16131b',
  pestSpire: ['#2e2830', '#3a3236', '#4a3f3c'],
  warm: ['#f4c66b', '#e9a95a', '#ffd98c', '#f7cf7e', '#f0b862'],
  pestBank: '#1c1a20',

  parliament: {
    lit: '#e0c184',
    hi: '#f5dfad',
    shade: '#ad8a52',
    roof: '#86372a',
    roofHi: '#ae5338',
    roofDark: '#5c261f',
    win: '#ffe3a0',
    embank: '#2b2622',
    embankTop: '#3d3630',
    dome: '#c79f60',
    domeShade: '#9e7b48',
    lantern: '#fff3cf',
    tip: '#fff0c2',
  },

  castle: {
    bastion: '#c9c3b3',
    bastionShade: '#928c7e',
    bastionWin: '#f0d8a4',
    church: '#a89676',
    churchShade: '#7d6d52',
    churchWin: '#f0d6a0',
    tiles: ['#c98438', '#4f8a5b', '#e2c167', '#9a4a30'],
    tower: '#cdb489',
    towerShade: '#97805a',
    towerWin: '#ffe8b5',
    towerCap: '#e0c896',
    towerHi: '#f0d9a6',
    spireTip: '#fff2c8',
    stone: '#9a8a6c',
    stoneHi: '#b4a382',
    stoneShade: '#6e6250',
    terrace: '#4a3e30',
    roofline: '#3f3a35',
    win: '#ecd29a',
    drumWin: '#ffe6b0',
    dome: '#4f8270',
    domeShade: '#3d6a5a',
    domeHi: '#79ae98',
    finial: '#e8d6a8',
  },

  liberty: { citadel: '#3a3632', base: '#8f8875', body: '#b9b09a', shade: '#968e7a', figure: '#d9d1bb' },

  nyc: [
    ['#1a2234', '#253149', '#10151f'],
    ['#1d2539', '#29354e', '#121824'],
    ['#212a3f', '#2d3a54', '#141a28'],
    ['#181f30', '#222c42', '#0e131d'],
    ['#1f2841', '#2b3753', '#131927'],
  ],
  nycFar: ['#111929', '#18223a', '#0d1420'],
  cool: ['#dbe4f3', '#c3d0e6', '#f3e1b0', '#aebfdc', '#e9eef8'],
  coolDim: ['#3f4a62', '#4b5772', '#56627d'],
  mullion: '#2a3550',
  antenna: '#3a4256',
  waterTower: ['#3b2e28', '#4b3a31', '#2a201c'],
  aviation: '#ff5d4f',
  nycBank: '#151b27',
  fdr: ['#fff1c7', '#ff8a6b'],

  wtc: {
    base: '#22324a',
    lit: '#3a5677',
    mid: '#2f4867',
    shade: '#22344c',
    win: '#a9c3de',
    crown: '#5d7896',
    spire: '#d5dde8',
    beacon: '#ffffff',
  },
  empire: {
    body: '#1d2538',
    pier: '#252f46',
    shade: '#121827',
    crown: ['#e58f65', '#f0b48d', '#f6dcc4'],
    mast: '#e7e2da',
    spire: '#dfe4ea',
  },
  chrysler: {
    body: '#1b2234',
    shade: '#111726',
    crown: '#9aa4b5',
    crownShade: '#7a8496',
    crownWin: '#f4f7ff',
    spire: '#cdd3dc',
  },
  parkAve: { body: '#151b29', shade: '#0f141f', cap: '#2a3246' },
  statue: {
    plinth: '#17211e',
    pedestal: '#4d4a40',
    base: '#8a8370',
    baseShade: '#6d6757',
    baseTop: '#9c947f',
    green: '#5f9e8c',
    greenShade: '#4b8273',
    crown: '#7cc0ac',
    face: '#6fb09d',
    torch: ['#ffd36b', '#ffb347'],
    torchTop: '#fff1b8',
  },

  synagogue: {
    brick: '#a9875c',
    band: '#7c3f2f',
    shade: '#6f5740',
    trim: '#c9ac7d',
    dome: '#b58b3d',
    domeHi: '#e3ba66',
    domeRib: '#7a5a2a',
    star: '#e3ba66',
    win: '#ffd98c',
    door: '#3a2c22',
  },

  bridge: {
    chainStone: '#a7a08d',
    chainStoneShade: '#7b7566',
    chainStoneHi: '#c4bda8',
    chain: '#4b463c',
    chainHanger: '#38352f',
    bulbWarm: '#ffd98a',
    brookStone: '#9b9282',
    brookStoneShade: '#766e61',
    brookStoneHi: '#b4ab99',
    cable: '#aeb6c4',
    suspender: '#465065',
    stay: '#5a6478',
    bulbCool: '#eef3ff',
    pier: '#3a342e',
    pierNyc: '#3a3733',
    pierHi: '#4a443d',
    deck: '#2c2a2b',
    deckTop: '#403c39',
    deckUnderBp: '#24211f',
    deckUnderNyc: '#2a2d35',
    deckLampWarm: '#ffcf7a',
    deckLampCool: '#e6edff',
    abutment: '#4f4538',
    abutmentTop: '#6b5e4b',
    lion: '#a79d8c',
    lionHi: '#c4baa6',
    lionShade: '#6d655a',
    anchorage: '#4d473f',
    anchorageTop: '#6d655a',
    flagPole: '#5b5f68',
    flagFinial: '#e6c27a',
    glint: '#ffffff',
    leadWarm: '#fff1cf',
    leadCool: '#eef3ff',
    sparkle: '#ffffff',
  },

  boat: {
    hull: '#d7d9de',
    deck: '#c4c7ce',
    roof: '#9da1aa',
    win: '#ffd98c',
    ferry: '#e58f65',
    ferryTop: '#d97a3f',
    stack: '#2b2b2b',
    ferryWin: '#ffe2b8',
    waterline: '#141a26',
  },
  tram: { roof: '#c4961c', body: '#ecbd2a', pole: '#59606e', win: '#fff1c4', light: '#fff6dc', wheel: '#151515' },
  cab: { roof: '#d6a91f', body: '#f2c230', wheel: '#121212', head: '#fff6d6', tail: '#ff4f3f' },
};

export const DAY: Palette = {
  sky: '#e8eef3',
  // No stars by day; kept for the shape.
  star: { bright: '#e8eef3', mid: '#e8eef3', dim: '#e8eef3' },
  orb: { body: '#ffe39c', shade: '#f3c86e', mark: '#fff4d2' },
  cloud: { base: '#c3cfdb', body: '#f2f5f8', top: '#fbfcfd', rim: '#ffffff' },
  plane: { body: '#6c7687', nav: '#e0473b', strobe: '#ffffff' },

  hill: '#9cae9b',
  hillTree: '#889c88',
  hillTop: '#b1c1ad',
  hillFar: '#c0ccc7',
  hillFarTree: '#b2c0bb',

  water: '#86a3be',
  waterHi: '#c2d5e5',
  glitter: '#ffffff',
  reflect: [0.1, 0.32],
  quay: '#78818e',
  quayEdge: '#a6aeb8',
  lampPost: '#4c5462',
  lampWarm: '#d6dce3',
  lampCool: '#d6dce3',
  accent: '#c06238',

  pest: ['#cbb995', '#c1af8d', '#d2c6ae', '#b9aa90'],
  pestRoof: ['#6d6a70', '#7a6e69', '#5f6671'],
  pestTrim: '#e6dcc6',
  pestShade: '#a39276',
  pestShop: '#8c8379',
  pestSpire: ['#75707a', '#837a81', '#958a89'],
  warm: ['#7c8591', '#8c95a0', '#6f7783', '#98a2ad', '#858e99'],
  pestBank: '#8f8a80',

  parliament: {
    lit: '#e9e0cb',
    hi: '#f8f3e7',
    shade: '#c3b495',
    roof: '#b4473a',
    roofHi: '#cc644d',
    roofDark: '#86332a',
    win: '#958a7a',
    embank: '#8b8578',
    embankTop: '#a8a295',
    dome: '#b9503e',
    domeShade: '#91392d',
    lantern: '#e9e0cb',
    tip: '#f8f3e7',
  },

  castle: {
    bastion: '#f2eee5',
    bastionShade: '#c8c1b2',
    bastionWin: '#9d968a',
    church: '#d9cdb3',
    churchShade: '#b4a686',
    churchWin: '#857d70',
    tiles: ['#c98438', '#4f8a5b', '#e2c167', '#9a4a30'],
    tower: '#e8ddc5',
    towerShade: '#c2b495',
    towerWin: '#80796d',
    towerCap: '#f4eddd',
    towerHi: '#f8f2e4',
    spireTip: '#faf5e9',
    stone: '#d0c3a3',
    stoneHi: '#e3d8be',
    stoneShade: '#aa9c7d',
    terrace: '#90846f',
    roofline: '#6f6a66',
    win: '#8b8375',
    drumWin: '#8b8375',
    dome: '#5f9a85',
    domeShade: '#4a8270',
    domeHi: '#87bca7',
    finial: '#d4bd7f',
  },

  liberty: { citadel: '#8e887c', base: '#bdb6a5', body: '#d4cdbb', shade: '#aea591', figure: '#56635b' },

  nyc: [
    ['#8c9aaf', '#a7b4c6', '#72809a'],
    ['#96a2b4', '#b0bbcb', '#7b879b'],
    ['#7e8da5', '#9ba8bd', '#67768f'],
    ['#a2acba', '#bcc5d0', '#8791a1'],
    ['#8794a9', '#a2aec1', '#6e7c93'],
  ],
  nycFar: ['#b4c0cd', '#bfcad5', '#a8b5c4'],
  cool: ['#5f708a', '#6d7f99', '#c9d6e4', '#56677f', '#7b8ca5'],
  coolDim: ['#a3b0c1', '#99a7b9', '#adb9c8'],
  mullion: '#b3bfcd',
  antenna: '#6a7384',
  waterTower: ['#7a6253', '#8d7363', '#5c4a40'],
  aviation: '#e0473b',
  nycBank: '#7d8796',
  fdr: ['#5d6673', '#8a6f62'],

  wtc: {
    base: '#7c93ad',
    lit: '#a9c2d8',
    mid: '#91acc5',
    shade: '#7591ae',
    win: '#d6e3ee',
    crown: '#c2d2e1',
    spire: '#98a1ad',
    beacon: '#ffffff',
  },
  empire: {
    body: '#b7ae9e',
    pier: '#c6bead',
    shade: '#968d7e',
    crown: ['#cfc6b4', '#ddd5c5', '#e9e2d5'],
    mast: '#c9c4ba',
    spire: '#9fa5ad',
  },
  chrysler: {
    body: '#b3ada3',
    shade: '#968f85',
    crown: '#c9d0da',
    crownShade: '#a3adbb',
    crownWin: '#7f8a9a',
    spire: '#d4dae2',
  },
  parkAve: { body: '#d2cdc3', shade: '#b3aea4', cap: '#e2ded6' },
  statue: {
    plinth: '#6e7a76',
    pedestal: '#a39d8c',
    base: '#c4bba6',
    baseShade: '#a49b86',
    baseTop: '#d2c9b4',
    green: '#6fae9a',
    greenShade: '#558f7d',
    crown: '#88c4b0',
    face: '#7ab8a4',
    torch: ['#d9b04a', '#d9b04a'],
    torchTop: '#ecd27e',
  },

  synagogue: {
    brick: '#e4cb9c',
    band: '#b65a4a',
    shade: '#b99d72',
    trim: '#f4e8cf',
    dome: '#c79d48',
    domeHi: '#ebcb7c',
    domeRib: '#8d692c',
    star: '#c79d48',
    win: '#7e7568',
    door: '#6a5a4a',
  },

  bridge: {
    chainStone: '#d3cab3',
    chainStoneShade: '#aca28b',
    chainStoneHi: '#e7e0cd',
    chain: '#5d584f',
    chainHanger: '#7a756b',
    bulbWarm: '#5d584f',
    brookStone: '#c7bca6',
    brookStoneShade: '#a39882',
    brookStoneHi: '#dcd3c1',
    cable: '#6f7787',
    suspender: '#8e96a5',
    stay: '#818999',
    bulbCool: '#6f7787',
    pier: '#8c8173',
    pierNyc: '#8a847a',
    pierHi: '#a09585',
    deck: '#5b5856',
    deckTop: '#7a7672',
    deckUnderBp: '#4e4b48',
    deckUnderNyc: '#53575f',
    deckLampWarm: '#6a6e76',
    deckLampCool: '#6a6e76',
    abutment: '#9a8d76',
    abutmentTop: '#b4a78f',
    lion: '#c2b7a2',
    lionHi: '#e6ddcd',
    lionShade: '#8c806b',
    anchorage: '#998f80',
    anchorageTop: '#b3a999',
    flagPole: '#6b6f78',
    flagFinial: '#c9a44f',
    glint: '#ffffff',
    leadWarm: '#ffffff',
    leadCool: '#ffffff',
    sparkle: '#ffffff',
  },

  boat: {
    hull: '#f1f2f4',
    deck: '#dfe2e7',
    roof: '#aab0ba',
    win: '#5d6b7c',
    ferry: '#e2804f',
    ferryTop: '#cf6f3c',
    stack: '#3a3a3a',
    ferryWin: '#3f4b5b',
    waterline: '#3a4250',
  },
  tram: { roof: '#c4961c', body: '#ecbd2a', pole: '#59606e', win: '#6d7c8e', light: '#f3ead0', wheel: '#2a2a2a' },
  cab: { roof: '#d6a91f', body: '#f2c230', wheel: '#1e1e1e', head: '#f4efdc', tail: '#b8352b' },
};
