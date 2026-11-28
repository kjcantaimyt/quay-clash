// Master palette, organised as short ramps. Stage palettes (src/render/stages)
// draw from their own muted ramps; fighters own the saturated ramps so they
// stay readable on every arena.
export const PAL = {
  // neutrals
  ink: '#0e0a14', ink2: '#1a1424', night: '#241c30', white: '#f4f0e8', bone: '#c8bfc4', grey: '#8a8090', dgrey: '#4e4658',
  // dusk sky (Lantern Quay)
  sky0: '#2b1d3a', sky1: '#432a4e', sky2: '#6a3656', sky3: '#9a4858', sky4: '#c8664e', sky5: '#e89252', sun: '#f6c870',
  sea0: '#18203a', sea1: '#22304c', sea2: '#34486a', sea3: '#5a6e8e',
  bld0: '#2a2236', bld1: '#3a2e44', bld2: '#4c3c52', bld3: '#604a5e', bld4: '#7a5e6c', clay: '#8a5a4a', clayD: '#5e3c38',
  lime: '#5e7048', limeD: '#3c4a34', bluew: '#4a5e7e', bluewD: '#34425e',
  lamp: '#ffd27a', lampHi: '#fff0c0', lampLo: '#d0844a', win: '#e8a858',
  fl0: '#2e2634', fl1: '#3c3242', fl2: '#4c4050', fl3: '#5e5060',
  // skin ramps
  skA0: '#3e2216', skA1: '#5e3622', skA2: '#83502f', skA3: '#a66c42',
  skB0: '#45261a', skB1: '#6a3c26', skB2: '#925a36', skB3: '#b87a4a',
  skC0: '#4a2a1c', skC1: '#734326', skC2: '#9a6038', skC3: '#be8452',
  skD0: '#3a1e14', skD1: '#5a3020', skD2: '#7e4a2c', skD3: '#a06638',
  // Ato — red & gold
  red0: '#5c0e1c', red1: '#9c1a2a', red2: '#d8323a', red3: '#ff6a52',
  gold0: '#8a5a0c', gold1: '#d09a1c', gold2: '#ffd84a',
  char0: '#1c1c28', char1: '#2e3042', char2: '#4a4e66',
  // Adjoa — teal & yellow
  teal0: '#0a4248', teal1: '#107a78', teal2: '#22b8a4', teal3: '#7aeed0',
  yel0: '#a67008', yel1: '#eebc1e', yel2: '#fff27a', org1: '#e2701c', org0: '#9a4010',
  olv0: '#2e3a1c', olv1: '#4c5c2a', olv2: '#6e8040',
  // Efua — navy coverall, hi-vis orange, electric blue
  nav0: '#141c38', nav1: '#22305a', nav2: '#3a4e86', hv1: '#ff7a1a', hv2: '#ffb050', hvs: '#e4f4f0', elec: '#7ae8ff', elec2: '#2a9cf0',
  // Yaw — purple & lime print shirt, khaki
  pur0: '#341650', pur1: '#5e2a8e', pur2: '#9050cc', pur3: '#cc9cff', lim1: '#9ad838', lim2: '#d4f47a', kh0: '#4e4026', kh1: '#7e6a3e', kh2: '#a8925a',
  // Kwame — sailor stripes, timber
  sgl0: '#9aa4b4', sgl1: '#d4dce4', strp: '#2a5aa0', wd0: '#3e2616', wd1: '#6e4426', wd2: '#9c6a3a', wd3: '#c8945a',
  // Akua — garden greens & magenta
  grn0: '#1a4220', grn1: '#2a7030', grn2: '#52ae44', grn3: '#a2e872', mag0: '#6a1440', mag1: '#b82a74', mag2: '#f05aa4', soil: '#5a3a24',
  // Esi — sky-blue jersey, denim, red cap
  es0: '#123060', es1: '#2058a8', es2: '#4a9ae8', es3: '#a4d4ff', dn0: '#1a2440', dn1: '#2c3e62', dn2: '#46608c',
  // Kofi — maroon knit, navy watch cap, brass lantern
  kf0: '#3a1020', kf1: '#6e2034', kf2: '#a23a4c', kf3: '#e8786a', brs0: '#6a4a12', brs1: '#b08a2a', brs2: '#f0cc5a',
  // mirror-match alternates (P2 when both pick the same fighter)
  altA0: '#14244e', altA1: '#22408c', altA2: '#3a6ad0', altA3: '#86aef8',
  altB0: '#4a2a06', altB1: '#8a5010', altB2: '#d08a20', altB3: '#ffd080',
  // fx
  fxW: '#ffffff', fxY: '#fff27a', fxO: '#ff9a3a', fxB: '#9ae4ff', fxB2: '#4aa8e8', fxR: '#ff4a4a', fxG: '#8af060', fxP: '#e090ff',
  // ui
  p1: '#ff5a48', p2: '#36d6bc', ui0: '#120c1a', ui1: '#2a2034', ui2: '#463a54', hpY: '#f6d24a', hpR: '#c8283a', hpG: '#5ad06a', meter: '#4ab8ff', meterHi: '#bff0ff',
};
export const P1C = PAL.p1, P2C = PAL.p2;
// colour remaps used for mirror matches (P2 side)
export const ALT = {
  ato: { [PAL.red0]: PAL.altA0, [PAL.red1]: PAL.altA1, [PAL.red2]: PAL.altA2, [PAL.red3]: PAL.altA3 },
  adjoa: { [PAL.teal0]: PAL.altB0, [PAL.teal1]: PAL.altB1, [PAL.teal2]: PAL.altB2, [PAL.teal3]: PAL.altB3, [PAL.yel1]: PAL.fl3, [PAL.yel0]: PAL.dgrey },
  efua: { [PAL.hv1]: PAL.grn2, [PAL.hv2]: PAL.grn3, [PAL.nav1]: PAL.wd1, [PAL.nav2]: PAL.wd2, [PAL.nav0]: PAL.wd0 },
  yaw: { [PAL.pur0]: PAL.red0, [PAL.pur1]: PAL.red1, [PAL.pur2]: PAL.red2, [PAL.pur3]: PAL.red3, [PAL.lim1]: PAL.gold1, [PAL.lim2]: PAL.gold2 },
  kwame: { [PAL.strp]: PAL.red1, [PAL.wd1]: PAL.char1, [PAL.wd0]: PAL.char0 },
  akua: { [PAL.grn1]: PAL.pur1, [PAL.grn2]: PAL.pur2, [PAL.grn0]: PAL.pur0, [PAL.grn3]: PAL.pur3, [PAL.mag1]: PAL.teal1, [PAL.mag2]: PAL.teal2 },
  esi: { [PAL.es0]: PAL.grn0, [PAL.es1]: PAL.grn1, [PAL.es2]: PAL.grn2, [PAL.es3]: PAL.grn3, [PAL.red1]: PAL.char1, [PAL.red2]: PAL.char2 },
  kofi: { [PAL.kf0]: PAL.nav0, [PAL.kf1]: PAL.nav1, [PAL.kf2]: PAL.nav2, [PAL.kf3]: PAL.elec },
  naa: { [PAL.nav0]: PAL.pur0, [PAL.nav1]: PAL.pur1, [PAL.nav2]: PAL.pur2 },
  kwesi: { [PAL.sgl1]: PAL.lim1, [PAL.sgl0]: PAL.lim2 },
};
