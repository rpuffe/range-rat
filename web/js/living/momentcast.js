// The Living World: moments, the cast. Every prop a moment uses is one small vertex-coloured toy (toykit.js sculpt) drawn
// as a pool of instances on the shared toy material, and every person is a flipbook actor (toyfolk.js). Nothing is built
// until a moment first asks for it, then it is kept; nothing is drawn unless a script put it on this frame.
//
//   cast.begin(k);  script(u, M, cast, F);  cast.end();     once a frame while a moment plays (k: 0..1, the grow-in/shrink-out scale)
//   cast.prop('cart')  -> a pool: put(i, x, y, z, yaw, size, pitch, roll, sy), paint(i, hex) for tinted pools
//   cast.who('keeper') -> an actor: pose(name), put(x, y, z, yaw, size, pitch, roll), hide()
//   cast.who('golfer#2')                  a second golfer (an actor is one mesh, so two people are two actors)
//
// begin() clears whatever last frame put, end() uploads and hides the rest, so between moments (nothing begun) the
// whole cast is invisible and costs no draw calls. A moment stays within 7 meshes; test/living-moments.test.mjs checks.
import * as THREE from 'three';
import { PAL, sculpt, makePool, trisOf } from './toykit.js';
import { LOOKS, folkGeo, makeActor } from './toyfolk.js';

const SKIN = [0xf2c9a4, 0xd9a577, 0xa9744f, 0x7a4f35];
const W = 0xf7f5ee, STEEL = 0xaeb8c2, ORANGE = 0xf28c28, GREY = 0x8a8f99, BROWN = 0x8a5e3b, PINK = 0xf2b6a0, WATER = 0x9ad8f2, INK = PAL.ink;

// The people (toyfolk looks plus a few of our own, the same fields).
export const FOLK = {
  ...LOOKS,
  courier: { shirt: PAL.red, pants: 0x39414f, skin: SKIN[2], hair: 0x1c1412, hat: 'cap', hatCol: PAL.gold },
  farmer: { shirt: 0x3c6fb0, pants: 0x6b4a2e, skin: SKIN[0], hair: 0x8a6a3a, hat: 'straw', hatCol: 0xe6cf8f },
  farmer2: { shirt: 0x8a3b2e, pants: 0x4b5a48, skin: SKIN[1], hair: 0x3b2a1c, hat: 'straw', hatCol: 0xd9b96a },
  bride: { shirt: W, pants: W, skin: SKIN[1], hair: 0x3b2a1c, hat: 'none', belly: 1.1 },
  groom: { shirt: 0x2a2f3a, pants: 0x2a2f3a, skin: SKIN[0], hair: 0x5a4636, hat: 'none', tie: PAL.red },
  photog: { shirt: 0x6b4a2e, pants: 0x39414f, skin: SKIN[3], hair: 0x1c1412, hat: 'cap', hatCol: PAL.teal },
  band: { shirt: PAL.red, pants: W, skin: SKIN[2], hair: 0x1c1412, hat: 'hard', hatCol: PAL.red },
  member: { shirt: PAL.teal, pants: PAL.cream, skin: SKIN[0], hair: 0xd8d8d8, hat: 'visor', hatCol: W },
  member2: { shirt: 0x1d3f6b, pants: PAL.cream, skin: SKIN[1], hair: 0xd8d8d8, hat: 'none' },
  member3: { shirt: PAL.red, pants: PAL.cream, skin: SKIN[0], hair: 0x9a9a9a, hat: 'cap', hatCol: W },
  teen: { shirt: 0x6fb0e0, pants: 0x3c4f6b, skin: SKIN[1], hair: 0x1c1412, hat: 'cap', hatCol: PAL.gold }
};

// name: [instances, tinted, tiny (few segments), build]. Origin on the ground, front toward +z, about 1 unit = 1 metre.
const PROPS = {
  cart: [1, 0, 0, s => { s.box(.6, .05, .95, STEEL, 0, .3).box(.6, .34, .04, STEEL, 0, .5, .47).box(.6, .34, .04, STEEL, 0, .5, -.47).box(.04, .34, .95, STEEL, .3, .5).box(.04, .34, .95, STEEL, -.3, .5)
    .box(.62, .04, .04, PAL.red, 0, .98, -.52).box(.04, .45, .04, PAL.red, .28, .75, -.5).box(.04, .45, .04, PAL.red, -.28, .75, -.5).box(.26, .32, .2, PAL.gold, .1, .55, .15).ell(.13, 1, 1, 1, PAL.teal, -.12, .55, -.1);
    for (const [x, z] of [[-.25, -.38], [.25, -.38], [-.25, .38], [.25, .38]]) s.ell(.07, 1, 1, 1, INK, x, .07, z); }],
  goose: [1, 0, 0, s => { s.ell(.3, 1, .75, 1.5, 0xf2efe6, 0, .5, 0).ell(.2, 1, .8, 1, 0x8f8b82, .28, .55, -.1).ell(.2, 1, .8, 1, 0x8f8b82, -.28, .55, -.1).cyl(.05, .07, .55, 0xf2efe6, 0, .9, .32, .35, 0).ell(.1, 1, .9, 1.2, 0xf2efe6, 0, 1.2, .46)
    .box(.06, .04, .16, ORANGE, 0, 1.17, .62).cone(.08, .22, 0xf2efe6, 0, .62, -.52, -1.9).ell(.02, 1, 1, 1, INK, .06, 1.24, .5).ell(.02, 1, 1, 1, INK, -.06, 1.24, .5).cyl(.02, .02, .3, ORANGE, .1, .15, .05).cyl(.02, .02, .3, ORANGE, -.1, .15, .05).box(.1, .02, .14, ORANGE, .1, .02, .1).box(.1, .02, .14, ORANGE, -.1, .02, .1); }],
  club: [3, 0, 1, s => { s.cyl(.014, .014, 1, 0xc9ced6, 0, 0).cyl(.022, .022, .3, INK, 0, .42).box(.14, .06, .07, STEEL, .06, -.48); }],   // origin in the middle: it spins and swings about its centre
  golfcart: [3, 1, 0, s => { s.box(1.15, .4, 2.2, W, 0, .55).box(1.1, .28, .7, W, 0, .5, 1.1).box(1, .1, .5, PAL.stone, 0, .85, -.2).box(1, .4, .08, PAL.stone, 0, 1.1, -.5).box(1.4, .06, 1.7, W, 0, 1.95, -.2)
    .box(.05, 1.1, .05, STEEL, .65, 1.4, .55).box(.05, 1.1, .05, STEEL, -.65, 1.4, .55).box(.05, 1.1, .05, STEEL, .65, 1.4, -.9).box(.05, 1.1, .05, STEEL, -.65, 1.4, -.9).box(1, .05, .6, STEEL, 0, .82, -1.2);
    for (const [x, z] of [[-.6, -.75], [.6, -.75], [-.6, .8], [.6, .8]]) s.cyl(.27, .27, .2, INK, x, .27, z, 0, Math.PI / 2); }],
  crate: [5, 1, 1, s => { s.box(.56, .4, .56, W, 0, .2).box(.58, .06, .58, BROWN, 0, .08).box(.58, .06, .58, BROWN, 0, .33); }],
  umbrellaIn: [1, 1, 1, s => { s.cone(.62, .3, W, 0, 1.0, 0, Math.PI, 0, 8).cyl(.015, .015, 1.1, INK, 0, .55).cyl(.03, .03, .1, BROWN, 0, 0); s.P[0].y = 1.12; }],   // blown inside out
  umbrella: [1, 1, 1, s => { s.cone(.62, .3, W, 0, 1.15, 0, 0, 0, 8).cyl(.015, .015, 1.1, INK, 0, .55).cyl(.03, .03, .1, BROWN, 0, 0); }],
  raccoon: [1, 0, 0, s => { s.ell(.2, 1, .8, 1.5, GREY, 0, .28, 0).ell(.13, 1.1, .95, 1, GREY, 0, .36, .3).ell(.1, 1.3, .45, .6, INK, 0, .4, .38).ell(.04, 1, 1, 1, W, .05, .41, .44).ell(.04, 1, 1, 1, W, -.05, .41, .44).ell(.03, 1, 1, 1, INK, 0, .35, .46)
    .ell(.04, 1, 1.2, .6, GREY, .09, .5, .26).ell(.04, 1, 1.2, .6, GREY, -.09, .5, .26).ell(.09, .9, .9, 2.4, GREY, 0, .36, -.5, .5).ell(.095, .92, .92, .6, INK, 0, .42, -.7, .5).ell(.095, .92, .92, .6, INK, 0, .42, -.4, .5)
    .cyl(.04, .04, .22, INK, .1, .1, .15).cyl(.04, .04, .22, INK, -.1, .1, .15).cyl(.04, .04, .22, INK, .1, .1, -.15).cyl(.04, .04, .22, INK, -.1, .1, -.15); }],
  hotdog: [1, 0, 1, s => { s.ell(.07, .9, .7, 2.6, 0xe9c27a).ell(.05, .9, .7, 3.4, 0xc4452c, 0, .04, 0).ell(.02, 1, .5, 2, PAL.gold, 0, .08, 0); }],
  hat: [1, 0, 1, s => { s.cyl(.3, .3, .025, 0xe6cf8f, 0, 0, 0, 0, 0, 10).ell(.16, 1, .8, 1, 0xe6cf8f, 0, .02).cyl(.165, .165, .04, PAL.red, 0, .05, 0, 0, 0, 8); }],
  dog: [1, 0, 0, s => { s.ell(.22, .9, .85, 1.6, 0xc99a5b, 0, .42, 0).ell(.14, 1, 1, 1.1, 0xc99a5b, 0, .66, .36).ell(.07, 1, .8, 1.4, 0xe3c08a, 0, .62, .52).ell(.03, 1, 1, 1, INK, 0, .65, .6).ell(.05, .6, 1.5, 1, 0x7a4f35, .11, .7, .3).ell(.05, .6, 1.5, 1, 0x7a4f35, -.11, .7, .3)
    .cone(.05, .3, 0xc99a5b, 0, .7, -.42, -1.1).cyl(.045, .045, .38, 0xc99a5b, .12, .19, .3).cyl(.045, .045, .38, 0xc99a5b, -.12, .19, .3).cyl(.045, .045, .38, 0xc99a5b, .12, .19, -.3).cyl(.045, .045, .38, 0xc99a5b, -.12, .19, -.3); }],
  ball: [3, 0, 1, s => { s.ell(.11, 1, 1, 1, W, 0, .11); }],
  pizza: [8, 0, 1, s => { s.box(.52, .1, .52, 0xe9d9b5, 0, .05).box(.53, .02, .12, PAL.red, 0, .1); }],
  sprinkler: [1, 0, 0, s => { s.cyl(.12, .16, .2, GREY, 0, .1).cyl(.05, .05, .3, PAL.teal, 0, .35).box(.34, .05, .05, PAL.gold, 0, .52).cyl(.02, .02, .3, STEEL, 0, 0, -.3, Math.PI / 2); }],
  drop: [10, 0, 1, s => { s.ell(.07, .8, 1.6, .8, WATER, 0, .07); }],
  mound: [6, 0, 1, s => { s.ell(.38, 1, .5, 1, BROWN, 0, 0).ell(.14, 1, .2, 1, 0x3b2a1c, 0, .17, .02); }],
  mole: [1, 0, 1, s => { s.ell(.15, 1, 1, 1.1, 0x5a4a43, 0, .15).ell(.045, 1, 1, 1, PINK, 0, .15, .18).ell(.03, 1, 1, 1, INK, .06, .2, .14).ell(.03, 1, 1, 1, INK, -.06, .2, .14).ell(.05, 1.4, .6, 1, PINK, .16, .08, .1).ell(.05, 1.4, .6, 1, PINK, -.16, .08, .1); }],
  balloon: [6, 1, 1, s => { s.ell(.22, .85, 1, .85, W, 0, 0).cone(.04, .08, W, 0, -.24, 0, Math.PI).cyl(.006, .006, 1.3, W, 0, -.9); }],
  kite: [1, 0, 1, s => { s.box(.6, .7, .02, PAL.red, 0, 0, 0, 0, 0, .0).box(.02, .7, .03, PAL.gold, 0, 0).box(.6, .02, .03, PAL.gold, 0, .08).cyl(.01, .01, 1.4, PAL.teal, 0, -1.05, -.02); for (let i = 0; i < 4; i++) s.box(.14, .08, .02, i % 2 ? PAL.gold : PAL.teal, 0, -.55 - i * .32, -.02); }],
  string: [1, 0, 1, s => { s.box(.03, 1, .03, 0xeeeeee, 0, .5); }],
  chair: [1, 0, 1, s => { s.box(.5, .04, .45, PAL.teal, 0, .4).box(.5, .5, .04, PAL.cream, 0, .7, -.23, -.25).box(.5, .5, .02, PAL.teal, 0, .7, -.25, -.25);
    for (const [x, z] of [[-.23, .2], [.23, .2], [-.23, -.18], [.23, -.18]]) s.cyl(.015, .015, .4, STEEL, x, .2, z); }],
  drum: [1, 0, 1, s => { s.cyl(.22, .22, .3, PAL.red, 0, 0, 0, Math.PI / 2).cyl(.225, .225, .04, W, 0, 0, .16, Math.PI / 2).cyl(.225, .225, .04, W, 0, 0, -.16, Math.PI / 2).box(.5, .05, .04, PAL.gold, 0, .2, 0); }],
  bee: [8, 0, 1, s => { s.ell(.05, 1, .85, 1.5, PAL.gold).ell(.052, 1, .86, .4, INK, 0, 0, -.03).box(.1, .01, .05, W, 0, .05, 0); }],
  drone: [1, 0, 1, s => { s.box(.3, .07, .3, INK, 0, 0).ell(.03, 1, 1, 1, PAL.red, 0, .05, .16); for (const x of [-1, 1]) for (const z of [-1, 1]) s.box(.04, .03, .04, INK, x * .15, 0, z * .15).cyl(.11, .11, .01, GREY, x * .22, .05, z * .22); }],
  puff: [6, 1, 1, s => { s.ell(.5, 1, .8, 1, W).ell(.38, 1, .8, 1, W, .38, -.05, .1).ell(.34, 1, .8, 1, W, -.34, -.05, -.1).ell(.3, 1, .8, 1, W, 0, .3, .1); }],
  sheep: [1, 0, 0, s => { s.ell(.26, .9, .8, 1.5, PINK, 0, .55, 0).ell(.12, 1, 1.1, 1.2, 0x4a3b36, 0, .72, .42).ell(.16, 1, .85, 1, W, 0, .86, .36).ell(.04, .8, 1.4, .6, 0x4a3b36, .12, .76, .36).ell(.04, .8, 1.4, .6, 0x4a3b36, -.12, .76, .36).ell(.05, 1, 1, 1, PINK, 0, .6, -.42);
    for (const [x, z] of [[-.1, .25], [.1, .25], [-.1, -.25], [.1, -.25]]) s.cyl(.035, .035, .42, PINK, x, .21, z).ell(.075, 1, .9, 1, W, x, .06, z); }],
  tractor: [2, 1, 0, s => { s.box(.9, .6, 1.5, W, 0, .95, -.1).box(.75, .55, .9, W, 0, .8, .9).box(.8, .08, .6, INK, 0, 1.5, -.4).cyl(.04, .04, .7, INK, .25, 1.45, .75).cyl(.05, .05, 1.2, STEEL, .4, 1.7, -.7, 0, 0)
    .box(.05, 1, .05, STEEL, .38, 1.6, -.8).box(.05, 1, .05, STEEL, -.38, 1.6, -.8).box(.9, .05, .5, STEEL, 0, 2.1, -.8);
    for (const x of [-1, 1]) s.cyl(.6, .6, .3, INK, x * .65, .6, -.4, 0, Math.PI / 2).cyl(.32, .32, .22, INK, x * .55, .32, 1, 0, Math.PI / 2).cyl(.26, .26, .32, PAL.gold, x * .65, .6, -.4, 0, Math.PI / 2); }],
  ufo: [1, 0, 0, s => { s.ell(1.3, 1, .26, 1, 0xb7c0cc, 0, 0).ell(.6, 1, 1, 1, 0x8fe3ff, 0, .22).ell(.5, 1, .35, 1, GREY, 0, -.18); for (let i = 0; i < 6; i++) s.ell(.12, 1, .8, 1, PAL.gold, Math.sin(i * 1.047) * 1.1, -.02, Math.cos(i * 1.047) * 1.1); }],
  beam: [1, 0, 1, s => { s.cone(1, 1, 0xfff3a8, 0, .5, 0, 0, 0, 12); }],
  skunk: [1, 0, 0, s => { s.ell(.2, 1, .8, 1.5, INK, 0, .25, 0).box(.06, .01, .5, W, 0, .44, 0).ell(.1, 1, 1, 1.1, INK, 0, .3, .32).ell(.035, 1, 1, 1, W, 0, .29, .42).ell(.13, .8, 2.2, .8, INK, 0, .55, -.38, .35).ell(.07, .6, 2, .6, W, 0, .6, -.36, .35)
    .cyl(.035, .035, .2, INK, .1, .1, .18).cyl(.035, .035, .2, INK, -.1, .1, .18).cyl(.035, .035, .2, INK, .1, .1, -.18).cyl(.035, .035, .2, INK, -.1, .1, -.18); }],
  dimples: [1, 0, 0, s => { s.ell(.5, 1, 1, 1, W, 0, .85).ell(.1, 1, 1, .5, 0xd8d3c4, .3, .95, .38).ell(.1, 1, 1, .5, 0xd8d3c4, -.3, .75, .4).ell(.1, 1, 1, .5, 0xd8d3c4, .0, 1.2, .35).ell(.1, 1, 1, .5, 0xd8d3c4, .35, .65, .3)
    .ell(.11, 1, 1.2, .7, W, .17, .98, .44).ell(.11, 1, 1.2, .7, W, -.17, .98, .44).ell(.04, 1, 1, 1, INK, .17, .97, .5).ell(.04, 1, 1, 1, INK, -.17, .97, .5).box(.2, .035, .03, INK, 0, .78, .49)
    .box(.12, .36, .04, PAL.red, 0, .52, .48).ell(.07, 1, 1, .6, PAL.red, 0, .7, .5).cyl(.05, .05, .36, W, .52, .78, 0, 0, -.6).cyl(.05, .05, .36, W, -.52, .78, 0, 0, .6).ell(.08, 1, 1, 1, PAL.red, .62, .62).ell(.08, 1, 1, 1, PAL.red, -.62, .62)
    .cyl(.07, .07, .3, W, .18, .25).cyl(.07, .07, .3, W, -.18, .25).ell(.13, 1, .6, 1.7, INK, .18, .05, .06).ell(.13, 1, .6, 1.7, INK, -.18, .05, .06); }],
  cone: [1, 0, 1, s => { s.cone(.2, .6, ORANGE, 0, .3).box(.5, .04, .5, ORANGE, 0, .02).box(.22, .08, .22, W, 0, .35); }],
  turtle: [1, 0, 0, s => { s.ell(.36, 1, .6, 1.25, 0x5d8c3e, 0, .25).ell(.2, 1, .5, 1, 0x7aa84f, 0, .38, .05).ell(.1, 1, .9, 1.2, 0x9bb35a, 0, .24, .5).ell(.02, 1, 1, 1, INK, .05, .28, .58).ell(.02, 1, 1, 1, INK, -.05, .28, .58);
    for (const [x, z] of [[-.28, .3], [.28, .3], [-.28, -.3], [.28, -.3]]) s.ell(.09, 1, .7, 1.4, 0x9bb35a, x, .08, z); }],
  fries: [1, 0, 1, s => { s.box(.16, .16, .1, PAL.red, 0, .08).box(.17, .06, .02, W, 0, .1, .052); for (let i = 0; i < 5; i++) s.box(.03, .14, .03, PAL.gold, (i - 2) * .03, .2, 0, 0, 0, (i - 2) * .12); }],
  gull: [1, 0, 1, s => { s.ell(.14, 1, .8, 2, W).ell(.07, 1, 1, 1.1, W, 0, .06, .26).box(.025, .02, .09, ORANGE, 0, .05, .38).box(1, .02, .3, W, 0, .04, -.02).box(.3, .022, .2, GREY, .6, .04, -.02).box(.3, .022, .2, GREY, -.6, .04, -.02).cone(.06, .2, GREY, 0, 0, -.3, -1.57); }],
  splash: [1, 1, 1, s => { s.cyl(1, 1, .05, W, 0, .02, 0, 0, 0, 12); for (let i = 0; i < 8; i++) { const a = i * .785; s.cone(.12, .8, W, Math.sin(a) * .45, .4, Math.cos(a) * .45, Math.cos(a) * .5, -Math.sin(a) * .5); } s.cone(.2, 1.2, W, 0, .6, 0); }]
};

export function createCast({ group, low }) {
  const pools = {}, folk = {}, plist = [], flist = [];
  const cast = {
    low, group, k: 1,
    prop(name) {
      let r = pools[name];
      if (r) return r.pool;
      const [n, tint, tiny, build] = PROPS[name], s = sculpt(low || !!tiny);
      build(s);
      const geo = s.geo(), pool = makePool(geo, n, { tint: !!tint, name: 'living-moment-' + name });
      const col = new Uint32Array(n), put = pool.put;
      // Everything on stage grows in over the first moments and shrinks away over the last (cast.k): a soft arrival, never a pop.
      pool.put = (i, x, y, z, yaw = 0, sz = 1, pitch = 0, roll = 0, sy = sz) => (cast.k > 0.02 ? put(i, x, y, z, yaw, sz * cast.k, pitch, roll, sy * cast.k) : pool.off(i));
      pool.paint = (i, hex) => { if (col[i] !== hex + 1) { col[i] = hex + 1; pool.tint(i, hex); } };   // only writes when it changes
      pools[name] = r = { pool, tris: trisOf(geo) }; plist.push(r);
      group.add(pool.mesh);
      return pool;
    },
    who(key) {
      let r = folk[key];
      if (r) return r.actor;
      const look = FOLK[key.split('#')[0]], a = makeActor(look, low, { name: 'living-moment-' + key }), geos = {};
      const put = a.put;
      a.put = (x, y, z, yaw = 0, size = 1, pitch = 0, roll = 0) => (cast.k > 0.02 ? put(x, y, z, yaw, size * cast.k, pitch, roll) : a);
      a.pose = n => { a.mesh.geometry = geos[n] ??= folkGeo(look, n, low); return a; };   // makeActor's own pose() builds a key string every call
      folk[key] = r = { actor: a }; flist.push(r);
      group.add(a.mesh);
      return a;
    },
    // Start of a frame a moment is playing: clear last frame's puts.
    begin(k = 1) { cast.k = k; for (const r of plist) r.pool.offAll(); for (const r of flist) r.actor.mesh.visible = false; },
    end() { for (const r of plist) r.pool.done(); },
    hideAll() { cast.begin(0); cast.end(); },
    // What is on screen now: meshes (draw calls) and triangles.
    stats() {
      let draws = 0, tris = 0;
      for (const r of plist) if (r.pool.mesh.visible) { draws++; tris += r.tris * r.pool.live; }
      for (const r of flist) if (r.actor.mesh.visible) { draws++; tris += trisOf(r.actor.mesh.geometry); }
      return { draws, tris };
    },
    // Everything built so far (the tests check it stops growing).
    built: () => plist.length + flist.length,
    visibleMeshes: () => group.children.filter(m => m.visible)
  };
  return cast;
}
