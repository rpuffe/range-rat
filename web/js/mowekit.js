// Pocket Muni's groundskeeper. -Z is forward. One washable shell, separate rolling
// axles and expression parts. All eyes and lamps stay legible under the grime.
import * as THREE from 'three';
import { BOSS } from './mowe.js';
import { mergeParts } from './boxmerge.js';
import { softBox } from './returnkit.js';
import { washCoat } from './washcoat.js';

const ink = 0x172b36, rubber = 0x213545, teal = 0x00776f, cream = 0xffedbd, gold = 0xffad17;
const box = (color,x,y,z,w,h,d,rz=0) => ({color,x,y,z,w,h,d,rz});
const round = (color,x,y,z,w,h,d,r) => ({color,x,y,z,g:softBox(w,h,d,r,.035)});
const disc = (color,x,y,z,r,h) => ({color,x,y,z,g:new THREE.CylinderGeometry(r,r,h,16).rotateZ(Math.PI/2)});
const both = f => [-1,1].flatMap(f);

export function mowerKit() {
  const body = new THREE.Group();
  const paint = new THREE.MeshLambertMaterial({vertexColors:true});
  const mount = (geo,mat,x=0,y=0,z=0) => {
    const part = new THREE.Mesh(geo,mat);
    part.position.set(x,y,z);
    body.add(part);
    return part;
  };
  const parts = [
    round(ink,0,.53,0,1.69,.44,2.13,.16),
    round(teal,0,.84,.02,1.89,.49,2.03,.18),
    round(gold,0,1.31,0,1.77,1.11,1.7,.36),
    round(cream,0,1.38,-.36,1.84,1.01,1.22,.36),
    round(ink,0,1.39,-.972,1.61,.786,.205,.28),
    round(teal,0,1.88,-.31,1.66,.205,1.3,.09),
    round(gold,0,1.99,-.26,1.32,.125,.99,.05),
    round(ink,0,.811,-1.008,1.12,.274,.19,.084),
    round(teal,0,.29,-1.342,2.38,.32,1.026,.13),
    round(ink,0,.169,-1.35,2.44,.156,1.04,.065),
    round(gold,0,.374,-1.748,2.312,.149,.251,.06),
    round(ink,0,1.361,.87,1.09,.511,.114,.131),
    ...both(d=>[
      disc(ink,d*.911,1.355,-.178,.283,.14), disc(gold,d*.989,1.355,-.178,.22,.07),
      disc(cream,d*1.035,1.355,-.178,.119,.05),
      round(ink,d*.79,.547,-1.493,.445,.221,.281,.085),
      round(cream,d*.79,.55,-1.64,.35,.14,.101,.058),
      box(cream,d*.175,.363,-1.881,.26,.078,.026,-d*.49),
      box(cream,d*.29,.323,-1.882,.074,.145,.026),
      box(ink,d*.65,1.71,.733,.106,.759,.116),
      box(cream,d*.646,1.87,.74,.118,.097,.128),
    ]),
  ];
  for (let i=-3;i<=3;i++) parts.push(box(cream,i*.116,.809,-1.112,.049,.154,.032,.23));
  for (let i=-1;i<=1;i++) parts.push(box(gold,0,1.36+.121*i,.934,.82,.051,.022));
  const geo = mergeParts(parts);
  geo.computeBoundingBox();
  const coat = washCoat(0x805029,geo.boundingBox);
  const shell = mount(geo,coat.material);
  shell.castShadow = true;
  shell.name = 'mower-shell';
  const impact = new THREE.Vector3();
  shell.userData.rinse = (point,dt) => coat.rinse(shell.worldToLocal(impact.copy(point)),dt);

  const tires = both(d => [
    disc(ink,d*.99,0,0,.425,.434),disc(rubber,d*1.196,0,0,.375,.058),
    disc(cream,d*1.233,0,0,.258,.055),disc(teal,d*1.26,0,0,.191,.064),
    disc(gold,d*1.296,0,0,.088,.072),
  ]);
  for (let i=0;i<12;i++) {
    const a = i*Math.PI/6;
    for (const d of [-1,1]) tires.push({...box(rubber,d*.99,.421*Math.cos(a),.421*Math.sin(a),.435,.082,.15),rx:a});
  }
  const wheels = mergeParts(tires);
  const axles = [-.698,.698].map(z=>mount(wheels,paint,0,.46,z));
  const livery = new THREE.MeshLambertMaterial();
  const trim = mount(mergeParts([
    round(0xffffff,0,1.861,-.738,1.85,.137,.954,.06),
    ...both(d=>[box(0xffffff,d*.95,.988,.055,.097,.133,1.39)]),
    box(0xffffff,.913,2.424,.727,.55,.295,.043),
    box(ink,.652,2.266,.727,.048,.754,.052),
  ]),livery);
  const bag = mount(mergeParts([round(0x345055,0,0,.35,1.27,.77,.77,.16),
    round(0x1b3339,0,.335,.365,1.32,.15,.805,.05),box(cream,0,0,.747,.84,.071,.028)]),paint,0,.817,.963);

  // An LED face with slanted bars for the hunt, Xs for the cough, happy arches when tame.
  const leds = new THREE.MeshBasicMaterial();
  const angry = mount(mergeParts(both(d=>[
    round(cream,d*.357,1.37,0,.212,.277,.086,.081),
    box(cream,d*.353,1.53,0,.476,.092,.077,d*.41),
  ])),leds,0,0,-1.096);
  const cough = mount(mergeParts(both(d=>both(s=>box(cream,d*.346,1.392,0,.37,.083,.055,s*.8)))),leds,0,0,-1.096);
  const smile = mount(mergeParts([
    ...both(d=>both(s=>box(cream,d*.345+s*.073,1.447,0,.22,.08,.051,-s*.72))),
    ...both(s=>box(cream,s*.066,1.237,0,.16,.044,.047,s*.418)),
  ]),leds,0,0,-1.096);
  mount(new THREE.CylinderGeometry(.143,.173,.132,12),new THREE.MeshLambertMaterial({color:ink}),0,2.091,.145);
  const beacon = mount(new THREE.CapsuleGeometry(.119,.109,3,12),leds,0,2.243,.145);

  // The boss's own parts (the fight only): teeth along the deck, a bull bar, a scowling brow, two smoke stacks and a row of
  // horns: one merged mesh. And the blades under the deck: one mesh that turns, and swings out to the disc's edge for the
  // spin (web/js/mowe.js FIGHT.SPIN_R). The pet has neither.
  const steel = 0xc9ccd2, red = 0xe53324;
  const cone = (color,x,y,z,r,h,rx=0,rz=0) => ({color,x,y,z,rx,rz,g:new THREE.ConeGeometry(r,h,6)});
  const stack = (color,x,y,z,r,h) => ({color,x,y,z,g:new THREE.CylinderGeometry(r,r*1.15,h,8)});
  const teeth = [];
  for (let i=-4;i<=4;i++) teeth.push(cone(cream,i*.26,.63,-2.0,.12,.38,Math.PI*.9), cone(cream,i*.26+.13,.3,-1.93,.1,.3,Math.PI*.12));   // fangs down from the bar, up from the deck
  const menace = mount(mergeParts([
    ...teeth,
    box(ink,0,.86,-2.02,2.62,.13,.13), ...both(d=>[box(ink,d*1.2,.62,-1.96,.13,.6,.13), box(ink,d*.4,.62,-1.99,.1,.5,.1)]),
    ...both(d=>[
      box(ink,d*.42,1.86,-1.02,.95,.2,.3,d*.3),
      stack(ink,d*.72,2.55,.62,.13,1.25), stack(gold,d*.72,3.2,.62,.17,.12),
      cone(red,d*.62,2.2,-.55,.11,.42,0,-d*.35), cone(red,d*.7,2.18,-.1,.1,.36,0,-d*.42), cone(red,d*.66,2.14,.3,.09,.3,0,-d*.42),
    ]),
  ]),paint);
  menace.visible = false; menace.name = 'mower-menace';
  const BLADE = 1.25;   // a blade's own reach (m, at scale 1)
  const blades = mount(mergeParts([
    {color:ink,x:0,y:0,z:0,g:new THREE.CylinderGeometry(.34,.34,.14,10)},
    ...[0,1,2].flatMap(i=>{ const a=i*Math.PI*2/3, cx=Math.cos(a), sz=-Math.sin(a); return [
      {...box(steel,cx*BLADE*.52,0,sz*BLADE*.52,BLADE*.96,.05,.3),ry:a},
      {...box(red,cx*BLADE*.94,.005,sz*BLADE*.94,BLADE*.14,.06,.32),ry:a},
    ]; }),
  ]),paint,0,.27,-.2);
  blades.visible = false; blades.name = 'mower-blades';

  let dirt = -1, roll = 0, lastX, lastZ, look = 0, whirl = 0, reach = 1;
  function update(s,crewColor) {
    const friendly = s.kind === 'tame' || s.phase === 'tamed';
    const mud = friendly ? 0 : s.gunk ?? 1;
    if (dirt !== mud) { coat.setDirt(mud*.78); dirt = mud; }
    bag.visible = !friendly || s.load > 0;
    menace.visible = blades.visible = s.kind === 'boss' && s.phase === 'hunt';
    const load = Math.min(1,(s.load ?? s.eaten ?? 0)/BOSS.CATCHER);
    bag.scale.set(1,.59+.41*load,.45+.65*load);
    angry.visible = !friendly && !s.cough;
    smile.visible = friendly;
    cough.visible = !friendly && !!s.cough;
    leds.color.setHex(friendly ? 0x77ffdc : s.cough ? 0xffdf5a : s.enraged ? 0xff321e : 0xff6736);
    livery.color.set(friendly ? (crewColor ?? teal) : s.enraged ? 0xe53324 : teal);
  }
  function animate(s,dt,t,target,near,calm) {
    if (lastX != null && s.moving) {
      const travel = -(s.x-lastX)*Math.sin(s.yaw) - (s.z-lastZ)*Math.cos(s.yaw);
      if (Math.abs(travel)<3) roll -= travel/.46;
    }
    lastX = s.x; lastZ = s.z;
    for (const axle of axles) axle.rotation.x = roll;
    const side = target ? (target.x-s.x)*Math.cos(s.yaw)-(target.z-s.z)*Math.sin(s.yaw) : 0;
    look += (THREE.MathUtils.clamp(side*.052,-.111,.111)-look)*Math.min(1,dt*9);
    angry.position.x = look;
    const greeting = smile.visible && (near || s.blocked || s.out === 'happy');
    smile.position.x = look;
    const wobble = calm ? 0 : s.cough ? .062*Math.sin(t*24) : s.roar ? .05*Math.sin(t*38) : s.spin && !s.spin.on ? .03*(s.spin.k ?? 0)*Math.sin(t*31) : greeting ? .094*Math.sin(t*7) : 0;
    body.rotation.z = wobble;
    body.position.y = Math.abs(wobble)*.89;
    body.rotation.x = calm ? 0 : s.mode === 'rev' || s.lob ? -.063 : s.mode === 'charge' ? .05 : s.roar ? -.12 : 0;
    beacon.scale.y = calm || !s.rage ? 1 : 1.15+.24*Math.sin(t*14);
    trim.position.y = calm || !greeting ? 0 : .033*Math.sin(t*10);
    if (blades.visible) {   // the blades idle under the deck, wind up with the disc's warning and swing out to its edge
      const out = s.spin ? (s.spin.on ? 1 : .25+.5*(s.spin.k ?? 0)) : 0;
      const want = 1 + out*Math.max(0,(s.spin?.r ?? 0)/((s.size ?? 1)*BLADE) - 1);
      reach += (want-reach)*Math.min(1,dt*(want>reach ? 10 : 5));
      blades.scale.set(reach,1,reach);
      whirl += dt*(calm ? 2 : s.spin ? 9+22*out : s.enraged ? 7 : 4);
      blades.rotation.y = whirl;
    }
  }
  return {body,shell,menace,blades,update,animate};
}
