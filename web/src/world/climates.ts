// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The climates an island can have: its light, its air, its sea, and the colours of what is wild there. Nothing here draws.

/** Three colours for an image, from its low parts to its high ones. */
export type Three = readonly [string, string, string];
export type Climate = {
  /** Where the sun is: its turn from the north, and how high, in radians. */
  sun: readonly [turn: number, high: number];
  light: string;
  power: number;
  /** The light of the sky on what is in the shade, and that of the ground under it. */
  above: string;
  below: string;
  fill: number;
  haze: string;
  /** How thick the air is. */
  thick: number;
  shallow: string;
  stars: number;
  /** How much living things shine by themselves. */
  glow: number;
  colours: { sky: Three; sea: Three; sand: Three; moss: Three; cliff: Three; wood: Three; crown: Three; cap: Three; grass: Three; gem: Three; coral: Three; soft: Three; petal: Three; heart: Three };
};

export const CLIMATES = {
  rose: {
    sun: [-0.95, 0.48], light: '#ffd3a1', power: 4, above: '#b4cdf2', below: '#c98a70', fill: 2.35, haze: '#f2b9a0', thick: 0.0043, shallow: '#40ccbd', stars: 0, glow: 0,
    colours: { sky: ['#4169e1', '#5b6ee0', '#e8a0a8'], sea: ['#191970', '#008080', '#00ffff'], sand: ['#ffdab9', '#ecb488', '#cf8c62'], moss: ['#2f8b3a', '#4db36e', '#db7093'], cliff: ['#8b3a13', '#a3521f', '#f4a460'], wood: ['#800000', '#b8860b', '#87ceeb'], crown: ['#2f4f4f', '#db7093', '#40e0d0'], cap: ['#a52a2a', '#bc8f8f', '#00ffff'], grass: ['#663399', '#9370db', '#90ee90'], gem: ['#191970', '#663399', '#b0c4de'], coral: ['#db7093', '#2e8b57', '#00ced1'], soft: ['#c88850', '#9370db', '#205030'], petal: ['#db7093', '#208080', '#ffc0cb'], heart: ['#2f4f4f', '#3cb371', '#ffd700'] },
  },
  frost: {
    sun: [-1.5, 0.3], light: '#fff0dc', power: 3.6, above: '#cfe4ff', below: '#a9bfd6', fill: 2.6, haze: '#cfe0ee', thick: 0.0042, shallow: '#a8e8ee', stars: 0, glow: 0,
    colours: { sky: ['#6fa4d8', '#a9cbe8', '#f4f2ee'], sea: ['#0b2a4a', '#1f5f86', '#9fdbe8'], sand: ['#f4f8fb', '#c5d6e4', '#8fa9c4'], moss: ['#eaf4f2', '#9fd3cd', '#4f8f9c'], cliff: ['#25374f', '#5b7896', '#dcebf5'], wood: ['#1e2433', '#4d5a73', '#e6eef5'], crown: ['#0f5c78', '#4fc3d9', '#ffffff'], cap: ['#c2185b', '#f48fb1', '#ffffff'], grass: ['#2c7a8c', '#a5e0e0', '#ffffff'], gem: ['#8a0f4a', '#f0508a', '#ffe0ec'], coral: ['#c2185b', '#ff8fa3', '#fff0f3'], soft: ['#3a5a98', '#a7bff0', '#f5f8ff'], petal: ['#d81b60', '#ff80ab', '#ffffff'], heart: ['#0d3b66', '#ffd54f', '#ffffff'] },
  },
  ember: {
    sun: [-0.5, 0.42], light: '#ffc088', power: 5, above: '#c0a0b8', below: '#a0604a', fill: 2.9, haze: '#b8705a', thick: 0.0044, shallow: '#4a9a94', stars: 0, glow: 0.12,
    colours: { sky: ['#3a2440', '#96484a', '#f4a45c'], sea: ['#0a1a22', '#14444a', '#3f8f86'], sand: ['#5c5458', '#75686a', '#94807a'], moss: ['#4a4a24', '#94841e', '#e0c040'], cliff: ['#3a2c32', '#5a444a', '#d8683a'], wood: ['#120c0e', '#3c2a2a', '#d8c0a0'], crown: ['#5a0f12', '#e0341c', '#ffc22e'], cap: ['#1c1016', '#e8a41c', '#fff0a8'], grass: ['#8a2a14', '#e88a1c', '#ffe27a'], gem: ['#8a2a14', '#ffb83a', '#fff4c0'], coral: ['#e8a41c', '#8a1f3a', '#ffe9b8'], soft: ['#5a0f2a', '#c8325a', '#ffb070'], petal: ['#ffd24a', '#f06a1c', '#fff3c8'], heart: ['#120c0e', '#8a1f1c', '#ffd24a'] },
  },
  jade: {
    sun: [0.7, 0.75], light: '#fff3b8', power: 3.6, above: '#c8ecd0', below: '#5f8a5a', fill: 2.5, haze: '#a9d4b4', thick: 0.0044, shallow: '#8fe0a0', stars: 0, glow: 0,
    colours: { sky: ['#4f9f8f', '#8fcfae', '#f3f0c0'], sea: ['#06382f', '#0f7a5c', '#8fe8b0'], sand: ['#dcd8a8', '#a8ac70', '#6f7f50'], moss: ['#0f4a2a', '#2f8a3a', '#b8d83a'], cliff: ['#2f4a44', '#5f857a', '#c0d8c4'], wood: ['#2a2a1a', '#6a6a3a', '#c8d890'], crown: ['#0a5a3a', '#4fc05a', '#e8f070'], cap: ['#b8450f', '#f0922a', '#ffe8a0'], grass: ['#1f7a3a', '#90d040', '#f0f8a0'], gem: ['#a83a0f', '#ffa040', '#fff4c0'], coral: ['#e8622a', '#ffb060', '#fff0d0'], soft: ['#4a7a1a', '#b8d83a', '#fffbd0'], petal: ['#ffffff', '#ffd0e0', '#f07a9a'], heart: ['#7a3a0a', '#f0a02a', '#fff0a0'] },
  },
  night: {
    sun: [-0.7, 0.62], light: '#c8d8ff', power: 3.6, above: '#6a7ad8', below: '#4a3a88', fill: 2.3, haze: '#343c88', thick: 0.004, shallow: '#38c8d8', stars: 1, glow: 0.6,
    colours: { sky: ['#0a0d33', '#1a1f5c', '#5a3f9a'], sea: ['#050a2a', '#143a7a', '#3ae0e8'], sand: ['#c8cce8', '#a8aed8', '#8088c0'], moss: ['#1f5a7a', '#2f8a94', '#58c0a8'], cliff: ['#34307a', '#4a4494', '#7468b8'], wood: ['#1a1a4a', '#4a4a9a', '#a8b0f0'], crown: ['#1a0f5a', '#e03ac8', '#ffd0ff'], cap: ['#0a2a5a', '#1fd0e0', '#d8ffff'], grass: ['#1f3a9a', '#2fd0b0', '#c0ffd8'], gem: ['#2a0f6a', '#a05af0', '#f4e0ff'], coral: ['#ff5aa0', '#7a3ae0', '#ffd0f0'], soft: ['#0f4a7a', '#4af0a0', '#e8ffd0'], petal: ['#fff0a0', '#ff8ad0', '#ffffff'], heart: ['#e03a9a', '#ffe04a', '#ffffff'] },
  },
  chalk: {
    sun: [-2.2, 0.95], light: '#fffaf0', power: 4.3, above: '#c4e2ff', below: '#e8dcc0', fill: 2.3, haze: '#cfe9f7', thick: 0.0026, shallow: '#5ce0e0', stars: 0, glow: 0,
    colours: { sky: ['#1f78d8', '#5aa8ec', '#ffffff'], sea: ['#0a4aa8', '#0f8ad0', '#5cf0e8'], sand: ['#fffaf0', '#f4e6c8', '#dcc8a0'], moss: ['#9ab83a', '#d8d84a', '#f8f0a8'], cliff: ['#ffffff', '#ece6d8', '#bcb4a4'], wood: ['#8a8070', '#d0c8b8', '#ffffff'], crown: ['#0f3aa8', '#3a7af0', '#ffffff'], cap: ['#f0c41c', '#ffe870', '#ffffff'], grass: ['#6a9a2a', '#c8d84a', '#fff8b0'], gem: ['#0f3aa8', '#5ab0ff', '#ffffff'], coral: ['#f0503a', '#ffa08a', '#ffffff'], soft: ['#1f5ad0', '#8ac0ff', '#ffffff'], petal: ['#f03a6a', '#ff9ab8', '#ffffff'], heart: ['#f0a01c', '#ffe04a', '#8a4a0f'] },
  },
  saffron: {
    sun: [1.0, 0.5], light: '#ffe2a0', power: 4.4, above: '#e8c8f0', below: '#c86a3a', fill: 2.1, haze: '#f0c878', thick: 0.0045, shallow: '#38c0c8', stars: 0, glow: 0,
    colours: { sky: ['#d88a3a', '#f0b850', '#fff0b8'], sea: ['#0a3a5a', '#0f7a8a', '#38d8c8'], sand: ['#f8d070', '#e8a83a', '#c87a2a'], moss: ['#c8a02a', '#a04a3a', '#7a1f4a'], cliff: ['#6a0f3a', '#b8285a', '#f08a5a'], wood: ['#3a1040', '#7a3a80', '#f0c0a0'], crown: ['#0a5a6a', '#1fc0b0', '#fff0c0'], cap: ['#2a1a6a', '#5a5ae0', '#ffe0a0'], grass: ['#a8651a', '#f0c040', '#fff4b0'], gem: ['#0a4a5a', '#28c8c0', '#fff8d8'], coral: ['#5a1f8a', '#c060e0', '#ffe0f0'], soft: ['#0f5a6a', '#50d8c0', '#fff0c0'], petal: ['#ffffff', '#c8b0ff', '#6a3ad0'], heart: ['#8a0f3a', '#f05a3a', '#ffe080'] },
  },
  heather: {
    sun: [2.5, 0.4], light: '#e8e4ff', power: 2.9, above: '#b8bce0', below: '#6a6480', fill: 2.5, haze: '#b0a8c4', thick: 0.0046, shallow: '#9ab8c8', stars: 0, glow: 0,
    colours: { sky: ['#5a5f82', '#8d8cad', '#dcd4e0'], sea: ['#1f2a40', '#3f5a74', '#a8c4cc'], sand: ['#b8b0b0', '#8a8490', '#625e72'], moss: ['#5a3a78', '#9a6ab0', '#8aa070'], cliff: ['#3c3e50', '#646a80', '#b0b4c4'], wood: ['#1a1a22', '#4a4650', '#b0a8a8'], crown: ['#8a1a2a', '#e84a4a', '#ffd8c8'], cap: ['#4a4258', '#c8b8d0', '#ffffff'], grass: ['#6a4a8a', '#b890d0', '#d8e0b0'], gem: ['#8a2a1a', '#f08a4a', '#fff0d0'], coral: ['#e85a3a', '#ffb090', '#fff0e8'], soft: ['#6a7a4a', '#b8c890', '#f4f4dc'], petal: ['#e83a4a', '#ff9a90', '#fff0e8'], heart: ['#1a1a22', '#e8b83a', '#fff0b0'] },
  },
} as const satisfies Record<string, Climate>;
