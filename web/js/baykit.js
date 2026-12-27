// Pocket Muni hitting stations. Leave the 1.6 m turf mesh and its wash shader
// alone. The surround, tray, bag and balls are visual only.
import * as THREE from 'three';
import { mergeParts } from './boxmerge.js';
import { poly } from './toyparts.js';
import { LINE_Z, TEE_Z, builtUpper } from './bays.js';
import { LINE } from './sim.js';
import { UPPER, bucketFor } from './customers.js';

const ink = 0x243338, rubber = 0x364844, mint = 0x198369, green = 0x105947;
const ivory = 0xffefcc, orange = 0xff7725, gold = 0xffbe24, steel = 0xb5cdd1;
const box = (color,x,y,z,w,h,d,rz=0) => ({color,x,y,z,w,h,d,rz});
const round = (color,x,y,z,r,h,sides=10) =>
  ({color,x,y,z,g:new THREE.CylinderGeometry(r,r,h,sides)});
const oval = (color,x,y,z,w,h,d) =>
  ({color,x,y,z,g:new THREE.SphereGeometry(1,8,5).scale(w,h,d)});
const signX = 1.35, signZ = 0.72, signY = 0.525;
const tee = TEE_Z - LINE_Z;
const trayX = 1.086;
const rows = 5, columns = 3;
const styles = [0xe84930,0x1986cd,0x148560];
const capacity = LINE.length + UPPER.X.length;

// A single number texture labels the turf and the upright enamel plate.
// Keep the origin and the first quad on the original sign for callout checks.
export function numberGeometry() {
  const g = new THREE.BufferGeometry();
  const p = [], uv = [], indices = [];
  function quad(x,y,z,w,h,upright) {
    const start = p.length / 3;
    for (const [a,b] of [[0,0],[1,0],[1,1],[0,1]]) {
      const v = (b-0.5)*h;
      p.push(x+(a-0.5)*w,y+(upright?v:0),z-(upright?0:v));
      uv.push(a,b);
    }
    indices.push(start,start+1,start+2,start,start+2,start+3);
  }
  quad(0,0,0,0.5,0.5,false);
  quad(signX,signY-0.045,signZ-0.62+0.062,0.415,0.415,true);
  quad(signX,signY-0.045,signZ-0.62-0.048,-0.415,0.415,true);
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(indices);
  return g;
}

function station(upper) {
  const parts = [
    box(ink,-0.144,0.021,0,1.99,0.03,1.76),
    box(rubber,-0.952,0.037,0,0.304,0.01,1.64),
    box(mint,-0.959,0.043,0,0.262,0.009,1.56),
    box(green,0.835,0.043,0,0.071,0.02,1.69),
    box(ink,0.835,0.047,0.07,0.035,0.018,1.29),
    // Recessed, fluted practice-ball tray.
    box(ink,trayX,0.043,0.008,0.43,0.078,0.7),
    box(green,trayX,0.082,0.008,0.372,0.017,0.643),
    box(orange,trayX,0.088,0.339,0.401,0.067,0.049),
    box(mint,trayX,0.088,-0.329,0.401,0.067,0.05),
    round(gold,0,0.05,tee,0.034,0.023,8),
    round(ivory,0,0.064,tee,0.021,0.015,8),
  ];
  for (const side of [-1,1]) {
    parts.push(box(rubber,-0.144,0.039,side*0.84,1.986,0.024,0.08),
      box(gold,-0.14,0.052,side*0.84,1.42,0.004,0.019),
      box(orange,0.73,0.052,side*0.84,0.15,0.009,0.074),
      box(mint,trayX+side*0.193,0.089,0.008,0.041,0.061,0.7),
      box(rubber,trayX+side*0.056,0.09,0,0.017,0.023,0.598));
  }
  for (let i=0;i<10;i++) parts.push(box(green,-0.96,0.048,-0.675+i*0.15,0.198,0.004,0.033));
  if (upper) {
    parts.push(box(0x398544,0,0.031,0,1.6,0.021,1.6));
  } else {
    parts.push(box(green,signX,0.064,signZ,0.41,0.119,0.265),
      round(ivory,signX,0.234,signZ,0.055,0.33),
      box(green,signX,signY,signZ,0.582,0.424,0.085),
      box(ivory,signX,signY,signZ+0.043,0.553,0.392,0.012),
      box(green,signX,signY,signZ+0.05,0.512,0.35,0.016),
      box(orange,signX,signY+0.216,signZ,0.57,0.042,0.098));
    for (const s of [-1,1]) parts.push(oval(gold,signX+s*0.218,signY,signZ+0.06,0.021,0.021,0.013));
  }
  return mergeParts(parts);
}

// A crew bay, one mesh (main.js stands one on each of sim.js BAYS): the stations' rubber frame round the crew's orange
// turf, a tee where the ball leaves (swingLaunch, 0.4 m up the mat), and a striped pole with a pennant.
export function crewBay(low = false) {
  const n = low ? 6 : 10, X = -1.02, Z = 1.02, band = 0.34;
  const p = [box(ink,0,0.021,0,2.2,0.03,2.2),box(0xe8842c,0,0.036,0,1.8,0.03,1.8),
    box(0xf2a04a,-0.55,0.056,0,0.09,0.012,1.6),box(ivory,0.62,0.056,0,0.05,0.012,1.6),
    round(gold,0,0.056,-0.4,0.06,0.02,8),round(ivory,0,0.075,-0.4,0.024,0.045,6),
    round(green,X,0.09,Z,0.13,0.14,n),oval(gold,X,5*band+0.12,Z,0.085,0.085,0.085)];
  for (const s of [-1,1]) p.push(box(mint,0,0.043,s*1.0,2.16,0.026,0.13),box(mint,s*1.0,0.043,0,0.13,0.026,1.87),
    box(gold,0,0.061,s*1.0,1.7,0.014,0.03));
  for (let i=0;i<5;i++) p.push({color:i%2 ? ivory : 0xe04e37,x:X,y:0.08+(i+0.5)*band,z:Z,g:new THREE.CylinderGeometry(0.05,0.05,band,n,1,true)});
  const at = [[0,-0.24],[0.72,0],[0,0.24]].map(([x,y])=>[X+0.05+x,1.5+y,Z]);
  p.push(poly(orange,...at),poly(orange,...at.toReversed()));
  return mergeParts(p);
}

const golfBags = [];
export function bagForLook(look) {
  const style = look % styles.length;
  return golfBags[style] ??= golfBag(styles[style]);
}

function golfBag(color) {
  // Pocket, folded towel, padded strap and a fan of woods and irons.
  const p = [round(ink,0,0.059,0,0.194,0.116),
    round(color,0,0.458,0,0.18,0.728),
    round(ivory,0,0.74,0,0.187,0.063),
    round(ink,0,0.846,0,0.193,0.073),
    round(gold,0,0.808,0,0.19,0.018),
    box(ink,0,0.327,0.151,0.253,0.398,0.137),
    box(color,0,0.32,0.168,0.226,0.35,0.134),
    box(ivory,0,0.429,0.239,0.22,0.025,0.012),
    box(gold,0.075,0.386,0.25,0.027,0.084,0.013),
    box(ivory,-0.163,0.601,0.07,0.116,0.274,0.106,-0.12),
    box(mint,-0.178,0.519,0.07,0.12,0.037,0.11,-0.12),
    box(ink,0.218,0.576,0,0.061,0.36,0.09,0.29),
    box(ink,0.227,0.29,0,0.061,0.26,0.09,-0.29),
    box(ink,0,0.424,-0.172,0.186,0.51,0.065),
    box(color,0,0.425,-0.2,0.162,0.467,0.048),
    box(ivory,0,0.552,-0.228,0.158,0.062,0.017,-0.32),
    box(gold,0,0.477,-0.228,0.158,0.028,0.017,-0.32)];
  for (let j=-2;j<=2;j++) {
    const len = [0.426,0.293,0.507,0.354,0.267][j+2];
    const angle = -j*0.144, x = j*0.051, z = j%2 ? 0.067 : -0.053;
    const dx = -Math.sin(angle)*len, y = 0.85+Math.cos(angle)*len;
    p.push({...round(steel,x+dx/2,(0.85+y)/2,z,0.013,len,6),rz:angle});
    if (j===0 || j===-2) {
      p.push(oval(j===0 ? color : ivory,x+dx,y,z,0.081,0.103,0.085),
        round(j===0 ? ivory : orange,x+dx,y-0.071,z,0.064,0.04,8));
    } else {
      p.push(box(steel,x+dx+0.04,y,z,0.124,0.057,0.053,angle+0.36),
        box(ink,x+dx+0.04,y+0.008,z+0.028,0.08,0.019,0.008,angle+0.36));
    }
  }
  return mergeParts(p);
}

export function createBayKit(scene) {
  const material = new THREE.MeshLambertMaterial({vertexColors:true});
  const matrix = new THREE.Matrix4();
  function batch(name,geo,n,mat=material) {
    const m = new THREE.InstancedMesh(geo,mat,n);
    m.name = name; m.visible = false; m.count = 0;
    scene.add(m);
    return m;
  }
  const lower = batch('bay-surrounds',station(false),LINE.length);
  const upper = batch('upper-surrounds',station(true),UPPER.X.length);
  const bags = styles.map((_,i)=>batch('golf-bags-'+i,bagForLook(i),capacity));
  const balls = batch('practice-balls',new THREE.SphereGeometry(0.047,6,4),capacity*(rows*columns+1),
    new THREE.MeshLambertMaterial({color:0xfffbee}));
  const locations = [...LINE.map(m=>[m.x,0,LINE_Z]),...UPPER.X.map(x=>[x,UPPER.FLOOR,UPPER.Z-tee])];
  LINE.forEach((m,i)=>lower.setMatrixAt(i,matrix.makeTranslation(...locations[i])));
  UPPER.ORDER.forEach((k,i)=>upper.setMatrixAt(i,matrix.makeTranslation(...locations[UPPER.FROM+k])));
  // Build static bounds at full capacity before reducing the visible count.
  for (const m of [lower,upper]) {
    m.count = m.instanceMatrix.count;
    m.computeBoundingSphere();
    m.count = 0;
  }
  const dynamic = [...bags,balls];
  const lastStyle = new Int8Array(capacity).fill(-1), lastLoad = new Int8Array(capacity);
  const cool = new Float64Array(capacity);
  function add(m,x,y,z) { m.setMatrixAt(m.count++,matrix.makeTranslation(x,y,z)); }
  return {
    shot(i,time) { cool[i] = time + 0.52; },
    shadows(shade,eye) {
      for (let i=0;i<capacity;i++) {
        const [x,y,z] = locations[i];
        if ((eye.x-x)**2 + (eye.z-z)**2 > 24**2) continue;
        if (i<lower.count) shade.cast(x+signX,z+signZ,y,0.51,0.62);
        if (lastStyle[i] < 0) continue;
        shade.cast(x+1.506,z-0.342,y,0.51,1.13);
        shade.cast(x-1.36,z+tee+0.45,y,0.44,0.29);
      }
    },
    update(s) {
      lower.count = Math.min(LINE.length,s.nMats ?? 10);
      let online = 0;
      for (const p of s.players) if (p.online) online++;
      upper.count = s.venue >= 2 ? builtUpper(online,s.up) : 0;
      lower.visible = lower.count > 0; upper.visible = upper.count > 0;
      let bagChange = false, loadChange = false;
      for (let i=0;i<capacity;i++) {
        const open = i<UPPER.FROM ? i<lower.count : UPPER.ORDER.indexOf(i-UPPER.FROM)<upper.count;
        const w = s.phase === 'shift' && open && s.mats?.[i];
        const playing = w?.st === 'playing';
        const style = playing ? (w.look ?? 0)%styles.length : -1;
        if (!playing) cool[i] = 0;
        const remaining = playing ? Math.max(0,w.left-1) : 0;
        const count = Math.min(rows*columns,Math.ceil(remaining*rows*columns/(bucketFor(s.venue)-1)));
        // The low bit tracks whether the replacement ball is on the tee.
        const load = count*2 + (playing && w.left>0 && s.ct>=cool[i] ? 1 : 0);
        if (style !== lastStyle[i]) { lastStyle[i] = style; bagChange = true; }
        if (load !== lastLoad[i]) { lastLoad[i] = load; loadChange = true; }
      }
      if (!bagChange && !loadChange) return;
      if (bagChange) for (const b of bags) b.count = 0;
      if (loadChange) balls.count = 0;
      for (let i=0;i<capacity;i++) {
        if (lastStyle[i]<0) continue;
        const [x,y,z] = locations[i];
        if (bagChange) add(bags[lastStyle[i]],x+1.506,y,z-0.342);
        if (!loadChange) continue;
        const load = lastLoad[i];
        if (load & 1) add(balls,x,y+0.115,z+tee);
        const n = load >> 1;
        for (let j=0;j<n;j++) add(balls,x+trayX+(j%columns-1)*0.112,y+0.132,z+(Math.floor(j/columns)-2)*0.114);
      }
      for (const m of dynamic) {
        if (m===balls ? !loadChange : !bagChange) continue;
        m.visible = m.count>0;
        if (m.visible) { m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); }
      }
    }
  };
}
