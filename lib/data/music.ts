/** Playlists shelved as records on /music, with their Apple Music cover art. */
export type Playlist = { emoji: string; title: string; url: string; artwork: string };

const art = (path: string) => `https://is1-ssl.mzstatic.com/image/thumb/${path}/600x600bb.jpg`;

export const playlists: Playlist[] = [
  {
    emoji: '🏠',
    title: 'house',
    url: 'https://music.apple.com/hu/playlist/pl.u-zPyLLRXFZJ2pYz9',
    artwork: art('SG-MQ-US-001-Image000001/v4/63/f4/2f/63f42fb9-fbfa-3339-6285-548c9226a51b/image'),
  },
  {
    emoji: '🍸',
    title: 'bar',
    url: 'https://music.apple.com/hu/playlist/pl.u-4Jomm9DIav1Z5B2',
    artwork: art('SG-MQ-US-001-Image000001/v4/5f/ca/e7/5fcae7f8-8895-79f8-3f20-e9f08362fac9/image'),
  },
  {
    emoji: '📽️',
    title: 'scores',
    url: 'https://music.apple.com/hu/playlist/scores/pl.u-zPyLmjRtZJ2pYz9',
    artwork: art('SG-MQ-US-001-Image000001/v4/db/bb/22/dbbb221f-3bc1-3a7d-ecf3-cfa40e22b01a/image'),
  },
  {
    emoji: '🇭🇺',
    title: 'hungarian',
    url: 'https://music.apple.com/hu/playlist/pl.u-pMyllkMc4zkZl8a',
    artwork: art('SG-MQ-US-037-Image000001/v4/be/3c/4f/be3c4f79-ce34-9b9a-bc6c-ddc76bdc1be0/image'),
  },
  {
    emoji: '🎸',
    title: 'rock',
    url: 'https://music.apple.com/hu/playlist/pl.u-qxylK7BT2PxRBzY',
    artwork: art('SG-MQ-US-032-Image000001/v4/a8/62/dc/a862dcfb-623d-2c17-66dd-6eaf1c615b20/image'),
  },
  {
    emoji: '🎼',
    title: 'classical',
    url: 'https://music.apple.com/hu/playlist/class/pl.u-qxylKqDI2PxRBzY',
    artwork: art('SG-MQ-US-035-Image000001/v4/87/d8/29/87d82953-2654-58c3-da0e-1c0b5e4c5de1/image'),
  },
  {
    emoji: '🥃',
    title: 'golden',
    url: 'https://music.apple.com/hu/playlist/pl.u-XkD04XpHDzLBqVb',
    artwork: art('SG-MQ-US-001-Image000001/v4/2b/c3/3d/2bc33db3-46d2-580c-ac9a-d2e7d49c392a/image'),
  },
  {
    emoji: '🎷',
    title: '(some) jazz',
    url: 'https://music.apple.com/hu/playlist/pl.u-zPyLm03TZJ2pYz9',
    artwork: art('SG-MQ-US-032-Image000001/v4/fb/7f/bd/fb7fbd82-0bfd-0c78-fdab-7c99457d22d0/image'),
  },
  {
    emoji: '🦇',
    title: '(some) opera',
    url: 'https://music.apple.com/hu/playlist/opera/pl.u-qxylK46t2PxRBzY',
    artwork: art('SG-MQ-US-001-Image000001/v4/8a/75/b3/8a75b363-f83f-3eb5-9216-cad04964f3d7/image'),
  },
];

export const APPLE_MUSIC_PROFILE = 'https://music.apple.com/profile/barnamarczali';
export const SOUNDCLOUD = 'https://on.soundcloud.com/yb21Ek8VYdppd2MFGM';
