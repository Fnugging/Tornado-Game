// Both authored and painted roads use the same cross-section and materials.
import * as THREE from 'three';
import { ROAD_PTS, ROAD_TUNNEL, heightAt } from './world.js';
import { portal, PORTALS } from './railway.js';

// A road is a strip along its route, wide enough to hold the rounded corners of a junction, with a fan at each end.
// Every vertex knows its distance to the edge-to-edge outline of ALL the roads there (reach), and the material draws the
// asphalt, edge line and shoulder from that. Crossing roads therefore agree on one outline, however they meet.
const WIDTHS=[-7,-5.6,-4.6,-3.8,-3.24,-2.4,-1.2,0,1.2,2.4,3.24,3.8,4.6,5.6,7], FAN=12, NONE=99;
function pavement(pts,surface){
  const n=pts.length-1,pos=[],index=[],line=[],W=WIDTHS.length;
  const put=(x,z,w)=>pos.push(x,surface(x,z)+.105-.012*Math.min(4.6,Math.abs(w)),z);
  const tangents=pts.map((p,i)=>pts[Math.min(n,i+1)].clone().sub(pts[Math.max(0,i-1)]).normalize());
  pts.forEach((p,i)=>{
    const t=tangents[i];
    for(const w of WIDTHS){put(p.x+w*t.z,p.z-w*t.x,w);line.push(w,i);}
    if(i)for(let j=0;j<W-1;j++){const k=(i-1)*W+j;index.push(k,k+W,k+1,k+1,k+W,k+W+1);}
  });
  const ends=[];
  for(const [i,way] of [[0,-1],[n,1]]){
    const start=pos.length/3,t=tangents[i],radii=[0,...WIDTHS.filter(w=>w>0)],R=radii.length;
    ends.push([start,(FAN+1)*R]);
    for(let f=0;f<=FAN;f++)for(const r of radii){
      const a=Math.PI*(f/FAN-.5),u=r*Math.cos(a)*way,v=r*Math.sin(a);
      put(pts[i].x+u*t.x+v*t.z,pts[i].z+u*t.z-v*t.x,r);line.push(NONE,0);
    }
    for(let f=0;f<FAN;f++)for(let j=0;j<R-1;j++){
      const k=start+f*R+j,q=k+R;
      if(way<0)index.push(k,q,k+1,k+1,q,q+1);else index.push(k,k+1,q,k+1,q+1,q);
    }
  }
  const geometry=new THREE.BufferGeometry(),count=pos.length/3;
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geometry.setAttribute('line',new THREE.Float32BufferAttribute(line,2));      // across and along this road, for its centre dashes
  geometry.setAttribute('reach',new THREE.Float32BufferAttribute(new Float32Array(count*2),2));   // outline distance; nearest other road
  geometry.setIndex(index);geometry.computeVertexNormals();
  const up=geometry.attributes.normal;   // (the middle of a fan can be left without one)
  for(let i=0;i<count;i++)if(!up.getY(i))up.setY(i,1);
  geometry.userData.route=pts;geometry.userData.ends=ends;
  junctions([{geometry}]);
  return geometry;
}

export const roadMat=new THREE.MeshLambertMaterial({polygonOffset:true,polygonOffsetFactor:-1});
roadMat.onBeforeCompile=sh=>{
  sh.vertexShader='attribute vec2 line,reach;varying vec2 vLine,vReach,vRoad;\n'+sh.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nvLine=line;vReach=reach;vRoad=(modelMatrix*vec4(position,1.)).xz;');
  const c=hex=>{const k=new THREE.Color(hex);return `vec3(${k.r.toFixed(4)},${k.g.toFixed(4)},${k.b.toFixed(4)})`;};
  sh.fragmentShader=`varying vec2 vLine,vReach,vRoad;
    float rHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float rNoise(vec2 p){vec2 i=floor(p),f=fract(p);return mix(mix(rHash(i),rHash(i+vec2(1,0)),f.x),mix(rHash(i+vec2(0,1)),rHash(i+vec2(1,1)),f.x),f.y);}
  `+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float edge=vReach.x;
    if(edge>4.23+.74*rNoise(vRoad/1.15))discard;
    bool dash=abs(vLine.x)<.08&&fract(vLine.y/8.)<.5&&vReach.y>4.;
    vec3 paving=edge>3.55?${c(0x897451)}:edge>3.18&&edge<3.3?${c(0xc2bbaa)}:dash?${c(0xd7af59)}:${c(0x4d4b49)};
    diffuseColor.rgb=paving*(.93+.14*rNoise(vRoad/1.7+31.));`);
};
roadMat.customProgramCacheKey=()=>'road';

export function roadGeometry(item,surface){
  const curve=new THREE.CatmullRomCurve3(item.points.map(([x,z])=>new THREE.Vector3(x,0,z)));
  curve.arcLengthDivisions=Math.max(200,item.points.length*16);
  return pavement(curve.getSpacedPoints(Math.max(2,Math.ceil(curve.getLength()/1.15))),surface);
}

export function buildRoads(scene){
  const end=ROAD_PTS.at(-1),path=[...ROAD_PTS];
  for(let k=1.5;k<=ROAD_TUNNEL.depth-.5;k+=1.5)path.push({x:end.x+end.dx*k,z:end.z+end.dz*k});
  const pts=path.filter(p=>heightAt(p.x,p.z)<6).map(p=>new THREE.Vector3(p.x,0,p.z));
  const mesh=new THREE.Mesh(pavement(pts,(x,z)=>Math.max(0,heightAt(x,z))),roadMat);
  mesh.receiveShadow=true;scene.add(mesh);
  portal(scene,ROAD_TUNNEL.x,ROAD_TUNNEL.z,ROAD_TUNNEL.fx,ROAD_TUNNEL.fz,PORTALS.road);
  return mesh;
}

// Work out the shared outline wherever roads meet. The distance to it is the distance to the nearest road, rounded off in
// the corners between two roads and filled where three close off a scrap of ground too small to leave.
const NEAR=12, FILLET=5;
export function junctions(meshes){
  const cells=new Map(),key=(x,z)=>Math.floor(x/NEAR)*10000+Math.floor(z/NEAR);
  meshes.forEach(({geometry:{userData:{route}}},m)=>route.forEach((p,i)=>{
    const k=key(p.x,p.z);if(!cells.has(k))cells.set(k,[]);cells.get(k).push({m,i,p,route});
  }));
  // nearest point of every road around (x, z). at: the vertex's own place on its road, so a road can also meet itself
  function around(x,z,own,at){
    const best=new Map();
    for(let u=-1;u<=1;u++)for(let w=-1;w<=1;w++)for(const q of cells.get(key(x,z)+u*10000+w)||[]){
      const id=q.m!==own?q.m:Math.abs(q.i-at)<16?-1:-2,d=(q.p.x-x)**2+(q.p.z-z)**2,b=best.get(id);
      if(d<(NEAR+1)**2&&(!b||d<b.d))best.set(id,{...q,id,d});
    }
    for(const b of best.values()){
      let d=Infinity,bx,bz;
      for(const i of [b.i-1,b.i]){
        const a=b.route[i],c=b.route[i+1];if(!a||!c)continue;
        const X=c.x-a.x,Z=c.z-a.z,t=Math.min(1,Math.max(0,((x-a.x)*X+(z-a.z)*Z)/(X*X+Z*Z||1)));
        const gx=x-a.x-X*t,gz=z-a.z-Z*t,e=Math.hypot(gx,gz);
        if(e<d){d=e;bx=gx/(e||1);bz=gz/(e||1);}
      }
      Object.assign(b,{d,gx:bx,gz:bz});
    }
    return [...best.values()].sort((a,b)=>a.d-b.d).slice(0,5);
  }
  meshes.forEach(({geometry:{attributes:{position:v,line,reach},userData:{route,ends}}},m)=>{
    const W=WIDTHS.length,last=route.length-1,busy=route.map((p,i)=>around(p.x,p.z,m,i).some(r=>r.id!==-1));
    const set=(k,at,joined)=>{
      const near=busy[at]?around(v.getX(k),v.getZ(k),m,at):[];
      const own=near.find(r=>r.id===-1),others=near.filter(r=>r!==own);
      if(!others.length||!own){reach.setXY(k,joined===undefined?Math.abs(line.getX(k)):NONE,NONE);return;}
      let edge=near[0].d;
      for(let a=0;a<near.length;a++)for(let b=a+1;b<near.length;b++){
        const p=near[a],q=near[b],dot=p.gx*q.gx+p.gz*q.gz;
        const f=FILLET*Math.min(1,1-dot)*(dot<0?1+.6*dot:1),h=Math.max(0,f-Math.abs(p.d-q.d));
        if(f>0)edge=Math.min(edge,Math.min(p.d,q.d)-h*h/(4*f));
        for(let c=b+1;c<near.length;c++){
          // weights from the angles between three roads give the radius of the triangle they enclose
          const r=near[c],A=q.gx*r.gz-q.gz*r.gx,B=r.gx*p.gz-r.gz*p.gx,C=p.gx*q.gz-p.gz*q.gx;
          if(A*B>0&&B*C>0&&(A*p.d+B*q.d+C*r.d)/(A+B+C)<6)edge=Math.min(edge,2);
        }
      }
      // where two roads just carry on end to end, the dashes run through the join
      const o=others[0],through=(o.i<2||o.i>o.route.length-3)&&(at<8||at>last-8)&&Math.min(
        o.p.distanceTo(route[0]),o.p.distanceTo(route[last]))<2.5&&others.length===1;
      reach.setXY(k,joined===false?NONE:edge,through?NONE:o.d);
    };
    for(let i=0;i<=last;i++)for(let j=0;j<W;j++)set(i*W+j,i);
    ends.forEach(([start,count],e)=>{
      const at=e?last:0,p=route[at];
      const joined=around(p.x,p.z,m,at).some(r=>r.id!==-1&&r.d<6);
      for(let k=start;k<start+count;k++)set(k,at,joined);
    });
    reach.needsUpdate=true;
  });
}
