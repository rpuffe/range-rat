// Toys face +Z. The cabin view places each one on its original interaction point.
import * as THREE from 'three';
import { mergeParts } from './boxmerge.js';
import { softBox } from './returnkit.js';
import { HAT_COLOURS, FLAG } from './cabin.js';

const navy = 0x163846, teal = 0x088d80, gold = 0xffb939, cream = 0xffedc8, red = 0xea4b29;
const box = (color,x,y,z,w,h,d,rz=0) => ({color,x,y,z,w,h,d,rz});
const oval = (color,x,y,z,w,h,d,rz=0) => ({color,x,y,z,rz,g:new THREE.SphereGeometry(1,12,7).scale(w,h,d)});
const post = (color,x,y,z,r,h,rz=0) => ({color,x,y,z,rz,g:new THREE.CylinderGeometry(r,r,h,12)});
const pair = fn => [-1,1].flatMap(fn);

function cap(color,x,y,z) {
  return [oval(color,x,y,z,.189,.135,.18), oval(color,x,y-.045,z+.14,.182,.024,.15),
    oval(gold,x,y+.132,z,.032,.023,.032),oval(cream,x,y+.04,z+.168,.046,.043,.013)];
}
export function hatStand() {
  const parts = [post(navy,0,.23,0,.29,.16),post(gold,0,.32,0,.236,.056),
    post(teal,0,1.15,0,.067,1.66),oval(gold,0,2,0,.108,.108,.108)];
  for (let i=0;i<4;i++) {
    const x = i%2 ? .28 : -.28, y = 1.24+Math.floor(i/2)*.49;
    parts.push(box(gold,x/2,y-.083,0,.324,.055,.06,x), ...cap(HAT_COLOURS[i],x,y,0));
  }
  return mergeParts(parts);
}
export function tossedHat() { return mergeParts(cap(0xffffff,0,0,0)); }

export function radio() {
  const parts = [
    box(0x975337,0,.51,0,.86,.55,.52),box(0x62372d,0,.26,0,.92,.095,.55),
    box(0xf8ab55,0,.795,0,.94,.078,.58),box(0x6c3926,0,.51,.268,.76,.065,.04,-.48),
    {color:teal,x:0,y:1.095,z:0,g:softBox(.844,.49,.33,.065,.023)},
    {color:cream,x:0,y:1.095,z:.17,g:softBox(.788,.422,.042,.05,.012)},
    oval(navy,-.161,1.095,.198,.178,.178,.026),box(navy,.191,1.186,.198,.298,.113,.031),
    box(gold,.191,1.186,.216,.267,.063,.01),box(red,.236,1.186,.224,.014,.09,.012),
    post(cream,-.318,1.564,0,.012,.63,.33),oval(red,-.42,1.86,0,.034,.034,.034),
    box(navy,0,1.486,0,.421,.049,.062),
    ...pair(d=>[box(navy,d*.19,1.39,0,.04,.18,.046),oval(navy,.19+d*.08,1.008,.213,.071,.071,.034),
      oval(d>0?red:teal,.19+d*.08,1.008,.238,.053,.053,.02)]),
  ];
  for(let i=-3;i<=3;i++) parts.push(box(cream,-.161,1.095+i*.039,.226,.29-.013*i*i,.013,.012));
  return mergeParts(parts);
}

export function dimples() {
  const fur=0xb56737, muzzle=0xffcb89, ink=0x301e2a;
  const parts=[
    post(navy,0,.074,0,.576,.148),post(gold,0,.148,0,.553,.042),
    oval(fur,0,.88,0,.467,.666,.41),oval(muzzle,0,.857,.229,.359,.5,.223),
    post(teal,0,1.346,0,.42,.155),box(teal,.18,1.17,.414,.162,.361,.054,.27),
    oval(fur,0,1.84,0,.549,.502,.463),
    ...pair(d=>[
      oval(ink,d*.267,.243,.071,.221,.141,.287),
      oval(fur,d*.429,2.162,0,.163,.173,.115), oval(0xf49b79,d*.438,2.167,.081,.105,.111,.048),
      oval(ink,d*.197,1.918,.428,.064,.092,.041),oval(0xffffff,d*.197-.016,1.95,.463,.02,.026,.012),
      box(0xfff9e7,d*.06,1.54,.497,.108,.167,.064),
      oval(muzzle,d*.13,1.698,.413,.217,.151,.129),
    ]),
    oval(ink,0,1.784,.551,.112,.076,.065),
    oval(teal,0,2.225,0,.465,.231,.425), oval(teal,0,2.136,.354,.487,.043,.301),
    oval(gold,0,2.314,.397,.086,.086,.023),
    oval(fur,-.489,1.028,.08,.141,.368,.16,-.44),
    oval(fur,.545,1.411,.084,.151,.377,.161,-.524),
    oval(cream,.722,1.738,.124,.183,.213,.139),
    oval(0xffa272,.722,1.72,.254,.088,.086,.02),
  ];
  for(let i=-1;i<=1;i++) parts.push(oval(cream,.722+i*.118,1.909-.041*i*i,.151,.066,.112,.089,-i*.34));
  return mergeParts(parts);
}

export function mast() {
  const h=FLAG.TOP+.3;
  return mergeParts([post(cream,0,h/2,0,.066,h),post(navy,0,.3,0,.173,.6),
    post(teal,0,.75,0,.102,.38),post(gold,0,.972,0,.113,.076),oval(gold,0,h,0,.135,.135,.135)]);
}
export function pennant() {
  return mergeParts([box(teal,0,0,0,1.2,.7,.032),box(gold,-.54,0,0,.09,.7,.046),
    ...pair(d=>[box(cream,0,d*.311,0,1.2,.043,.043),oval(cream,.068,0,d*.02,.226,.226,.021),
      oval(teal,.068,-.071,d*.045,.14,.026,.009),box(red,.045,.043,d*.045,.024,.215,.014),
      box(red,.112,.118,d*.045,.145,.066,.016)])]);
}
