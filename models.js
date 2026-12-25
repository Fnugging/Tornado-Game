import * as THREE from 'three';

// ---------- Hand-built model shapes ----------
// Curved and lofted shapes that boxes and cylinders can't make cleanly: tubes that bend (logs, twigs),
// a one-piece boat hull, a lily pad with a real notch. Each returns a non-indexed BufferGeometry with a
// `color` attribute: per-vertex tones the game multiplies by the part's own colour when it bakes the
// object (so one shape can carry plank bands, veins or weathering and still take any paint).
// The rules every model follows are in MODELS.md.

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3();

// Collects triangles. Each one is turned to face `out` (a direction it should face), so a model never has
// faces drawn inside-out, whatever order its corners came in.
export class Builder {
  constructor() { this.pos = []; this.col = []; }
  tri(a, b, c, tone, out) {
    if (out) {
      _n.crossVectors(_a.subVectors(b, a), _b.subVectors(c, a));
      if (_n.dot(out) < 0) [b, c] = [c, b];
    }
    const t = typeof tone === 'number' ? [tone, tone, tone] : tone;
    for (const v of [a, b, c]) { this.pos.push(v.x, v.y, v.z); this.col.push(t[0], t[1], t[2]); }
  }
  quad(a, b, c, d, tone, out) { this.tri(a, b, c, tone, out); this.tri(a, c, d, tone, out); }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

// ---- tubes ----
// Rings of points round a path, turned with the path (parallel transport, so a bent tube never twists).
// radius(t, k): t 0..1 along the path, k the ring's corner; end(t): pushes the end caps' corners along
// the path, for broken, jagged ends.
function frames(path) {
  const T = path.map((p, i) => new THREE.Vector3().subVectors(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)]).normalize());
  const N = [], B = [];
  let n = Math.abs(T[0].y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  n = n.sub(T[0].clone().multiplyScalar(n.dot(T[0]))).normalize();
  for (let i = 0; i < path.length; i++) {
    if (i) n = n.sub(T[i].clone().multiplyScalar(n.dot(T[i]))).normalize();
    N.push(n.clone()); B.push(new THREE.Vector3().crossVectors(T[i], n));
  }
  return { T, N, B };
}
export function tube(bld, path, { sides = 6, radius = () => 0.1, tone = () => 1, faceTone = null, capTone, jag = null, caps = [true, true] } = {}) {
  const { T, N, B } = frames(path), last = path.length - 1;
  const rings = path.map((p, i) => {
    const t = i / last, out = [];
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2, r = radius(t, k);
      const v = p.clone().addScaledVector(N[i], Math.cos(a) * r).addScaledVector(B[i], Math.sin(a) * r);
      if (jag && (i === 0 || i === last)) v.addScaledVector(T[i], (i ? 1 : -1) * jag(i ? 1 : 0, k));
      out.push(v);
    }
    return out;
  });
  for (let i = 0; i < last; i++) {
    const c = path[i].clone().add(path[i + 1]).multiplyScalar(0.5), tn = tone((i + 0.5) / last);
    for (let k = 0; k < sides; k++) {
      const k1 = (k + 1) % sides, a = rings[i][k], b = rings[i][k1], cc = rings[i + 1][k1], d = rings[i + 1][k];
      const mid = a.clone().add(b).add(cc).add(d).multiplyScalar(0.25), out = mid.clone().sub(c);
      bld.quad(a, b, cc, d, faceTone ? faceTone(mid, (i + 0.5) / last) : tn, out);
    }
  }
  for (const [i, s] of [[0, -1], [last, 1]]) {   // end caps: a low point at the middle, or a broken spike
    if (!caps[i ? 1 : 0]) continue;
    const ctr = path[i].clone(), ring = rings[i];
    if (jag) ctr.addScaledVector(T[i], s * jag(i ? 1 : 0, -1));
    const out = T[i].clone().multiplyScalar(s);
    for (let k = 0; k < sides; k++) bld.tri(ctr, ring[k], ring[(k + 1) % sides], capTone ?? tone(i ? 1 : 0), out);
  }
  return rings;
}
const smoothPath = (ctrl, n) => new THREE.CatmullRomCurve3(ctrl, false, 'centripetal').getPoints(n);

// ---- tumbleweed ----
// Four seeded shapes with forked, tapered branches. Unit radius, scaled by the caller.
export function tumbleweedGeometry(seed) {
  // Dry Russian thistle. All canes grow out of the same broken crown.
  const rnd = rng(seed), b = new Builder(), V = THREE.Vector3;
  const variant = ((seed - 101) / 977) & 3;
  const width = [1,1.06,.94,1.01][variant], height = [.95,.86,1.04,.93][variant];
  const n = [12,13,11,12][variant], phase = rnd()*6.28;
  const crown = new V(.04,-.69,0);
  function cane(points,base,end,light) {
    tube(b,points,{sides:3,caps:[false,true],
      radius:t=>base+(end-base)*t,
      tone:t=>{const f=light*(.78+.32*t);return [f*1.14,f*.98,f*.74];}});
  }
  cane([new V(-.06,-.99,.02),crown,new V(0,-.34,0)],.086,.048,.65);
  for(let i=0;i<n;i++){
    const angle=phase+6.2831853*(i+rnd()*.45)/n, drift=(rnd()-.5)*1.04;
    const r=width*(.86+.16*rnd()), tint=.8+.27*rnd();
    const pt=(a,y,d)=>new V(Math.cos(a)*d*r+(rnd()-.5)*.125,y*height+(rnd()-.5)*.17,Math.sin(a)*d*r+(rnd()-.5)*.125);
    const side=i%2?1:-1;
    const p=[crown,pt(angle,-.55,.42),pt(angle+drift*.28,-.28,.78),
      pt(angle+drift*.54,.1,.98),pt(angle+drift,.48,.84),
      pt(angle+drift+side*.46,.69+rnd()*.21,.36+rnd()*.22)];
    cane(p,.048,.01,tint);
    const sprig=(start,end,offset)=>{
      const joint=start.clone().lerp(end,.51);
      cane([joint,joint.clone().addScaledVector(offset,.58),joint.clone().addScaledVector(offset,1.12).lerp(end,.21)],.019,.005,1.27);
    };
    sprig(p[3],p[4],pt(angle+side*1.28,.24,.34));
    if(i%3!==0) sprig(p[1],p[2],pt(angle-side*1.05,-.17,.32));
    // Alternating lateral forks turn across the neighboring stem.
    const a=angle+drift*.28-side*(.29+rnd()*.22);
    const q=pt(a,-.04,.94);
    cane([p[2],q,pt(a-side*.31,.26+rnd()*.18,.92)],.033,.012,tint*1.11);
    cane([q,pt(a-side*.15,-.18,1.08)],.022,.007,1.14);
    const top=pt(angle+drift*.62+side*.48,.53,.83);
    cane([p[3],top,pt(angle+drift+side*.79,.78,.64)],.031,.009,tint*1.16);
    sprig(p[3],top,pt(angle-side*.4,.1,.29));
    cane([p[4],pt(angle+drift-side*.21,.62,.94)],.023,.007,1.22);
    if(i%2===0){
      const mid=pt(angle+.46,.27,.41), elbow=pt(angle+.25,.74,.32);
      cane([p[1],pt(angle+.1,-.14,.31),mid,elbow,pt(angle-.34,.98,.21)],.042,.011,tint);
      cane([mid,pt(angle+1.14,.53,.62),pt(angle+1.4,.83,.44)],.029,.009,1.06);
      cane([p[1],pt(angle-.32,-.7,.6),pt(angle-.52,-.61,.88)],.032,.01,1.02);
    }
  }
  return b.geometry();
}

// ---- driftwood ----
// One continuous log, bending gently, tapering from a flared root end to a snapped tip, with knots, broken
// jagged ends and branch stubs growing out of it. Lies along x, its lowest point a little under y = 0 (sunk
// in the sand). kind: 0 short, 1 long, 2 forked, 3 curved.
export function driftwoodGeometry(kind, seed) {
  const rnd=rng(seed), b=new Builder(), v=(x,y,z)=>new THREE.Vector3(x,y,z);
  // Root fan, stripped spar, forked limb and a wave-bent snag.
  const paths=[
    [[-1,.05,0],[-.62,.14,.1],[.04,.04,.06],[.6,0,-.1],[1.13,.07,-.12]],
    [[-1.72,0,-.13],[-1,.06,.05],[-.34,.02,.08],[.54,.09,.02],[1.72,.02,.18]],
    [[-1.45,.02,-.22],[-.7,.05,-.1],[-.15,.13,.02],[.58,.05,-.19],[1.4,0,-.46]],
    [[-1.42,.04,-.3],[-.88,.05,.13],[-.19,.27,.34],[.49,.07,.12],[1.38,0,-.37]]
  ];
  const spine=paths[kind].map(p=>v(...p));
  function limb(points,r,tip,n){
    const path=smoothPath(points,n),sides=n>6?11:7;
    const grain=Array.from({length:sides},()=>.77+rnd()*.36);
    const splits=grain.map(()=>rnd()**3*r*1.45);
    const rings=tube(b,path,{sides,
      radius:(t,k)=>r*(1-(1-tip)*t)*grain[k]*(1+.05*Math.sin(11*t+k)+.19*Math.exp(-9*t)),
      faceTone:(p,t)=>p.y<-.015?.4:.84+.12*Math.sin(t*8),
      jag:(e,k)=>k<0?0:splits[(k+e*3)%sides],capTone:1.19});
    // Follow the actual surface rings so streaks stay flush around bends.
    for(let k=0;k<sides;k++){
      const j=(k+1)%sides,from=Math.floor(rnd()*n*.4),to=n-Math.floor(rnd()*n*.36);
      const tone=k%4===0?.23:k%3===0?.55:1.23;
      for(let i=from;i<to;i++){
        const edge=(q,u)=>rings[q][k].clone().lerp(rings[q][j],u).sub(path[q]).multiplyScalar(1.014).add(path[q]);
        const width=q=>.02+.34*Math.sin(Math.PI*(q-from)/(to-from));
        b.quad(edge(i,.16),edge(i,.16+width(i)),edge(i+1,.16+width(i+1)),edge(i+1,.16),tone,edge(i,.3).sub(path[i]));
      }
    }
  }
  limb(spine,[.235,.19,.21,.158][kind],kind===1?.77:.46,14);
  const sprout=(i,dx,dy,dz,r)=>{
    const a=spine[i],end=a.clone().add(v(dx,dy,dz));
    limb([a,a.clone().lerp(end,.48).add(v(.05,.11,-.07)),end],r,.35,5);
  };
  if(kind===0){
    sprout(0,-.48,.04,.68,.142);sprout(0,-.42,.42,-.2,.133);
    sprout(1,-.39,.01,-.83,.119);sprout(1,.24,.35,.14,.09);
  }else if(kind===1){
    sprout(1,.36,.27,-.29,.104);sprout(3,.52,.1,.36,.079);
  }else if(kind===2){
    sprout(2,1.37,.03,.83,.151);sprout(3,.43,.29,-.23,.089);
  }else{
    sprout(2,.59,.32,.31,.105);sprout(1,-.65,.11,.49,.083);
  }
  const g=b.geometry();
  g.computeBoundingBox();
  g.translate(0,-g.boundingBox.min.y-.065,0);
  return g;
}

// ---- lily pad ----
// A round leaf with a V-shaped slit cut from its edge to near its middle (the water shows through), a
// slightly irregular outline, cupped a little, faint veins (alternating tones) from the middle out.
// Unit radius, thin, lying on y = 0; the notch faces +x.
export function lilyPadGeometry(seed) {
  const rnd = rng(seed), b = new Builder(), V = THREE.Vector3, up = new V(0,1,0);
  const slit = .105 + rnd() * .16, width = .79 + rnd() * .18, phase = rnd() * 6.28;
  const hub = new V(.13,0,0), below = p => p.clone().add(new V(0,-.033,0));
  const rim = [], inner = [];
  for (let i=0; i<=28; i++) {
    const a = slit + (Math.PI*2 - slit*2)*i/28;
    const r = .964 + .035*Math.cos(5*a+phase) + .018*Math.sin(a*9) - .12*Math.exp(-Math.min(i,28-i));
    const p = new V(Math.cos(a)*r, .053 + .023*Math.sin(4*a+phase) + .024*rnd(), -Math.sin(a)*r*width);
    rim.push(p);
    inner.push(hub.clone().lerp(p,.83).setY(.018 + rnd()*.014));
  }
  for (let i=0; i<28; i++) {
    const p=rim[i], q=rim[i+1], a=inner[i], c=inner[i+1];
    const tone=.89+.18*rnd();
    // Narrow raised midribs taper into the curled margin.
    if (i%3===1) {
      const vein=a.clone().lerp(c,.13);
      b.tri(hub,a,vein,[1.46,1.28,.94],up);
      b.tri(hub,vein,c,tone,up);
    } else b.tri(hub,a,c,tone,up);
    b.quad(a,p,q,c,[1.21,1.09,.82],up);
    b.quad(p,q,below(q),below(p),.62,p.clone().setY(0));
    b.tri(below(hub),below(p),below(q),.52,new V(0,-1,0));
  }
  for (const i of [0,28]) b.quad(hub,rim[i],below(rim[i]),below(hub),.68,new V(0,0,i?-1:1));
  return b.geometry();
}

// Two staggered whorls of folded petals around a gold centre.
export function lilyBloomGeometry() {
  const b=new Builder(), V=THREE.Vector3, up=new V(0,1,0);
  for (let j=0;j<2;j++) for (let i=0;i<8;i++) {
    const a=(i+j*.5)*Math.PI/4, c=Math.cos(a), s=Math.sin(a);
    const p=(r,y,w)=>new V(c*r-s*w,y,s*r+c*w);
    const base=p(.02,.04*j,0), tip=p(j?.25:.39,j?.32:.19,0), mid=p(j?.15:.22,j?.12:.053,0);
    for (const side of [-1,1]) {
      const edge=p(j?.16:.2,j?.18:.102,side*(j?.067:.09));
      for (const [u,v] of [[base,mid],[mid,tip]]) {
        b.tri(u,v,edge,j?1:.87,up);
        b.tri(u,v,edge,.57,new V(0,-1,0));
      }
    }
  }
  return b.geometry();
}

// Narrow arching leaf blades, separate from the brown seed spike.
export function reedGeometry(seed) {
  const b=new Builder(), rnd=rng(seed), V=THREE.Vector3;
  for (let i=0;i<6;i++) {
    const a=i*2.4+rnd()*.55, c=Math.cos(a), s=Math.sin(a), h=.48+rnd()*.46, reach=.16+rnd()*.38;
    const blade=(t,w)=>new V(c*reach*t*t-w*s, h*t-.48*reach*t**5, s*reach*t*t+w*c);
    const tint=.72+rnd()*.46;
    for (const side of [-1,1]) {
      const n=new V(side*c,0,side*s);
      for (let j=0;j<3;j++) {
        const t=j/3, u=(j+1)/3, w=.031*(1-.42*t);
        const l=blade(t,-w), r=blade(t,w), v=.031*(1-.42*u);
        if(j===2) b.tri(l,r,blade(1,0),[1.27*tint,1.09*tint,.9*tint],n);
        else b.quad(l,r,blade(u,v),blade(u,-v),tint*(.66+.29*j),n);
      }
    }
  }
  return b.geometry();
}
// ---- rowboat hull ----
// ---- the longhorn ----
// A steer facing +x, ground at y = 0, in one piece (body, neck, head, horns, ears, dewlap, tail) and its legs
// apart, so they can swing from the hips. Colours are baked in (the part's own colour is white): `col` holds
// THREE.Colors for coat, white, horn, tip, nose and hoof; `spots` are ellipsoids ({ c, r }) painted white.
const ell = (A, B, k, sides) => { const a = (k / sides) * Math.PI * 2, c = Math.cos(a) / A, s = Math.sin(a) / B; return 1 / Math.sqrt(c * c + s * s); };
const lerpT = (keys, t) => {   // keys: [[t, ...values]], piecewise straight between them
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const [t0, ...a] = keys[i], [t1, ...b] = keys[i + 1], f = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
  return a.map((v, j) => v + (b[j] - v) * f);
};
const rgb = (c) => [c.r, c.g, c.b];
const inSpot = (p, spots) => spots.some(({ c, r }) => ((p.x - c[0]) / r[0]) ** 2 + ((p.y - c[1]) / r[1]) ** 2 + ((p.z - c[2]) / r[2]) ** 2 < 1);
// Cross sections along the spine or down a limb. Each ring gives the
// station, centre, depth and width. Rounded corners keep the planes readable.
function cattleLoft(b, rows, sides, alongX, paint, power = 1, z = 0) {
  const V = (x,y,w) => new THREE.Vector3(x,y,w);
  const curve = t => Math.sign(t) * Math.pow(Math.abs(t), power);
  const centers = rows.map(([a,c]) => alongX ? V(a,c,z) : V(c,a,z));
  const rings = rows.map(([, ,h,w],i) => Array.from({length:sides}, (_,k) => {
    const a = 2 * Math.PI * k / sides;
    const d = h * curve(Math.cos(a)), r = w * curve(Math.sin(a));
    return centers[i].clone().add(alongX ? V(0,d,r) : V(d,0,r));
  }));
  for (let i=1; i<rings.length; i++) {
    const c = centers[i].clone().lerp(centers[i-1],.5);
    for (let k=0; k<sides; k++) {
      const j=(k+1)%sides, a=rings[i-1][k], d=rings[i-1][j], f=rings[i][k], g=rings[i][j];
      const p=a.clone().add(d).add(f).add(g).multiplyScalar(.25);
      b.quad(a,d,g,f,paint(p,i,k),p.clone().sub(c));
    }
  }
  for (const i of [0, rows.length-1]) {
    const out = alongX ? V(i ? 1:-1,0,0) : V(0,i ? -1:1,0);
    for (let k=0;k<sides;k++) b.tri(centers[i],rings[i][k],rings[i][(k+1)%sides],paint(centers[i],i,k),out);
  }
}

export function longhornGeometry({ col, spots = [], span = .85, blaze = false, muzzleWhite = false }) {
  const b = new Builder(), V = (x,y,z=0) => new THREE.Vector3(x,y,z);
  const hue = hex => rgb(new THREE.Color(hex));
  const tint = (color,f) => rgb(color.clone().multiplyScalar(f));
  const dark = col.coat.r < .05, chestnut = col.coat.clone();
  chestnut.multiply(new THREE.Color().setRGB(1.27,1.03,.88));
  if (dark) chestnut.setHex(0x393234);
  const hide = rgb(chestnut), milk = rgb(col.white), ink = hue(0x190f12);
  const warm = tint(chestnut,1.36), shadow = tint(chestnut,.68);
  // A sloping croup, high flank and full rib cage, narrowing to the poll.
  const trunk = [
    [-1.115,1.16,.14,.12],[-1.075,1.135,.265,.26],[-.98,1.12,.36,.35],
    [-.84,1.12,.411,.407],[-.72,1.124,.422,.413],[-.61,1.14,.39,.396],
    [-.50,1.137,.373,.385],[-.39,1.105,.396,.404],[-.28,1.075,.42,.438],
    [-.17,1.063,.435,.456],[-.06,1.055,.45,.464],[.05,1.05,.46,.468],
    [.16,1.055,.47,.46],[.27,1.063,.478,.447],[.38,1.08,.482,.429],
    [.49,1.10,.49,.424],[.60,1.12,.493,.416],[.71,1.12,.48,.391],
    [.80,1.116,.446,.351],[.88,1.126,.416,.309],[.95,1.186,.353,.26],
    [1.02,1.255,.287,.22],[1.10,1.32,.241,.183],[1.20,1.36,.19,.145]
  ];
  const marking = (p,i,k) => {
    const noise = Math.sin(i*37.2+k*13.7+span*30);
    const q = p.clone();
    q.x += .052*Math.sin(19*p.y+5*p.z)+.025*noise;
    q.y += .056*Math.cos(14*p.x+4*p.z);
    const flank = Math.abs(p.z)>.31 && p.x<.35;
    const patch = inSpot(q,spots) || (blaze && p.y>1.43 && p.x<-.46 && Math.abs(p.z)<.2+.08*noise);
    const pepper = flank && blaze && Math.sin(i*4.3+k*3.71+span*92)>.955;
    const f = (p.y<.81 ? .73 : p.y>1.37 ? 1.13 : 1) + noise*.043;
    return tint(patch!==pepper ? col.white : chestnut, f);
  };
  cattleLoft(b,trunk,20,true,marking,.92);
  // The brisket folds back into the throat.
  tube(b,[V(.69,.78),V(.84,.722),V(.96,.822),V(1.07,1.01),V(1.19,1.21)],
    {sides:8,radius:(t,k)=>ell(.107-.043*t,.058,k,8),tone:t=>t<.6?shadow:hide,caps:[false,false]});
  // Broad cheekbones taper into the bridge and flare again at the nose.
  const face = [
    [1.677,1.155,.065,.102],[1.63,1.183,.126,.19],[1.555,1.222,.168,.23],
    [1.485,1.253,.19,.235],[1.415,1.28,.205,.222],[1.34,1.318,.21,.192],
    [1.27,1.378,.196,.165],[1.208,1.437,.185,.151],[1.17,1.477,.181,.172],
    [1.128,1.488,.18,.18],[1.078,1.493,.158,.163],[1.047,1.48,.143,.14],
    [1.033,1.477,.127,.13],[1.009,1.46,.12,.124],[.984,1.45,.087,.09]
  ];
  const nose = hue(muzzleWhite ? 0xbf8172 : 0x64504b), lip=hue(muzzleWhite ? 0x90594f : 0x493839);
  cattleLoft(b,face,16,false,(p,i,k)=>{
    if(i===12 && p.x>1.486) return ink;
    if(i>=9 && i<=11 && p.x>1.41) return i===11 ? lip : nose;
    if(i>=8) return muzzleWhite ? milk : warm;
    if(blaze && p.x>1.23 && Math.abs(p.z)<[.1,.12,.118,.084,.07,.063,.079,.105][i]) return milk;
    return p.x<1.21 ? shadow : i<3 ? warm : hide;
  },.77);
  // Small faceted forms for eyelids, nose recesses and reflected light.
  function oval(x,y,z,dx,dy,dz,color) {
    cattleLoft(b,[[y+dy,x,dx*.28,dz*.28],[y+dy*.44,x,dx*.9,dz*.9],
      [y-dy*.24,x,dx,dz],[y-dy,x,dx*.31,dz*.31]],8,false,()=>color,1,z);
  }
  for (const s of [-1,1]) {
    oval(1.635,1.118,s*.096,.029,.026,.035,ink);
    oval(1.341,1.461,s*.208,.066,.052,.037,dark ? hue(0x624939) : shadow);
    oval(1.354,1.462,s*.23,.043,.037,.028,ink);
    oval(1.372,1.477,s*.253,.011,.011,.008,hue(0xffebbc));
    // Cupped ears with a warm inner surface, visible beneath the horn.
    const ear = [V(1.136,1.485,s*.148),V(1.113,1.46,s*.25),V(1.074,1.433,s*.36),V(1.04,1.414,s*.454),V(1.005,1.425,s*.505)];
    tube(b,ear,{sides:8,radius:(t,k)=>ell([.043,.084,.091,.058,.009][Math.round(t*4)],.044-.029*t,k,8),
      faceTone:(p,t)=>p.x>1.15-.145*t && t>.2 && t<.81 ? hue(0xad6758) : t>.8 ? shadow:hide,capTone:shadow});
    // Horns leave the poll level, dip, then turn forward and up into dark points.
    const lift = .16 + (span-.75)*.44;
    const horn = smoothPath([V(1.164,1.585,s*.112),V(1.167,1.619,s*.28),
      V(1.177,1.58,s*(.22+span*.44)),V(1.23,1.556,s*(.22+span*.79)),
      V(1.324,1.61,s*(.22+span*1.06)),V(1.418,1.61+lift,s*(.22+span*1.17))],12);
    tube(b,horn,{sides:9,radius:t=>.098*Math.pow(1-t,.93)+.004,
      tone:t=>t<.13?hue(0xc5a980):t<.64?rgb(col.horn):t<.77?hue(0xc59b66):t<.87?hue(0x896344):rgb(col.tip),
      caps:[false,true],capTone:rgb(col.tip)});
  }
  const tail = [V(-.97,1.432),V(-1.13,1.368,.01),V(-1.192,1.12,.04),V(-1.197,.8,.10),V(-1.236,.54,.165)];
  tube(b,smoothPath(tail,9),{sides:7,radius:t=>.05-.028*t,tone:t=>t<.32&&blaze ? milk:hide,caps:[false,false]});
  tube(b,[V(-1.224,.62,.146),V(-1.251,.51,.17),V(-1.266,.39,.217),V(-1.30,.29,.28)],
    {sides:8,radius:t=>[.022,.064,.056,.008][Math.round(t*3)],tone:()=>rgb(col.hoof)});
  return b.geometry().translate(0,LONGHORN_LIFT,0);
}
export const LONGHORN_LIFT = .14;

// Hip pivots stay in the same positions. Hoof soles share the ground plane.
export function longhornLegGeometry({col,hind=false,sock=false,hip=.78}) {
  const b=new Builder(), g=-hip;
  const coat=col.coat.clone().multiply(new THREE.Color().setRGB(1.27,1.03,.88));
  if(col.coat.r<.05) coat.setHex(0x393234);
  const leg=hind ? [
    [.38,-.024,.092,.078],[.22,-.035,.205,.139],[.056,-.028,.199,.143],
    [-.11,.012,.165,.112],[-.22,-.013,.127,.091],[g+.476,-.112,.092,.077],
    [g+.404,-.12,.071,.061],[g+.246,-.076,.053,.048],[g+.176,-.063,.068,.064],
    [g+.122,-.035,.061,.058],[g+.074,-.012,.058,.057]
  ] : [
    [.36,-.01,.095,.074],[.19,-.053,.17,.126],[.023,-.062,.164,.125],
    [-.115,-.024,.122,.092],[-.253,.008,.083,.07],[g+.48,.022,.079,.072],
    [g+.416,.016,.058,.053],[g+.239,.002,.049,.046],[g+.166,.002,.063,.058],
    [g+.116,.018,.056,.052],[g+.077,.032,.055,.053]
  ];
  cattleLoft(b,leg,8,false,(p,i,k)=>rgb(sock && p.y<g+.32+.062*Math.sin(k) ? col.white : coat.clone().multiplyScalar(p.y<g+.5?.78:1)),.9);
  const x=hind ? -.01 : .034;
  for(const sign of [-1,1]){
    cattleLoft(b,[[g+.108,x,.06,.032],[g+.065,x+.014,.088,.039],[g+.018,x+.036,.106,.04],[g,x+.036,.106,.039]],
      7,false,(p,i)=>i>2 ? rgb(col.hoof) : rgb(col.hoof.clone().multiplyScalar(1.7)),.74,.041*sign);
  }
  return b.geometry();
}

// ---- extruded shapes for machinery and bodywork ----
// A flat-sided prism: a convex outline in the x-y plane (corners anticlockwise, inside -0.5..0.5) pushed
// through z from -0.5 to 0.5. Scaled per part, so one outline serves any size.
export function prismGeometry(outline) {
  const bld = new Builder(), pts = outline.map(([x, y]) => new THREE.Vector2(x, y)), n = pts.length;
  const ctr = pts.reduce((a, p) => a.add(p), new THREE.Vector2()).multiplyScalar(1 / n);
  const V = (p, z) => new THREE.Vector3(p.x, p.y, z), FRONT = new THREE.Vector3(0, 0, 1), BACK = new THREE.Vector3(0, 0, -1);
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n], out = new THREE.Vector3(b.y - a.y, a.x - b.x, 0);
    bld.quad(V(a, -0.5), V(b, -0.5), V(b, 0.5), V(a, 0.5), 1, out);
    bld.tri(V(ctr, 0.5), V(a, 0.5), V(b, 0.5), 1, FRONT);
    bld.tri(V(ctr, -0.5), V(a, -0.5), V(b, -0.5), 1, BACK);
  }
  return bld.geometry();
}
// A box with a rounded top (a hood, a cab roof, a gearbox): straight sides up to 1 - f of its height, then a
// half-ellipse f high, in n steps. Run along z; turn it a quarter about y to run along x.
export function roundTopGeometry(f, n = 8) {
  const out = [[-0.5, -0.5], [0.5, -0.5]];
  for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI; out.push([0.5 * Math.cos(a), 0.5 - f + f * Math.sin(a)]); }
  return prismGeometry(out.filter((p, i, all) => !i || Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) > 1e-6));
}
// A curved band: the ring between radius `inner` and 1, from angle a0 to a1 (radians, in the x-y plane, 0 along +x),
// n steps, z from -0.5 to 0.5. A mudguard over a wheel, a pumpjack's horse head; inner near 0 gives a solid fan.
export function sectorGeometry(inner, a0, a1, n) {
  const bld = new Builder(), P = (r, a, z) => new THREE.Vector3(r * Math.cos(a), r * Math.sin(a), z);
  for (let k = 0; k < n; k++) {
    const u = a0 + ((a1 - a0) * k) / n, w = a0 + ((a1 - a0) * (k + 1)) / n, m = (u + w) / 2;
    const rad = new THREE.Vector3(Math.cos(m), Math.sin(m), 0);
    bld.quad(P(1, u, -0.5), P(1, w, -0.5), P(1, w, 0.5), P(1, u, 0.5), 1, rad);
    bld.quad(P(inner, u, -0.5), P(inner, w, -0.5), P(inner, w, 0.5), P(inner, u, 0.5), 1, rad.clone().negate());
    for (const z of [0.5, -0.5]) bld.quad(P(inner, u, z), P(1, u, z), P(1, w, z), P(inner, w, z), 1, new THREE.Vector3(0, 0, z));
  }
  bld.quad(P(inner, a0, -0.5), P(1, a0, -0.5), P(1, a0, 0.5), P(inner, a0, 0.5), 1, new THREE.Vector3(Math.sin(a0), -Math.cos(a0), 0));
  bld.quad(P(inner, a1, -0.5), P(1, a1, -0.5), P(1, a1, 0.5), P(inner, a1, 0.5), 1, new THREE.Vector3(-Math.sin(a1), Math.cos(a1), 0));
  return bld.geometry();
}

// The hull as one continuous shell, lofted from cross-sections: round bilges, a flat transom at the stern,
// sides sweeping in to a pointed bow that rises (sheer), and a wall thickness, so it has an inside. Faint
// plank bands run along the outside. Bow along +z, keel at y ≈ 0. Also returns the measurements the fittings
// (gunwales, thwarts, ribs, oars) need to sit exactly on it.
export function hullGeometry() {
  const Z0 = -1.55, Z1 = 1.55, th = 0.05, S = 18, M = 6;
  const wid = (z) => Math.max(0.02, z < -0.4 ? 0.62 - 0.07 * ((-0.4 - z) / 1.15) : 0.62 * (1 - ((z + 0.4) / 1.95) ** 2));
  const top = (z) => 0.62 + 0.2 * Math.max(0, z / Z1) ** 2;
  const bot = (z) => 0.06 + 0.26 * Math.max(0, (z - 0.55) / 1.0) ** 2 + (z < -1 ? 0.06 * ((-1 - z) / 0.55) : 0);
  const outerAt = (z, j) => { const u = (Math.abs(j) / M) * Math.PI / 2, w = wid(z), yb = bot(z), ys = top(z); return new THREE.Vector3(Math.sign(j) * w * Math.sin(u), yb + (ys - yb) * (1 - Math.cos(u)), z); };
  const innerAt = (z, j) => { const u = (Math.abs(j) / M) * Math.PI / 2, w = Math.max(0.004, wid(z) - th), yb = bot(z) + th, ys = top(z); return new THREE.Vector3(Math.sign(j) * w * Math.sin(u), yb + (ys - yb) * (1 - Math.cos(u)), z); };
  // inner x at height y (for fitting thwarts and oars)
  const innerX = (z, y) => { const w = Math.max(0.004, wid(z) - th), yb = bot(z) + th, ys = top(z); const c = Math.min(1, Math.max(0, (y - yb) / (ys - yb))); return w * Math.sin(Math.acos(1 - c)); };
  const zo = (i) => Z0 + ((Z1 - Z0) * i) / S, zi = (i) => Z0 + th + ((Z1 - 0.06 - Z0 - th) * i) / S;
  const bld = new Builder(), Js = [];
  for (let j = -M; j <= M; j++) Js.push(j);
  const O = [], I = [];
  for (let i = 0; i <= S; i++) { O.push(Js.map((j) => outerAt(zo(i), j))); I.push(Js.map((j) => innerAt(zi(i), j))); }
  for (let i = 0; i < S; i++) for (let q = 0; q < Js.length - 1; q++) {
    const sg = Math.sign(Js[q] + Js[q + 1]) || 1, band = Math.floor(Math.abs(Js[q] + 0.5)) % 2 ? 1 : 0.92;   // plank bands
    bld.quad(O[i][q], O[i][q + 1], O[i + 1][q + 1], O[i + 1][q], band, new THREE.Vector3(sg, -0.6, 0));
    bld.quad(I[i][q], I[i][q + 1], I[i + 1][q + 1], I[i + 1][q], 0.8, new THREE.Vector3(-sg, 0.6, 0));
  }
  const e = Js.length - 1;
  for (let i = 0; i < S; i++) for (const q of [0, e]) bld.quad(O[i][q], O[i + 1][q], I[i + 1][q], I[i][q], 0.75, new THREE.Vector3(0, 1, 0));   // top edge
  for (let q = 0; q < e; q++) bld.quad(O[S][q], O[S][q + 1], I[S][q + 1], I[S][q], 0.85, new THREE.Vector3(0, 0.3, 1));   // bow end
  const st = new THREE.Vector3(0, O[0][0].y, Z0), si = new THREE.Vector3(0, I[0][0].y, Z0 + th);   // the transom: a plate across the stern
  for (let q = 0; q < e; q++) { bld.tri(st, O[0][q], O[0][q + 1], 0.88, new THREE.Vector3(0, 0, -1)); bld.tri(si, I[0][q], I[0][q + 1], 0.8, new THREE.Vector3(0, 0, 1)); }
  bld.quad(O[0][0], st, si, I[0][0], 0.75, new THREE.Vector3(0, 1, 0)); bld.quad(st, O[0][e], I[0][e], si, 0.75, new THREE.Vector3(0, 1, 0));
  return { geometry: bld.geometry(), Z0, Z1, th, wid, top, bot, innerX, outerAt, innerAt, M };
}

// a small seeded random-number source
// A turned shape round the y axis, from a profile of [radius, y] points running bottom to top (start and end at
// radius 0 to close it): domes, a smokestack, a bell. n sides.
export function latheGeometry(profile, n = 12) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0), y)), n).toNonIndexed();
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return g;
}
// A grain sack lying down: a plump pillow along x, its neck tied off at +x (the neck a little darker). About
// 1 long, 1 wide and 1 tall before scaling; scale y down to flatten it.
export function sackGeometry() {
  const g = latheGeometry([[0, -0.5], [0.3, -0.48], [0.44, -0.38], [0.5, -0.18], [0.5, 0.06], [0.45, 0.26], [0.3, 0.4], [0.14, 0.45], [0.12, 0.52], [0.19, 0.6], [0.12, 0.64], [0, 0.65]], 8);
  const p = g.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) { const t = p.getY(i) > 0.43 ? 0.8 : 1 - 0.08 * Math.max(0, -p.getY(i) - 0.3); col.push(t, t, t); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.rotateZ(-Math.PI / 2);
  g.translate(-0.07, 0, 0);
  return g;
}
export function rng(s) { s = (Math.floor(Math.abs(s)) % 2147483646) + 1; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }

// Checks a shape the way MODELS.md asks: every edge shared by exactly two faces (no holes or stray faces), and
// the faces all turned outwards (positive volume). Returns { tris, open, volume }.
export function checkGeometry(g) {
  const p = g.attributes.position, key = (i) => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
  const edges = new Map(); let vol = 0;
  for (let i = 0; i < p.count; i += 3) {
    const k = [key(i), key(i + 1), key(i + 2)];
    if (k[0] === k[1] || k[1] === k[2] || k[0] === k[2]) continue;
    for (let e = 0; e < 3; e++) { const a = k[e], b = k[(e + 1) % 3], id = a < b ? a + '|' + b : b + '|' + a; edges.set(id, (edges.get(id) || 0) + 1); }
    _a.fromBufferAttribute(p, i); _b.fromBufferAttribute(p, i + 1); _n.fromBufferAttribute(p, i + 2);
    vol += _a.dot(new THREE.Vector3().crossVectors(_b, _n)) / 6;
  }
  let open = 0;
  for (const n of edges.values()) if (n !== 2) open++;
  return { tris: p.count / 3, open, volume: vol };
}

// Rounded, uneven foliage lobes. A broad shoulder below each cap catches
// the sun; the underside stays recessed in shadow between branch tiers.
function leafMass(b,r,center,w,h,d,color,sides=7,tilt=0) {
  const V=THREE.Vector3, ring=[], base=center.clone(), crown=center.clone();
  base.y-=h*.6; crown.y+=h; crown.x-=tilt*.23;
  const a0=r()*6.28;
  for(let j=0;j<sides;j++){
    const a=a0+j*Math.PI*2/sides, radius=.85+.24*r(), x=Math.cos(a)*radius,z=Math.sin(a)*radius;
    const y=h*(r()*.23-.18)+x*tilt;
    ring.push([center.clone().add(new V(x*w,y,z*d)),
      center.clone().add(new V(x*w*.68,y*.45+h*(.49+r()*.21),z*d*.68))]);
  }
  for(let j=0;j<sides;j++){
    const [a,c]=ring[j], [f,g]=ring[(j+1)%sides];
    const out=a.clone().lerp(f,.5).sub(center);
    const tone=k=>color.clone().multiplyScalar(k).toArray();
    b.tri(a,f,base,tone(.49),new V(0,-1,0));
    b.quad(a,c,g,f,tone(.8+r()*.24),out);
    b.tri(c,crown,g,tone(1.08+r()*.21),new V(0,1,0));
  }
}

export function foothillPine(style) {
  const b=new Builder(), r=rng(7381+style*941), V=THREE.Vector3;
  const aspen=style>=9, lean=(r()-.5)*.85;
  const trunk=y=>new V(lean*(y/7)**2,y,.08*Math.sin(y));
  const bark=aspen?[.57,.49,.37]:[.117,.067,.036],dark=aspen?[.17,.14,.115]:[.066,.039,.024];
  tube(b,[-.48,.06,.32,1.1,1.21,2.06,2.19,3.4,5,6.87].map(trunk),{
    sides:7,radius:t=>(aspen ? .76 : 1)*(.025+.145*(1-t)+.11*Math.max(0,1-t*5)),
    faceTone:(p,t)=>aspen?(r()<.14?dark:bark):Math.sin(13*Math.atan2(p.z,p.x))>.1?bark:dark});
  const color=new THREE.Color([0x455c3b,0x506943,0x365644,0x405849,0x526441,0x425e50,
    0x324d40,0x59693b,0x3b5542,0x839543,0x758b46,0x9d9c45][style]);
  const start=[1.6,2.66,1.13,.96,2.14,1.9,1.21,2.98,1.48,2.92,3.26,2.76][style];
  const width=[1.68,1.84,1.26,1.53,1.77,1.45,1.23,1.98,1.61,1.3,1.52,1.16][style];
  for(let i=0;i<5;i++){
    const a=i*1.257+r()*.5, dir=new V(Math.cos(a),0,Math.sin(a));
    tube(b,[trunk(.34),dir.clone().multiplyScalar(.32).setY(.08),dir.clone().multiplyScalar(.62).setY(-.11)],
      {sides:4,radius:t=>.106-.095*t,tone:()=>bark});
    const y=.48+i*.24;
    if(y<start-.25) tube(b,[trunk(y),trunk(y).addScaledVector(dir,.27+r()*.24).setY(y+.12)],
      {sides:4,radius:t=>.047-.033*t,tone:()=>dark});
  }
  if(aspen){
    for(let i=0;i<11;i++){
      const t=i/11,y=start+t*(6.45-start),a=i*2.4+r()*.35;
      const d=width*(.45+.25*r())*(1-.38*t), point=trunk(y).add(new V(d*Math.cos(a),0,d*Math.sin(a)));
      tube(b,[trunk(y-.84),point],{sides:4,radius:t=>.069-.043*t,tone:()=>bark});
      const w=width*(.48+.24*r());
      leafMass(b,r,point,w,.82+r()*.45,w*.91,color.clone().multiplyScalar(.76+t*.32),8);
    }
    leafMass(b,r,trunk(6.49),.85,.94,.86,color,9);
  } else {
    const tiers=style===7?5:7;
    for(let k=0;k<tiers;k++){
      const t=k/tiers,y=start+(6.65-start)*t;
      const n=k<2?6:5, spread=width*(1-.76*t)*(k===0 ? .9 : 1);
      const tint=color.clone().multiplyScalar(.69+.51*t);
      for(let i=0;i<n;i++){
        if(i>0 && style%3===1 && r()<.13) continue;
        const a=i*6.283/n+k*2.4+r()*.26, d=spread*(.4+.19*r());
        const point=trunk(y).add(new V(d*Math.cos(a),r()*.32-.15,d*Math.sin(a)));
        const w=spread*(.46+.16*r());
        leafMass(b,r,point,w,.65+r()*.33,w,tint.clone().multiplyScalar(.86+r()*.28),6,-Math.cos(a)*.13);
      }
    }
    leafMass(b,r,trunk(6.62),.37,.72,.37,color,7);
  }
  return b.geometry();
}

// A blueberry bush: arching woody canes from one crown, side shoots off them, folded leaves along the new growth and
// clusters of berries hanging at the shoots' ends. far: the same bush with half as many, larger leaves and berries, for the distance. Three habits: upright and round, low and spreading, tall and open.
export function berryGeometry(style,far=false){
  let nth=0;
  const b=new Builder(), r=rng(937+style*35), V=THREE.Vector3, UP=new V(0,1,0), C=(h)=>new THREE.Color(h);
  const K=[{canes:9,wide:.6,tall:.92,shoots:4},{canes:10,wide:.72,tall:.62,shoots:4},{canes:8,wide:.56,tall:1.02,shoots:5}][style];
  const GREEN=[[0x3f672f,0x6d9f45,0x9cc862],[0x3a6536,0x63994b,0x92c066],[0x456c30,0x79a548,0xa8cc66]][style].map(C);
  const RIPE=[0x4a68c0,0x5877d2,0x3f58a8,0x6d8ade].map(C), TURNING=[0x7a4a78,0x8d5470].map(C), UNRIPE=[0xb98a94,0xa3ab78].map(C);
  const any=(L)=>L[Math.floor(r()*L.length)], jit=(k)=>(r()-.5)*2*k;
  // how much light gets in: dark down in the middle, bright at the top and the outside
  const light=(p)=>THREE.MathUtils.clamp(.04+.62*p.y/K.tall+.5*Math.hypot(p.x,p.z)/K.wide,0,1);
  const vert=(p,c)=>{b.pos.push(p.x,p.y,p.z);b.col.push(c.r,c.g,c.b);};
  // a leaf: folded along its midrib, widest before the middle, its tip bent down; pale below
  function leaf(at,dir,len){
    if(far)len*=1.35;
    const side=new V().crossVectors(dir,UP).normalize(), up=new V().crossVectors(side,dir).normalize();
    side.applyAxisAngle(dir,jit(.5)); up.applyAxisAngle(dir,jit(.3));
    const w=len*(.3+.05*r()), mid=at.clone().addScaledVector(dir,len*.5), tip=at.clone().addScaledVector(dir,len).addScaledVector(UP,-len*(.08+.16*r()));
    const L=mid.clone().addScaledVector(side,w).addScaledVector(up,w*.27), R=mid.clone().addScaledVector(side,-w).addScaledVector(up,w*.27);
    const l=light(mid), c=(l<.5?GREEN[0].clone().lerp(GREEN[1],l*2):GREEN[1].clone().lerp(GREEN[2],(l-.5)*2)).multiplyScalar(.98+.24*r());
    if(r()<.03)c.lerp(C(0xa8643a),.6);   // (one turning red here and there)
    if(far&&nth++%2)return;
    const c2=c.clone().multiplyScalar(.86), under=c.clone().lerp(C(0xa4b48a),.35).multiplyScalar(.9);
    for(const [p,q,s,t] of [[at,R,tip,c],[at,tip,L,c2]]){ vert(p,t);vert(q,t);vert(s,t); vert(p,under);vert(s,under);vert(q,under); }
  }
  // a berry: powdery blue, its crown end (away from the stalk) a dark dimple
  function berry(at,rad,axis){
    const c=(r()<.8?any(RIPE):r()<.6?any(TURNING):any(UNRIPE)).clone().multiplyScalar(1.08+.22*r()), bloom=c.clone().lerp(C(0xc4d2f6),.36), low=c.clone().multiplyScalar(.78), eye=c.clone().multiplyScalar(.3);
    if(far){
      if(nth++%2)return;
      const k=rad*1.45, X=new V(k,0,0), Z=new V(0,0,k), Y=new V(0,k,0), at2=(v,s)=>at.clone().addScaledVector(v,s);
      for(const [s,t] of [[1,1],[-1,1],[-1,-1],[1,-1]]){ const p=at2(X,s), e=at2(Z,t), out=X.clone().multiplyScalar(s).addScaledVector(Z,t); b.tri(p,e,at2(Y,1),bloom.toArray(),out); b.tri(p,e,at2(Y,-1),low.toArray(),out); }
      return;
    }
    const q=new THREE.Quaternion().setFromUnitVectors(UP,axis), pt=(h,a,k)=>new V(Math.cos(a)*k,h,Math.sin(a)*k).multiplyScalar(rad).applyQuaternion(q);
    const N=5, hi=[], lo=[], top=pt(.86,0,0), end=pt(-1,0,0);
    for(let i=0;i<N;i++){hi.push(pt(.5,i*Math.PI*2/N,.87));lo.push(pt(-.45,(i+.5)*Math.PI*2/N,.89));}
    const put=(p,own)=>vert(p.clone().add(at),own??(p.y>rad*.15?bloom:p.y<-rad*.4?low:c));
    for(let i=0;i<N;i++){
      const j=(i+1)%N;
      put(top,eye);put(hi[j]);put(hi[i]);
      put(hi[i]);put(hi[j]);put(lo[i]);
      put(hi[j]);put(lo[j]);put(lo[i]);
      put(lo[i]);put(lo[j]);put(end);
    }
  }
  function cluster(at,out,n){
    const c=at.clone().addScaledVector(out,.04).addScaledVector(UP,-.03);
    if(!far)tube(b,[at,at.clone().lerp(c,.6).addScaledVector(UP,.008),c],{sides:3,radius:()=>.005,tone:()=>young.clone().multiplyScalar(.8).toArray(),caps:[false,false]});
    for(let i=0;i<n;i++){
      const a=i*2.4+r(), y=1-2*(i+.5)/n, k=Math.sqrt(1-y*y), d=new V(Math.cos(a)*k,y,Math.sin(a)*k), rad=.031+.008*r();
      berry(c.clone().addScaledVector(d,.024+.012*n**.5),rad,d.clone().addScaledVector(UP,-.5).addScaledVector(out,.4).normalize());
    }
  }
  const bark=C(0x6b4a34), young=C(0x8a6a3c), wood=(t)=>bark.clone().lerp(young,t).multiplyScalar(.55+.5*t).toArray();
  for(let i=0;i<K.canes;i++){
    const a=i*2.4+jit(.25), f=Math.sqrt((i+.35)/K.canes), out=new V(Math.cos(a),0,Math.sin(a)), reach=K.wide*f*(.85+.2*r()), h=K.tall*(1.02-.42*f*f)*(.88+.2*r());
    const at=(k,y)=>out.clone().multiplyScalar(.05+reach*k).setY(y).add(new V(jit(.03),0,jit(.03)));
    const cane=new THREE.CatmullRomCurve3([out.clone().multiplyScalar(.05).setY(-.12),at(.46,h*.3),at(.8,h*.68),at(1,h)]);
    tube(b,cane.getPoints(far?2:5),{sides:far?3:4,radius:t=>.0155-.009*t,tone:wood,caps:[false,true]});
    for(let j=0;j<=K.shoots;j++){
      const end=j===K.shoots, t=end?.92:.17+.66*(j+.5*r())/K.shoots, from=cane.getPoint(t), turn=a+(end?0:(j%2?1:-1)*(.7+.8*r()));
      const way=new V(Math.cos(turn),.55+.5*r(),Math.sin(turn)).normalize(), len=(.2+.12*r())*(end?.75:1), tip=from.clone().addScaledVector(way,len);
      const bent=from.clone().lerp(tip,.55).addScaledVector(UP,-.018);
      if(!far)tube(b,[from,bent,tip],{sides:3,radius:k=>.0095-.004*k,tone:()=>young.clone().multiplyScalar(.85).toArray(),caps:[false,false]});
      const shoot=new THREE.QuadraticBezierCurve3(from,bent,tip), n=8;
      for(let k=0;k<n;k++){   // leaves turn round the shoot, alternately
        const p=shoot.getPoint((k+.6)/n), g=k*2.4+j, d=way.clone().multiplyScalar(k===n-1?1:.45).add(new V(Math.cos(g),.18+.3*r(),Math.sin(g)).multiplyScalar(.8)).normalize();
        leaf(p,d,.14+.06*r());
      }
      if(r()<(end?.8:.36)){ const o=new V(tip.x,0,tip.z).normalize(); cluster(shoot.getPoint(.8),o,4+Math.floor(r()*4)); }
    }
    for(let k=0;k<5;k++){ const t=.2+.15*k, g=a+k*2.4; leaf(cane.getPoint(t),new V(Math.cos(g),.35,Math.sin(g)).normalize(),.13+.04*r()); }
  }
  return b.geometry();
}
// A split outcrop. The two halves share the same fault, with chipped shoulders
// and tilted mineral beds running through both halves.
export function foothillRock(style, bedrock=false) {
  const b=new Builder(), r=rng(179+style*859), V=THREE.Vector3, up=new V(0,1,0);
  const slope=r()*.38-.19, cut=.1+r()*.55, height=[.83,1.29,1.05,1.5,.74,1.21][style];
  function block(outline,h,cx,cz,scale,light) {
    const points=outline.map(([x,z])=>[x,z,.69+r()*.25,.61+r()*.18]);
    const ring=(y,f)=>points.map(([x,z,w,t])=>{
      const v=f==='shoulder'?w:f==='cap'?w*t:f;
      const X=cx+(x-cx)*v, Z=cz+(z-cz)*v;
      return new V(X+(bedrock ? 0 : y*[-.25,.19,.08,-.19,.28,0][style]),y<0?y:y*Math.max(.09,h+slope*X+.09*Z),Z);
    });
    // Scenery needs a flared foot extending below the whole slope.
    // Loose rocks keep their shallow underside for pickup and throwing.
    const bottom=bedrock ? -1 : -.14;
    const rings=[ring(bottom,bedrock ? 1.09 : .87),ring(.18,1),ring(.68,'shoulder'),ring(1,'cap')];
    for(let i=0;i<outline.length;i++){
      const j=(i+1)%outline.length;
      const side=rings[1][i].clone().lerp(rings[1][j],.5).sub(new V(cx,0,cz)).setY(0);
      const tint=light*(.82+r()*.22);
      for(let k=0;k<3;k++){
        const a=rings[k][i],d=rings[k][j],c=rings[k+1][j],e=rings[k+1][i];
        const tone=tint*[.46,.77,.98][k];
        if(k===1 && scale && style%3!==1 && r()>.24){
          const l=a.clone().lerp(e,.61),q=d.clone().lerp(c,.61);
          const m=a.clone().lerp(e,.67+r()*.07),n=d.clone().lerp(c,.63+r()*.09);
          b.quad(a,d,q,l,tone,side); b.quad(l,q,n,m,tone*1.27,side); b.quad(m,n,c,e,tone*.93,side);
        } else b.quad(a,d,c,e,tone,side);
      }
      b.tri(rings[3][i],rings[3][j],ring(1,0)[0],light*1.08,up);
      b.tri(rings[0][i],rings[0][j],new V(cx,bottom,cz),.42,up.clone().negate());
    }
  }
  block([[-1.21,-.28],[-.73,-.91],[cut-.26,-.83],[cut+.09,.78],[-.55,.96],[-1.08,.52]],height,-.39,0,true,1);
  block([[cut-.23,-.81],[.91,-.62],[1.23,.04],[.94,.62],[cut+.12,.76]],height*[.84,.33,.64,.28,.91,.78][style],.78,0,true,.9);
  // Scatter separate stones on the ground instead of cantilevering the
  // small satellite chips off the downhill side of each cliff.
  if(bedrock)return b.geometry();
  for(let i=0;i<3+style%3;i++){
    const a=r()*6.28,x=1.19*Math.cos(a),z=.95*Math.sin(a),s=.12+r()*.22;
    block(Array.from({length:5},(_,j)=>[x+s*Math.cos(j*1.257),z+s*.8*Math.sin(j*1.257)]),.13+s,x,z,false,.8+r()*.2);
  }
  return b.geometry();
}

// ---- boulder ----
// A weathered rock: a sphere pushed out and dented in a few broad lobes, flattened, with a flat underside that
// sits below y = 0 (sunk into the ground). Top faces lighter than the sides, a few tinged with lichen.
export function boulderGeometry(seed) {
  const rnd = rng(seed), bld = new Builder();
  const ico = new THREE.IcosahedronGeometry(1, 1), P = ico.attributes.position;
  const dir = () => { const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, q = Math.sqrt(1 - u * u); return new THREE.Vector3(q * Math.cos(a), u, q * Math.sin(a)); };
  const lobes = Array.from({ length: 6 }, () => [dir(), (rnd() - 0.35) * 0.45]);
  const stretch = new THREE.Vector3(1 + rnd() * 0.25, 0.66 + rnd() * 0.12, 0.85 + rnd() * 0.15);
  const seen = new Map();
  const vert = (i) => {
    const v = new THREE.Vector3().fromBufferAttribute(P, i), k = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
    if (seen.has(k)) return seen.get(k);
    let r = 1;
    for (const [d, a] of lobes) r += a * Math.max(0, v.dot(d)) ** 2;
    v.multiplyScalar(r * (1 + (rnd() - 0.5) * 0.1)).multiply(stretch);
    v.y = Math.max(v.y, -0.2);
    seen.set(k, v);
    return v;
  };
  const n = new THREE.Vector3();
  for (let i = 0; i < P.count; i += 3) {
    const a = vert(i), b = vert(i + 1), c = vert(i + 2), ctr = a.clone().add(b).add(c).divideScalar(3);
    n.crossVectors(_a.subVectors(b, a), _b.subVectors(c, a));
    if (n.lengthSq() < 1e-10) continue;   // (three corners squashed onto the flat underside)
    n.normalize(); if (n.dot(ctr) < 0) n.negate();
    const t = 0.82 + 0.22 * Math.max(0, n.y) + (rnd() - 0.5) * 0.1, lichen = n.y > 0.3 && rnd() < 0.12;
    bld.tri(a, b, c, lichen ? [t * 0.94, t * 1.0, t * 0.78] : [t, t, t * 0.97], ctr);
  }
  return bld.geometry();
}

// ---- mine cart bucket ----
// An open-topped bucket that flares out towards the top: bottom half-sizes bx, bz at y = 0, top half-sizes tx, tz
// at y = h, walls w thick. Plank bands on the outside, a pale rim on top, dark inside.
export function hopperGeometry(bx, bz, tx, tz, h, w) {
  const bld = new Builder(), V = (x, y, z) => new THREE.Vector3(x, y, z);
  const corner = (hx, hz, y) => [V(-hx, y, -hz), V(hx, y, -hz), V(hx, y, hz), V(-hx, y, hz)];
  const at = (f, inset) => { const y = h * f, hx = bx + (tx - bx) * f - inset, hz = bz + (tz - bz) * f - inset; return corner(hx, hz, inset && f === 0 ? w : y); };
  const ctr = V(0, h / 2, 0);
  const rows = [0, 0.34, 0.67, 1];
  for (let r = 0; r < 3; r++) {
    const lo = at(rows[r], 0), hi = at(rows[r + 1], 0), tone = r % 2 ? 1.04 : 0.95;
    for (let s = 0; s < 4; s++) { const s2 = (s + 1) % 4, m = lo[s].clone().add(hi[s2]).multiplyScalar(0.5); bld.quad(lo[s], lo[s2], hi[s2], hi[s], tone, m.sub(ctr)); }
  }
  const ob = at(0, 0), ot = at(1, 0), ib = at(0, w), it = at(1, w);
  bld.quad(ob[0], ob[1], ob[2], ob[3], 0.7, V(0, -1, 0));
  bld.quad(ib[0], ib[1], ib[2], ib[3], 0.55, V(0, 1, 0));
  for (let s = 0; s < 4; s++) {
    const s2 = (s + 1) % 4, m = ib[s].clone().add(it[s2]).multiplyScalar(0.5);
    bld.quad(ib[s], ib[s2], it[s2], it[s], 0.62, V(0, m.y, 0).sub(m));
    bld.quad(ot[s], ot[s2], it[s2], it[s], 1.12, V(0, 1, 0));
  }
  return bld.geometry();
}

// ---- tyre ----
// A car or tractor tyre round the y axis: outer radius 1, a rounded sidewall from the bead (radius `inner`) out to
// the shoulder, and a tread of raised blocks with grooves between them (n of each, n even), y from -w/2 to w/2.
// Closed (every edge shared), so it reads solid from any side.
export function tyreGeometry(inner = 0.62, w = 0.6, n = 24) {
  const bld = new Builder(), h = w / 2, s = w * 0.36, ctr = (inner + 1) / 2;
  const R = (k) => (k % 2 ? 0.94 : 1);
  const prof = (r) => [[inner, -h], [0.9, -h], [r, -s], [r, s], [0.9, h], [inner, h]];
  const V = (r, y, a) => new THREE.Vector3(r * Math.cos(a), y, r * Math.sin(a));
  const tone = (i, k) => (i === 2 ? (k % 2 ? 0.72 : 0.95) : i === 5 ? 0.6 : i === 1 || i === 3 ? 0.9 : 1);
  for (let k = 0; k < n; k++) {
    const a0 = (k / n) * Math.PI * 2, a1 = ((k + 1) / n) * Math.PI * 2, am = (a0 + a1) / 2, p = prof(R(k));
    for (let i = 0; i < p.length; i++) {
      const [r1, y1] = p[i], [r2, y2] = p[(i + 1) % p.length], mr = (r1 + r2) / 2 - ctr, my = (y1 + y2) / 2;
      bld.quad(V(r1, y1, a0), V(r2, y2, a0), V(r2, y2, a1), V(r1, y1, a1), tone(i, k), new THREE.Vector3(mr * Math.cos(am), my, mr * Math.sin(am)));
    }
    // the step between this block and the next
    const ra = R(k), rb = R(k + 1), out = new THREE.Vector3(-Math.sin(a1), 0, Math.cos(a1)).multiplyScalar(ra > rb ? 1 : -1);
    bld.tri(V(0.9, -h, a1), V(ra, -s, a1), V(rb, -s, a1), 0.8, out);
    bld.quad(V(ra, -s, a1), V(ra, s, a1), V(rb, s, a1), V(rb, -s, a1), 0.8, out);
    bld.tri(V(0.9, h, a1), V(ra, s, a1), V(rb, s, a1), 0.8, out);
  }
  return bld.geometry();
}

// ---- boot ----
// An old work boot, toe along +x, standing on the ground (y = 0). Built the way a boot is: a sole a little wider
// than the foot, with a waist under the arch; the foot as one flat-bottomed loft from a rounded toe cap back to a
// square heel, rising over the instep; and the shaft as an oval tube standing straight up from the heel, its back
// in line with the heel, open at the top with a turned collar and a dark inside.
export function bootGeometry() {
  const bld = new Builder(), Y0 = 0.03, X1 = 0.28, X0 = -0.14;
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const W = (x) => (x > 0.17 ? 0.012 + 0.066 * Math.sqrt(Math.max(0, 1 - ((x - 0.17) / (X1 - 0.17)) ** 2)) : 0.078 - 0.012 * sm(0.0, X0, x));
  const H = (x) => 0.025 + 0.06 * sm(X1, 0.15, x) + 0.05 * sm(0.12, -0.04, x);
  const xs = [];
  for (let i = 0; i <= 18; i++) xs.push(X1 + (X0 - X1) * (1 - Math.cos((i / 18) * Math.PI / 2)) ** 0.9);
  const m = 10, sec = xs.map((x) => {
    const w = W(x), h = H(x), pts = [];
    for (let j = 0; j <= m; j++) { const th = (j / m) * Math.PI, sn = Math.sin(th); pts.push(new THREE.Vector3(x, Y0 + h * Math.pow(sn, 0.55), w * Math.cos(th))); }
    return pts;
  });
  for (let i = 0; i < xs.length - 1; i++) {
    const A = sec[i], Bs = sec[i + 1], cx = (xs[i] + xs[i + 1]) / 2, c = new THREE.Vector3(cx, Y0 + H(cx) * 0.3, 0);
    for (let j = 0; j < m; j++) {
      const mid = A[j].clone().add(A[j + 1]).add(Bs[j]).add(Bs[j + 1]).multiplyScalar(0.25);
      const tn = (j === 0 || j === m - 1 ? 0.72 : 1) * (cx > 0.16 ? 0.9 : 1);   // a welt strip along the bottom, the toe cap a shade darker
      bld.quad(A[j], A[j + 1], Bs[j + 1], Bs[j], tn, mid.clone().sub(c));
    }
    bld.quad(A[0], A[m], Bs[m], Bs[0], 0.5, new THREE.Vector3(0, -1, 0));   // underside, on the sole
  }
  for (const [S, x, dir] of [[sec[0], X1, 1], [sec[sec.length - 1], X0, -1]]) {   // toe tip and heel back
    const ctr = new THREE.Vector3(x, Y0 + H(x) * 0.4, 0), out = new THREE.Vector3(dir, 0, 0);
    for (let j = 0; j < m; j++) bld.tri(ctr, S[j], S[j + 1], 0.95, out);
    bld.tri(ctr, S[m], S[0], 0.95, out);
  }
  // the sole: the foot's outline, 8 mm proud of it, pinched in under the arch; flat-sided, from the ground to Y0
  const ring = [];
  for (const x of xs) ring.push([x, W(x) + 0.008 - 0.012 * sm(0.06, -0.01, x) * sm(-0.09, -0.03, x)]);
  ring[0][0] += 0.008;
  const order = [...ring.map(([x, z]) => [x, z]), [X0 - 0.008, 0], ...ring.slice().reverse().map(([x, z]) => [x, -z]), [X1 + 0.012, 0]];
  const cz = [0.07, 0], V2 = ([x, z], y) => new THREE.Vector3(x, y, z);
  for (let i = 0; i < order.length; i++) {
    const p = order[i], q = order[(i + 1) % order.length], out = new THREE.Vector3(q[1] - p[1], 0, p[0] - q[0]);
    if (out.x * ((p[0] + q[0]) / 2 - cz[0]) + out.z * ((p[1] + q[1]) / 2 - cz[1]) < 0) out.negate();
    bld.quad(V2(p, 0), V2(q, 0), V2(q, Y0), V2(p, Y0), 0.38, out);
    bld.tri(V2(cz, Y0), V2(p, Y0), V2(q, Y0), 0.45, new THREE.Vector3(0, 1, 0));
    bld.tri(V2(cz, 0), V2(p, 0), V2(q, 0), 0.3, new THREE.Vector3(0, -1, 0));
  }
  // the shaft: oval rings straight up from inside the heel, its back in line with the heel's, flaring a little
  const n = 14, ys = [0.07, 0.14, 0.22, 0.3, 0.38, 0.44, 0.47], CX = X0 + 0.074;
  const rings = ys.map((y) => {
    const f = (y - 0.07) / 0.4, ax = 0.072 + 0.008 * f, az = 0.066 + 0.012 * f, out = [];
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; out.push(new THREE.Vector3(CX + 0.004 * f + ax * Math.cos(a), y, az * Math.sin(a))); }
    return out;
  });
  for (let i = 0; i < ys.length - 1; i++) {
    const c = new THREE.Vector3(CX, (ys[i] + ys[i + 1]) / 2, 0), tn = i >= ys.length - 2 ? 0.82 : 1;
    for (let k = 0; k < n; k++) {
      const a = rings[i][k], b = rings[i][(k + 1) % n], cc = rings[i + 1][(k + 1) % n], d = rings[i + 1][k];
      bld.quad(a, b, cc, d, tn, a.clone().add(cc).multiplyScalar(0.5).sub(c));
    }
  }
  const bot = rings[0], bc = new THREE.Vector3(CX, ys[0], 0);
  for (let k = 0; k < n; k++) bld.tri(bc, bot[k], bot[(k + 1) % n], 0.5, new THREE.Vector3(0, -1, 0));
  // the opening: a lip turning in, then a dark floor a little way down inside
  const top = rings[rings.length - 1], tc = new THREE.Vector3(CX + 0.004, ys[ys.length - 1], 0);
  const inner = top.map((p) => p.clone().lerp(tc, 0.14).add(new THREE.Vector3(0, -0.025, 0)));
  for (let k = 0; k < n; k++) {
    const a = top[k], b = top[(k + 1) % n], a2 = inner[k], b2 = inner[(k + 1) % n];
    bld.quad(a, b, b2, a2, 0.5, tc.clone().sub(a.clone().add(b).multiplyScalar(0.5)).setY(0.01));
    bld.tri(tc.clone().setY(tc.y - 0.025), a2, b2, 0.2, new THREE.Vector3(0, 1, 0));
  }
  return bld.geometry();
}

// ---- scrap and debris ----
// A sheet of corrugated metal, x from -0.5 to 0.5 and z from -0.5 to 0.5, ribs running along x (7 of them),
// thickness 0.01; `bend` folds the end past x = 0.1 up by that many radians (0: flat). Top and underside are
// separate faces with closed edges, so it reads as a thin sheet from either side.
export function corrugatedGeometry(bend = 0, ribs = 7) {
  const bld = new Builder(), nz = ribs * 6, amp = 0.012, T = 0.008;
  const P = (x, z, up) => {
    let y = amp * Math.sin((z + 0.5) * ribs * Math.PI * 2) + (up ? T / 2 : -T / 2), xx = x;
    if (bend && x > 0.1) { const d = x - 0.1; xx = 0.1 + d * Math.cos(bend) - y * Math.sin(bend); y = d * Math.sin(bend) + y * Math.cos(bend); }
    return new THREE.Vector3(xx, y, z);
  };
  const xs = bend ? [-0.5, 0.1, 0.5] : [-0.5, 0.5], UPV = new THREE.Vector3(0, 1, 0);
  const up = (x) => (bend && x > 0.1 ? new THREE.Vector3(-Math.sin(bend), Math.cos(bend), 0) : UPV);
  for (let i = 0; i < xs.length - 1; i++) for (let k = 0; k < nz; k++) {
    const z0 = -0.5 + k / nz, z1 = -0.5 + (k + 1) / nz, xm = (xs[i] + xs[i + 1]) / 2, tn = 0.86 + 0.14 * Math.cos(((k + 0.5) / nz) * ribs * Math.PI * 2 - Math.PI / 2) ** 2;
    bld.quad(P(xs[i], z0, 1), P(xs[i + 1], z0, 1), P(xs[i + 1], z1, 1), P(xs[i], z1, 1), tn, up(xm));
    bld.quad(P(xs[i], z0, 0), P(xs[i + 1], z0, 0), P(xs[i + 1], z1, 0), P(xs[i], z1, 0), 0.7, up(xm).clone().negate());
  }
  for (const [z, s] of [[-0.5, -1], [0.5, 1]]) for (let i = 0; i < xs.length - 1; i++)   // side edges
    bld.quad(P(xs[i], z, 1), P(xs[i + 1], z, 1), P(xs[i + 1], z, 0), P(xs[i], z, 0), 0.8, new THREE.Vector3(0, 0, s));
  for (const [x, s] of [[-0.5, -1], [0.5, 1]]) for (let k = 0; k < nz; k++) {   // end edges
    const z0 = -0.5 + k / nz, z1 = -0.5 + (k + 1) / nz;
    const out = x > 0 && bend ? new THREE.Vector3(Math.cos(bend), Math.sin(bend), 0) : new THREE.Vector3(s, 0, 0);
    bld.quad(P(x, z0, 1), P(x, z1, 1), P(x, z1, 0), P(x, z0, 0), 0.8, out);
  }
  return bld.geometry();
}

// A broken branch lying along x: one tapering, gently bent limb (thick end snapped, jagged) with two or three
// twigs growing out of it. About 1.5 long; it rests on the ground (y = 0).
export function branchGeometry(seed) {
  const r = rng(seed), bld = new Builder();
  const ctrl = [];
  for (let i = 0; i <= 4; i++) ctrl.push(new THREE.Vector3(-0.75 + i * 0.375, 0, (r() - 0.5) * 0.12));
  const path = smoothPath(ctrl, 12);
  const rad = (t) => 0.09 - 0.055 * t;
  for (const p of path) p.y = rad(0) * 0.9;
  tube(bld, path, { sides: 8, radius: (t) => rad(t), tone: (t) => 0.92 + 0.08 * Math.sin(t * 9), capTone: 1.35,
    jag: (end, k) => (end === 0 ? (k < 0 ? 0.05 : ((k * 7) % 3) * 0.018) : 0) });
  const n = 2 + Math.floor(r() * 2);
  for (let j = 0; j < n; j++) {
    const t = 0.25 + (j / n) * 0.6 + r() * 0.08, i = Math.round(t * (path.length - 1)), base = path[i].clone();
    const side = j % 2 ? 1 : -1, len = 0.25 + r() * 0.25, ang = 0.5 + r() * 0.5;
    const dir = new THREE.Vector3(Math.cos(ang), 0.15 + r() * 0.2, side * Math.sin(ang)).normalize();
    const pts = [base, base.clone().addScaledVector(dir, len * 0.5).add(new THREE.Vector3(0, 0, side * 0.03)), base.clone().addScaledVector(dir, len)];
    tube(bld, smoothPath(pts, 4), { sides: 5, radius: (u) => rad(t) * 0.55 * (1 - u * 0.7), tone: () => 0.95, capTone: 1.2 });
  }
  return bld.geometry();
}

// A cinder block, 0.4 x 0.2 x 0.2, two square cores going right through it (dark inside), standing on the ground.
export function cinderGeometry() {
  const bld = new Builder(), W = 0.2, H = 0.2, D = 0.1, hw = 0.065, hd = 0.055, cx = [-0.09, 0.09];
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const rect = (x0, x1, z0, z1, y, out, tn) => bld.quad(V(x0, y, z0), V(x1, y, z0), V(x1, y, z1), V(x0, y, z1), tn, out);
  for (const [y, out, tn] of [[H, new THREE.Vector3(0, 1, 0), 1], [0, new THREE.Vector3(0, -1, 0), 0.7]]) {   // top and bottom, round the cores
    rect(-W, W, hd, D, y, out, tn); rect(-W, W, -D, -hd, y, out, tn);
    rect(-W, cx[0] - hw, -hd, hd, y, out, tn); rect(cx[0] + hw, cx[1] - hw, -hd, hd, y, out, tn); rect(cx[1] + hw, W, -hd, hd, y, out, tn);
  }
  for (const [a, b, out] of [[V(-W, 0, D), V(W, 0, D), V(0, 0, 1)], [V(W, 0, -D), V(-W, 0, -D), V(0, 0, -1)], [V(W, 0, D), V(W, 0, -D), V(1, 0, 0)], [V(-W, 0, -D), V(-W, 0, D), V(-1, 0, 0)]])
    bld.quad(a, b, b.clone().setY(H), a.clone().setY(H), 0.9, out);   // outer sides
  for (const c of cx) {   // the cores' walls, facing in
    const x0 = c - hw, x1 = c + hw;
    for (const [a, b, out] of [[V(x0, 0, hd), V(x1, 0, hd), V(0, 0, -1)], [V(x1, 0, -hd), V(x0, 0, -hd), V(0, 0, 1)], [V(x1, 0, hd), V(x1, 0, -hd), V(-1, 0, 0)], [V(x0, 0, -hd), V(x0, 0, hd), V(1, 0, 0)]])
      bld.quad(a, b, b.clone().setY(H), a.clone().setY(H), 0.45, out);
  }
  return bld.geometry();
}

// ---- cow skull ----
// Half sections from the poll towards the muzzle. The eye sockets replace
// part of each cheek, so the rim, inner walls and brow share their edges.
export function cowSkullGeometry(style = 0) {
  const b = new Builder(), V = (x,y,z=0) => new THREE.Vector3(x,y,z);
  const bone = [1,.978,.925], face = [.91,.864,.78], ledge = [1.13,1.095,1.02];
  const old = [.64,.522,.393], shade = [.38,.285,.194], deep = [.087,.059,.043], pit = [.026,.016,.012];
  const rows = [ // x, crown, floor, breadth on one side
    [-.224,.261,.103,.102],[-.181,.331,.054,.184],[-.12,.355,.022,.213],
    [-.052,.326,.012,.218],[.008,.316,.019,.244],[.07,.31,.031,.261],
    [.134,.292,.037,.245],[.196,.271,.036,.212],[.244,.255,.033,.177],
    [.294,.238,.028,.149]
  ];
  const edge = [[0,1],[.31,.996],[.62,.957],[.905,.819],[1,.563],[.965,.354],[.78,.124],[.39,.045],[0,0]];
  const up=V(0,1), down=V(0,-1), front=V(1,0), back=V(-1,0);
  const scale = (c,f) => c.map(v=>v*f);
  for (const s of [-1,1]) {
    const side = V(0,0,s);
    const shell = rows.map(([x,top,floor,w],i)=>edge.map(([z,y],j)=>{
      const flute = j===0 && i>2 ? -.008 : j===1 && i>4 ? .009 : 0;
      const notch = j===3 && i===8 ? -.017 : 0;
      return V(x, floor+(top-floor)*y+flute, s*(z*w+notch));
    }));
    for(let i=0;i<rows.length-1;i++) for(let j=0;j<8;j++){
      if(i>=3 && i<7 && j>=2 && j<5) continue;
      const tone = j<2 ? (i===1 ? ledge:bone) : j<4 ? face : j===4 ? bone : j<7 ? old:shade;
      const out=V(0,1-j/3.6,s*Math.sin((j+.5)*Math.PI/8));
      b.quad(shell[i][j],shell[i+1][j],shell[i+1][j+1],shell[i][j+1],
        scale(tone,1+.035*Math.sin(i*9+j*2+s)),out);
    }
    for(const i of [0,9]){
      const c=V(rows[i][0],i ? .128:.182);
      for(let j=0;j<8;j++) b.tri(c,shell[i][j],shell[i][j+1],i ? deep : old,i ? front:back);
    }
    const border = [];
    for(let i=3;i<7;i++) border.push(shell[i][2]);
    for(let j=2;j<5;j++) border.push(shell[7][j]);
    for(let i=7;i>3;i--) border.push(shell[i][5]);
    for(let j=5;j>2;j--) border.push(shell[3][j]);
    const centre=V(.075,.227,.249*s), n=V(.22,.714,.77*s).normalize();
    const u=front.clone().addScaledVector(n,-n.x).normalize();
    const v=V(0,-.77,.714*s).normalize();
    const radial=border.map((_,k)=>{
      const theta=k<4 ? -2.39+k*.41 : k<7 ? -.75+(k-4)*.50 :
        k<11 ? .75+(k-7)*.41 : 2.39+(k-11)*.50;
      return u.clone().multiplyScalar(.106*Math.cos(theta)).addScaledVector(v,.091*Math.sin(theta));
    });
    let last=border;
    for(const [r,d,tone] of [[1.02,.017,face],[.9,.036,ledge],[.736,.03,bone],[.57,-.033,deep],[.31,-.073,pit]]){
      const ring=radial.map(q=>centre.clone().addScaledVector(q,r).addScaledVector(n,d));
      for(let k=0;k<ring.length;k++){
        const j=(k+1)%ring.length;
        const out=n.clone().addScaledVector(radial[k],r>.9 ? 8 : r<.736 ? -18 : 0);
        b.quad(last[k],last[j],ring[j],ring[k],tone,out);
      }
      last=ring;
    }
    const bottom=centre.clone().addScaledVector(n,-.085);
    last.forEach((p,k)=>b.tri(p,last[(k+1)%last.length],bottom,pit,n));

    // Thin nasal bones over a shadowed, open cavity. The side rails of
    // the upper jaw continue beyond the broken end of the nasal bridge.
    const lip=shell[9];
    const bridge=[
      [lip[0],lip[1],lip[2],lip[3]],
      [V(.36,.217),V(.36,.226,s*.042),V(.36,.207,s*.075),V(.35,.183,s*.089)],
      [V(.433,.191),V(.43,.201,s*.031),V(.416,.188,s*.055),V(.397,.166,s*.065)],
      [V(.456,.176),V(.482+s*.012,.182,s*.019),V(.464+s*.009,.172,s*.037),V(.433,.153,s*.048)]
    ];
    const rail=[
      [lip[4],lip[5],lip[6],lip[7],lip[8]],
      [V(.381,.133,s*.125),V(.383,.089,s*.128),V(.382,.049,s*.105),V(.382,.032,s*.058),V(.382,.035)],
      [V(.471,.102,s*.102),V(.48,.062,s*.117),V(.479,.028,s*.10),V(.472,.016,s*.048),V(.47,.018)],
      [V(.543,.094,s*.075),V(.556,.057,s*.097),V(.546,.017,s*.08),V(.513,.006,s*.049),V(.481,.009)]
    ];
    function plate(grid,roof) {
      const end=grid.length-1, width=grid[0].length-1;
      const inner=grid.map(row=>row.map((p,j)=>V(p.x,p.y+(roof ? -.018:.017*j/width),p.z-s*.019*(roof ? j/width : 1-j/width))));
      for(let i=0;i<end;i++) {
        for(let j=0;j<width;j++){
          const normal=V(0,roof ? 1:-j*.5,s*(roof ? j*.4:1-j*.32));
          b.quad(grid[i][j],grid[i+1][j],grid[i+1][j+1],grid[i][j+1],
            roof ? [bone,ledge,face][j] : [bone,face,old,shade][j],normal);
          b.quad(inner[i][j],inner[i+1][j],inner[i+1][j+1],inner[i][j+1],
            i===0 ? pit : j>0 ? deep:shade,normal.negate());
        }
        const j=roof ? width:0;
        b.quad(grid[i][j],grid[i+1][j],inner[i+1][j],inner[i][j],face,roof?side:up);
      }
      for(let j=0;j<width;j++) b.quad(grid[end][j],grid[end][j+1],inner[end][j+1],inner[end][j],face,front);
    }
    plate(bridge,true);plate(rail,false);
    // The zygomatic arch ties the rear of the socket into the tooth bed.
    tube(b,[V(.007,.126,s*.194),V(.064,.113,s*.245),V(.133,.101,s*.24),V(.206,.115,s*.207),V(.287,.113,s*.131)],
      {sides:6,radius:t=>.024+.012*Math.sin(Math.PI*t),tone:t=>t<.3?face:bone,caps:[false,false]});
    for(let j=0;j<5;j++){
      const x=.088+.047*j,z=s*(.154-.011*j), y=.004*(j%2);
      tube(b,[V(x,.089,z),V(x+.004,y,z)],
        {sides:4,radius:t=>.026-.005*t,tone:()=>face,capTone:old,caps:[false,true]});
    }
    // Ridged horn cores, sun-faded ivory sheaths and dark keratin tips.
    const high=style===1, broken=style===2 && s===1;
    const horn=smoothPath([V(-.112,.24,.102*s),V(-.133,.286,.268*s),
      V(-.164,.26,.462*s),V(-.185,high ? .278:.187,.685*s),V(-.149,high ? .368:.219,.882*s),
      V(-.063,high ? .508:.293,1.043*s),V(high ? -.045:.054,high ? .64:.431,1.135*s),V(high ? -.09:.117,high ? .73:.581,1.15*s)],12);
    if(broken) horn.splice(8);
    const bands=[[.61,.493,.33],[.97,.867,.635],[.53,.411,.275],[.814,.681,.483],[.96,.879,.72],
      [.941,.842,.662],[.89,.735,.506],[.792,.586,.353],[.642,.422,.246],[.489,.294,.165],
      [.331,.189,.107],[.208,.115,.07],[.107,.066,.048],[.059,.04,.033],[.03,.022,.018]];
    const count=horn.length-1;
    tube(b,horn,{sides:8,caps:[true,true],
      radius:(t,k)=>{const i=Math.round(t*count);return (.099*(1-i/12)**.92+.003+(i===2 ? .011:0))*(1+.035*Math.cos(k*4));},
      tone:t=>bands[Math.floor(t*count*15/12)],capTone:broken ? old:bands[14],
      jag:broken ? (end,k)=>end && k>=0 ? .017*Math.sin(k*8):0 : null});
  }
  const skull = b.geometry();
  skull.computeBoundingBox();
  return skull.translate(0,-skull.boundingBox.min.y,0);
}

// ---- deer skull ----
// Muzzle along +x, resting on its teeth. Built like the cow skull (half sections from the poll to the muzzle, with the
// eye sockets let into them), on a deer's proportions: a narrow wedge of a face, round sockets standing out at the
// sides, a small domed braincase, and antlers on short pedicles. style 0: whitetail (one beam sweeping forward with
// upright tines), 1: mule deer (each beam forks, and forks again), 2: an old whitetail with one antler snapped off.
export function deerSkullGeometry(style = 0) {
  const b = new Builder(), V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
  const bone = [1, .975, .915], face = [.92, .872, .785], ledge = [1.12, 1.085, 1.01];
  const old = [.66, .54, .405], shade = [.39, .29, .2], deep = [.087, .059, .043], pit = [.026, .016, .012];
  const scale = (c, f) => c.map((v) => v * f);
  const rows = [   // x, crown, floor, breadth on one side
    [-.2, .148, .072, .046], [-.17, .186, .048, .076], [-.118, .204, .03, .086], [-.06, .206, .022, .09],
    [-.018, .198, .02, .108], [.03, .184, .02, .112], [.074, .167, .021, .094], [.112, .148, .022, .072],
    [.155, .131, .022, .058], [.2, .117, .022, .048],
  ];
  const edge = [[0, 1], [.34, .99], [.66, .945], [.91, .81], [1, .57], [.96, .35], [.76, .124], [.39, .045], [0, 0]];
  const up = V(0, 1), front = V(1, 0), back = V(-1, 0);
  for (const s of [-1, 1]) {
    const side = V(0, 0, s);
    const shell = rows.map(([x, top, floor, w], i) => edge.map(([z, y], j) =>
      V(x, floor + (top - floor) * y - (j === 0 && i > 2 ? .005 : 0), s * z * w)));
    for (let i = 0; i < 9; i++) for (let j = 0; j < 8; j++) {
      if (i >= 3 && i < 7 && j >= 2 && j < 5) continue;   // the socket
      const tone = j < 2 ? (i === 1 ? ledge : bone) : j < 4 ? face : j === 4 ? bone : j < 7 ? old : shade;
      b.quad(shell[i][j], shell[i + 1][j], shell[i + 1][j + 1], shell[i][j + 1],
        scale(tone, 1 + .035 * Math.sin(i * 9 + j * 2 + s)), V(0, 1 - j / 3.6, s * Math.sin((j + .5) * Math.PI / 8)));
    }
    for (const i of [0, 9]) {   // the back of the head, and the dark end of the nose
      const c = V(rows[i][0], i ? .07 : .108);
      for (let j = 0; j < 8; j++) b.tri(c, shell[i][j], shell[i][j + 1], i ? deep : old, i ? front : back);
    }
    // eye socket: a raised rim, then a bowl going in
    const border = [];
    for (let i = 3; i < 7; i++) border.push(shell[i][2]);
    for (let j = 2; j < 5; j++) border.push(shell[7][j]);
    for (let i = 7; i > 3; i--) border.push(shell[i][5]);
    for (let j = 5; j > 2; j--) border.push(shell[3][j]);
    const centre = V(.03, .131, .103 * s), n = V(.2, .45, .87 * s).normalize();
    const u = front.clone().addScaledVector(n, -n.x).normalize(), v = u.clone().cross(n).normalize();
    if (v.y > 0) v.negate();
    const radial = border.map((_, k) => {
      const a = k < 4 ? -2.39 + k * .41 : k < 7 ? -.75 + (k - 4) * .5 : k < 11 ? .75 + (k - 7) * .41 : 2.39 + (k - 11) * .5;
      return u.clone().multiplyScalar(.06 * Math.cos(a)).addScaledVector(v, .054 * Math.sin(a));
    });
    let last = border;
    for (const [r, d, tone] of [[1.02, .012, face], [.9, .024, ledge], [.74, .02, bone], [.6, -.02, deep], [.33, -.044, pit]]) {
      const ring = radial.map((q) => centre.clone().addScaledVector(q, r).addScaledVector(n, d));
      for (let k = 0; k < ring.length; k++) {
        const j = (k + 1) % ring.length;
        b.quad(last[k], last[j], ring[j], ring[k], tone, n.clone().addScaledVector(radial[k], r > .9 ? 14 : r < .74 ? -32 : 0));
      }
      last = ring;
    }
    const bottom = centre.clone().addScaledVector(n, -.05);
    last.forEach((p, k) => b.tri(p, last[(k + 1) % last.length], bottom, pit, n));

    // thin nasal bones over the open nose, and the upper jaw running on past them to a narrow point
    const lip = shell[9];
    const bridge = [lip.slice(0, 4),
      [V(.228, .107), V(.228, .112, s * .015), V(.226, .106, s * .028), V(.222, .095, s * .036)],
      [V(.262, .096), V(.261, .1, s * .011), V(.255, .094, s * .02), V(.246, .085, s * .026)],
      [V(.276, .09), V(.286, .092, s * .006), V(.274, .087, s * .013), V(.26, .079, s * .018)]];
    const rail = [lip.slice(4),
      [V(.245, .068, s * .044), V(.246, .046, s * .046), V(.246, .027, s * .038), V(.246, .019, s * .021), V(.246, .02)],
      [V(.3, .05, s * .032), V(.303, .033, s * .037), V(.302, .016, s * .031), V(.299, .01, s * .016), V(.298, .011)],
      [V(.345, .037, s * .017), V(.352, .022, s * .024), V(.348, .009, s * .021), V(.336, .005, s * .013), V(.318, .007)]];
    const plate = (grid, roof) => {
      const end = grid.length - 1, width = grid[0].length - 1;
      const inner = grid.map((row) => row.map((p, j) =>
        V(p.x, p.y + (roof ? -.009 : .009 * j / width), p.z - s * .009 * (roof ? j / width : 1 - j / width))));
      for (let i = 0; i < end; i++) {
        for (let j = 0; j < width; j++) {
          const out = V(0, roof ? 1 : -j * .5, s * (roof ? j * .4 : 1 - j * .32));
          b.quad(grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1], roof ? [bone, ledge, face][j] : [bone, face, old, shade][j], out);
          b.quad(inner[i][j], inner[i + 1][j], inner[i + 1][j + 1], inner[i][j + 1], i === 0 ? pit : j > 0 ? deep : shade, out.clone().negate());
        }
        const j = roof ? width : 0;
        b.quad(grid[i][j], grid[i + 1][j], inner[i + 1][j], inner[i][j], face, roof ? side : up);
      }
      for (let j = 0; j < width; j++) b.quad(grid[end][j], grid[end][j + 1], inner[end][j + 1], inner[end][j], face, front);
    };
    plate(bridge, true); plate(rail, false);
    // cheekbone, from behind the socket down to the tooth row, and the cheek teeth
    tube(b, [V(-.075, .082, s * .078), V(-.03, .066, s * .106), V(.03, .058, s * .112), V(.085, .06, s * .092), V(.135, .062, s * .058)],
      { sides: 6, radius: (t) => .011 + .007 * Math.sin(Math.PI * t), tone: (t) => (t < .3 ? face : bone), caps: [false, false] });
    for (let j = 0; j < 5; j++) {
      const x = .055 + .03 * j, z = s * (.066 - .006 * j);
      tube(b, [V(x, .05, z), V(x + .001, .006 + .002 * (j % 2), z)], { sides: 4, radius: (t) => .021 - .004 * t, tone: () => face, capTone: old, caps: [false, true] });
    }

    // Antlers: a pedicle, a knobbly burr, then a beam that darkens from the burr and bleaches toward the tips.
    const horn = [[0, .32, .195, .115], [.3, .47, .315, .195], [.65, .76, .6, .43], [1, 1.1, 1.02, .88]];
    const P = ([x, y, z]) => V(x, y, z * s);
    const tine = (from, to, r, t0, bow = .02) => {   // grows out of the beam's middle, bowed a little, to a point
      const a = P(from), e = P(to), m = a.clone().lerp(e, .5); m.x += bow; m.z += s * bow * .6;
      tube(b, smoothPath([a, m, e], 4), { sides: 6, radius: (t) => r * (1 - t) ** .75 + .003, tone: (t) => lerpT(horn, t0 + (1 - t0) * t), caps: [false, true] });
    };
    const base = [[-.082, .176, .046], [-.088, .214, .054], [-.094, .232, .059]];
    const beam = (pts, seg, r0, r1, t1 = 1, jag = null) => {
      const path = [...base.map(P), ...smoothPath([P(base[2]), ...pts.map(P)], seg).slice(1)], last = path.length - 1;
      tube(b, path, { sides: 8, caps: [false, true], jag, capTone: jag ? old : undefined,
        radius: (t, k) => { const i = Math.round(t * last);
          return i === 0 ? .024 : i === 1 ? .036 + (k % 2) * .005 : i === 2 ? .028 : r0 + (r1 - r0) * ((i - 3) / (last - 3)) ** 1.15; },
        tone: (t) => (t * last < 1 ? bone : lerpT(horn, t * t1)) });
    };
    if (style === 1) {   // mule deer
      beam([[-.13, .33, .13], [-.165, .43, .215], [-.14, .54, .29], [-.06, .66, .34], [.03, .76, .33]], 11, .027, .005);
      tine([-.098, .25, .066], [-.04, .33, .085], .013, .45, .008);
      tine([-.1, .605, .318], [-.125, .765, .3], .015, .5, -.012);
      const back = [[-.155, .4, .188], [-.172, .465, .243], [-.22, .56, .315], [-.255, .67, .345], [-.24, .79, .325]].map(P);
      tube(b, smoothPath(back, 9), { sides: 7, radius: (t) => .0165 * (1 - t) ** .6 + .004, tone: (t) => lerpT(horn, .42 + .58 * t), caps: [false, true] });
      tine([-.243, .615, .334], [-.335, .73, .37], .014, .55, -.012);
    } else if (style === 2 && s === 1) {   // snapped off a hand's breadth above the burr
      beam([[-.115, .31, .09], [-.15, .385, .155], [-.16, .43, .205]], 5, .028, .022, .45, (end, k) => (end && k >= 0 ? .016 * Math.sin(k * 5) : 0));
      tine([-.1, .262, .068], [-.03, .36, .06], .014, .4, .014);
    } else {   // whitetail
      beam([[-.12, .315, .095], [-.155, .41, .185], [-.12, .49, .285], [-.02, .54, .345], [.1, .565, .34], [.2, .595, .285], [.255, .635, .215]], 14, .028, .006);
      tine([-.1, .262, .068], [-.035, .39, .06], .015, .4, .014);
      tine([-.132, .478, .27], [-.145, .735, .275], .02, .35, -.016);
      tine([-.02, .54, .345], [-.035, .765, .315], .019, .4, -.014);
      if (style === 0) tine([.1, .565, .34], [.09, .72, .3], .016, .5, -.01);
    }
  }
  const skull = b.geometry();
  skull.scale(1.12, 1.12, 1.12);
  skull.computeBoundingBox();
  return skull.translate(0, -skull.boundingBox.min.y, 0);
}

// ---- the 1940s pickup ----
// Lofted along x like the skull: [t, above, below, half-width] keys, a rounder curve over the top and a squarer one
// underneath. One shape per body panel, each closed, painted by its part's colour.
function loftX(bld, pts, keys, { sides = 16, top = 2.6, bottom = 5, tone = () => 1, capTone } = {}) {
  const sq = (A, B, k, n) => { const a = (k / sides) * Math.PI * 2; return 1 / (Math.abs(Math.cos(a) / A) ** n + Math.abs(Math.sin(a) / B) ** n) ** (1 / n); };
  return tube(bld, pts, { sides, radius: (t, k) => { const [up, dn, w] = lerpT(keys, t), u = Math.cos((k / sides) * Math.PI * 2) > 0; return sq(u ? up : dn, w, k, u ? top : bottom); },
    faceTone: tone, capTone });
}
// The hood: rounded over the top, its nose dropping toward the grille, the sides straight down. x from 0.62 to 2.2.
export function pickupHoodGeometry() {
  const bld = new Builder(), V = (x, y) => new THREE.Vector3(x, y, 0);
  loftX(bld, smoothPath([V(0.62, 1.04), V(1.4, 1.03), V(2.2, 0.98)], 10),
    [[0, 0.36, 0.34, 0.46], [0.5, 0.34, 0.33, 0.45], [0.8, 0.3, 0.3, 0.43], [1, 0.22, 0.26, 0.4]], { sides: 14, capTone: 0.9 });
  return bld.geometry();
}
// The cab: straight sides (so the door windows lie flat on them), the roof rounding over at the edges, the back
// sloping in at the top and the windshield leaning back. x from -0.44 to 0.66, floor at y 0.62, half-width 0.72.
export function pickupCabGeometry() {
  const bld = new Builder(), HW = 0.72, YB = 0.62, RT = 0.2, RB = 0.04, N = 5;
  // a rounded-rectangle section at x, top at yt: corners of radius RT over the roof and RB along the floor
  const sec = (x, yt) => {
    const out = [], arc = (cy, cz, r, a0) => { for (let k = 0; k <= N; k++) { const a = a0 + (k / N) * (Math.PI / 2); out.push(new THREE.Vector3(x, cy + r * Math.sin(a), cz + r * Math.cos(a))); } };
    arc(yt - RT, HW - RT, RT, 0); arc(yt - RT, -HW + RT, RT, Math.PI / 2); arc(YB + RB, -HW + RB, RB, Math.PI); arc(YB + RB, HW - RB, RB, Math.PI * 1.5);
    return out;
  };
  const xs = [-0.44, -0.4, -0.34, 0.3, 0.5, 0.58, 0.66];
  const yt = (x) => (x < -0.34 ? 1.84 + (x + 0.44) * 1.2 : x > 0.5 ? 1.96 - (x - 0.5) * 3.1 : 1.96);
  const rings = xs.map((x) => sec(x, yt(x))), n = rings[0].length;
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < n; k++) {
    const k1 = (k + 1) % n, a = rings[i][k], b = rings[i][k1], c = rings[i + 1][k1], d = rings[i + 1][k];
    const mid = a.clone().add(b).add(c).add(d).multiplyScalar(0.25);
    bld.quad(a, b, c, d, 1, mid.clone().sub(new THREE.Vector3(mid.x, 1.28, 0)));
  }
  for (const [i, s] of [[0, -1], [rings.length - 1, 1]]) {
    const r = rings[i], ctr = new THREE.Vector3(xs[i], 1.28, 0);
    for (let k = 0; k < n; k++) bld.tri(ctr, r[k], r[(k + 1) % n], 1, new THREE.Vector3(s, 0, 0));
  }
  return bld.geometry();
}
// A pontoon fender: a flattened tube sweeping in an arc over a wheel (wheel centre at the origin, radius r of the
// arc), from angle a0 at the front to a1 at the back (radians from +x), its back end trailing down to `tail` (or
// closed straight off), wide across and thin through.
export function fenderGeometry(r, a0, a1, tail, wide, thick) {
  const bld = new Builder(), pts = [];
  for (let i = 0; i <= 10; i++) { const a = a0 + ((a1 - a0) * i) / 10; pts.push(new THREE.Vector3(r * Math.cos(a), r * Math.sin(a), 0)); }
  if (tail) pts.push(new THREE.Vector3(tail[0], tail[1], 0));
  const path = smoothPath(pts, 12);
  const ell = (A, B, k, n) => { const a = (k / n) * Math.PI * 2, c = Math.cos(a) / A, s = Math.sin(a) / B; return 1 / Math.sqrt(c * c + s * s); };
  tube(bld, path, { sides: 10, radius: (t, k) => ell(thick * (t < 0.06 ? 0.6 + t * 6.6 : 1), wide * (t < 0.06 ? 0.75 + t * 4 : 1), k, 12), tone: () => 1 });
  return bld.geometry();
}

// ---- pond animals ----
// Frog: sitting, facing +x, about 0.42 m long. One smooth body and head (wide and flat, a pale belly, dark spots on the
// back, a lip line round the snout), bulging gold eyes with dark pupils, hind legs folded thigh-forward / shin-back with
// long webbed feet, small front legs with fingers. col: { body, belly, spot, eye } (THREE.Color); seed places the spots.
export function frogGeometry(col, seed = 1) {
  const bld = new Builder(), V = (x, y, z = 0) => new THREE.Vector3(x, y, z), rnd = rng(seed);
  const path = smoothPath([V(-0.17, 0.085), V(-0.07, 0.105), V(0.05, 0.112), V(0.15, 0.112), V(0.215, 0.098)], 10), last = path.length - 1;
  const cAt = (t) => { const f = t * last, i = Math.min(last - 1, Math.floor(f)); return path[i].clone().lerp(path[i + 1], f - i); };
  const spots = Array.from({ length: 4 + Math.floor(rnd() * 3) }, () => [-0.13 + rnd() * 0.2, (rnd() - 0.5) * 0.12, 0.018 + rnd() * 0.012]);
  const K = [[0, 0.025, 0.025, 0.035], [0.14, 0.06, 0.06, 0.095], [0.4, 0.074, 0.066, 0.122], [0.64, 0.06, 0.05, 0.112], [0.86, 0.045, 0.038, 0.088], [1, 0.02, 0.018, 0.04]];
  const shell = (t, k, sides) => { const [up, dn, w] = lerpT(K, t), a = (k / sides) * Math.PI * 2, c = Math.cos(a);
    return 1 / Math.sqrt((c / (c > 0 ? up : dn)) ** 2 + (Math.sin(a) / w) ** 2); };
  tube(bld, path, { sides: 14, radius: (t, k) => shell(t, k, 14), faceTone: (p, t) => {
    const d = p.clone().sub(cAt(t));
    if (d.y < -0.012) return rgb(col.belly);
    if (d.y > 0.02 && spots.some(([x, z, r]) => (p.x - x) ** 2 + (p.z - z) ** 2 < r * r)) return rgb(col.spot);
    return rgb(col.body.clone().multiplyScalar(d.y > 0.03 ? 0.94 : 1.04));
  }, capTone: rgb(col.body) });
  // lip line: just outside the skin, from the corner of the mouth round the snout
  for (const s of [1, -1]) {
    const pts = [];
    for (let i = 0; i <= 5; i++) { const t = 0.68 + i * 0.064, c = cAt(Math.min(1, t)), w = lerpT(K, Math.min(1, t))[2];
      pts.push(V(c.x, c.y - 0.006, s * (w + 0.003) * (i === 5 ? 0.3 : 1))); }
    pts.push(V(path[last].x + 0.006, path[last].y - 0.006, 0));
    tube(bld, pts, { sides: 4, radius: () => 0.0035, tone: () => rgb(col.spot.clone().multiplyScalar(0.6)) });
  }
  // eyes: bulging up and out on top of the head, gold with a dark pupil facing out
  for (const s of [1, -1]) {
    const a = V(0.125, 0.14, s * 0.04), b = V(0.13, 0.172, s * 0.078), pts = [];
    for (let i = 0; i <= 6; i++) pts.push(a.clone().lerp(b, i / 6));
    tube(bld, pts, { sides: 10, radius: (t) => 0.004 + 0.03 * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)),
      tone: (t) => rgb(t > 0.8 ? new THREE.Color(0x141210) : col.eye), capTone: rgb(new THREE.Color(0x141210)) });
  }
  // legs: flattened tubes with dark bars across the thighs and shins
  const barred = (n) => (p, t) => rgb(Math.floor(t * n) % 2 ? col.body.clone().multiplyScalar(0.72) : col.body);
  const limb = (ctrl, n, r0, r1, flat, bars) => tube(bld, smoothPath(ctrl, n), { sides: 8,
    radius: (t, k) => ell(r0 + (r1 - r0) * t, (r0 + (r1 - r0) * t) * flat, k, 8), faceTone: bars ? barred(bars) : () => rgb(col.body), capTone: rgb(col.body) });
  const toe = (from, to, r) => { tube(bld, [from, from.clone().lerp(to, 0.5), to], { sides: 5, radius: (t) => r * (1 - t * 0.5), tone: () => rgb(col.body.clone().multiplyScalar(0.9)) });
    tube(bld, [to, to.clone().add(V(0, 0.002, 0))], { sides: 5, radius: () => r * 0.9, tone: () => rgb(col.body.clone().lerp(col.belly, 0.35)) }); };
  for (const s of [1, -1]) {
    // hind: thigh forward from the hip, shin back beside it, the foot out and forward along the ground
    limb([V(-0.13, 0.075, s * 0.07), V(-0.06, 0.07, s * 0.12), V(0.0, 0.05, s * 0.15)], 6, 0.04, 0.026, 0.8, 4);
    limb([V(0.0, 0.05, s * 0.15), V(-0.08, 0.04, s * 0.17), V(-0.15, 0.025, s * 0.165)], 6, 0.026, 0.017, 0.8, 4);
    limb([V(-0.15, 0.025, s * 0.165), V(-0.1, 0.014, s * 0.2), V(-0.04, 0.01, s * 0.225)], 5, 0.016, 0.01, 0.55, 0);
    const heel = V(-0.04, 0.01, s * 0.225), tips = [V(0.02, 0.008, s * 0.205), V(0.03, 0.008, s * 0.235), V(0.015, 0.008, s * 0.27)];
    for (const tip of tips) toe(heel, tip, 0.007);
    for (let i = 0; i < 2; i++) {   // webbing between the toes: a thin wedge, faces up and down
      const a = tips[i], b = tips[i + 1], h = heel.clone().lerp(a.clone().add(b).multiplyScalar(0.5), 0.35);
      const up = V(0, 0.0025, 0), web = rgb(col.body.clone().multiplyScalar(0.85));
      bld.tri(h.clone().add(up), a.clone().add(up), b.clone().add(up), web, V(0, 1, 0));
      bld.tri(h.clone().sub(up), a.clone().sub(up), b.clone().sub(up), web, V(0, -1, 0));
    }
    // front: shoulder down to the elbow, forearm to the hand, three short fingers splayed
    limb([V(0.07, 0.075, s * 0.075), V(0.08, 0.045, s * 0.105), V(0.1, 0.016, s * 0.1)], 5, 0.017, 0.011, 0.9, 0);
    const hand = V(0.1, 0.012, s * 0.1);
    for (const [dx, dz] of [[0.035, -0.012], [0.04, 0.008], [0.03, 0.028]]) toe(hand, V(hand.x + dx, 0.008, hand.z + s * dz), 0.0055);
  }
  return bld.geometry();
}

// Turtle: a pond slider facing +x, shell about 0.6 m long. One domed shell with its plates (scutes) marked in colour:
// a row down the middle, four a side, small edge plates with pale marks; a lip round the edge and a pale plastron
// underneath. Head and neck with pale stripes, flattened flipper legs with claws, a short tail.
// col: { shell, skin, stripe, belly, rim } (THREE.Color); seed varies the plate tones.
export function turtleGeometry(col, seed = 1) {
  const bld = new Builder(), V = (x, y, z = 0) => new THREE.Vector3(x, y, z), rnd = rng(seed);
  const A = 0.3, Bz = 0.23, Y0 = 0.065, H = 0.15, N = 32, J = 10, dark = new THREE.Color(0x141210);
  const P = (u, th) => V(A * u * Math.cos(th), Y0 + H * Math.pow(Math.max(0, 1 - u * u), 0.62), Bz * u * Math.sin(th));
  const plateTone = Array.from({ length: 20 }, (_, i) => (i % 2 ? 0.78 : 1.0) + rnd() * 0.14);
  const scute = (u, th) => {   // which plate a point of the dome lies in
    const x = Math.cos(th) * u, z = Math.sin(th) * u;
    if (u > 0.84) return 100 + Math.floor(((th + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * 22);   // edge plates
    if (Math.abs(z) < 0.26) return Math.min(4, Math.floor((x + 0.84) / 1.68 * 5));                       // the middle row
    return (z > 0 ? 5 : 9) + Math.min(3, Math.floor((x + 0.8) / 1.6 * 4));                                // four a side
  };
  const toneAt = (u, th) => { const id = scute(u, th);
    if (id >= 100) return rgb(col.shell.clone().lerp(col.rim, u > 0.95 && id % 2 ? 0.45 : 0.12).multiplyScalar(id % 2 ? 0.95 : 0.8));
    return rgb(col.shell.clone().multiplyScalar(plateTone[id] * (0.92 + 0.12 * (1 - u)))); };
  const out = (v) => V(v.x, v.y - 0.02, v.z);
  for (let j = 0; j < J; j++) {
    const u0 = j / J, u1 = (j + 1) / J;
    for (let i = 0; i < N; i++) {
      const t0 = (i / N) * Math.PI * 2, t1 = ((i + 1) / N) * Math.PI * 2, um = (u0 + u1) / 2, tm = (t0 + t1) / 2;
      const a = P(u0, t0), b = P(u0, t1), c = P(u1, t1), d = P(u1, t0), tn = toneAt(um, tm), o = out(P(um, tm));
      if (j === 0) bld.tri(a, c, d, tn, o); else bld.quad(a, b, c, d, tn, o);
    }
  }
  // the lip round the edge, the bridge down to the plastron, and the plastron itself
  const ring = (u, y) => Array.from({ length: N }, (_, i) => { const th = (i / N) * Math.PI * 2; return V(A * u * Math.cos(th), y, Bz * u * Math.sin(th)); });
  const r0 = Array.from({ length: N }, (_, i) => P(1, (i / N) * Math.PI * 2)), lip = ring(1.045, Y0 - 0.008), lipU = ring(1.0, Y0 - 0.02), pl = ring(0.88, 0.034);
  const band = (r1, r2, tone, oy) => { for (let i = 0; i < N; i++) { const i1 = (i + 1) % N, m = r1[i].clone().add(r2[i1]).multiplyScalar(0.5);
    bld.quad(r1[i], r1[i1], r2[i1], r2[i], tone, V(m.x, oy, m.z)); } };
  band(r0, lip, rgb(col.shell.clone().lerp(col.rim, 0.35).multiplyScalar(0.85)), 0.3);
  band(lip, lipU, rgb(col.shell.clone().multiplyScalar(0.7)), -0.3);
  band(lipU, pl, rgb(col.belly.clone().multiplyScalar(0.9)), -0.6);
  for (let i = 0; i < N; i++) bld.tri(V(0, 0.034, 0), pl[i], pl[(i + 1) % N], rgb(col.belly), V(0, -1, 0));
  // head and neck: pale stripes run along the neck and head
  const neck = smoothPath([V(0.2, 0.075), V(0.3, 0.095), V(0.37, 0.108), V(0.43, 0.102)], 8), nl = neck.length - 1;
  const nc = (t) => { const f = t * nl, i = Math.min(nl - 1, Math.floor(f)); return neck[i].clone().lerp(neck[i + 1], f - i); };
  tube(bld, neck, { sides: 10, radius: (t, k) => { const [w, h] = lerpT([[0, 0.042, 0.036], [0.5, 0.04, 0.034], [0.72, 0.046, 0.038], [1, 0.022, 0.018]], t); return ell(h, w, k, 10); },
    faceTone: (p, t) => { const d = p.clone().sub(nc(t)), a = Math.atan2(d.z, d.y);
      if (d.y < -0.02) return rgb(col.belly);
      return rgb(Math.floor((a + Math.PI) / (Math.PI * 2) * 10) % 2 ? col.skin.clone().lerp(col.stripe, 0.6) : col.skin); }, capTone: rgb(col.skin) });
  for (const s of [1, -1]) {   // eyes, and the red-orange patch behind each
    const e = nc(0.72);
    tube(bld, [V(e.x + 0.012, e.y + 0.012, s * 0.03), V(e.x + 0.012, e.y + 0.014, s * 0.045)], { sides: 6, radius: () => 0.009, tone: () => rgb(dark) });
    tube(bld, [V(e.x - 0.028, e.y + 0.004, s * 0.032), V(e.x - 0.028, e.y + 0.004, s * 0.045)], { sides: 6, radius: () => 0.011, tone: () => rgb(new THREE.Color(0xa8442a)) });
  }
  // flipper legs: a short limb out from under the shell, a broad flat foot, three dark claws
  const leg = (ctrl, toes) => {
    tube(bld, smoothPath(ctrl, 6), { sides: 8, radius: (t, k) => { const w = 0.034 - t * 0.004 + (t > 0.6 ? (t - 0.6) * 0.03 : 0), h = 0.024 - t * 0.012; return ell(h, w, k, 8); },
      faceTone: (p, t) => rgb(t > 0.55 && Math.floor(t * 9) % 2 ? col.stripe.clone().multiplyScalar(0.85) : col.skin), capTone: rgb(col.skin) });
    const end = ctrl[ctrl.length - 1], dir = end.clone().sub(ctrl[ctrl.length - 2]).setY(0).normalize(), side = V(-dir.z, 0, dir.x);
    for (const k of toes) tube(bld, [end.clone().addScaledVector(side, k * 0.014), end.clone().addScaledVector(side, k * 0.016).addScaledVector(dir, 0.022).setY(0.008)],
      { sides: 4, radius: (t) => 0.005 * (1 - t), tone: () => rgb(dark) });
  };
  for (const s of [1, -1]) {
    leg([V(0.15, 0.05, s * 0.12), V(0.2, 0.04, s * 0.2), V(0.25, 0.02, s * 0.27)], [-1, 0, 1]);
    leg([V(-0.15, 0.05, s * 0.12), V(-0.21, 0.035, s * 0.19), V(-0.27, 0.018, s * 0.24)], [-1, 0, 1]);
  }
  // tail
  tube(bld, smoothPath([V(-0.26, 0.05), V(-0.32, 0.042), V(-0.37, 0.03)], 5), { sides: 6, radius: (t) => 0.026 * (1 - t) + 0.002, tone: () => rgb(col.skin), caps: [false, true] });
  return bld.geometry();
}

// Continuous cut into bedrock. Each profile runs from the left toe over the
// ridge to the right toe. The inner profiles recede into a dark drift.
export function mineCut(style) {
  const b=new Builder(), V=THREE.Vector3, random=rng(407+style*811);
  const profile=(points,z)=>points.map(([x,y,d=0])=>new V(x,y,z+d));
  const arch=profile([[-1.6,-1],[-1.6,1.45],[-1.56,2.67],[-1.32,3.22],[-.56,3.35],[.52,3.36],[1.38,3.22],[1.59,2.69],[1.6,1.4],[1.6,-1]],-.22);
  const lip=profile([[-3.7,-1,.6],[-3.5,1.23,.53],[-2.85,2.92,.25],[-2.11,3.63],[-.91,4.12,-.18],[.89,4.03],[1.87,3.81],[2.72,2.82,.28],[3.25,1.34,.55],[3.92,-1,.63]],-.46);
  const crest=profile([[-5.3,-1],[-5,1.27],[-4.2,3.23],[-3.3,4.27],[-1.69,5.39],[.64,5.17],[2.41,4.69],[3.69,3.04],[4.8,1.72],[5.4,-1]],-2.9);
  const back=profile([[-5,-1],[-4.42,1.1],[-3.82,2.49],[-2.69,3.79],[-1.68,4.37],[.25,4.76],[1.95,3.67],[3.38,2.86],[4.04,1],[4.41,-1]],-5.58);
  for(const ring of [crest,back]) for(const v of ring){
    v.x+=random()*.55-.27; v.z+=random()*.94-.47;
    if(v.y>0) v.y*=.88+random()*.25;
  }
  const toe=back.map(v=>new V(v.x*.83,-1.4,-7.2-random()*1.1));
  function join(a,c,tone,flip=false){
    for(let i=0;i<a.length-1;i++){
      const e=a[i],f=a[i+1],g=c[i+1],h=c[i];
      const tint=tone*(.82+random()*.27);
      if(flip) b.quad(e,h,g,f,tint);
      else { b.tri(e,f,g,tint); b.tri(e,g,h,tint*(.85+random()*.26)); }
    }
  }
  join(arch,lip,.73);join(lip,crest,.96);join(crest,back,1.06);
  const vein=back.map((v,i)=>v.clone().lerp(toe[i],.36+random()*.06));
  const seam=vein.map((v,i)=>v.clone().lerp(toe[i],.055+random()*.048));
  join(back,vein,.85);join(vein,seam,1.13);join(seam,toe,.66);
  let prev=arch;
  for(const [d,k,tone] of [[-1.25,.96,.23],[-2.55,.9,.092],[-4,.81,.028]]){
    const next=arch.map(v=>new V(v.x*k,v.y*k,d));
    join(prev,next,tone,true);prev=next;
  }
  for(let i=0;i<prev.length;i++) b.tri(prev[i],prev[(i+1)%prev.length],new V(0,.4,-4.4),.009,new V(0,0,1));
  return b.geometry();
}

// Prairie coyote. Station coordinates stay in body space until hinge() sets
// the joint origins, so the model viewer and gameplay share the same rest pose.
export function coyoteGeometry(part) {
  const b = new Builder();
  const [ink, coal, ash, buff, gold, rust, milk, ear, amber] =
    [0x201a1c,0x443c38,0x827565,0xbda17b,0xcd9457,0xa86138,0xffe7bb,0x744038,0xfbb334]
      .map(hex => rgb(new THREE.Color(hex)));
  const spine = (rows, paint, sides=12, z=0) => cattleLoft(b,rows,sides,true,paint,1,z);
  // Break up the saddle edge without consuming the world's random sequence.
  const grizzle = (i,k) => (i*17+k*13+i*k*7)%11;
  if (part === 'tail') {
    spine([
      [-1.015,.185,.009,.008],[-.98,.2,.043,.035],[-.91,.227,.077,.065],
      [-.84,.262,.098,.083],[-.76,.314,.112,.094],[-.69,.378,.12,.099],
      [-.62,.46,.11,.086],[-.55,.536,.084,.066],[-.475,.59,.053,.048],
      [-.42,.6,.038,.036]
    ],(p,i,k)=>i<=2 || (i===3 && k%3) ? coal : k===5 || k===6 ? milk :
      k<2 || k>9 ? ash : grizzle(i,k)<5 ? gold : buff);
  } else if (part !== 'body') {
    const [dir,side]=part.split(',').map(Number), hind=dir<0;
    const z=side*.092;
    // Thigh, forward stifle, rear hock and narrow metatarsal. Forelegs
    // have a much straighter weight-bearing line down to the wrist.
    const rows=hind ? [
      [.659,-.326,.065,.035],[.601,-.333,.132,.075],[.52,-.321,.128,.074],
      [.439,-.289,.099,.059],[.375,-.263,.065,.048],[.307,-.318,.055,.038],
      [.231,-.394,.041,.031],[.196,-.403,.029,.025],[.09,-.378,.025,.023],
      [.055,-.369,.031,.026]
    ] : [
      [.684,.288,.049,.026],[.611,.301,.093,.067],[.518,.309,.088,.06],
      [.425,.288,.061,.044],[.368,.301,.043,.035],[.242,.324,.031,.026],
      [.15,.328,.025,.022],[.114,.327,.029,.025],[.065,.345,.024,.024],
      [.046,.353,.026,.023]
    ];
    cattleLoft(b,rows,8,false,(p,i,k)=>i<3 ? buff : i<6 ? gold :
      k===4 ? rust : i>=8 ? milk : gold,1,z);
    const x=hind ? -.369 : .353;
    spine([[x-.032,.033,.022,.023],[x,.037,.036,.037],
      [x+.047,.03,.03,.043],[x+.08,.022,.019,.032],[x+.088,.019,.01,.019]],
      (p,i)=>i===4 ? coal : p.y<.015 ? rust : milk,8,z);
  } else {
    // From rump to nose in one skin, including the ruff and cheekbones.
    const body=[
      [-.491,.57,.051,.045],[-.46,.57,.119,.09],[-.389,.569,.166,.132],
      [-.318,.573,.174,.14],[-.228,.59,.146,.118],[-.14,.591,.136,.105],
      [-.049,.571,.162,.122],[.053,.556,.193,.147],[.173,.552,.211,.16],
      [.265,.563,.218,.158],[.344,.601,.219,.153],[.399,.647,.207,.144],
      [.449,.718,.183,.14],[.496,.785,.157,.137],[.538,.845,.149,.143],
      [.59,.886,.152,.15],[.655,.892,.146,.138],[.71,.89,.124,.117],
      [.748,.88,.096,.091],[.788,.866,.072,.076],[.862,.862,.058,.055],
      [.921,.865,.046,.044],[.942,.872,.031,.035]
    ];
    spine(body,(p,i,k)=>{
      const top=Math.min(k,15-k), fleck=grizzle(i,top);
      if (i>=19) return top>=5 ? milk : top>=4 ? coal : top<2 ? ash : buff;
      if (i>=14) {
        if (top>=5 || (top===4 && i<=16)) return milk;
        if (i>=16 && top===3) return coal;
        return top<1 ? ash : top<3 ? gold : rust;
      }
      if (top>=6 || (i>=11 && top>=5)) return milk;
      if (top<2) return fleck<4 ? coal : ash;
      if (top===2) return fleck<5 ? ash : buff;
      return top===3 && fleck<6 ? buff : gold;
    },16);
    spine([[.91,.886,.023,.039],[.938,.886,.035,.049],[.962,.887,.024,.036]],
      p=>p.y>.905 ? coal : ink,10);
    for (const s of [-1,1]) {
      // A cupped ear with a dark rim, pale guard hairs and swept tip.
      const rings=[[.909,.589,.068,.049,.042],[.965,.585,.079,.068,.057],
        [1.002,.582,.091,.068,.061],[1.047,.58,.105,.057,.062],
        [1.115,.565,.133,.039,.045],[1.181,.546,.157,.02,.021],
        [1.217,.537,.169,.004,.004]].map(([y,x,z,w,d])=>
          Array.from({length:12},(_,k)=>{
            const a=k*Math.PI/6;
            return new THREE.Vector3(x+w*(k===0 ? .4 : Math.cos(a)),y,s*(z+d*Math.sin(a)));
          }));
      for(let i=1;i<rings.length;i++) for(let k=0;k<12;k++){
        const j=(k+1)%12, a=(k+.5)*Math.PI/6;
        const rim=Math.min(k,11-k);
        b.quad(rings[i-1][k],rings[i-1][j],rings[i][j],rings[i][k],
          i<=2 ? gold : i===rings.length-1 ? coal : rim<2 ? ear : rim===2 ? milk : rust,
          new THREE.Vector3(Math.cos(a),0,s*Math.sin(a)));
      }
      const tip=new THREE.Vector3(.537,1.219,s*.169);
      for(let k=0;k<12;k++) b.tri(rings.at(-1)[k],rings.at(-1)[(k+1)%12],tip,coal,new THREE.Vector3(0,1,0));
      // Amber eyes set into the dark facial stripe.
      spine([[.672,.935,.008,.009],[.699,.935,.025,.021],[.724,.931,.012,.01]],
        (p,i,k)=>k===0 || k===7 || i===2 ? ink : amber,8,s*.113);
    }
  }
  // Share coat colours at the seams of adjacent facets. Keep the facial
  // details crisp and preserve the flat lighting used by the other animals.
  const g=b.geometry(), {position,color}=g.attributes;
  const seams=new Map();
  for(let i=0;i<position.count;i++){
    const x=position.getX(i), y=position.getY(i), z=position.getZ(i);
    if(part==='body' && (y>1.04 || x>.664 && y>.88)) continue;
    const key=[x,y,z].join(',');
    if(!seams.has(key)) seams.set(key,[]);
    seams.get(key).push(i);
  }
  for(const group of seams.values()){
    const mean=new THREE.Vector3();
    for(const i of group) mean.add(new THREE.Vector3().fromBufferAttribute(color,i));
    mean.divideScalar(group.length);
    // Keep most of each face's original pigment for a broken, wiry coat.
    for(const i of group) color.setXYZ(i,
      .78*color.getX(i)+.22*mean.x,
      .78*color.getY(i)+.22*mean.y,
      .78*color.getZ(i)+.22*mean.z);
  }
  return g;
}

// American black bear. The outline is built from a high pelvis, long
// descending back and a low neck. Feet and body share the same rest space.
export function bearGeometry(part,variation=0) {
  const b=new Builder(), V=(...a)=>new THREE.Vector3(...a);
  const palette=variation
    ? [0x33241f,0x493026,0x56392a,0x604231,0x6d4b37,0x795740]
    : [0x171619,0x201e21,0x29262a,0x312d30,0x383336,0x403a3b];
  const fur=palette.map(c=>rgb(new THREE.Color(c)));
  const [ink,leather,glint,iris,sand,honey,brown,pale,claw]=
    [0x0e0d11,0x302429,0xf9dba0,0x9f642e,0xba8658,0xa16e42,0x805033,0xd1a16a,0x554538]
      .map(c=>rgb(new THREE.Color(c)));
  // For each station provide the top, widest level and bottom separately,
  // so the back can slope while the belly stays nearly level.
  function skin(stations,count,point,paint) {
    const centers=stations.map(row=>point(row,0,0));
    const rings=stations.map(row=>Array.from({length:count},(_,k)=>{
      const a=k*2*Math.PI/count;
      return point(row,Math.cos(a),Math.sin(a));
    }));
    for(let i=1;i<rings.length;i++) for(let k=0;k<count;k++){
      const next=(k+1)%count;
      const a=rings[i-1][k],c=rings[i-1][next],d=rings[i][next],e=rings[i][k];
      const p=a.clone().add(c).add(d).add(e).multiplyScalar(.25);
      const out=p.clone().sub(centers[i-1].clone().lerp(centers[i],.5));
      b.quad(a,c,d,e,paint(p,i,k),out);
    }
    for(const i of [0,rings.length-1]){
      const out=centers[i].clone().sub(centers[i===0?1:i-1]);
      for(let k=0;k<count;k++) b.tri(centers[i],rings[i][k],rings[i][(k+1)%count],paint(centers[i],i,k),out);
    }
  }
  function profile(rows,n,paint,z=0){
    skin(rows,n,([x,top,mid,low,width],c,s)=>
      V(x,mid+c*(c>0?top-mid:mid-low),z+s*width*(1-.08*c)),paint);
  }
  const shade=(band,i,k)=>fur[Math.max(0,Math.min(5,band+((i*3+k*7)%13===1?1:0)))];
  if(part==='body'){
    // Rump to brisket. The withers merge into the neck, without a notch.
    profile([
      [-.937,.92,.817,.703,.125],[-.907,1.052,.822,.62,.223],
      [-.843,1.149,.83,.557,.309],[-.741,1.228,.86,.522,.367],
      [-.61,1.286,.879,.514,.4],[-.475,1.321,.894,.515,.404],
      [-.346,1.337,.903,.511,.399],[-.21,1.326,.9,.502,.391],
      [-.068,1.295,.89,.482,.382],[.066,1.247,.86,.452,.38],
      [.185,1.2,.83,.415,.385],[.315,1.157,.807,.392,.393],
      [.438,1.126,.798,.406,.382],[.545,1.09,.788,.456,.34],
      [.638,1.044,.786,.518,.292],[.716,1.002,.782,.582,.241],
      [.786,.962,.785,.623,.194],[.827,.923,.788,.681,.153]
    ],20,(p,i,k)=>{
      const j=Math.min(k,19-k);
      if(i>=14 && j>=9 && Math.abs(p.z)<.094) return j===9?honey:brown;
      return shade(j<2?4:j<4?3:j<6?2:j<8?1:0,i,j);
    });
    // Skull, cheek ruff and chin. The face is carried below the spine.
    profile([
      [.586,.971,.812,.674,.168],[.669,1.015,.816,.627,.205],
      [.75,1.049,.82,.602,.231],[.836,1.052,.817,.592,.237],
      [.912,1.031,.807,.595,.22],[.974,.993,.805,.61,.191],
      [1.017,.939,.799,.628,.151],[1.044,.894,.788,.649,.113]
    ],16,(p,i,k)=>{
      const j=Math.min(k,15-k);
      return shade(j<2?4:j<3?3:j<5?1:0,i,j);
    });
    // The bridge narrows between the eyes, broadening at the lower jaw.
    profile([
      [.967,.895,.766,.609,.082],[1.018,.88,.749,.602,.103],
      [1.07,.845,.725,.598,.113],[1.124,.806,.709,.606,.109],
      [1.165,.777,.698,.626,.09],[1.183,.751,.7,.652,.056]
    ],14,(p,i,k)=>{
      const j=Math.min(k,13-k);
      return j===5 && i>=3?leather:j===6?brown:j>=4?honey:j>=2?sand:i<3?pale:honey;
    });
    profile([[1.116,.776,.733,.698,.059],[1.151,.794,.735,.671,.087],
      [1.187,.789,.731,.663,.083],[1.205,.765,.73,.68,.061]],
      12,(p,i,k)=>k===0||k===11?fur[4]:leather);
    for(const side of [-1,1]){
      // Shallow cupped ears. Outer ridge and inside bowl share a rim.
      const axis=V(.91,.09,side*.405).normalize(), up=V(-.093,.996,0).normalize();
      const across=axis.clone().cross(up).normalize();
      const center=V(.749,1.034,.188*side);
      const rings=[[-.057,.33],[-.031,.85],[.002,1],[.025,.93],[.033,.76],[.014,.49],[.005,0]];
      const point=([d,r],k)=>{
        const a=k*Math.PI/7,y=Math.cos(a)*.105*r,z=Math.sin(a)*.086*r;
        return center.clone().addScaledVector(axis,d).addScaledVector(up,y).addScaledVector(across,z+side*.29*y);
      };
      for(let i=1;i<rings.length;i++)for(let k=0;k<14;k++){
        const a=point(rings[i-1],k),c=point(rings[i-1],k+1),d=point(rings[i],k+1),e=point(rings[i],k);
        const out=i>=4?axis:a.clone().sub(center);
        const col=i===1?fur[1]:i===2?fur[3]:i===3?fur[2]:i===4?fur[0]:ink;
        if(i===6)b.tri(a,c,d,col,out);else b.quad(a,c,d,e,col,out);
        if(i===1)b.tri(a,c,center.clone().addScaledVector(axis,-.06),fur[1],axis.clone().negate());
      }
      // Narrow brow, inset amber eye and nostril on each side.
      const spot=(x,y,z,w,h,d,color)=>profile([
        [x-w,y+.42*h,y,y-.42*h,d*.46],[x,y+h,y,y-h,d],[x+w,y+.47*h,y,y-.47*h,d*.48]
      ],8,()=>color,side*z);
      spot(.995,.882,.126,.032,.019,.034,fur[4]);
      spot(1.007,.85,.126,.026,.023,.025,ink);
      spot(1.028,.85,.133,.008,.013,.014,iris);
      spot(1.035,.851,.133,.004,.009,.008,ink);
      spot(1.039,.857,.129,.002,.003,.003,glint);
      spot(1.201,.733,.043,.009,.017,.02,ink);
    }
  } else {
    const [end,side]=part.split(',').map(Number), hind=end<0;
    // Cross sections through thigh, knee, hock and ankle. The broad
    // forearm falls from the shoulder into a short, heavy wrist.
    const rows=hind ? [
      [1.104,-.566,.212,.109,.09],[1.004,-.589,.228,.215,.138],
      [.878,-.619,.233,.272,.175],[.725,-.622,.238,.273,.177],
      [.586,-.592,.246,.224,.163],[.468,-.601,.246,.183,.147],
      [.361,-.666,.245,.145,.121],[.254,-.726,.241,.116,.108],
      [.169,-.731,.229,.091,.096],[.092,-.691,.225,.095,.09]
    ] : [
      [.993,.395,.216,.133,.096],[.885,.405,.231,.207,.139],
      [.746,.418,.244,.222,.161],[.621,.418,.248,.208,.157],
      [.506,.395,.245,.181,.143],[.394,.381,.239,.146,.129],
      [.284,.373,.234,.119,.111],[.174,.37,.226,.094,.1],
      [.091,.393,.22,.089,.091]
    ];
    skin(rows,12,([y,x,z,r,w],c,s)=>V(x+r*c,y,z*side+w*s),
      (p,i,k)=>shade(i>6?0:i>4?1:2,i,k));
    const x=hind?-.704:.386;
    profile([[x-.112,.09,.061,.016,.062],[x-.067,.153,.071,.002,.091],
      [x+.018,.163,.074,.001,.108],[x+.097,.128,.065,.001,.124],
      [x+.155,.084,.053,.006,.102]],12,(p,i)=>i<3?fur[1]:fur[0],side*.223);
    for(let j=-2;j<=2;j++){
      const toe=x+.177-.009*j*j,z=side*(.223+j*.045);
      profile([[toe-.066,.092,.052,.009,.026],[toe-.018,.088,.041,.003,.026],
        [toe,.062,.037,.009,.022]],8,()=>fur[0],z);
      profile([[toe-.012,.056,.043,.03,.014],[toe+.015,.044,.034,.024,.012],
        [toe+.034,.018,.014,.01,.004]],6,()=>claw,z);
    }
  }
  return b.geometry();
}

// A stamped sign face. Triangulate around each torn hole so the landscape
// shows through from both directions. All markings share one vertex buffer.
export function roadSignGeometry(route,wear) {
  const b=new Builder(), rand=rng(374+wear*101+(route?39:0));
  const V=(x,y,z)=>new THREE.Vector3(x,y,z), front=V(0,0,1), rear=V(0,0,-1);
  const [paint,ink,edge,rust,grey,scar]=[0xede9cd,0x262728,0x88867d,0x99552f,0x999990,0xb7a98a].map(c=>rgb(new THREE.Color(c)));
  const outline=route ? [[0,-.58],[.28,-.485],[.46,-.34],[.53,-.14],[.49,.19],[.56,.42],[.38,.55],[.18,.51],[0,.58],[-.18,.51],[-.38,.55],[-.56,.42],[-.49,.19],[-.53,-.14],[-.46,-.34],[-.28,-.485]] :
    [[-.4,-.605],[.4,-.605],[.448,-.588],[.47,-.54],[.47,.54],[.448,.588],[.4,.605],[-.4,.605],[-.448,.588],[-.47,.54],[-.47,-.54],[-.448,-.588]];
  const holes=wear===1 ? [[-.385,.29,.023],[.354,-.38,.023],[.321,-.314,.016]] :
    wear===2 ? [[.381,.286,.025],[-.344,-.129,.025]] : [];
  const rims=holes.map(([x,y,r])=>Array.from({length:10},(_,k)=>{
    const a=k*Math.PI/5, d=r*(.78+.46*rand());
    return [x+d*Math.cos(a),y+d*Math.sin(a)];
  }));
  const loops=[outline,...rims].map(loop=>loop.map(([x,y])=>new THREE.Vector2(x,y)));
  const faces=THREE.ShapeUtils.triangulateShape(loops[0],loops.slice(1)), points=loops.flat();
  for(const [a,c,d] of faces){
    const at=(k,z)=>V(points[k].x,points[k].y,z);
    b.tri(at(a,0),at(c,0),at(d,0),paint,front);
    b.tri(at(a,-.024),at(c,-.024),at(d,-.024),grey,rear);
  }
  for(const [l,loop] of [outline,...rims].entries()){
    for(let i=0;i<loop.length;i++){
      const a=loop[i],c=loop[(i+1)%loop.length], out=V(c[1]-a[1],a[0]-c[0],0).multiplyScalar(l?-1:1);
      b.quad(V(...a,0),V(...c,0),V(...c,-.024),V(...a,-.024),l?rust:edge,out);
      const [cx,cy]=l?holes[l-1]:[0,0];
      const scale=(v,s,z)=>V(cx+(v[0]-cx)*s,cy+(v[1]-cy)*s,z);
      const stripe=(u,v,z,col)=>b.quad(scale(a,u,z),scale(c,u,z),scale(c,v,z),scale(a,v,z),col,front);
      if(l) stripe(1,1.55,.003,i%3?rust:edge);
      else {
        stripe(.952,.914,.003,ink);
        for(let j=0;j<3;j++){
          const t=rand(), x=a[0]+t*(c[0]-a[0]),y=a[1]+t*(c[1]-a[1]);
          const v=V(x,y,.006),dir=out.clone().normalize();
          b.tri(v,v.clone().add(V(dir.y,-dir.x,0).multiplyScalar(.007+rand()*.032)),
            v.clone().addScaledVector(dir,-.009-rand()*.043),rand()<.45?rust:scar,front);
        }
      }
    }
  }
  // Five-column road lettering, with continuous horizontal strokes.
  const font={S:[15,16,16,14,1,1,30],P:[30,17,17,30,16,16,16],E:[31,16,16,30,16,16,31],
    D:[30,17,17,17,17,17,30],L:[16,16,16,16,16,16,31],I:[31,4,4,4,4,4,31],
    M:[17,27,21,21,17,17,17],T:[31,4,4,4,4,4,4],R:[30,17,17,30,20,18,17],
    O:[14,17,17,17,17,17,14],U:[17,17,17,17,17,17,14],
    5:[31,16,16,30,1,1,30],9:[14,17,17,15,1,1,14],0:[14,17,17,17,17,17,14]};
  function word(str,cy,w,h){
    const dx=w/(6*str.length-1),dy=h/7;
    [...str].forEach((ch,i)=>font[ch].forEach((bits,j)=>{
      for(let k=0;k<5;k++) if(bits&(16>>k)){
        const x=(6*i+k)*dx-w/2,y=cy+(3.5-j)*dy;
        while(k<4 && bits&(8>>k)) k++;
        const r=(6*i+k+1)*dx-w/2;
        b.quad(V(x,y,.005),V(r,y,.005),V(r,y-dy,.005),V(x,y-dy,.005),ink,front);
      }
    }));
  }
  if(route){word('ROUTE',.337,.708,.153);word('90',-.094,.591,.49);}
  else {word('SPEED',.398,.708,.147);word('LIMIT',.187,.708,.147);word('55',-.219,.574,.446);}
  return b.geometry();
}
