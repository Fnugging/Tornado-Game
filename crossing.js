import * as THREE from 'three';
import { ROAD_PTS, ROAD_HALF, RAIL, railAt, railDist } from './world.js';

// Project the nearest road sample onto the rail tangent, then intersect both lines.
export function locateCrossing() {
  const a = ROAD_PTS.reduce((p,q)=>railDist(p.x,p.z)<railDist(q.x,q.z)?p:q);
  let best=Infinity, b, station;
  for(let s=0;s<RAIL.len;s++){
    const p=railAt(s), d=Math.hypot(p.x-a.x,p.z-a.z);
    if(d<best){ best=d; b=p; station=s; }
  }
  const dx=b.x-a.x,dz=b.z-a.z,det=a.dx*b.dz-a.dz*b.dx;
  const u=(dx*b.dz-dz*b.dx)/det;
  return {road:a.s+u,rail:station+(dx*a.dz-dz*a.dx)/det,x:a.x+u*a.dx,z:a.z+u*a.dz,dx:a.dx,dz:a.dz};
}

export function makeCrossing(scene) {
  const site=locateCrossing(), track=railAt(site.rail), gates=[], lights=[];
  const group=new THREE.Group(), materials=new Map(), cube=new THREE.BoxGeometry();
  group.position.set(site.x,0,site.z);
  group.rotation.y=Math.atan2(-site.dz,site.dx);
  scene.add(group);
  function box(parent,hex,x,y,z,w,h,d){
    if(!materials.has(hex)) materials.set(hex,new THREE.MeshLambertMaterial({color:hex}));
    const m=new THREE.Mesh(cube,materials.get(hex));
    m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=h>.1;
    parent.add(m);return m;
  }
  const deck=new THREE.Group();
  deck.position.copy(group.position);deck.rotation.y=Math.atan2(track.dx,track.dz);
  scene.add(deck);
  for(let j=-5;j<=5;j++){
    for(const [x,w] of [[0,1.21],[-1.51,1.36],[1.51,1.36]])
      box(deck,j%2?0x685342:0x78634d,x,.456,j*.79,w,.144,.773);
  }
  // Split timber crossing with gently graded asphalt approaches.
  for(const s of [-1,1]){
    const ramp=box(deck,0x554f48,s*4.09,.188,0,3.85,.22,8.58);
    ramp.rotation.z=-s*Math.atan2(.46,3.8);
  }
  const steel=0x696a63,white=0xe7dfc8,red=0xac3429;
  for(const dir of [-1,1]){
    const side=new THREE.Group();
    side.position.set(-dir*7,0,dir*(ROAD_HALF+.6));side.rotation.y=dir===1?0:Math.PI;group.add(side);
    box(side,0x777066,0,.16,0,.74,.32,.78);
    box(side,steel,0,2.17,0,.15,4.1,.15);
    box(side,0x3e403d,0,1.18,0,.54,.68,.56);
    box(side,steel,0,2.61,0,.18,.13,1.83);
    box(side,white,-1.1,.082,-2.38,.25,.014,3.42);
    for(const sign of [-1,1]){
      box(side,white,-.1+sign*.05,3.68,0,.083,.23,2.15).rotation.x=sign*.56;
      const z=sign*.58;
      box(side,0x292621,-.1,2.62,z,.24,.63,.61);
      box(side,0x212020,-.32,2.95,z,.48,.06,.62);
      const bulb=new THREE.Mesh(new THREE.CylinderGeometry(.215,.215,.06,12),new THREE.MeshBasicMaterial());
      bulb.rotation.z=Math.PI/2;bulb.position.set(-.25,2.62,z);side.add(bulb);lights.push({bulb,sign});
    }
    const arm=new THREE.Group();arm.position.set(-.38,1.22,0);side.add(arm);gates.push(arm);
    for(let i=0;i<10;i++) box(arm,i%2?red:white,0,0,-.42*(i+.5),.11,.17,.42);
    box(arm,steel,0,0,.32,.18,.27,.65);
  }
  return { ...site, gates,lights,angle:1,elapsed:0,warning:0,blocked:false,
    height(x,z){
      const lateral=Math.abs((x-site.x)*track.dz-(z-site.z)*track.dx);
      return .46*Math.max(0,Math.min(1,(6-lateral)/3.8));
    }
  };
}

export function signal(c,train,dt,present){
  const s=train && (train.dir>0?c.rail:RAIL.len-c.rail);
  const danger=!!train && (train.off
    ? train.cars.some(g=>present(g)&&Math.hypot(g.position.x-c.x,g.position.z-c.z)<11)
    : train.wait<=0 && train.pos>=s-72 && train.pos<=s+train.len+7);
  c.elapsed+=dt;
  c.warning=danger?c.warning+dt:0;
  // Cars already committed have time to clear before the arms move.
  if(!danger) c.angle=Math.min(1,c.angle+dt/2.2);
  else if(c.warning>2.6) c.angle=Math.max(0,c.angle-dt/2.4);
  c.blocked=danger||c.angle<1;
  for(const arm of c.gates) arm.rotation.x=1.51*c.angle*c.angle*(3-2*c.angle);
  for(const {bulb,sign} of c.lights)
    bulb.material.color.setHex(c.blocked && sign===(Math.floor(c.elapsed*2.5)%2?1:-1)?0xff3020:0x421917);
}
