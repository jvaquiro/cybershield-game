// Single source of truth for colors and sizes.
// Tailwind classes read the same values from @theme in src/index.css;
// src/ui/__tests__/theme.test.ts fails if the two drift apart.
export const colors = {
  navy950: '#141f35',
  navy900: '#1c2a44',
  navy800: '#283a5a',
  navy700: '#4a5f83',
  cyan: '#f3ead7',
  attack: '#ef5340',
  blocked: '#62c489',
  cityLight: '#ffb14a',
  cityOff: '#2a3550',
  dim: '#7384a1',
  text: '#f3ead7',
  textMuted: '#b3bdcd',
} as const;

/** Materials of the 3D scale model (big screen of the three-screen mode). */
export const sceneColors = {
  skyTop: '#1d2c4d',
  skyMiddle: '#55597a',
  skyHorizon: '#d98b62',
  haze: '#6a6277',
  hills: '#26333f',
  hillsFar: '#3f4a5c',
  soil: '#56604c',
  gravel: '#8b8a84',
  asphalt: '#3b3e44',
  steel: '#a9b1b5',
  steelDark: '#6d767c',
  porcelain: '#6b3524',
  copper: '#b06a3c',
  concrete: '#a8a59c',
  brick: ['#a56a4f', '#b47b5d', '#8b5843', '#9b7662', '#c6b594', '#aaa8a3'],
  plaster: '#d8cdb5',
  roof: '#5a4a42',
  glass: '#4d6f86',
  transformer: '#7f9a8b',
  vehicle: '#e8e4da',
  windowOn: ['#ffc56e', '#ffdb9a', '#ffb14a', '#f5ead2'],
  windowOff: '#222b3d',
  sodium: '#ffb14a',
  headlight: '#f6f1e2',
  taillight: '#c63a2c',
  caution: '#f2c230',
  cautionInk: '#1b1a17',
  signal: '#e2412e',
  lampGreen: '#55b87a',
  arc: '#cfe4ff',
  cable: '#22262e',
  moon: '#9db4dd',
  sun: '#ffb98a',
} as const;

/** CSS custom property name used by Tailwind for each color. */
export const cssColorVars: Record<keyof typeof colors, string> = {
  navy950: '--color-navy-950',
  navy900: '--color-navy-900',
  navy800: '--color-navy-800',
  navy700: '--color-navy-700',
  cyan: '--color-cyan-accent',
  attack: '--color-attack',
  blocked: '--color-blocked',
  cityLight: '--color-city-light',
  cityOff: '--color-city-off',
  dim: '--color-dim',
  text: '--color-text',
  textMuted: '--color-text-muted',
};

export const sizes = {
  baseFontPx: 18,
  minTapTargetPx: 48,
} as const;

/** Geometry of the substation map SVG, in viewBox units. */
export const mapGeometry = {
  width: 1000,
  bandHeight: 112,
  /** Purdue level rail drawn left of the map; the compact one has only the numbers. */
  rail: 236,
  compactRail: 44,
  cardWidth: 210,
  cardHeight: 64,
  cardMinGap: 24,
  entryWidth: 220,
  routeOffset: 14,
  fontSize: 22,
  labelFontSize: 20,
} as const;
