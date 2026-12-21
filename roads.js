// Both authored and painted roads use the same cross-section and materials.
import * as THREE from 'three';
import { ROAD_PTS, ROAD_TUNNEL, heightAt } from './world.js';
import { portal, PORTALS } from './railway.js';

function pavement(pts,surface,seed){
    const n=pts.length-1;
    const pos=[],col=[],rng=()=>((seed=seed*16807%2147483647)-1)/2147483646,tone=new THREE.Color();
    const widths=[-4.6,-3.55,-3.3,-3.18,-2,-1,-.08,.08,1,2,3.18,3.3,3.55,4.6];
    let prev;
    for(let i=0;i<=n;i++){
      const tangent=pts[Math.min(n,i+1)].clone().sub(pts[Math.max(0,i-1)]).normalize();
      const row=widths.map(w=>{
        if(Math.abs(w)>4)w*=.92+.16*rng();
        const x=pts[i].x+w*tangent.z,z=pts[i].z-w*tangent.x;
        return [x,surface(x,z)+.105-.012*Math.abs(w),z];
      });
      if(prev)for(let j=0;j<row.length-1;j++){
        const c=j===0||j===12?0x897451:j===2||j===10?0xc2bbaa:j===6&&i%8<4?0xd7af59:0x4d4b49;
        tone.setHex(c).multiplyScalar(.93+.14*rng());
        for(const p of [prev[j],row[j],prev[j+1],prev[j+1],row[j],row[j+1]]){
          pos.push(...p);col.push(tone.r,tone.g,tone.b);
        }
      }
      prev=row;
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
    geometry.computeVertexNormals();
    geometry.userData.route=pts;geometry.userData.original=geometry.attributes.color.array.slice();return geometry;
  }

export function roadGeometry(item,surface){
  const curve=new THREE.CatmullRomCurve3(item.points.map(([x,z])=>new THREE.Vector3(x,0,z)));
  curve.arcLengthDivisions=Math.max(200,item.points.length*16);
  return pavement(curve.getSpacedPoints(Math.max(2,Math.ceil(curve.getLength()/1.15))),surface,item.seed||1);
}

export function buildRoads(scene){
  const end=ROAD_PTS.at(-1),path=[...ROAD_PTS];
  for(let k=1.5;k<=ROAD_TUNNEL.depth-.5;k+=1.5)path.push({x:end.x+end.dx*k,z:end.z+end.dz*k});
  const pts=path.filter(p=>heightAt(p.x,p.z)<6).map(p=>new THREE.Vector3(p.x,0,p.z));
  const mesh=new THREE.Mesh(pavement(pts,(x,z)=>Math.max(0,heightAt(x,z)),1337),
    new THREE.MeshLambertMaterial({vertexColors:true,polygonOffset:true,polygonOffsetFactor:-1}));
  mesh.receiveShadow=true;scene.add(mesh);
  portal(scene,ROAD_TUNNEL.x,ROAD_TUNNEL.z,ROAD_TUNNEL.fx,ROAD_TUNNEL.fz,PORTALS.road);
  return mesh;
}

// Trim shoulder and stripe colours wherever a different carriageway crosses them.
export function junctions(meshes){
  const cells=new Map(),key=(x,z)=>Math.floor(x/6)*10000+Math.floor(z/6);
  for(const mesh of meshes)for(const p of mesh.geometry.userData.route){
    const k=key(p.x,p.z);if(!cells.has(k))cells.set(k,[]);cells.get(k).push({mesh,p});
  }
  const asphalt=new THREE.Color(0x4d4b49);
  for(const mesh of meshes){
    const {attributes:{position:v,color:c},userData}=mesh.geometry;
    c.array.set(userData.original);
    if(meshes.length>1)for(let i=0;i<v.count;i+=6){
      const x=(v.getX(i)+v.getX(i+5))/2,z=(v.getZ(i)+v.getZ(i+5))/2;
      let cross=false;
      for(let u=-1;u<=1&&!cross;u++)for(let w=-1;w<=1&&!cross;w++){
        cross=cells.get(key(x,z)+u*10000+w)?.some(a=>a.mesh!==mesh&&(a.p.x-x)**2+(a.p.z-z)**2<17);
      }
      if(cross)for(let j=i;j<i+6;j++)c.setXYZ(j,asphalt.r,asphalt.g,asphalt.b);
    }
    c.needsUpdate=true;
  }
}
