// Map documents describe additions to the generated plains in world metres and degrees.
export const catalog={
  Buildings:'barn farmhouse farmhouse2 farmhouse3 farmhouse4 farmhouse5 mobilehome cabin lookout outhouse shack mine dock watertower silo gasstore gascanopy gassign',
  Animals:'cow coyote bear crow frog turtle',
  Farm:'windmill tractor hay trough crate wheel',
  Nature:'pine deadtree berrybush fieldstone boulder tumbleweed driftwood skull ribs bone',
  Vehicles:'pickup truck semi sedan junkcar rowboat orecart',
  Equipment:'derrick pumpjack compressor cablereel timberpile drumpallet worklight toolbench gaspump icebox buoy speedlimit route90 scrap debris engine cinderblock tire'
};
const allowed=new Set(Object.values(catalog).join(' ').split(' '));
const format='tornado-map',version=1,backup='tornado.map.draft.v1';
const round=v=>Math.round(v*1000)/1000;
export function encodeMap(items,terrain=[],changes={}){
  return JSON.stringify({format,version,base:'plains-v8',units:'metres, degrees',items,terrain,changes},null,2);
}
export function readMap(text,bounds){
  const doc=JSON.parse(text);
  if(doc.format!==format||doc.version!==version||doc.base!=='plains-v8'||!Array.isArray(doc.items)||doc.items.length>2000)
    throw Error('Choose a Tornado map v1 file with up to 2,000 additions.');
  const check=(v,min,max)=>{
    if(!Number.isFinite(v)||v<min||v>max)throw Error('Invalid map coordinates or settings.');
    return v;
  };
  const point=([x,z])=>[check(x,bounds.x0,bounds.x1),check(z,bounds.z0,bounds.z1)];
  let length=0;
  return doc.items.map(o=>{
    const {type,seed}=o;
    if(!Number.isInteger(seed)||seed<1||seed>99999)throw Error('Invalid model seed.');
    if(type==='fence'){
      if(!Array.isArray(o.points)||o.points.length<2||o.points.length>256)throw Error('Invalid fence path.');
      const points=o.points.map(point);
      for(let i=1;i<points.length;i++){
        const d=Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]);
        if(d<1 || (length+=d)>8000)throw Error('Fence spans must be at least 1 m. Total limit 8 km.');
      }
      return {type,seed,points};
    }
    if(!allowed.has(type)||typeof o.lock!=='boolean')throw Error('Unknown prop or ground setting.');
    const [x,z]=point([o.x,o.z]);
    return {type,seed,x,z,y:check(o.y,-500,1000),yaw:check(o.yaw,-180,180),pitch:check(o.pitch,-180,180),
      roll:check(o.roll,-180,180),lock:o.lock,wear:check(o.wear,0,1)};
  });
}

export function createEditor(G,{h,btn,slider,freeCam,setPaused,close}){
  const {THREE:T,camera,hooks,renderer,TUNE}=G;
  const {scene,land,things,stands,mapModel,playMap}=G.map;
  // Include the fine mountain mesh beyond the playable boundary.
  const BOUNDS={...G.map.BOUNDS,x0:G.map.BOUNDS.x0-252,z0:G.map.BOUNDS.z0-252};
  const canvas=renderer.domElement;
  const labels={...G.SPAWNABLE,cow:'Longhorn',crow:'Crow',coyote:'Coyote',mine:'Mine entrance',dock:'Dock',gasstore:'Gas station',
    gascanopy:'Pump canopy',gassign:'Gas sign',skull:'Cow skull',ribs:'Ribs',bone:'Bone',frog:'Frog',turtle:'Turtle',
    engine:'Engine',cinderblock:'Cinder block',tire:'Tire'};
  const label=k=>labels[k]||k.replace('farmhouse','Farmhouse ');
  const stage=new T.Group(),pointer=new T.Vector2(),ray=new T.Raycaster();
  const ghostMat=G.models.objMat.clone();
  Object.assign(ghostMat,{transparent:true,opacity:.69,depthWrite:false});
  const box=new T.BoxHelper(undefined,0xffdb62);
  box.material.depthTest=false;box.renderOrder=50;box.visible=false;
  stage.add(box);
  const marker=new T.Mesh(new T.RingGeometry(.39,.52,24),new T.MeshBasicMaterial({color:0xffd55e,side:T.DoubleSide,depthTest:false}));
  marker.rotation.x=-Math.PI/2;marker.renderOrder=51;marker.visible=false;stage.add(marker);
  const line=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xffd55e,depthTest:false}));
  line.renderOrder=52;line.visible=false;stage.add(line);
  let active=false,applied=false,previous,items=[],views=[],undo=[],redo=[],selected=-1;
  let mode='select',ghost=null,path=[],cursor=null,working=null,dragStart=null;
  const seed=()=>1+Math.floor(Math.random()*99999);
  const fresh=type=>({type,seed:seed(),yaw:0,pitch:0,roll:0,lock:true,wear:.3,x:0,y:0,z:0});
  const info=h('div',{class:'map-info','aria-live':'polite'});
  const say=text=>{info.textContent=text;};
  const count=h('small',{}),coords=h('div',{class:'map-coords'});
  const animalTypes=new Set(catalog.Animals.split(' '));
  const groupFor=type=>animalTypes.has(type)?'entities':'props';
  const categoryPicker=h('select',{'aria-label':'Model category'},
    h('option',{value:'props'},'Props'),h('option',{value:'entities'},'Entities'));
  const search=h('input',{type:'search',placeholder:'Find a prop…','aria-label':'Search models'});
  // Share the placement mesh's geometry. Only the camera moves during inspection.
  const thumb=h('canvas',{'aria-label':'Model preview. Drag to rotate.'});
  const caption=h('strong',{});
  const inspect=h('details',{class:'map-inspect',open:true,hidden:true},
    h('summary',{},caption,h('small',{},'Drag to rotate')),thumb);
  const studio=new T.Scene(), lens=new T.OrthographicCamera(-1,1,1,-1,.01,1000);
  const sun=new T.DirectionalLight(0xffebd2,2.1);
  sun.position.set(4,7,5);
  studio.add(new T.HemisphereLight(0xfffaff,0xbca398,1.85),sun);
  let mini=null,subject=null,drag=null,az=.62,el=.34;
  function paintThumb(){
    if(!subject||!inspect.open||inspect.hidden||!thumb.clientWidth)return;
    const density=Math.min(devicePixelRatio,2);
    thumb.width=Math.round(thumb.clientWidth*density);thumb.height=Math.round(thumb.clientHeight*density);
    drawModel(subject,thumb,az,el);
  }
  function drawModel(mesh,target,az,el){
    if(!mini)mini=new T.WebGLRenderer({alpha:true,antialias:true});
    const w=target.width,h=target.height,ratio=w/h;
    if(mini.domElement.width!==w||mini.domElement.height!==h)mini.setSize(w,h,false);
    lens.position.set(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)).multiplyScalar(200);
    lens.lookAt(0,0,0);lens.updateMatrixWorld();
    mesh.updateMatrixWorld();
    const view=new T.Matrix4().multiplyMatrices(lens.matrixWorldInverse,mesh.matrixWorld);
    const bounds=new T.Box3(),point=new T.Vector3(),pos=mesh.geometry.attributes.position;
    for(let i=0;i<pos.count;i++)bounds.expandByPoint(point.fromBufferAttribute(pos,i).applyMatrix4(view));
    const center=bounds.getCenter(point),size=bounds.getSize(new T.Vector3());
    const half=.57*Math.max(size.y,size.x/ratio,.01);
    lens.left=center.x-half*ratio;lens.right=center.x+half*ratio;
    lens.bottom=center.y-half;lens.top=center.y+half;
    lens.updateProjectionMatrix();
    studio.add(mesh);
    try{
      mini.render(studio,lens);
      const ctx=target.getContext('2d');
      ctx.clearRect(0,0,w,h);ctx.drawImage(mini.domElement,0,0);
    }finally{studio.remove(mesh);}
  }
  function showThumb(mesh,item){
    if(subject)studio.remove(subject);
    drag=null;subject=null;inspect.hidden=!mesh||item.type==='fence';
    if(inspect.hidden)return;
    caption.textContent=label(item.type);
    subject=new T.Mesh(mesh.geometry,G.models.objMat);
    subject.rotation.copy(mesh.rotation);
    az=.62;el=.34;
    paintThumb();
  }
  inspect.ontoggle=paintThumb;
  new ResizeObserver(paintThumb).observe(thumb);
  thumb.onpointerdown=e=>{
    if(e.button!==0)return;
    thumb.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,az,el};
  };
  thumb.onpointermove=e=>{
    e.stopPropagation();
    if(!drag||!thumb.hasPointerCapture(e.pointerId))return;
    az=drag.az-(e.clientX-drag.x)*.017;
    el=T.MathUtils.clamp(drag.el+(e.clientY-drag.y)*.014,-1.45,1.45);
    paintThumb();
  };
  thumb.onlostpointercapture=()=>{drag=null;};

  // One offscreen renderer feeds all the tiles. Cache only the pixels and
  // recipe so browsing the catalog doesn't keep a second world in memory.
  const cache=new WeakMap(),recipes=new Map(), tiles=new Map();
  const grid=h('div',{class:'map-grid'});
  const title=h('span',{}),total=h('small',{});
  const shelf=h('details',{class:'map-shelf',open:true},
    h('summary',{},title,total),grid);
  const roll=btn('New seed',()=>{
    if(working&&allowed.has(working.type)){
      edit('seed',seed());
      revealType(working.type);
      inspect.open=true;
    }else{
      for(const type of tiles.keys())recipes.delete(type);
      filter();
    }
  },{title:'Roll a new variation for the selection, or refresh the gallery'});
  let current='',frame=0;
  const recipe=type=>{
    if(!recipes.has(type))recipes.set(type,fresh(type));
    return recipes.get(type);
  };
  function chooseTile(type){
    if(!type)return;
    shelf.open=false;
    begin(type,-1,recipe(type));
  }
  function queueTiles(){
    if(frame||!active||!shelf.open)return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      if(!active||!shelf.open)return;
      const start=performance.now();
      for(const [type,tile] of tiles){
        const o=recipe(type);
        if(tile.ready===o)continue;
        let geometry;
        try{
          geometry=G.models.bake(mapModel(o).parts);
          const mesh=new T.Mesh(geometry,G.models.objMat);
          drawModel(mesh,tile.image,.65,.38);
        }catch(err){console.warn('Preview unavailable',type,err);}
        finally{geometry?.dispose();}
        tile.ready=o;cache.set(o,tile.image);
        if(performance.now()-start>6){queueTiles();break;}
      }
    });
  }
  shelf.ontoggle=queueTiles;
  function highlight(){
    title.textContent=current?label(current):'Choose model';
    for(const [type,tile] of tiles)tile.button.setAttribute('aria-pressed',String(current===type));
    roll.title=working&&allowed.has(working.type)?'Change selected model · Seed '+working.seed:'Refresh gallery variations';
  }
  function filter(){
    const q=search.value.trim().toLowerCase();
    search.placeholder=categoryPicker.value==='entities'?'Find an animal…':'Find a prop…';
    tiles.clear();grid.replaceChildren();current='';
    for(const [category,keys] of Object.entries(catalog)){
      const matches=keys.split(' ').filter(k=>groupFor(k)===categoryPicker.value&&
        (category+' '+label(k)+' '+k).toLowerCase().includes(q));
      if(!matches.length)continue;
      grid.append(h('strong',{},category));
      for(const type of matches){
        const o=recipe(type);
        const image=cache.get(o)??h('canvas',{width:192,height:144,'aria-hidden':'true'});
        const button=h('button',{type:'button',title:label(type),onclick:()=>chooseTile(type)},image,h('span',{},label(type)));
        tiles.set(type,{image,button,ready:cache.get(o)?o:null});
        grid.append(button);
      }
    }
    total.textContent=String(tiles.size);
    if(!tiles.size)grid.append(h('strong',{},'No matches'));
    grid.scrollTop=0;highlight();queueTiles();
  }
  function revealType(type){
    if(!allowed.has(type))return;
    if(!tiles.has(type)){categoryPicker.value=groupFor(type);search.value='';filter();}
    current=type;
    const prior=recipe(type);
    if(working&&(working.seed!==prior.seed||working.wear!==prior.wear)){
      recipes.set(type,{...fresh(type),seed:working.seed,wear:working.wear});
      queueTiles();
    }
    highlight();
  }
  let terrain=[],changes={},worldPick=null,stroke=null,radius=12;
  const brushKinds=['pine','deadtree','fieldstone','boulder'];
  const surfaceKinds=['plains','grass','rock','snow','lake','restore'];
  const tools={paint:[['pine','Pine forest'],['deadtree','Dead trees'],['fieldstone','Field stones'],['boulder','Boulders']],
    surface:[['plains','Golden plains'],['grass','Grass'],['rock','Mountain rock'],['snow','Snow'],['lake','Lake'],['restore','Restore original ground']],
    shape:[['raise','Extrude · raise'],['lower','Carve · lower'],['restore','Restore original ground']]};
  const brushSelect=h('select',{'aria-label':'Brush type',onchange:updateBrush});
  const sizeText=h('span',{}),strengthText=h('span',{});
  const sizeControl=h('input',{type:'range',min:1,max:60,value:radius,'aria-label':'Brush radius',oninput:updateBrush});
  const strength=h('input',{type:'range',min:1,max:12,value:3,'aria-label':'Brush strength',oninput:updateBrush});
  const powerRow=h('label',{},strengthText,strength);
  const brushPanel=h('div',{class:'brush-panel',hidden:true},brushSelect,h('label',{},sizeText,sizeControl),powerRow,
    h('div',{class:'btns'},btn('Single',()=>{sizeControl.value=1;updateBrush()}),btn('Small',()=>{sizeControl.value=8;updateBrush()}),btn('Wide',()=>{sizeControl.value=30;updateBrush()})));
  const toolButtons=Object.entries({paint:'Scatter',surface:'Paint',shape:'Terrain'}).map(([key,text])=>btn(text,()=>{
    idle();shelf.open=false;mode=key;
    brushSelect.replaceChildren(...tools[key].map(([value,name])=>h('option',{value},name)));
    updateBrush();sync();
  }));
  const ring=new T.LineLoop(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(64*3),3)),
    new T.LineBasicMaterial({color:0xffe37b,depthTest:false,depthWrite:false}));
  ring.frustumCulled=false;ring.visible=false;ring.renderOrder=54;stage.add(ring);
  function updateBrush(){
    if(!tools[mode])return;
    const scatter=mode==='paint',lake=brushSelect.value==='lake';
    sizeControl.min=scatter?1:4;radius=Math.max(+sizeControl.min,+sizeControl.value);
    sizeText.textContent=scatter&&radius===1?'Single object':'Radius · '+radius+' m';
    strengthText.textContent=scatter?'Density · '+strength.value:lake?'Depth · '+strength.value+' m':'Strength · '+(+strength.value*.25)+' m';
    powerRow.hidden=!(scatter&&radius>1||lake||mode==='shape'&&brushSelect.value!=='restore');
    brushPanel.querySelector('button').hidden=!scatter;
    say((scatter?'Click or drag to scatter random variations.':lake?'Drag from a low point to fill a lake.':'Drag on the ground to paint.')+' Scroll to resize.');
  }
  function outline([x,z]){
    const a=ring.geometry.attributes.position;
    for(let i=0;i<64;i++){
      const u=x+radius*Math.cos(i*Math.PI/32),v=z+radius*Math.sin(i*Math.PI/32);
      a.setXYZ(i,u,Math.max(land.surfaceY(u,v),land.lakeY(u,v))+.18,v);
    }
    a.needsUpdate=true;ring.visible=true;
  }
  function brushDab(x,z){
    const type=brushSelect.value;
    if(mode==='paint'){
      const gap={pine:3.4,deadtree:3,fieldstone:1.25,boulder:3.2}[type];
      const n=radius===1?1:Math.min(100,Math.ceil(radius*radius*(+strength.value)/(.95*gap*gap*12)));
      for(let i=0;i<n&&items.length<2000;i++){
        const t=Math.random()*Math.PI*2,d=i===0?0:radius*Math.sqrt(Math.random());
        const px=round(x+Math.cos(t)*d),pz=round(z+Math.sin(t)*d);
        if(!inside(px,pz)||items.some(o=>o.type!=='fence'&&(o.x-px)**2+(o.z-pz)**2<gap*gap))continue;
        const o={...fresh(type),x:px,z:pz,yaw:round(Math.random()*360-180)};
        items.push(o);views.push(model(o));
      }
      count.textContent=items.length+' added';
      if(items.length>=2000)say('Map limit reached · 2,000 objects.');
    }else{
      if(terrain.length>=10000){say('Terrain limit reached. Undo a stroke to continue.');return;}
      const op=[type,round(x),round(z),radius,type==='lake'?+strength.value:+strength.value*.25,stroke.level];
      terrain.push(op);land.stamp(op);
    }
  }
  function paintTo(target){
    if(!target||!stroke)return;
    const [x,z]=target,step=Math.max(1,radius*.34),last=stroke.last;
    const dist=last?Math.hypot(x-last[0],z-last[1]):0;
    if(last&&dist<step)return;
    const n=last?Math.min(64,Math.floor(dist/step)):1;
    for(let i=1;i<=n;i++){
      const f=i/n;
      brushDab(last?last[0]+(x-last[0])*f:x,last?last[1]+(z-last[1])*f:z);
    }
    stroke.last=target;
    if(mode!=='paint'){
      land.flush();
      for(let i=0;i<items.length;i++)if(items[i].lock)pose(views[i],items[i]);
    }
  }
  function endStroke(){
    if(!stroke)return;
    const before=stroke.before;stroke=null;
    if(before!==snapshot()){
      remember(before);alignWorld();persist();
    }
  }
  const inside=(x,z)=>x>=BOUNDS.x0&&x<=BOUNDS.x1&&z>=BOUNDS.z0&&z<=BOUNDS.z1;
  const snapshot=()=>JSON.stringify({items,terrain,changes});
  const documentText=()=>encodeMap(items,terrain,changes);
  function restoreScene(next){
    items=next.items;terrain=next.terrain||[];changes=next.changes||{};
    land.replay(terrain);alignWorld();
  }
  function validateExtras(doc){
    const ops=doc.terrain??[],edits=doc.changes??{};
    if(!Array.isArray(ops)||ops.length>10000||ops.some(op=>{
      if(!Array.isArray(op)||op.length!==6)return true;
      const [tool,x,z,r,s,y]=op;
      return ![...surfaceKinds,'raise','lower'].includes(tool)||!op.slice(1).every(Number.isFinite)||
        !inside(x,z)||r<4||r>60||s<0||s>12||y< -110||y>810;
    }))throw Error('Invalid terrain brush data.');
    if(!edits||typeof edits!=='object'||Array.isArray(edits)||Object.keys(edits).length>20000||
      Object.entries(edits).some(([id,o])=>!/^([st])\d+:\w+$/.test(id)||!o||
        ![o.x,o.z,o.yaw].every(Number.isFinite)||!inside(o.x,o.z)||Math.abs(o.yaw)>360||typeof o.deleted!=='boolean'))
      throw Error('Invalid world edits.');
    return {items:readMap(JSON.stringify(doc),BOUNDS),terrain:ops,changes:edits};
  }
  // The base map is rebuilt deterministically. Keep transforms separate from additions.
  const originals=new Map(),byObject=new Map();
  function captureWorld(){
    originals.clear();byObject.clear();
    function register(obj,id,type,origin,structure){
      if(!allowed.has(type)||!inside(origin.x,origin.z)||structure&&obj.pieces.some(pc=>pc.state!==0))return;
      const x=origin.x,z=origin.z;
      const entry={obj,id,type,structure,x,z,base:origin.clone(),ground:land.surfaceY(x,z),active:false};
      originals.set(id,entry);byObject.set(obj,entry);
    }
    for(const g of things)if(g.userData.mapId)register(g,g.userData.mapId,g.userData.type,g.position,false);
    G.D.structures.forEach((s,i)=>register(s,'s'+i+':'+s.name,s.name,s.origin,true));
  }
  function savedPose(r){
    return changes[r.id]||{x:r.x,z:r.z,yaw:0,deleted:false};
  }
  function transformWorld(r,o=savedPose(r)){
    const g=r.obj,delta=land.surfaceY(o.x,o.z)-r.ground;
    if(!r.active&&!o.deleted&&o.x===r.x&&o.z===r.z&&!o.yaw&&Math.abs(delta)<.0001)return;
    const rot=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),o.yaw*Math.PI/180);
    const origin=new T.Vector3(o.x,r.base.y+delta,o.z);
    if(r.structure){
      if(!r.parts){
        r.parts=g.pieces.map(pc=>({p:pc.p.clone().sub(r.base),q:pc.q.clone(),n:pc.n?.clone()}));
        r.center=g.center.clone().sub(r.base);r.top=g.top;r.attached=g.attached;
      }
      g.origin.copy(origin);g.center.copy(r.center).applyQuaternion(rot).add(origin);g.top=r.top+delta;
      g.attached=o.deleted?0:r.attached;
      g.pieces.forEach((pc,i)=>{
        const part=r.parts[i];
        pc.p.copy(part.p).applyQuaternion(rot).add(origin);pc.q.multiplyQuaternions(rot,part.q);
        if(part.n)pc.n.copy(part.n).applyQuaternion(rot);
        G.D.editorPiece(pc,o.deleted);
      });
    }else{
      const u=g.userData;
      if(!r.active){
        r.q=g.quaternion.clone();r.visible=g.visible;r.y0=u.y0;
        if(u.stand){r.matrix=new T.Matrix4();u.stand.getMatrixAt(u.slot,r.matrix);}
      }
      g.position.copy(origin);g.quaternion.multiplyQuaternions(rot,r.q);
      g.visible=!o.deleted&&r.visible;u.y0=(r.y0??r.base.y)+delta;
      if(u.stand){
        const matrix=new T.Matrix4().makeTranslation(-r.x,-r.base.y,-r.z);
        matrix.multiply(r.matrix).premultiply(new T.Matrix4().makeRotationFromQuaternion(rot));
        matrix.premultiply(new T.Matrix4().makeTranslation(origin.x,origin.y,origin.z));
        if(o.deleted)matrix.makeScale(0,0,0);
        u.stand.setMatrixAt(u.slot,matrix);u.stand.instanceMatrix.needsUpdate=true;u.stand.boundingSphere=null;
      }
      g.updateMatrixWorld();
    }
    r.active=true;
  }
  function alignWorld(){
    for(const r of originals.values())transformWorld(r);
  }
  function finalizeWorld(){
    for(const r of originals.values())if(!r.structure&&changes[r.id]?.deleted){
      const i=things.indexOf(r.obj);
      if(i>=0){things.splice(i,1);scene.remove(r.obj);if(!r.obj.userData.standing)r.obj.geometry.dispose();}
    }
  }
  const worldBox=new T.Box3(),highlightWorld=new T.Box3Helper(worldBox,0xffdc66);
  highlightWorld.visible=false;highlightWorld.material.depthTest=false;highlightWorld.renderOrder=52;stage.add(highlightWorld);
  function showWorld(){
    const r=worldPick,g=r.obj;
    if(r.structure){
      worldBox.makeEmpty();
      const mat=new T.Matrix4(),bounds=new T.Box3(),zero=new T.Vector3(),one=new T.Vector3(1,1,1);
      for(const pc of g.pieces)worldBox.union(bounds.setFromCenterAndSize(zero,pc.dims).applyMatrix4(mat.compose(pc.p,pc.q,one)));
    }else if(g.userData.stand){
      const u=g.userData,m=new T.Matrix4();u.stand.getMatrixAt(u.slot,m);
      g.geometry.computeBoundingBox();worldBox.copy(g.geometry.boundingBox).applyMatrix4(m);
    }else worldBox.setFromObject(g);
    highlightWorld.visible=true;
    say(label(r.type)+' · Pick up to move. Scroll to rotate.');
  }
  function updateWorld(change){
    const r=worldPick;if(!r)return;
    const o={...savedPose(r),...change};
    if(mode==='carry'){carried=o;transformWorld(r,o);showWorld();return;}
    remember();changes[r.id]=o;transformWorld(r,o);
    if(o.deleted)idle();else showWorld();
    persist();
  }
  let carried=null;
  function rotateWorld(deg){
    const o=carried||savedPose(worldPick);
    updateWorld({yaw:(o.yaw+deg+540)%360-180});
  }
  function grabWorld(){
    mode='carry';carried={...savedPose(worldPick)};sync();
    say('Move over ground · Scroll to rotate · Click to drop · Esc to cancel.');
  }
  const originalActions=h('div',{class:'btns'},btn('Pick up',grabWorld),btn('↶ 15°',()=>rotateWorld(-15)),btn('↷ 15°',()=>rotateWorld(15)),btn('Delete',()=>updateWorld({deleted:true})));
  const select=btn('Select',()=>idle());
  const sample=btn('Pick world',()=>{idle();mode='sample';say('Click a world object to copy its type.');sync();});
  const fence=btn('Draw fence',()=>{idle();mode='fence';say('Click the first post, then each corner.');sync();});
  const finish=btn('Finish line',()=>finishFence(false)),loop=btn('Close loop',()=>finishFence(true));
  const back=btn('Back one post',()=>{path.pop();updateLine();sync();});
  const cancel=btn('Cancel',()=>idle());
  const repeat=h('input',{type:'checkbox'});
  const lock=h('input',{type:'checkbox',checked:true,onchange:()=>edit('lock',lock.checked)});
  const remove=btn('Delete',()=>{if(selected<0)return;remember();items.splice(selected,1);dispose(views.splice(selected,1)[0]);idle();persist();});
  const move=btn('Pick up',()=>begin(null,selected));
  const copy=btn('Duplicate',()=>begin(null,-1,working));
  const undoBtn=btn('Undo',()=>history(undo,redo)),redoBtn=btn('Redo',()=>history(redo,undo));
  const controls={},fields=h('div',{class:'map-fields'});
  for(const [key,name,min,max,step] of [['yaw','Rotation °',-180,180,1],['pitch','Pitch °',-180,180,1],
      ['roll','Roll °',-180,180,1],['y','Height m',-50,300,.1],['wear','Weathering',0,1,.05]]){
    const control=slider(name,{min,max,step,get:()=>working?.[key]??0,
      set:v=>edit(key,Math.max(min,Math.min(max,v))),reset:()=>edit(key,key==='wear' ? .3 : 0)});
    control.row.addEventListener('pointerdown',()=>{dragStart=snapshot();},true);
    control.row.addEventListener('change',()=>{dragStart=null;});
    controls[key]=control;fields.append(control.row);
  }
  const adjust=h('div',{class:'map-fields'},h('label',{class:'check'},lock,' Lock to ground'),fields,
    h('div',{class:'btns'},btn('↶ 15°',()=>turn(-15)),btn('↷ 15°',()=>turn(15))));
  const actions=h('div',{class:'btns'},move,copy,remove);
  const drawing=h('div',{class:'btns'},back,finish,loop);
  const file=h('input',{type:'file',accept:'.json,application/json',hidden:true});
  const restore=btn('Restore draft',()=>{try{load(localStorage.getItem(backup));}catch(e){say(e.message);}});
  const save=btn('Save map ↓',download,{class:'map-primary'});
  const panel=h('section',{class:'dev map-editor',hidden:true,'aria-label':'Map editor'},
    h('header',{},'MAP EDITOR',count,btn('Play',close,{title:'Apply additions and return to play'})),
    h('div',{class:'body'},h('div',{class:'sec'},
      h('div',{class:'btns'},select,sample,fence),
      h('div',{class:'btns'},...toolButtons),brushPanel,originalActions,actions,
      h('div',{class:'map-choice'},categoryPicker,roll),search,
      shelf,inspect,
      h('label',{class:'check'},repeat,' Keep placing copies'),
      info,coords,drawing,adjust,h('div',{class:'btns'},undoBtn,redoBtn,cancel),
      h('div',{class:'note'},'WASD fly · Q / E down / up · Shift fast · Right-drag look · Wheel rotate · Esc cancel'),
      h('div',{class:'note'},'Select an object to pick up, rotate or delete it. Pick world copies a model.'))),
    h('div',{class:'map-bottom'},save,btn('Load…',()=>file.click()),restore,file));
  const launch=btn('Open map editor',open,{class:'map-primary'});
  document.body.append(panel);
  for(const ev of ['pointerdown','wheel','contextmenu'])panel.addEventListener(ev,e=>e.stopPropagation());
  categoryPicker.onchange=()=>{
    categoryPicker.blur();idle();shelf.open=true;search.value='';filter();
    say(categoryPicker.value==='entities'?'Choose an animal to place.':'Choose a prop to place.');
  };
  search.oninput=()=>{if(working)idle();shelf.open=true;filter();};
  search.onkeydown=e=>{if(e.key==='Enter'){search.blur();chooseTile(tiles.keys().next().value);}};
  file.onchange=async()=>{
    try{
      const f=file.files[0];if(!f)return;
      if(f.size>4000000)throw Error('Map exceeds 2 MB.');
      const text=await f.text();if(active)load(text);
    }catch(e){say(e.message);}finally{file.value='';}
  };
  filter();

  function dispose(m){if(m){stage.remove(m);m.geometry.dispose();}}
  function model(o,isGhost=false){
    const mesh=new T.Mesh(G.models.bake(mapModel(o).parts),isGhost?ghostMat:G.models.objMat);
    mesh.castShadow=mesh.receiveShadow=!isGhost;
    stage.add(mesh);
    pose(mesh,o);
    return mesh;
  }
  function pose(m,o){
    if(o.type==='fence')return;
    const rad=Math.PI/180;
    m.rotation.set(o.pitch*rad,o.yaw*rad,o.roll*rad,'YXZ');
    if(o.lock){
      // Rooted models have buried foundations. Loose objects rest on the lowest rotated vertex.
      let offset=0;
      if(!rooted.has(o.type)){
        const key=[o.pitch,o.roll].join('/');
        if(m.userData.tilt!==key){
          const a=m.geometry.attributes.position,v=new T.Vector3();
          let bottom=Infinity;
          for(let i=0;i<a.count;i++)bottom=Math.min(bottom,v.fromBufferAttribute(a,i).applyQuaternion(m.quaternion).y);
          m.userData.tilt=key;m.userData.lift=-bottom;
        }
        offset=m.userData.lift;
      }
      o.y=round(land.surfaceY(o.x,o.z)+offset);
    }
    m.position.set(o.x,o.y,o.z);
    m.updateMatrixWorld();
  }
  const rooted=new Set((catalog.Buildings+' pine deadtree boulder fieldstone berrybush speedlimit route90').split(' '));
  function sync(){
    count.textContent=items.length+' added';
    brushPanel.hidden=!tools[mode];
    originalActions.hidden=!worldPick||mode==='carry';
    toolButtons.forEach((button,i)=>button.classList.toggle('on',mode===Object.keys(tools)[i]));
    const drawingNow=mode==='fence', chosen=selected>=0, prop=working && working.type!=='fence';
    for(const [button,key] of [[select,'select'],[sample,'sample'],[fence,'fence']])button.classList.toggle('on',mode===key);
    actions.hidden=!chosen||mode==='move';move.disabled=copy.disabled=!prop;
    adjust.hidden=!prop;drawing.hidden=!drawingNow;back.disabled=!path.length;finish.disabled=path.length<2;loop.disabled=path.length<3;
    undoBtn.disabled=!undo.length;redoBtn.disabled=!redo.length;
    cancel.hidden=mode==='select'&&!chosen;
    if(prop){
      lock.checked=working.lock;
      controls.y.row.querySelectorAll('input').forEach(e=>e.disabled=working.lock);
      controls.wear.row.hidden=!catalog.Buildings.split(' ').includes(working.type);
      for(const c of Object.values(controls))c.refresh();
    }
    box.visible=chosen && mode==='select';
    if(box.visible)box.setFromObject(views[selected]);
    if(!working)coords.textContent='';
    else if(prop)positionText(working);
  }
  function positionText(p){
    coords.textContent='X '+p.x.toFixed(1)+'   Y '+p.y.toFixed(1)+'   Z '+p.z.toFixed(1);
  }
  function remember(previousState=snapshot()){
    if(undo.at(-1)!==previousState)undo.push(previousState);
    if(undo.length>60)undo.shift();
    redo.length=0;
  }
  function persist(){
    try{localStorage.setItem(backup,documentText());}catch{}
    sync();
  }
  function rebuild(next){
    idle();
    for(const m of views)dispose(m);
    restoreScene(next);views=items.map(o=>model(o));persist();
  }
  function history(from,to){
    if(!from.length)return;
    to.push(snapshot());rebuild(JSON.parse(from.pop()));
  }
  function load(text){
    if(!text)throw Error('No local draft yet.');
    const next=validateExtras(JSON.parse(text));
    remember();rebuild(next);say('Loaded '+items.length+' additions. Undo restores the previous layout.');
  }
  function download(){
    if(mode==='fence' && path.length>=2)finishFence(false);
    if(mode==='carry'||mode==='move'||(mode==='place'&&!repeat.checked)||path.length){say('Place or cancel the preview before saving.');return;}
    const url=URL.createObjectURL(new Blob([documentText()],{type:'application/json'}));
    const a=h('a',{href:url,download:'Tornado-map-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json'});
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
    say('Download requested for '+items.length+' additions. Keep the JSON file to share or load later.');
  }
  function idle(){
    endStroke();ring.visible=false;highlightWorld.visible=false;
    if(carried&&worldPick)transformWorld(worldPick);
    carried=null;worldPick=null;
    current='';highlight();showThumb(null);
    dispose(ghost);ghost=null;
    if(selected>=0 && views[selected])views[selected].visible=true;
    working=null;selected=-1;mode='select';path=[];dragStart=null;
    line.visible=marker.visible=false;
    say('Click a model to place it, or select an addition to edit it.');sync();
  }
  function choose(i){
    idle();selected=i;working=items[i];shelf.open=false;revealType(working.type);showThumb(views[i],working);
    say(label(working.type)+' · #'+(i+1));sync();
  }
  function begin(type,i=-1,source=null){
    idle();selected=i;
    working=i>=0?{...items[i]}:source?{...source}:fresh(type);
    shelf.open=false;revealType(working.type);
    mode=i>=0?'move':'place';
    if(i>=0)views[i].visible=false;
    ghost=model(working,true);ghost.visible=false;showThumb(ghost,working);
    cursor=[innerWidth*.38,innerHeight*.54];
    say(label(working.type)+' · Click the ground to '+mode+'.');sync();
  }
  function edit(key,value){
    if(!working||working[key]===value)return;
    if(!ghost)remember(dragStart??snapshot());
    working[key]=value;
    const rebuild=key==='wear'||key==='seed';
    if(ghost){
      if(rebuild){dispose(ghost);ghost=model(working,true);}
      else pose(ghost,working);
      sync();
    }else{
      if(rebuild){dispose(views[selected]);views[selected]=model(working);}
      else pose(views[selected],working);
      persist();
    }
    if(rebuild){revealType(working.type);showThumb(ghost||views[selected],working);}
    else if(subject){subject.rotation.copy((ghost||views[selected]).rotation);paintThumb();}
  }
  function turn(amount){
    if(working && working.type!=='fence')edit('yaw',(working.yaw+amount+540)%360-180);
  }
  function add(o){
    try{readMap(encodeMap([...items,o]),BOUNDS);}catch(e){say(e.message);return false;}
    remember();items.push(o);views.push(model(o));choose(items.length-1);persist();return true;
  }
  function finishFence(closed){
    const points=path.slice();
    if(closed)points.push(points[0]);
    add({type:'fence',seed:seed(),points});
  }
  function updateLine(end){
    if(!end)previousLine='';
    const pts=end?[...path,end]:path;
    line.visible=pts.length>1;
    if(!line.visible)return;
    const v=[];
    for(let i=1;i<pts.length;i++){
      const [x,z]=pts[i-1],dx=pts[i][0]-x,dz=pts[i][1]-z;
      const n=Math.max(1,Math.round(Math.hypot(dx,dz)/3.2));
      for(let j=0;j<=n;j++){
        const px=x+dx*j/n,pz=z+dz*j/n;
        v.push(new T.Vector3(px,land.surfaceY(px,pz)+1,pz));
      }
    }
    line.geometry.dispose();line.geometry=new T.BufferGeometry().setFromPoints(v);
  }
  function aim(x,y){
    camera.updateMatrixWorld();
    ray.setFromCamera(pointer.set(2*x/innerWidth-1,1-2*y/innerHeight),camera);
    const p=new T.Vector3();
    const height=d=>{ray.ray.at(d,p);return p.y-Math.max(land.surfaceY(p.x,p.z),land.lakeY(p.x,p.z));};
    // Find the first visible hillside, then resolve the intersection to millimetres.
    let a=0;
    for(let b=1;b<=1250;b+=1){
      if(height(b)>0){a=b;continue;}
      for(let i=0;i<12;i++){const mid=(a+b)/2;if(height(mid)>0)a=mid;else b=mid;}
      ray.ray.at(b,p);
      if(p.x<BOUNDS.x0||p.x>BOUNDS.x1||p.z<BOUNDS.z0||p.z>BOUNDS.z1)return null;
      return [round(p.x),round(p.z)];
    }
    return null;
  }
  let previousLine='';
  function preview(){
    if(!cursor)return;
    if(tools[mode]||mode==='carry'){
      const target=aim(...cursor);
      ring.visible=false;
      if(!target)return;
      if(mode==='carry'){
        if(target[0]!==carried.x||target[1]!==carried.z){
          carried.x=target[0];carried.z=target[1];transformWorld(worldPick,carried);showWorld();
          say('Click to drop · Scroll to rotate · Esc to cancel.');
        }
      }else{
        outline(target);
        if(stroke&&stroke.moved){stroke.moved=false;paintTo(target);}
      }
      return;
    }
    if(!ghost&&mode!=='fence')return;
    const target=aim(...cursor);
    marker.visible=!!target;
    if(ghost)ghost.visible=!!target;
    if(!target)return;
    const [x,z]=target;
    marker.position.set(x,land.surfaceY(x,z)+.04,z);
    if(ghost){
      Object.assign(working,{x,z});pose(ghost,working);positionText(working);
      if(working.lock)controls.y.refresh();
    }else{
      const key=path.length+'/'+x+'/'+z;
      if(previousLine!==key){previousLine=key;updateLine(target);}
    }
  }
  function pickWorld(){
    let best=Infinity,type=null,picked=null;
    // Instanced trees and destructible pieces have separate render and gameplay objects.
    const meshes=things.filter(g=>g.visible && !g.userData.standing && allowed.has(g.userData.type) && (mode==='sample'||byObject.has(g)));
    const hit=ray.intersectObjects([...meshes,...stands,...(mode==='sample'?G.map.birdMeshes||[]:[])],true)[0];
    if(hit){
      let root=hit.object;
      while(root.parent && root.parent!==scene)root=root.parent;
      type=G.map.birdMeshes?.includes(root)?'crow':root.userData.type||things.find(o=>o.userData.stand===root && o.userData.slot===hit.instanceId)?.userData.type;
      picked=byObject.get(root)||byObject.get(things.find(o=>o.userData.stand===root&&o.userData.slot===hit.instanceId));
      best=hit.distance;
    }
    const inv=new T.Matrix4(), local=new T.Ray(), bounds=new T.Box3(), pos=new T.Vector3(),sphere=new T.Sphere();
    for(const s of G.D.structures){
      if(mode==='select'&&!byObject.has(s))continue;
      if(!allowed.has(s.name) && s.name!=='fence')continue;
      sphere.center.copy(s.center);sphere.radius=s.radius+s.top;
      if(!ray.ray.intersectsSphere(sphere))continue;
      for(const pc of s.pieces){
        if(pc.state)continue;
        inv.makeRotationFromQuaternion(pc.q).setPosition(pc.p).invert();
        local.copy(ray.ray).applyMatrix4(inv);
        bounds.min.copy(pc.he).negate();bounds.max.copy(pc.he);
        if(local.intersectBox(bounds,pos)){
          const d=pos.distanceTo(local.origin);
          if(d<best){best=d;type=s.name;picked=byObject.get(s);}
        }
      }
    }
    if(mode==='select'){
      idle();
      if(picked&&!changes[picked.id]?.deleted){
        worldPick=picked;shelf.open=false;showWorld();sync();
      }
      return;
    }
    if(type==='fence')fence.click();
    else if(allowed.has(type))begin(type);
    else say('No supported object here. Click a building, animal or prop.');
  }
  addEventListener('pointermove',e=>{
    if(active && e.target===canvas && !(e.buttons&2)){
      cursor=[e.clientX,e.clientY];if(stroke)stroke.moved=true;
    }
  });
  addEventListener('pointerup',e=>{
    if(!stroke||e.pointerId!==stroke.id)return;
    if(stroke.moved)paintTo(aim(e.clientX,e.clientY));
    endStroke();
  },true);
  addEventListener('pointercancel',endStroke,true);
  addEventListener('blur',endStroke);
  addEventListener('pointerdown',e=>{
    if(!active||e.target!==canvas||e.button!==0||stroke)return;
    e.stopImmediatePropagation();e.preventDefault();
    document.activeElement?.blur();
    cursor=[e.clientX,e.clientY];
    const target=aim(...cursor);
    if(tools[mode]&&target){
      canvas.setPointerCapture(e.pointerId);
      stroke={before:snapshot(),id:e.pointerId,level:round(Math.max(land.lakeY(...target),land.surfaceY(...target)-.045))};
      paintTo(target);return;
    }
    if(mode==='carry'&&target){
      const r=worldPick;remember();
      changes[r.id]={...carried,x:target[0],z:target[1]};carried=null;mode='select';
      transformWorld(r);showWorld();persist();return;
    }
    if(mode==='select'||mode==='sample'){
      const hit=ray.intersectObjects(views,false)[0];
      if(hit){
        const i=views.indexOf(hit.object);
        if(mode==='sample'&&items[i].type!=='fence')begin(null,-1,items[i]);
        else choose(i);
      }else pickWorld();
      return;
    }
    if(!target){say('Point at terrain inside the map.');return;}
    if(mode==='fence'){
      const near=p=>Math.hypot(target[0]-p[0],target[1]-p[1])<1;
      if(path.length>=3 && near(path[0]))return finishFence(true);
      if(path.length && near(path.at(-1)))return;
      if(path.length>=255){say('Finish this fence before drawing another.');return;}
      path.push(target);sync();updateLine();
      say(path.length+' corners · Click more points, finish, or return to the first post.');return;
    }
    preview();
    const o={...working};
    if(mode==='move'){
      remember();items[selected]=o;dispose(views[selected]);views[selected]=model(o);
      choose(selected);persist();
    }else if(add(o) && repeat.checked)begin(null,-1,{...o,seed:seed()});
  },true);
  addEventListener('wheel',e=>{
    if(!active||e.target!==canvas)return;
    e.preventDefault();e.stopImmediatePropagation();
    if(tools[mode]){
      sizeControl.value=radius-Math.sign(e.deltaY)*(e.shiftKey?5:1);updateBrush();cursor=[e.clientX,e.clientY];
    }else if(worldPick)rotateWorld(Math.sign(e.deltaY)*(e.shiftKey?1:15));
    else turn(Math.sign(e.deltaY)*(e.shiftKey?1:15));
  },{capture:true,passive:false});
  addEventListener('keydown',e=>{
    if(!active || stroke || e.target.closest?.('input[type=search],input[type=text],select'))return;
    if(['Digit1','Digit2','Digit3','KeyR','KeyC','KeyK','KeyI','KeyM','KeyO'].includes(e.code) && !e.ctrlKey && !e.metaKey){
      e.stopImmediatePropagation();return;
    }
    if((e.ctrlKey||e.metaKey)&&e.code==='KeyZ')(e.shiftKey?redoBtn:undoBtn).click();
    else if(e.code==='Delete'&&worldPick&&mode==='select')updateWorld({deleted:true});
    else if(e.code==='Delete' && selected>=0 && mode==='select')remove.click();
    else if(e.code==='Enter' && mode==='fence' && path.length>1)finish.click();
    else if(e.code==='Escape' && (mode!=='select'||selected>=0||worldPick))idle();
    else return;
    e.preventDefault();e.stopImmediatePropagation();
  },true);
  function open(){
    if(active)return;
    G.map.start();G.map.disarm();
    previous={paused:TUNE.paused,free:TUNE.freeCam};
    setPaused(true);freeCam.set(true);G.keys.clear();
    active=true;
    if(applied){applied=false;G.resetEnvironment();}
    captureWorld();land.replay(terrain);alignWorld();
    scene.add(stage);
    document.body.classList.add('editing-map');
    panel.hidden=false;hooks.mapFrame=preview;shelf.open=true;queueTiles();
    views=items.map(o=>model(o));idle();
    try{restore.disabled=!localStorage.getItem(backup);}catch{restore.disabled=true;}
  }
  function leave(){
    if(!active)return;
    if(path.length>=2)finishFence(false);
    idle();
    panel.hidden=true;active=false;hooks.mapFrame=null;
    document.body.classList.remove('editing-map');
    scene.remove(stage);
    for(const m of views)dispose(m);
    views=[];
    G.keys.clear();setPaused(previous.paused);freeCam.set(previous.free);
    applied=items.length>0||terrain.length>0||Object.keys(changes).length>0;
    finalizeWorld();
    launch.textContent=applied?'Re-edit map (resets environment)':'Open map editor';
    if(applied)playMap(items);
  }
  hooks.beforeMapReset=()=>land.replay([]);
  hooks.reloadMap=()=>{
    if(applied){captureWorld();land.replay(terrain);alignWorld();finalizeWorld();playMap(items);}
  };
  return {launch,leave,get active(){return active;}};
}
