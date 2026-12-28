import { SCULPT, shape, erode } from './sculpt.js';
import { FURROW, rowLines, snapFurrow, cutStrip } from './furrows.js';
// Map documents describe additions to the generated plains in world metres and degrees.
export const catalog={
  Buildings:'barn farmhouse farmhouse2 farmhouse3 farmhouse4 farmhouse5 mobilehome cabin lookout outhouse shack mine dock watertower silo gasstore gascanopy gassign motel motelsign diner lodge bikerbar',
  Animals:'cow coyote bear sasquatch crow frog turtle',
  People:'roughneck hayseed trailertrash bumpkin miner drifter ranger biker biker2 biker3 stormchaser',
  Farm:'scarecrow windmill stocktank tractor hay trough crate wheel',
  Nature:'lilypad cattail pine deadtree berrybush fieldstone boulder mountainrock tumbleweed driftwood skull deerskull ribs bone',
  Vehicles:'pickup truck semi sedan junkcar chopper chopper2 chopper3 rowboat lobsterboat trawler orecart',
  Equipment:'derrick pumpjack compressor cablereel timberpile drumpallet worklight toolbench tnt plunger gaspump icebox buoy lobstertrap speedlimit route90 scrap debris engine cinderblock tire vending dumpster flagpole lawnchair picnictable bench parkstone'
};
const allowed=new Set(Object.values(catalog).join(' ').split(' '));
import { GATE as SLIDE } from './chainfence.js';
const GATE=[2,4.7];   // how wide a gate can be (m): one span, whatever the fence
const gateMost=look=>look==='slide'?SLIDE.widest:GATE[1];   // (a retractable gate can take the place of several spans)
const fenceStyle=o=>({...(o.rails===true&&{rails:true}),...(['wood','gate','chainlink','barbedwire','slide'].includes(o.look)&&{look:o.look})});
const format='tornado-map',version=1,backup='tornado.map.draft.v1';
const round=v=>Math.round(v*1000)/1000;
// How many terrain strokes a map can hold. The draft is kept twice in the browser's storage (about 5 million characters
// in all), which this many only fit into packed (packDraft); a saved file has a short line for each.
const MAX_TERRAIN=60000;
// The draft: a map whose strokes are one string, each stroke giving only what differs from the stroke before it.
// "!" starts one written out in full (the first, and any with a different number of values).
export function packDraft(items,terrain,changes,spawn){
  let last=[];
  const strokes=terrain.map(op=>{
    const same=op.length===last.length,was=last;last=op;
    return same?op.map((v,i)=>v===was[i]?'':v).join(',').replace(/,+$/,''):'!'+op.join(',');
  }).join(';');
  return JSON.stringify({format,version,base:'plains-v8',units:'metres, degrees',items,strokes,changes,spawn});
}
// A draft as a map again. Drafts from before they were packed, and saved files, come back as they are.
export function unpackDraft(text){
  const doc=JSON.parse(text);
  if(typeof doc.strokes!=='string')return text;
  const {strokes,...map}=doc;let last=[];
  map.terrain=!strokes?[]:strokes.split(';').map(s=>{
    const full=s[0]==='!',v=(full?s.slice(1):s).split(',');
    return last=(full?v:last).map((w,i)=>!full&&!v[i]?w:i?+v[i]:v[i]);
  });
  return JSON.stringify(map);
}
export function encodeMap(items,terrain=[],changes={},spawn=null){
  const text=JSON.stringify({format,version,base:'plains-v8',units:'metres, degrees',items,terrain:[],changes,spawn},null,2);
  return terrain.length?text.replace('\n  "terrain": []',()=>'\n  "terrain": [\n'+terrain.map(op=>JSON.stringify(op)).join(',\n')+'\n  ]'):text;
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
    const {type,seed}=o;if(o.uid!==undefined&&(typeof o.uid!=='string'||!/^[a-z0-9-]{1,60}$/i.test(o.uid)))throw Error('Invalid object ID');
    if(!Number.isInteger(seed)||seed<1||seed>99999)throw Error('Invalid model seed.');
    if(type==='fence'||type==='road'||type==='furrow'){
      if(!Array.isArray(o.points)||o.points.length<2||o.points.length>256)throw Error('Invalid road or fence path.');
      const points=o.points.map(point),before=length;
      for(let i=1;i<points.length;i++){
        const d=Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]);
        if(d<1 || (length+=d)>8000)throw Error('Road and fence points must be at least 1 m apart. Total limit 8 km.');
      }
      if(type==='fence'&&['gate','slide'].includes(o.look)&&(points.length!==2||length-before>gateMost(o.look)+.01))throw Error('Invalid gate.');
      if(type==='furrow'&&(!Number.isInteger(o.rows)||o.rows<1||o.rows>FURROW.most))throw Error('Invalid furrow settings.');
      return {type,seed,points,...(type==='furrow'&&{rows:o.rows}),...(type==='fence'&&fenceStyle(o)),uid:o.uid};
    }
    if(!allowed.has(type)||typeof o.lock!=='boolean')throw Error('Unknown prop or ground setting.');
    const [x,z]=point([o.x,o.z]);
    return {type,seed,uid:o.uid,x,z,y:check(o.y,-500,1000),yaw:check(o.yaw,-180,180),pitch:check(o.pitch,-180,180),
      roll:check(o.roll,-180,180),lock:o.lock,wear:check(o.wear,0,1)};
  });
}

export function createEditor(G,{h,btn,slider,freeCam,setPaused,close}){
  const {THREE:T,camera,hooks,renderer,TUNE}=G;
  const {scene,land,things,stands,mapModel,playMap}=G.map;
  // Include the fine mountain mesh beyond the playable boundary.
  const BOUNDS={...G.map.BOUNDS,x0:G.map.BOUNDS.x0-650,z0:G.map.BOUNDS.z0-650,z1:G.map.BOUNDS.z1+60};   // well into the mountains, past where the storm can go, and out over the water round the dock
  const canvas=renderer.domElement;
  const labels={...G.SPAWNABLE,cow:'Longhorn',crow:'Crow',coyote:'Coyote',mine:'Mine entrance',dock:'Dock',gasstore:'Gas station',
    gascanopy:'Pump canopy',gassign:'Gas sign',skull:'Cow skull',ribs:'Ribs',bone:'Bone',frog:'Frog',turtle:'Turtle',
    stocktank:'Round stock tank',furrow:'Furrowed field',lilypad:'Lily pad',cattail:'Cattails',engine:'Engine',cinderblock:'Cinder block',tire:'Tire'};
  const label=k=>k==='mountainrock'?'Giant outcrop':labels[k]||k.replace('farmhouse','Farmhouse ');
  const stage=new T.Group(),pointer=new T.Vector2(),ray=new T.Raycaster();
  const ghostMat=G.models.objMat.clone();
  Object.assign(ghostMat,{transparent:true,opacity:.69,depthWrite:false});
  const box=new T.BoxHelper(undefined,0xffdb62);
  box.material.depthTest=false;box.renderOrder=50;box.visible=false;
  stage.add(box);
  const startPin=new T.Group(),pinMat=new T.MeshBasicMaterial({color:0x78ffe0,depthTest:false,depthWrite:false});
  const halo=new T.Mesh(new T.RingGeometry(1.3,1.65,32),pinMat);halo.rotation.x=-Math.PI/2;
  const tip=new T.Mesh(new T.ConeGeometry(.76,2.2,5),pinMat);tip.rotation.z=Math.PI;tip.position.y=1.7;
  tip.renderOrder=halo.renderOrder=58;startPin.add(halo,tip);stage.add(startPin);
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
  const search=h('input',{type:'search',placeholder:'Find a prop or animal…','aria-label':'Search models'});
  // Share the placement mesh's geometry. Only the camera moves during inspection.
  const thumb=h('canvas',{'aria-label':'Model preview. Drag to rotate.'});
  const caption=h('strong',{});
  function cycleVariation(dir){
    if(worldPick&&!working){swapWorld(dir);return;}
    if(!working||working.points)return;
    const yaw=az,pitch=el;
    edit('seed',1+(working.seed-1+dir+99999)%99999);
    az=yaw;el=pitch;paintThumb();
  }
  const variation=(dir,title)=>btn(dir<0?'‹':'›',()=>cycleVariation(dir),{class:'variation',title,'aria-label':title});
  const inspect=h('details',{class:'map-inspect',open:true,hidden:true},
    h('summary',{},caption,h('small',{},'Drag to rotate')),h('div',{class:'variation-row'},variation(-1,'Previous variation'),thumb,variation(1,'Next variation')));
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
  let shownWorld=null;   // the built-in object's own model, made for the preview
  function showThumb(mesh,item){
    if(subject)studio.remove(subject);
    shownWorld?.dispose();shownWorld=null;
    drag=null;subject=null;inspect.hidden=!mesh||!!item.points;
    if(inspect.hidden)return;
    caption.textContent=label(item.type);
    const body=inspect.closest?.('.body');if(body)body.scrollTop=0;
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

  const alias={mobilehome:'trailer caravan',semi:'lorry trailer',cow:'longhorn cattle',mountainrock:'cliff rock crag',wheel:'wagon',sedan:'car',chopper:'motorcycle motorbike bike',chopper2:'motorcycle motorbike bike',chopper3:'motorcycle motorbike bike',junkcar:'wreck',skull:'longhorn',privy:'toilet',outhouse:'toilet',stocktank:'pond',driftwood:'log',lobsterboat:'ship fishing',trawler:'ship fishing boat',lobstertrap:'pot cage'};   // other words people search for
  // One offscreen renderer feeds all the tiles. Cache only the pixels and
  // recipe so browsing the catalog doesn't keep a second world in memory.
  const cache=new WeakMap(),recipes=new Map(), tiles=new Map();
  const grid=h('div',{class:'map-grid'});
  const title=h('span',{}),total=h('small',{});
  const shelf=h('details',{class:'map-shelf prop-shelf',open:true},
    h('summary',{},title,total),grid);
  const animals=h('div',{class:'map-grid'}),animalCount=h('small',{});
  const entities=h('details',{class:'map-shelf'},h('summary',{},'Animals',animalCount),animals);
  const roll=h('input',{type:'checkbox',checked:true});
  let current='',frame=0;
  const recipe=type=>{
    if(!recipes.has(type))recipes.set(type,fresh(type));
    return recipes.get(type);
  };
  function chooseTile(type){
    if(!type)return;
    
    begin(type,-1,recipe(type));
  }
  function queueTiles(){
    if(frame||!active||(!shelf.open&&!entities.open))return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      if(!active||(!shelf.open&&!entities.open))return;
      const start=performance.now();
      for(const [type,tile] of tiles){
        const o=recipe(type);
        if(tile.ready===o)continue;
        let geometry;
        try{
          const source=mapModel(o);geometry=source.geometry||G.models.bake(source.show||source.parts);
          const mesh=new T.Mesh(geometry,G.models.objMat);
          drawModel(mesh,tile.image,.65,.38);
        }catch(err){console.warn('Preview unavailable',type,err);}
        finally{geometry?.dispose();}
        tile.ready=o;cache.set(o,tile.image);
        if(performance.now()-start>6){queueTiles();break;}
      }
    });
  }
  entities.ontoggle=shelf.ontoggle=queueTiles;
  function highlight(){
    title.textContent='Props';
    for(const [type,tile] of tiles)tile.button.setAttribute('aria-pressed',String(current===type));
  }
  function filter(){
    const q=search.value.trim().toLowerCase();
    tiles.clear();grid.replaceChildren();animals.replaceChildren();current='';
    let animalN=0;
    for(const [category,keys] of Object.entries(catalog)){
      const matches=keys.split(' ').filter(k=>
        (category+' '+label(k)+' '+k+' '+(alias[k]||'')).toLowerCase().includes(q));
      if(!matches.length)continue;
      const target=category==='Animals'?animals:grid;if(target===animals)animalN+=matches.length;else target.append(h('strong',{},category));
      for(const type of matches){
        const o=recipe(type);
        const image=cache.get(o)??h('canvas',{width:192,height:144,'aria-hidden':'true'});
        const button=h('button',{type:'button',title:label(type),onclick:()=>chooseTile(type)},image,h('span',{},label(type)));
        tiles.set(type,{image,button,ready:cache.get(o)?o:null});
        target.append(button);
      }
    }
    total.textContent=String(tiles.size-animalN);animalCount.textContent=String(animalN);
    if(!tiles.size)grid.append(h('strong',{},'No matches'));
    shelf.scrollTop=0;highlight();queueTiles();
  }
  function revealType(type){
    if(!allowed.has(type))return;
    if(!tiles.has(type)){search.value='';filter();}
    current=type;
    const prior=recipe(type);
    if(working&&(working.seed!==prior.seed||working.wear!==prior.wear)){
      recipes.set(type,{...fresh(type),seed:working.seed,wear:working.wear});
      queueTiles();
    }
    highlight();
  }
  let terrain=[],changes={},worldPick=null,grip=[0,0],stroke=null,radius=12;
  const fences=['fence','railfence','woodfence','woodgate','chainlink','barbedwire','slidegate'], isGate=type=>type==='woodgate'||type==='slidegate';
  const fenceName={fence:'Wire fence',railfence:'Rail fence',woodfence:'Old wood fence',woodgate:'Old wood gate',chainlink:'Chainlink Fence',barbedwire:'Barbed Wire Fence',slidegate:'Retractable Gate'};
  const fenceLook={railfence:{rails:true},woodfence:{look:'wood'},woodgate:{look:'gate'},chainlink:{look:'chainlink'},barbedwire:{look:'barbedwire'},slidegate:{look:'slide'}};
  const brushKinds=['pine','deadtree','fieldstone','boulder','mountainrock'];
  const surfaceKinds=['plains','grass','tufts','tallgrass','mow','hills','rock','snow','lake','stream','dirt','restore'];
  const tools={paint:[['pine','Pine forest'],['deadtree','Dead trees'],['fieldstone','Field stones'],['boulder','Boulders'],['mountainrock','Giant outcrops']],
    surface:[['plains','Golden plains'],['grass','Grass'],['tufts','Grass tufts'],['tallgrass','Tall grass'],['mow','Clear grass'],['hills','Hills'],['rock','Mountain rock'],['snow','Snow'],['lake','Lake'],['stream','Stream · drag downstream'],['dirt','Dirt track'],['restore','Restore original ground']],
    erase:[['erase','Objects, grass, rocks, fences and water']],shape:[['raise','Raise','Drag to push the ground up. Hold Shift to lower it.'],['lower','Lower','Drag to dig down. Hold Shift to raise it.'],
      ['smooth','Smooth','Drag to even out bumps and soften edges.'],['flatten','Flatten','Drag to level the ground at the height where you start, or at a height you set.'],
      ['ramp','Ramp','Drag from the bottom to the top and let go: one even slope joins the two.'],['hill','Hill','Click to add a rounded hill. Hold Shift for a crater.'],
      ['plateau','Plateau','Drag to raise a flat top with steep sides.'],['ridge','Ridge','Drag along a line to raise a crest. Hold Shift for a valley.'],
      ['valley','Valley','Drag along a line to cut a valley. Hold Shift for a ridge.'],['crater','Crater','Click to dig a bowl with a raised lip. Hold Shift for a hill.'],
      ['terrace','Terraces','Drag over a slope to cut it into steps.'],['roughen','Roughen','Drag to add natural bumps and dips.'],
      ['erode','Erode','Drag over slopes to wear them down and cut gullies.'],['restore','Restore','Drag to bring back the original ground.']]};
  const opposite={raise:'lower',lower:'raise',hill:'crater',crater:'hill',ridge:'valley',valley:'ridge'};
  const tall=['hill','plateau','crater','ridge','valley'],single1=['hill','crater'];   // set by height; placed one at a time
  const paintList=[...tools.surface,...tools.paint,...fences.map(k=>[k,fenceName[k]]),['road','Paved road'],['furrow','Furrowed field · straight rows']];
  const color=h('input',{type:'color',value:'#425951'});
  const recent=h('div',{class:'recent-water'});
  const waterKey='tornado.water.colors',defaultWater='#425951';
  let colors=[];
  try{colors=JSON.parse(localStorage.getItem(waterKey)||'[]').filter(v=>/^#[a-f0-9]{6}$/i.test(v)).slice(0,8)}catch{}
  function refreshColors(){
    recent.replaceChildren(...colors.map(value=>btn('',()=>{color.value=value;textureTiles()},{title:value,'aria-label':'Use '+value,style:'background:'+value})));
    recent.hidden=!colors.length;
  }
  function rememberColor(){
    colors=[color.value,...colors.filter(c=>c!==color.value)].slice(0,8);refreshColors();
    try{localStorage.setItem(waterKey,JSON.stringify(colors))}catch{}
  }
  refreshColors();color.onchange=rememberColor;
  const waterRow=h('div',{class:'water-choice'},h('label',{},'Water colour',color),recent,
    btn('Reset colour',()=>{rememberColor();color.value=defaultWater;textureTiles()}));
  const feather=h('input',{type:'range',min:0,max:100,value:40});
  const edgeRow=h('label',{},'Hard edge ↔ Feather',feather);
  const brushSelect=h('select',{'aria-label':'Brush type',onchange:()=>{brushSelect.blur();clearPath();ring.visible=false;updateBrush();sync()}});
  const sizeText=h('span',{}),strengthText=h('span',{});
  const sizeControl=h('input',{type:'range',min:1,max:60,value:radius,'aria-label':'Brush radius',oninput:updateBrush});
  const strength=h('input',{type:'range',min:1,max:12,value:3,'aria-label':'Brush strength',oninput:updateBrush});
  const powerRow=h('label',{},strengthText,strength);
  const swatches=h('div',{class:'paint-swatches'});
  // Always open. The ground under the brush is read out where the tool's name would only repeat the lit tile.
  const readouts=[];
  const brushShelf=(title,...body)=>{const out=h('small',{});readouts.push(out);return h('div',{class:'map-shelf'},h('div',{class:'shelf-head'},h('span',{},title),out),...body);};
  function readGround(x,z){
    const gx=land.surfaceY(x+2,z)-land.surfaceY(x-2,z),gz=land.surfaceY(x,z+2)-land.surfaceY(x,z-2);
    for(const out of readouts)out.textContent='Height '+land.surfaceY(x,z).toFixed(1)+' m   Slope '+Math.round(Math.atan(Math.hypot(gx,gz)/4)*180/Math.PI)+'°';
  }
  const paintShelf=brushShelf('Paint',swatches);
  const shapeTiles=h('div',{class:'paint-swatches'}),shapeHelp=h('p',{class:'note shape-help'});
  const shapeShelf=brushShelf('Terrain',shapeTiles,shapeHelp);
  // Flatten: level at the height where the stroke starts, or one that's typed or picked up from the last start.
  const levelLock=h('input',{type:'checkbox',onchange:updateBrush}),levelValue=h('input',{type:'number',step:.5,min:-100,max:800,value:0,'aria-label':'Height to flatten to',onchange:()=>{levelLock.checked=true;updateBrush();}});
  const levelRow=h('div',{class:'level-row'},h('label',{class:'check'},levelLock,'Always flatten to'),levelValue,h('span',{},'m'));
  // Each picture is a small block of ground that the real tool has worked on. Pointing at one plays it, before to after.
  const shapeCards=new Map();
  function shapeBlock(tool){
    const N=26,M=15,at=(i,j)=>[(i-N/2)*2,(j-M/2)*2];
    const start=(x,z)=>{
      if(tool==='smooth')return 3+3.2*Math.sin(x*.55)*Math.cos(z*.5)+1.6*Math.sin(x*1.1+z);
      if(tool==='flatten')return 4+3.5*Math.sin(x*.2+.6)*Math.cos(z*.2);
      if(tool==='terrace'||tool==='erode')return 1+13*Math.exp(-(x*x+z*z)/190);
      if(tool==='ramp')return x>4?9:1;
      if(tool==='restore'||tool==='roughen')return 2;
      return 3+.5*Math.sin(x*.25)*Math.cos(z*.3);
    };
    const from=[],to=[];
    for(let j=0;j<=M;j++)for(let i=0;i<=N;i++)from.push(start(...at(i,j)));
    let now=from.slice();
    const op=(...a)=>[tool,...a],dabs={flatten:[op(12,0,24,0,4,.1)],ramp:[op(-15,0,6,0,1,.3,9,23,0)],hill:[op(0,0,17,11,5,.5)],
      plateau:[op(-3,0,15,8,3,.3),op(4,0,15,8,3,.3)],crater:[op(0,0,17,7,5,.4)],terrace:[op(0,0,60,3.6,5,0)],roughen:[op(16,0,25,7,5,.2)],
      ridge:[-20,-14,-8,-2,4,10,16,22].map(x=>op(x,4*Math.sin(x*.16),10,11,5,.3)),valley:[-26,-20,-14,-8,-2,4,10,16,22,28].map(x=>op(x,4*Math.sin(x*.16),10,7,5,.4))}[tool];
    if(dabs){
      const held=from.map(y=>[y,0]);
      for(const o of dabs)held.forEach((p,k)=>{const y=shape(o,...at(k%(N+1),Math.floor(k/(N+1))),p);if(y!==null)now[k]=y;});
    }else for(let pass=0;pass<({smooth:9,erode:9}[tool]||1);pass++){
      const old=now.slice(),get=(i,j)=>old[Math.min(N,Math.max(0,i))+(N+1)*Math.min(M,Math.max(0,j))];
      now=old.map((y,k)=>{
        const i=k%(N+1),j=Math.floor(k/(N+1)),[x,z]=at(i,j),d=Math.hypot(x,z*1.1),near=[get(i+1,j),get(i-1,j),get(i,j+1),get(i,j-1)];
        if(tool==='smooth')return i<11?y:y+((near[0]+near[1]+near[2]+near[3])/4-y)*.7;
        if(tool==='erode')return erode(x*2.2,z*2.2,y,near,2,1.1,1);
        const f=Math.max(0,1-d/15);
        return tool==='raise'?y+10*f*f*(3-2*f):tool==='lower'?y-8*f*f*(3-2*f):y;
      });
    }
    if(tool==='restore'){const dug=from.map((y,k)=>{const [x,z]=at(k%(N+1),Math.floor(k/(N+1)));return y+5*Math.sin(x*.32)*Math.cos(z*.38);});return {N,M,at,from:dug,to:from.map((y,k)=>k%(N+1)<12?dug[k]:y)};}
    return {N,M,at,from,to:now};
  }
  function drawShape(card,t){
    const {N,M,at,from,to}=card.block,y=k=>from[k]+(to[k]-from[k])*t,pos=[],col=[],c=new T.Color(),w=N+1,floor=-8;
    const tri=(a,b,d,hex,shade=1)=>{pos.push(...a,...b,...d);c.setHex(hex).multiplyScalar(shade);for(let q=0;q<3;q++)col.push(c.r,c.g,c.b);};
    const u=new T.Vector3(),v=new T.Vector3(),light=new T.Vector3(-.78,.55,.3).normalize();   // low light from the left: a pit and a mound read differently
    const lit=(a,b,d,hex)=>{
      u.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).cross(v.set(d[0]-a[0],d[1]-a[1],d[2]-a[2])).normalize();
      tri(a,b,d,hex,(.3+.85*Math.max(0,u.dot(light)))*(1+Math.min(0,(a[1]+b[1]+d[1])/3-2)*.05));
    };
    const p=(i,j)=>{const [x,z]=at(i,j);return [x,y(i+j*w),z];},base=(i,j)=>{const [x,z]=at(i,j);return [x,floor,z];};
    const moved=(...ks)=>ks.some(k=>Math.abs(to[k]-from[k])>.35);
    for(let j=0;j<M;j++)for(let i=0;i<N;i++){
      const k=i+j*w,on=moved(k,k+1,k+w,k+w+1),a=p(i,j),b=p(i+1,j),d=p(i,j+1),e=p(i+1,j+1);
      const tone=on?0xf2c65f:0x98a35a;   // what the tool changed stands out from the grass around it
      lit(a,d,b,tone);lit(d,e,b,tone);
    }
    for(let i=0;i<N;i++){tri(p(i,M),base(i,M),p(i+1,M),0x7a5a3e);tri(base(i,M),base(i+1,M),p(i+1,M),0x7a5a3e);}
    for(let j=0;j<M;j++){tri(p(N,j+1),base(N,j+1),p(N,j),0x674a35);tri(base(N,j+1),base(N,j),p(N,j),0x674a35);}
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute([...pos,0,11,0,0,11,0,0,11,0],3));   // (a speck: every frame fits the same box)
    geo.setAttribute('color',new T.Float32BufferAttribute([...col,0,0,0,0,0,0,0,0,0],3));
    try{drawModel(new T.Mesh(geo,shapeMat),card.image,.42,.5);}finally{geo.dispose();}
  }
  const shapeMat=new T.MeshBasicMaterial({vertexColors:true});
  function shapeShelfTiles(){
    for(const [type,name,help] of tools.shape){
      if(!shapeCards.has(type)){
        const image=h('canvas',{width:300,height:184});
        const button=btn('',()=>{if(type===brushSelect.value)return;brushSelect.value=type;brushSelect.dispatchEvent(new Event('change'));},{title:help,'aria-label':name});
        button.append(image,h('span',{},name));shapeTiles.append(button);
        const card={button,image,block:shapeBlock(type),run:0};shapeCards.set(type,card);
        drawShape(card,1);
        button.onpointerenter=()=>{
          const run=++card.run,t0=performance.now();
          const frame=()=>{
            if(run!==card.run||!active)return;
            const t=Math.min(1,Math.max(0,(performance.now()-t0-250)/900));
            drawShape(card,t*t*(3-2*t));if(t<1)requestAnimationFrame(frame);
          };
          frame();
        };
        button.onpointerleave=()=>{card.run++;drawShape(card,1);};
      }
      shapeCards.get(type).button.setAttribute('aria-pressed',String(brushSelect.value===type));
    }
  }
  const samples=new Map();
  function textureTiles(){
    for(const [type,name] of paintList){

      if(!samples.has(type)){
        const image=h('canvas',{width:300,height:184});
        const button=btn('',()=>{if(type===brushSelect.value)return;brushSelect.value=type;brushSelect.dispatchEvent(new Event('change'));},{title:name,'aria-label':name});
        button.append(image,h('span',{},({restore:'Restore',plains:'Plains',rock:'Rock',dirt:'Dirt',road:'Road',furrow:'Furrows',stream:'Stream',pine:'Pines',deadtree:'Dead trees',fieldstone:'Stones',boulder:'Boulders',mountainrock:'Outcrops',woodfence:'Wood fence',woodgate:'Wood gate'})[type]||name));
        swatches.append(button);samples.set(type,{button,image});
      }
      const {button,image}=samples.get(type);
      button.setAttribute('aria-pressed',String(brushSelect.value===type));
      const ctx=image.getContext?.('2d');if(!ctx)continue;
      if(brushKinds.includes(type)||fences.includes(type)){
        const source=fences.includes(type)?{type:'fence',...fenceLook[type],seed:42,points:isGate(type)?[[-2,0],[2,0]]:[[-3,0],[3,0]]}:recipe(type);
        if(image.dataset.tone===String(source.seed))continue;
        const shown=mapModel(source),geo=shown.geometry||G.models.bake(shown.parts);
        try{drawModel(new T.Mesh(geo,G.models.objMat),image,.58,.36);image.dataset.tone=String(source.seed);}
        finally{geo.dispose();}
        continue;
      }
      ctx.setTransform(3,0,0,184/54,0,0);
      const base={tufts:'#b39a4e',tallgrass:'#6f7436',mow:'#c9a85a',restore:'#c9a85a',grass:'#859452',hills:'#958f53',plains:'#c9a85a',rock:'#897b70',snow:'#e7eaef',lake:color.value,stream:color.value,dirt:'#ae8b5e',road:'#4d4b49',furrow:'#6b4830'}[type];
      if(image.dataset.tone===base)continue;
      image.dataset.tone=base;ctx.fillStyle=base;ctx.fillRect(0,0,100,54);
      if(type==='hills')for(let j=0;j<54;j+=2)for(let i=0;i<100;i+=2){
        ctx.fillStyle='#'+land.hillSample(i*.5,j*.5);ctx.fillRect(i,j,2,2);
      }
      let s=91;const rand=()=>((s=s*16807%2147483647)/2147483647);
      for(let i=0;i<260;i++){
        const x=rand()*100,y=rand()*54;
        ctx.fillStyle=rand()<.5?'#ffffff21':'#2615281b';
        if(type==='rock'||type==='snow'){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+rand()*16,y+5);ctx.lineTo(x-6,y+rand()*13);ctx.fill();}
        else ctx.fillRect(x,y,type==='stream'?7:3,type==='lake'||type==='stream'?1:3);
      }
      if(type==='restore'){
        ctx.fillStyle='#859452';ctx.beginPath();ctx.moveTo(0,50);ctx.lineTo(33,17);ctx.lineTo(69,54);ctx.fill();
        ctx.fillStyle='#fff';ctx.font='bold 38px sans-serif';ctx.fillText('↶',35,40);
      }
      if(type==='tufts'||type==='mow')for(let k=0;k<9;k++){
        const x=10+(k%5)*20+(k>4?10:0),y=k>4?48:28;
        ctx.strokeStyle=type==='mow'?'#8a744a66':['#5f662c','#7e843e','#8d7a35'][k%3];ctx.lineWidth=2;
        for(const [dx,up] of [[-6,11],[-2,17],[2,16],[7,10]]){ctx.beginPath();ctx.moveTo(x+dx*.3,y);ctx.lineTo(x+dx,y-(type==='mow'?3:up));ctx.stroke();}
      }
      if(type==='tallgrass')for(let k=0;k<90;k++){
        const x=(k*37)%104-2,y=22+k*.4,up=17+rand()*13;
        ctx.strokeStyle=['#7f8a3c','#97923f','#b39c4e','#c4a85a','#565c28'][k%5];ctx.lineWidth=1.7;
        ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+1,y-up*.6,x+4+rand()*5,y-up);ctx.stroke();
      }
      if(type==='lake'||type==='stream'){
        const g=ctx.createLinearGradient(0,0,0,54);
        g.addColorStop(0,'#a68a5a');g.addColorStop(.09,'#594b37');g.addColorStop(.12,'#868356');g.addColorStop(.4,'#86835600');g.addColorStop(1,type==='stream'?'#868356':'#86835600');
        ctx.fillStyle=g;ctx.fillRect(0,0,100,54);
      }
      if(type==='furrow')for(let x=-40;x<110;x+=15){   // rows running away
        ctx.fillStyle='#4a3020';ctx.beginPath();ctx.moveTo(x*.62+19,0);ctx.lineTo(x*.62+22,0);ctx.lineTo(x+5,54);ctx.lineTo(x,54);ctx.fill();
        ctx.fillStyle='#8f6644';ctx.beginPath();ctx.moveTo(x*.62+24,0);ctx.lineTo(x*.62+26,0);ctx.lineTo(x+12,54);ctx.lineTo(x+8,54);ctx.fill();
      }
      if(type==='road'||type==='dirt'){
        ctx.fillStyle=type==='road'?'#c2bbaa':'#65463577';
        for(const y of type==='road'?[4,48]:[13,36])ctx.fillRect(0,y,100,type==='road'?2:5);
        if(type==='road'){ctx.fillStyle='#d7af59';for(let x=0;x<100;x+=26)ctx.fillRect(x,26,15,2);}
      }
    }
  }
  color.oninput=textureTiles;
  const rowsText=h('span',{}),rowsControl=h('input',{type:'range',min:1,max:FURROW.most,value:FURROW.rows,'aria-label':'Rows in a strip',oninput:()=>{updateBrush();previousLine='';preview();}});
  const rowsRow=h('label',{hidden:true},rowsText,rowsControl);
  const brushPanel=h('div',{class:'brush-panel',hidden:true},brushSelect,paintShelf,shapeShelf,rowsRow,h('label',{},sizeText,sizeControl),powerRow,edgeRow,levelRow,waterRow);
  const lastBrush={},powers={},sizes=[12,32];
  let kept='';
  const powerKind=type=>mode==='shape'?tall.includes(type)?'height':type==='terrace'?'step':type==='roughen'?'bumps':'force':'';
  const brushGroup=()=>mode==='paint'||mode==='fence'?'surface':mode;
  const toolButtons=Object.entries({surface:'Paint',shape:'Terrain',erase:'Delete'}).map(([key,text])=>btn(text,()=>{
    if(key==='erase' && deleteSelection())return;
    const body=brushPanel.closest?.('.body');if(body)body.scrollTop=0;
    if(key===brushGroup())return;
    idle();mode=key;
    brushSelect.replaceChildren(...(key==='surface'?paintList:tools[key]).map(([value,name])=>h('option',{value},name)));
    if(lastBrush[key])brushSelect.value=lastBrush[key];
    updateBrush();sync();
  }));
  const ring=new T.LineLoop(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(64*3),3)),
    new T.LineBasicMaterial({color:0xffe37b,depthTest:false,depthWrite:false}));
  ring.frustumCulled=false;ring.visible=false;ring.renderOrder=54;stage.add(ring);
  function updateBrush(){
    if(!tools[mode]&&mode!=='fence')return;
    if(mode!=='shape'&&mode!=='erase'){
      mode=brushKinds.includes(brushSelect.value)?'paint':['road','furrow',...fences].includes(brushSelect.value)?'fence':'surface';
    }
    lastBrush[brushGroup()]=brushSelect.value;
    for(const child of [...brushPanel.children].slice(1))child.hidden=mode==='fence';
    rowsRow.hidden=mode!=='fence'||brushSelect.value!=='furrow';
    rowsText.textContent='Rows · '+rowsControl.value+' ('+(rowsControl.value*FURROW.gap).toFixed(1)+' m wide)';
    brushSelect.hidden=true;
    paintShelf.hidden=['shape','erase'].includes(mode);shapeShelf.hidden=mode!=='shape';
    const type=brushSelect.value,shaping=mode==='shape',high=shaping&&tall.includes(type);
    if(shaping){
      const [,,help]=tools.shape.find(([id])=>id===type);
      shapeHelp.textContent=help;shapeShelfTiles();
    }
    levelRow.hidden=!shaping||type!=='flatten';levelRow.classList.toggle('on',levelLock.checked);
    if(kept!==powerKind(type)){   // the slider is a height for some tools and a strength for the rest: each keeps its own setting
      const wide=kept==='height';
      powers[kept]=strength.value;kept=powerKind(type);
      if(wide!==high){sizes[+wide]=sizeControl.value;if(high)sizeControl.max=150;sizeControl.value=sizes[+high];}   // (tall shapes need room for their sides)
      strength.max=high?60:12;strength.value=powers[kept]??(high?12:3);
    }
    sizeControl.max=shaping&&type!=='restore'?150:60;
    if(!paintShelf.hidden){
      textureTiles();
    }
    if(mode==='fence'){say(isGate(type)?'Click where each gatepost goes · Two posts of a fence to put it in that gap'+(type==='slidegate'?' · It opens back past the first post':''):type==='furrow'?'Click where the rows start and end · Enter to finish · Scroll for more or fewer rows':'Click points · Enter to finish · Esc to cancel');return;}
    const scatter=mode==='paint',lake=['lake','stream'].includes(brushSelect.value);
    waterRow.hidden=!lake;edgeRow.hidden=!['surface','shape'].includes(mode)||lake||['tufts','tallgrass','mow'].includes(brushSelect.value);sizeControl.step=mode==='erase'||mode==='surface'&&!lake?.25:1;sizeControl.min=scatter?1:minRadius(mode==='erase'?'erase':brushSelect.value,true);radius=Math.max(+sizeControl.min,+sizeControl.value);
    sizeText.textContent=brushSelect.value==='stream'?'Width · '+(radius*2)+' m':scatter&&radius===1?'Single object':'Radius · '+radius+' m';
    strengthText.textContent=high?(['valley','crater'].includes(type)?'Depth · ':'Height · ')+strength.value+' m':shaping&&type==='terrace'?'Step height · '+strength.value+' m':shaping&&type==='roughen'?'Bump height · '+strength.value+' m':brushSelect.value==='smooth'?'Smoothing · '+strength.value:scatter||['tufts','tallgrass'].includes(brushSelect.value)?'Density · '+strength.value:lake?'Depth · '+strength.value+' m':'Strength · '+(+strength.value*.25)+' m';
    powerRow.hidden=!(scatter&&radius>1||lake||mode==='surface'&&['tufts','tallgrass'].includes(brushSelect.value)||mode==='shape'&&!['restore','flatten','ramp'].includes(type));
    if(shaping){say('');return;}
    say(scatter?'Click or drag to scatter random variations.':brushSelect.value==='stream'?'Drag downstream to set the current.':mode==='erase'?'Drag to erase objects, rocks, fences and water.':lake?'Drag from a low point to fill a lake.':'');
  }
  function outline([x,z]){
    const a=ring.geometry.attributes.position;
    for(let i=0;i<64;i++){
      const u=x+radius*Math.cos(i*Math.PI/32),v=z+radius*Math.sin(i*Math.PI/32);
      a.setXYZ(i,u,Math.max(land.surfaceY(u,v),land.lakeY(u,v))+.18,v);
    }
    a.needsUpdate=true;ring.visible=true;
  }
  // Keep the untouched runs of fence, cutting at the nearest standing posts.
  function trimFence(o,x,z){
    const runs=[];let run=[],removed=false;
    function visit(a,b){
      if(run.length){
        const [u,v]=run.at(-1),dx=a-u,dz=b-v;
        const t=Math.max(0,Math.min(1,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz||1)));
        if(Math.hypot(u+dx*t-x,v+dz*t-z)<=radius){
          removed=true;if(run.length>1)runs.push(run);run=[];
        }
      }
      if(Math.hypot(a-x,b-z)<=radius){
        removed=true;if(run.length>1)runs.push(run);run=[];
      }else run.push([a,b]);
    }
    visit(...o.points[0]);
    for(let k=1;k<o.points.length;k++){
      const [a,b]=o.points[k-1],[u,v]=o.points[k],n=Math.max(1,Math.round(Math.hypot(u-a,v-b)/3.2));
      for(let j=1;j<=n;j++)visit(a+(u-a)*j/n,b+(v-b)*j/n);
    }
    if(!removed)return null;
    if(run.length>1)runs.push(run);
    return runs.map(points=>straighten(o,points));
  }
  // the posts of a stretch of fence, kept only where it turns
  function straighten(o,points){
      const simple=[points[0]];
      for(let j=1;j<points.length-1;j++){
        const [a,b]=points[j-1],[u,v]=points[j],[e,f]=points[j+1];
        if(Math.abs((u-a)*(f-v)-(v-b)*(e-u))>.001)simple.push(points[j]);
      }
      simple.push(points.at(-1));return {type:'fence',seed:o.seed,...fenceStyle(o),points:simple};
  }
  // A gate put between two neighbouring posts of a drawn fence takes the place of what ran between them.
  function openFence([[ax,az],[bx,bz]],most=1){   // (most: how many spans it may replace, if they run straight)
    const is=(p,x,z)=>Math.hypot(p[0]-x,p[1]-z)<.25;
    for(let i=items.length-1;i>=0;i--){
      const o=items[i];if(o.type!=='fence'||['gate','slide'].includes(o.look))continue;
      const posts=[o.points[0]];
      for(let k=1;k<o.points.length;k++){
        const [a,b]=o.points[k-1],[u,v]=o.points[k],n=Math.max(1,Math.round(Math.hypot(u-a,v-b)/3.2));
        for(let j=1;j<=n;j++)posts.push([a+(u-a)*j/n,b+(v-b)*j/n]);
      }
      const wide=Math.hypot(bx-ax,bz-az);
      let from=-1,k=-1;
      for(let j=0;j<posts.length&&k<0;j++){
        const [ex,ez]=is(posts[j],ax,az)?[bx,bz]:is(posts[j],bx,bz)?[ax,az]:[];if(ex===undefined)continue;
        for(let m=j+1,d=0;m<posts.length&&m<=j+most;m++){
          d+=Math.hypot(posts[m][0]-posts[m-1][0],posts[m][1]-posts[m-1][1]);
          if(is(posts[m],ex,ez)&&d<wide+.05){from=j;k=m;break;}
        }
      }
      if(k<0)continue;
      const runs=[posts.slice(0,from+1),posts.slice(k)].filter(r=>r.length>1).map(r=>straighten(o,r));
      if(items.length+runs.length-1>2000)continue;
      dispose(views[i]);items.splice(i,1,...runs);views.splice(i,1,...runs.map(v=>model(v)));
    }
  }
  // The same for a road, cut along the line it's actually drawn on. A leftover under 8 m goes too.
  function trimRoad(o,mesh,x,z){
    const pts=mesh.geometry.userData.route,runs=[[]],reach=radius+3;
    for(const p of pts)if(Math.hypot(p.x-x,p.z-z)<=reach)runs.push([]);else runs.at(-1).push([round(p.x),round(p.z)]);
    if(runs.length===1)return null;
    return runs.map(run=>{
      const out=run.slice(0,1);let since=0;
      for(let i=1;i<run.length;i++){
        since+=Math.hypot(run[i][0]-run[i-1][0],run[i][1]-run[i-1][1]);
        const straight=i<run.length-1&&Math.abs((run[i][0]-out.at(-1)[0])*(run[i+1][1]-run[i][1])-(run[i][1]-out.at(-1)[1])*(run[i+1][0]-run[i][0]))<.02;
        if(i===run.length-1||since>=(straight?60:5)){if(since>=1)out.push(run[i]);else if(out.length>1)out[out.length-1]=run[i];since=0;}
      }
      return out;
    }).filter(a=>a.length>1&&a.length<=256&&a.reduce((d,q,i)=>i?d+Math.hypot(q[0]-a[i-1][0],q[1]-a[i-1][1]):0,0)>=8).map(points=>({type:'road',seed:o.seed,points}));
  }
  const cutPieces=new Set();
  function cutBase(x,z,r){
    for(const s of G.D.structures)if(s.name==='fence'&&Math.hypot(x-s.center.x,z-s.center.z)<=r+s.radius+4){
      const gone=new Set();
      s.pieces.forEach((pc,i)=>{
        const dx=x-pc.p.x,dz=z-pc.p.z;
        if(Math.hypot(dx,dz)<=r){gone.add(i);return;}
        if(Math.max(pc.dims.x,pc.dims.z)>1&&Math.hypot(dx,dz)<r+pc.dims.length()){
          const axis=(pc.dims.x>pc.dims.z?new T.Vector3(1,0,0):new T.Vector3(0,0,1)).applyQuaternion(pc.q);
          const half=Math.max(pc.dims.x,pc.dims.z)*.5;
          const t=Math.max(-half,Math.min(half,(dx*axis.x+dz*axis.z)/(axis.x**2+axis.z**2||1)));
          if(Math.hypot(dx-axis.x*t,dz-axis.z*t)<=r)gone.add(i);
        }
      });
      if(!gone.size)continue;
      s.pieces.forEach((pc,i)=>{
        if(!pc.state&&(gone.has(i)||[...pc.sup,...pc.req].some(k=>gone.has(k)))){
          cutPieces.add(pc);G.D.editorPiece(pc,true);
        }
      });
    }
  }
  // The level a new stroke's water stands at: the lake's it starts in or beside, or else just under the ground there.
  function waterLevel([x,z]){
    const ground=land.surfaceY(x,z)-.045;
    let y=land.lakeY(x,z);
    for(let ring=1;y===-Infinity&&ring<=3;ring++)for(let i=0;i<16;i++){
      const a=i*Math.PI/8,d=(radius+2)*ring/3,v=land.lakeY(x+Math.cos(a)*d,z+Math.sin(a)*d);
      if(Math.abs(v-ground)<1.5){y=v;break;}
    }
    return y===-Infinity?ground:y;
  }
  function rampLine(a,b){
    const pts=[];
    for(let i=0;i<=24;i++){const f=i/24,x=a[0]+(b[0]-a[0])*f,z=a[1]+(b[1]-a[1])*f;pts.push(new T.Vector3(x,Math.max(land.surfaceY(x,z),land.surfaceY(...a)*(1-f)+land.surfaceY(...b)*f)+.3,z));}
    line.geometry.dispose();line.geometry=new T.BufferGeometry().setFromPoints(pts);line.visible=true;
  }
  // What each of the last strokes covered up, newest last, so undoing one puts back just that ground.
  const steps=[];let stepFrom=-1;
  function openStep(from=terrain.length){land.begin();stepFrom=from;}
  function closeStep(to=terrain.length){
    if(stepFrom<0)return;
    const from=stepFrom,log=land.end();stepFrom=-1;
    if(!log)return;
    if(steps.length&&(steps.at(-1).to!==from||steps.at(-1).log.era!==land.era))steps.length=0;
    steps.push({from,to,log});if(steps.length>60)steps.shift();
  }
  // Take the ground back to its first n strokes, if the strokes after them are all in `steps`.
  function stepBack(n){
    if(steps.at(-1)?.to!==terrain.length||steps.at(-1).log.era!==land.era||!steps.some(s=>s.from===n))return false;
    while(steps.length&&steps.at(-1).from>=n)land.revert(steps.pop().log);
    return true;
  }
  function brushDab(x,z){
    const type=stroke?.tool||brushSelect.value;
    if(mode==='erase'){
      if(terrain.length>=MAX_TERRAIN){say('Terrain limit reached. Undo a stroke to continue.');return;}
      const op=['erase',round(x),round(z),radius,0,0];
      terrain.push(op);land.stamp(op);cutBase(x,z,radius);
      const near=(a,b)=>Math.hypot(a-x,b-z)<=radius;
      for(let i=items.length-1;i>=0;i--){
        const o=items[i];
        if(o.type==='fence'||o.type==='road'||o.type==='furrow'){
          const runs=o.type==='furrow'?cutStrip(o,x,z,radius):o.type==='road'?trimRoad(o,views[i],x,z):trimFence(o,x,z);
          if(runs&&items.length+runs.length-1<=2000){
            dispose(views[i]);items.splice(i,1,...runs);views.splice(i,1,...runs.map(v=>model(v)));
          }
          continue;
        }
        if(o.points?o.points.some(([a,b],k)=>{
          if(!k)return near(a,b);
          const [u,v]=o.points[k-1],dx=a-u,dz=b-v,t=Math.max(0,Math.min(1,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz)));
          return near(u+dx*t,v+dz*t);
        }):near(o.x,o.z)){
          dispose(views.splice(i,1)[0]);items.splice(i,1);
        }
      }
      for(const r of originals.values()){
        const o=savedPose(r);
        const overlaps=r.rock && (o.x-x)**2+(o.z-z)**2<=(radius+r.reach)**2;
        if(!o.deleted&&(overlaps||near(o.x,o.z))){changes[r.id]={...o,deleted:true};transformWorld(r);}
      }
    }else if(mode==='paint'){
      const gap={pine:3.4,deadtree:3,fieldstone:1.25,boulder:3.2,mountainrock:10}[type];
      const n=radius===1?1:Math.min(100,Math.ceil(radius*radius*(+strength.value)/(.95*gap*gap*12)));
      for(let i=0;i<n&&items.length<2000;i++){
        const t=Math.random()*Math.PI*2,d=i===0?0:radius*Math.sqrt(Math.random());
        const px=round(x+Math.cos(t)*d),pz=round(z+Math.sin(t)*d);
        if(!inside(px,pz)||items.some(o=>!o.points&&(o.x-px)**2+(o.z-pz)**2<gap*gap))continue;
        let yaw=Math.random()*360-180;
        if(type==='mountainrock'){   // ledges run along the slope, like the cliffs already there
          const gx=land.surfaceY(px+5,pz)-land.surfaceY(px-5,pz),gz=land.surfaceY(px,pz+5)-land.surfaceY(px,pz-5);
          if(Math.hypot(gx,gz)>1.2)yaw=Math.atan2(-gx,-gz)*180/Math.PI+(Math.random()-.5)*36;
        }
        const o={...fresh(type),x:px,z:pz,yaw:round((yaw+540)%360-180)};
        items.push(o);views.push(model(o));
      }
      count.textContent=items.length+' added';
      if(items.length>=2000)say('Map limit reached · 2,000 objects.');
    }else{
      if(terrain.length>=MAX_TERRAIN){say('Terrain limit reached. Undo a stroke to continue.');return;}
      const direct=tall.includes(type)||['terrace','roughen'].includes(type);
      const op=[type,round(x),round(z),radius,direct?+strength.value:['lake','stream','tufts','tallgrass'].includes(type)?+strength.value:+strength.value*.25,stroke.level,+feather.value/100,['tufts','tallgrass'].includes(type)?0:parseInt(color.value.slice(1),16)];
      if(type==='stream'||type==='dirt')op.push(...(stroke.dir||[0,0]));
      terrain.push(op);land.stamp(op);
    }
  }
  function paintTo(target,final=false){
    if(!target||!stroke)return;
    if(mode==='shape'&&(stroke.tool==='ramp'||stroke.last&&single1.includes(stroke.tool)))return;
    const [x,z]=target,step=mode==='erase'?radius*.6:Math.max(.6,Math.min(brushSelect.value==='stream'?2.5:Infinity,radius*.28)),last=stroke.last;
    const dist=last?Math.hypot(x-last[0],z-last[1]):0;
    if(last&&dist<(final?.15:step))return;
    if(last)stroke.dir=[round((x-last[0])/dist),round((z-last[1])/dist)];
    const n=last?Math.max(1,Math.min(128,Math.ceil(dist/step))):1;
    for(let i=1;i<=n;i++){
      const f=i/n;
      brushDab(last?last[0]+(x-last[0])*f:x,last?last[1]+(z-last[1])*f:z);
    }
    stroke.last=target;
    if(mode!=='paint'){
      land.flush(true);
      for(let i=0;i<items.length;i++)if(items[i].lock)pose(views[i],items[i]);
    }
  }
  // One slope from the ground at one end to the ground at the other.
  function layRamp(a,b){
    if(!b||Math.hypot(b[0]-a[0],b[1]-a[1])<4){say('Drag from the bottom of the ramp to the top.');return;}
    if(terrain.length>=MAX_TERRAIN){say('Terrain limit reached. Undo a stroke to continue.');return;}
    const op=['ramp',a[0],a[1],radius,0,round(land.surfaceY(...a)),+feather.value/100,round(land.surfaceY(...b)),round(b[0]-a[0]),round(b[1]-a[1])];
    terrain.push(op);land.stamp(op);
  }
  function endStroke(){
    if(!stroke)return;
    const before=stroke.before;
    if(stroke.tool==='ramp')layRamp(stroke.from,stroke.to);
    closeStep();
    stroke=null;line.visible=false;
    if(mode!=='paint')land.flush();
    if(before!==snapshot()){
      remember(before);alignWorld();
      if(mode!=='paint'){
        items.forEach((o,i)=>{if(o.points){dispose(views[i]);views[i]=model(o);}});
      }
      persist();
    }
  }
  const inside=(x,z)=>x>=BOUNDS.x0&&x<=BOUNDS.x1&&z>=BOUNDS.z0&&z<=BOUNDS.z1;
  const snapshot=()=>JSON.stringify({items,terrain,changes,spawn:hooks.mapSpawn});
  const documentText=()=>encodeMap(items,terrain,changes,hooks.mapSpawn);
  const draftText=()=>packDraft(items,terrain,changes,hooks.mapSpawn);
  // Move the ground from the strokes it has to these: only the new ones are dug when they carry on from it.
  const sameOp=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
  function setTerrain(next){
    let n=0;while(n<terrain.length&&n<next.length&&(terrain[n]===next[n]||sameOp(terrain[n],next[n])))n++;
    const changed=n<terrain.length||n<next.length;
    closeStep();
    if(n<terrain.length&&!stepBack(n)){steps.length=0;land.replay(next);}
    else if(n<next.length){
      const few=next.length-n<=3000;   // (a whole map loaded over this one: undoing that can take its time)
      if(few)openStep(n);
      for(const op of next.slice(n))land.stamp(op);
      land.flush();
      if(few)closeStep(next.length);
    }
    terrain=next;
    return changed;
  }
  function restoreScene(next){
    hooks.mapSpawn=next.spawn||null;items=next.items;changes=next.changes||{};
    setTerrain(next.terrain||[]);alignWorld();
  }
  // the smallest brush each tool takes: paint is drawn at half a metre, a trail at a metre, sculpting at the ground's 4 m
  function minRadius(tool,atLeast){
    return tool==='erase'?.25:tool==='dirt'?1:tool==='stream'?2:['plains','grass','hills','rock','snow','tufts','tallgrass','mow'].includes(tool)?.5:tool==='restore'?(atLeast&&mode==='shape'?4:.5):4;
  }
  function validateExtras(doc){
    const ops=doc.terrain??[],edits=doc.changes??{};
    if(!Array.isArray(ops)||ops.length>MAX_TERRAIN||ops.some(op=>{
      if(!Array.isArray(op)||!(['stream','dirt','ramp'].includes(op[0])?op.length===10:[6,8].includes(op.length)))return true;
      const [tool,x,z,r,s,y]=op;
      return ![...surfaceKinds,'erase',...SCULPT].includes(tool)||!op.slice(1).every(Number.isFinite)||
        !inside(x,z)||r<minRadius(tool)||r>(SCULPT.includes(tool)?150:60)||s<(tool==='terrace'?.25:0)||s>(SCULPT.includes(tool)?60:12)||y< -110||y>810||
        tool==='ramp'&&(!inside(x+op[8],z+op[9])||Math.abs(op[7])>810)||op.length>6&&(op[6]<0||op[6]>1);
    }))throw Error('Invalid terrain brush data.');
    if(!edits||typeof edits!=='object'||Array.isArray(edits)||Object.keys(edits).length>20000||
      Object.entries(edits).some(([id,o])=>!/^([str])\d+:\w+$/.test(id)||!o||
        ![o.x,o.z,o.yaw,o.pitch??0,o.roll??0,o.lift??0].every(Number.isFinite)||!inside(o.x,o.z)||Math.abs(o.yaw)>360||typeof o.deleted!=='boolean'))
      throw Error('Invalid world edits.');
    if(doc.spawn!=null&&(!Array.isArray(doc.spawn)||doc.spawn.length!==2||!doc.spawn.every(Number.isFinite)||!inside(...doc.spawn)))throw Error('Invalid start');
    return {spawn:doc.spawn,items:readMap(JSON.stringify(doc),BOUNDS),terrain:ops,changes:edits};
  }
  // The base map is rebuilt deterministically. Keep transforms separate from additions.
  const originals=new Map(),byObject=new Map();
  // Outcrops are static batches that survive environment resets. Retain
  // their original transforms once, including after a brush hides a slot.
  const crags=G.map.crags||[], rockSlots=new Map();
  function captureRocks(){
    if(!rockSlots.size){
      // Saved maps know a rock by its number, so numbering must never shift: rocks within the builder's first
      // border (252 m past the game's) are counted on their own, exactly as they always were, and the ones past it get numbers of their own.
      const B=G.map.BOUNDS,home={x0:B.x0-252,x1:B.x1,z0:B.z0-252,z1:B.z1};
      let index=0,beyond=100000;
      for(const mesh of crags){
        const slots=new Map();
        rockSlots.set(mesh,slots);
        for(let slot=0;slot<mesh.count;slot++){
          const matrix=new T.Matrix4();
          mesh.getMatrixAt(slot,matrix);
          const base=new T.Vector3().setFromMatrixPosition(matrix);
          const {x,z}=base;
          if(!inside(x,z))continue;
          const radius=new T.Vector3().setFromMatrixScale(matrix);
          const near=x>=home.x0&&x<=home.x1&&z>=home.z0&&z<=home.z1;
          slots.set(slot,{id:'r'+(near?index++:beyond++)+':mountainrock',type:'mountainrock',obj:mesh,slot,matrix,base,x,z,
            reach:.83*Math.min(radius.x,radius.z),ground:land.surfaceY(x,z),rock:true,active:false});
        }
      }
    }
    for(const slots of rockSlots.values())for(const r of slots.values())originals.set(r.id,r);
  }
  function captureWorld(){
    originals.clear();byObject.clear();captureRocks();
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
    const g=r.obj,delta=land.surfaceY(o.x,o.z)-r.ground+(o.lift||0);
    if(!r.active&&!o.deleted&&o.x===r.x&&o.z===r.z&&!o.yaw&&!o.pitch&&!o.roll&&!o.lift&&Math.abs(delta)<.0001)return;
    const rot=new T.Quaternion().setFromEuler(new T.Euler((o.pitch||0)*Math.PI/180,o.yaw*Math.PI/180,(o.roll||0)*Math.PI/180,'YXZ'));
    const origin=new T.Vector3(o.x,r.base.y+delta,o.z);
    if(r.rock){
      const matrix=new T.Matrix4().makeTranslation(-r.x,-r.base.y,-r.z).multiply(r.matrix);
      matrix.premultiply(new T.Matrix4().makeRotationFromQuaternion(rot));
      matrix.setPosition(origin);
      if(o.deleted)matrix.makeScale(0,0,0);
      lastRockRay=null;
      g.setMatrixAt(r.slot,matrix);
      g.instanceMatrix.needsUpdate=true;
      g.boundingSphere=null;
    }else if(r.structure){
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
      u.editorHidden=o.deleted;g.visible=!o.deleted&&r.visible;u.y0=(r.y0??r.base.y)+delta;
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
    for(const pc of cutPieces)G.D.editorPiece(pc,false);
    cutPieces.clear();
    for(const [tool,x,z,r] of terrain)if(tool==='erase')cutBase(x,z,r);
    for(const r of originals.values())transformWorld(r);
  }
  function finalizeWorld(){
    for(const r of originals.values())if(!r.rock&&!r.structure&&changes[r.id]?.deleted){
      const i=things.indexOf(r.obj);
      if(i>=0){things.splice(i,1);scene.remove(r.obj);if(!r.obj.userData.standing)r.obj.geometry.dispose();}
    }
  }
  const worldBox=new T.Box3(),highlightWorld=new T.Box3Helper(worldBox,0xffdc66);
  highlightWorld.visible=false;highlightWorld.material.depthTest=false;highlightWorld.renderOrder=52;stage.add(highlightWorld);
  function showWorld(){
    const r=worldPick,g=r.obj;
    if(r.rock){
      const matrix=new T.Matrix4();g.getMatrixAt(r.slot,matrix);
      if(!g.geometry.boundingBox)g.geometry.computeBoundingBox();
      worldBox.copy(g.geometry.boundingBox).applyMatrix4(matrix);
      worldBox.min.y=Math.min(worldBox.max.y,land.surfaceY(matrix.elements[12],matrix.elements[14]));
    }else if(r.structure){
      worldBox.makeEmpty();
      const mat=new T.Matrix4(),bounds=new T.Box3(),zero=new T.Vector3(),one=new T.Vector3(1,1,1);
      for(const pc of g.pieces)worldBox.union(bounds.setFromCenterAndSize(zero,pc.dims).applyMatrix4(mat.compose(pc.p,pc.q,one)));
    }else if(g.userData.stand){
      const u=g.userData,m=new T.Matrix4();u.stand.getMatrixAt(u.slot,m);
      g.geometry.computeBoundingBox();worldBox.copy(g.geometry.boundingBox).applyMatrix4(m);
    }else worldBox.setFromObject(g);
    highlightWorld.visible=true;
    say(label(r.type)+' · Double-click to move · Scroll to rotate'+(r.rock?'':' · Arrows for other versions'));
  }
  function updateWorld(change){
    const r=worldPick;if(!r)return;
    const o={...(carried||savedPose(r)),...change};
    if(mode==='carry'){carried=o;transformWorld(r,o);showWorld();return;}
    remember(dragStart??snapshot());changes[r.id]=o;transformWorld(r,o);
    if(o.deleted)idle();else showWorld();
    persist();
  }
  let carried=null;
  // Show a built-in object in the preview, as it stands on the map.
  function previewWorld(r){
    if(r.rock){showThumb(null);return;}
    const geometry=G.models.bake(r.structure?G.map.structureParts(r.obj):r.obj.userData.parts);
    showThumb({geometry,rotation:r.structure?new T.Euler():r.obj.rotation},{type:r.type});
    shownWorld=geometry;
  }
  const shapeOf=geometry=>{   // a fingerprint, to tell one version of a model from the next
    let n=geometry.attributes.position.count;
    for(const key of ['position','color'])for(const v of geometry.attributes[key]?.array||[])n=(n*31+Math.round(v*400))|0;
    return n;
  };
  // A built-in object written as an addition: the same type and place, facing the same way.
  function asAddition(r,at){
    const deg=v=>round(v*180/Math.PI),q=new T.Quaternion().setFromEuler(new T.Euler((at.pitch||0)*Math.PI/180,at.yaw*Math.PI/180,(at.roll||0)*Math.PI/180,'YXZ'));
    if(r.structure)q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),r.obj.yaw||0));
    else if(!r.rock)q.multiply(r.q||r.obj.quaternion);
    const e=new T.Euler().setFromQuaternion(q,'YXZ'),o={...fresh(r.obj.style||r.type),x:round(at.x),z:round(at.z),yaw:deg(e.y),pitch:deg(e.x),roll:deg(e.z)};
    if(at.lift){o.lock=false;o.y=round(land.surfaceY(at.x,at.z)+at.lift);}
    return o;
  }
  // A copy of a built-in object: the version of its model that comes closest to it.
  function copyWorld(r){
    const o=asAddition(r,savedPose(r));
    if(r.rock)return o;
    const geometry=G.models.bake(r.structure?G.map.structureParts(r.obj):r.obj.userData.parts);
    const traits=(g,turn)=>{
      const p=g.attributes.position,c=g.attributes.color,t=[0,0,0,0,0,0],v=new T.Vector3(),box=new T.Box3();
      for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);if(turn)v.applyQuaternion(turn);box.expandByPoint(v);t[0]+=c.getX(i);t[1]+=c.getY(i);t[2]+=c.getZ(i);}
      for(let k=0;k<3;k++)t[k]=t[k]/p.count*4;
      box.getSize(v);t.splice(3,3,v.x,v.y,v.z);
      return [p.count/400,...t];
    };
    // a structure's pieces are already turned: turn them back before comparing
    const like=traits(geometry,r.structure?new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-(r.obj.yaw||0)):null);geometry.dispose();
    let best=Infinity,pick=o;const until=performance.now()+350;
    for(let n=1;n<=48&&best>.001&&(n<4||performance.now()<until);n++)for(const wear of r.structure?[0,.3,.6,.9]:[o.wear]){
      const c={...o,seed:n,wear},m=model(c,true),t=traits(m.geometry);dispose(m);
      const d=t.reduce((a,x,k)=>a+Math.abs(x-like[k]),0);
      if(d<best){best=d;pick=c;}
    }
    return pick;
  }
  // Another version of a built-in object: the original steps aside for an addition in the same place, facing the same way.
  function swapWorld(dir){
    const r=worldPick;if(!r||r.rock)return;
    const moving=mode==='carry',at=moving?carried:savedPose(r),o=asAddition(r,at);
    const now=shownWorld?shapeOf(shownWorld):0;
    o.seed=dir>0?1:99999;
    for(let n=0;n<8;n++){
      const m=model(o,true),same=shapeOf(m.geometry)===now;dispose(m);
      if(!same)break;
      o.seed=1+(o.seed-1+dir+99999)%99999;
    }
    const before=snapshot();
    try{readMap(encodeMap([...items,o]),BOUNDS);}catch(err){say(err.message);return;}
    carried=null;mode='select';remember(before);
    changes[r.id]={x:at.x,z:at.z,yaw:at.yaw,pitch:at.pitch||0,roll:at.roll||0,lift:at.lift||0,deleted:true};transformWorld(r);
    items.push(o);views.push(model(o));persist();
    if(moving){const hold=grip;begin(null,items.length-1);grip=hold;}else choose(items.length-1);
  }
  function rotateWorld(deg){
    const o=carried||savedPose(worldPick);
    updateWorld({yaw:(o.yaw+deg+540)%360-180});
  }
  // Picked up, an object keeps its place under the cursor instead of jumping to it.
  function gripAt(x,z){const p=cursor&&aim(...cursor);grip=p&&Math.hypot(x-p[0],z-p[1])<60?[x-p[0],z-p[1]]:[0,0];}
  function held(p){
    if(!p||mode!=='move'&&mode!=='carry')return p;
    const x=round(p[0]+grip[0]),z=round(p[1]+grip[1]);
    return inside(x,z)?[x,z]:p;
  }
  function grabWorld(){
    mode='carry';carried={...savedPose(worldPick)};gripAt(carried.x,carried.z);sync();
    say('Move over ground · Scroll to rotate · Click to drop · Esc to cancel.');
  }
  function deleteSelection(){
    if(worldPick){
      if(mode==='carry'){mode='select';carried=null;}
      updateWorld({deleted:true});
      return true;
    }
    if(selected>=0){remove.click();return true;}
    return false;
  }
  const originalActions=h('div',{class:'btns'},btn('↶ 15°',()=>rotateWorld(-15)),btn('↷ 15°',()=>rotateWorld(15)),btn('Delete',()=>updateWorld({deleted:true})));
  const select=btn('Select',()=>idle());
  const sample=btn('Copy',()=>{idle();mode='sample';say('Click an object to copy it.');sync();});
  
  const finish=btn('Finish line',()=>finishFence(false)),loop=btn('Close loop',()=>finishFence(true));
  const back=btn('Undo point',()=>{
    path.pop();updateLine();sync();
    say(path.length?path.length+' points · Click to continue':'Click to start a new line');
  });
  function cancelAction(){
    if(mode==='fence'&&path.length){clearPath();sync();say('Line cancelled · Click to start again');}
    else idle();
  }
  const cancel=btn('Cancel',cancelAction);
  const spawnButton=btn('Set spawn',()=>{idle();mode='spawn';say('Click the new start location.');sync()});
  const lock=h('input',{type:'checkbox',checked:true,onchange:()=>edit('lock',lock.checked)});
  const remove=btn('Delete',()=>{if(selected<0)return;remember();items.splice(selected,1);dispose(views.splice(selected,1)[0]);idle();persist();});

  const copy=btn('Duplicate',()=>begin(null,-1,working));
  const undoBtn=btn('Undo',()=>history(undo,redo)),redoBtn=btn('Redo',()=>history(redo,undo));
  // Drag to change a value by an amount, not to a place on the track: steady however wide the range is, Shift for a tenth.
  // reach: how far a drag across the whole track goes; the thumb shows the value within that reach (height), or the range.
  function scrub(control,{min,max,step,get,set,reset,reach}){
    const range=control.row.querySelector('input[type=range]'),grip=h('span',{class:'fine',title:'Drag to adjust · Shift for fine · Double-click to reset'});
    range.replaceWith(grip);grip.append(range);
    let drag=null,centre=0;
    const show=()=>{
      if(reach){
        const v=get();if(!drag&&Math.abs(v-centre)>1e-6)centre=v;
        range.min=centre-reach/2;range.max=centre+reach/2;range.value=v;
      }
    };
    const refresh=control.refresh;
    control.refresh=()=>{refresh();show();};
    range.step=step/10;
    grip.addEventListener('pointerdown',e=>{
      if(e.button||range.disabled)return;
      e.preventDefault();grip.setPointerCapture(e.pointerId);
      drag={x:e.clientX,v:get()};
    });
    grip.addEventListener('pointermove',e=>{
      if(!drag||e.clientX===drag.x)return;
      const by=(e.clientX-drag.x)/Math.max(60,grip.clientWidth)*(reach||max-min)*(e.shiftKey?.1:1);
      drag.x=e.clientX;drag.v=Math.max(min,Math.min(max,drag.v+by));
      const snap=e.shiftKey?step/10:step;
      set(round(Math.round(drag.v/snap)*snap));control.refresh();
    });
    const end=()=>{if(!drag)return;drag=null;dragStart=null;control.refresh();};
    for(const type of ['pointerup','pointercancel','lostpointercapture'])grip.addEventListener(type,end);
    grip.addEventListener('dblclick',()=>{reset();control.refresh();});
    show();
    return control;
  }
  const controls={},fields=h('div',{class:'map-fields'});
  for(const [key,name,min,max,step] of [['yaw','Rotation °',-180,180,1],['pitch','Pitch °',-180,180,1],
      ['roll','Roll °',-180,180,1],['y','Height m',-50,300,.1],['wear','Weathering',0,1,.05]]){
    const o={min,max,step:key==='y'?.01:step,get:()=>working?.[key]??0,
      set:v=>edit(key,Math.max(min,Math.min(max,v))),reset:()=>edit(key,key==='wear' ? .3 : 0)};
    if(key==='y')o.reset=()=>{if(working)edit('y',round(land.surfaceY(working.x,working.z)));};
    const control=scrub(slider(name,o),{...o,step:key==='y'?.05:step,reach:key==='y'?8:0});
    control.row.addEventListener('pointerdown',()=>{dragStart=snapshot();},true);
    control.row.addEventListener('change',()=>{dragStart=null;});
    controls[key]=control;fields.append(control.row);
  }
  const adjust=h('div',{class:'map-fields'},h('label',{class:'check'},lock,' Lock to ground'),fields,
    h('div',{class:'btns'},btn('↶ 15°',()=>turn(-15)),btn('↷ 15°',()=>turn(15))));
  adjust.append(btn('Reset transform',()=>{
    if(!working||working.points)return;
    if(!ghost)remember();
    Object.assign(working,{yaw:0,pitch:0,roll:0,lock:true});
    const m=ghost||views[selected];pose(m,working);showThumb(m,working);
    if(ghost)sync();else persist();
  }));
  const randomize=h('label',{class:'check'},roll,' Randomize each copy');
  const actions=h('div',{class:'btns'},copy,remove);
  const drawing=h('div',{class:'btns'},back,finish,loop);
  const file=h('input',{type:'file',accept:'.json,application/json',hidden:true});
  // The draft from the last visit is set aside before this visit's first edit writes over it.
  const earlier=backup+'.previous';let setAside=false;
  function keepDraft(){
    if(setAside)return;setAside=true;
    const old=localStorage.getItem(backup);
    if(old&&old!==draftText())localStorage.setItem(earlier,old);
  }
  const lastDraft=()=>setAside&&localStorage.getItem(earlier)||localStorage.getItem(backup);
  const restore=btn('Restore draft',()=>{try{const d=lastDraft();load(d&&unpackDraft(d));}catch(e){say(e.message);}},{title:'Bring back what you built on your last visit. Undo returns to this.'});
  const save=btn('Save map ↓',download,{class:'map-primary'});
  const worldFields=h('div',{class:'map-fields'});
  const worldControls=['yaw','pitch','roll','lift'].map((key,i)=>{
    const o={min:-180,max:180,step:i===3?.01:1,
      get:()=>worldPick?(carried||savedPose(worldPick))[key]||0:0,
      set:v=>{if(((carried||savedPose(worldPick))[key]||0)!==v)updateWorld({[key]:v});},reset:()=>updateWorld({[key]:0})};
    const c=scrub(slider(['Yaw °','Pitch °','Roll °','Height Δ'][i],o),{...o,step:i===3?.05:1,reach:i===3?8:0});
    c.row.addEventListener('pointerdown',()=>{dragStart=snapshot();},true);
    c.row.addEventListener('change',()=>{dragStart=null;});
    worldFields.append(c.row);return c;
  });
  worldFields.append(btn('Reset transform',()=>{updateWorld({yaw:0,pitch:0,roll:0,lift:0});sync()}));
  const panel=h('section',{class:'dev map-editor',hidden:true,'aria-label':'Map editor'},
    h('header',{},'WORLD BUILDER',count,save,btn('Play',close)),
    h('div',{class:'body'},h('div',{class:'sec'},
      h('div',{class:'btns'},btn('Load…',()=>file.click()),restore,spawnButton,file),
      brushPanel,drawing,info,coords,originalActions,worldFields,actions,
      inspect,adjust,randomize,search,shelf,entities)),
    h('div',{class:'map-bottom'},h('div',{class:'note'},'Double-click to grab · Wheel rotate / resize · Alt + wheel height · Shift fine · Enter finish · Esc cancel'),
      h('div',{class:'btns'},select,sample,...toolButtons),
      h('div',{class:'btns'},undoBtn,redoBtn,cancel)));
  const launch=btn('Open world builder',()=>{if(!hooks.room?.request(true))open()},{class:'map-primary'});
  document.body.append(panel);
  // Drag the panel's left edge to make it narrower or wider; double-click puts it back.
  const widthKey='tornado.map.panel.v1',edge=h('div',{class:'map-edge',title:'Drag to resize · Double-click to reset'});
  let sizing=false;
  const setWidth=w=>{panel.style.width=w?Math.round(Math.max(250,Math.min(innerWidth*.7,w)))+'px':'';};
  const keepWidth=()=>{sizing=false;try{localStorage.setItem(widthKey,parseInt(panel.style.width)||0);}catch{}};
  edge.addEventListener('pointerdown',e=>{if(e.button)return;e.preventDefault();sizing=true;edge.setPointerCapture(e.pointerId);});
  edge.addEventListener('pointermove',e=>{if(sizing)setWidth(panel.getBoundingClientRect().right-e.clientX);});
  for(const type of ['pointerup','pointercancel'])edge.addEventListener(type,keepWidth);
  edge.addEventListener('dblclick',()=>{setWidth(0);keepWidth();});
  try{setWidth(+localStorage.getItem(widthKey)||0);}catch{}
  panel.append(edge);
  for(const ev of ['pointerdown','wheel','contextmenu'])panel.addEventListener(ev,e=>e.stopPropagation());
  search.oninput=()=>{shelf.open=entities.open=true;filter();};
  search.onkeydown=e=>{
    if(e.key!=='Enter'||e.isComposing)return;
    e.preventDefault();
    if(!tiles.size)return;
    search.blur();chooseTile(tiles.keys().next().value);
  };
  file.onchange=async()=>{
    try{
      const f=file.files[0];if(!f)return;
      if(f.size>8000000)throw Error('Map exceeds 8 MB.');
      const text=await f.text();if(active)load(text);
    }catch(e){say(e.message);}finally{file.value='';}
  };
  filter();

  function dispose(m){if(m){stage.remove(m);m.geometry.dispose();}}
  function model(o,isGhost=false){
    const source=mapModel(o);
    const mesh=new T.Mesh(source.geometry||G.models.bake(source.show||source.parts),isGhost?ghostMat:o.type==='mountainrock'?G.map.cragMat:o.type==='road'?G.map.roadMat:o.type==='furrow'?G.map.furrowMat:G.models.objMat);
    mesh.userData.key=source.key;
    mesh.castShadow=mesh.receiveShadow=!isGhost;
    if(o.type==='furrow')mesh.castShadow=false;
    stage.add(mesh);
    pose(mesh,o);
    return mesh;
  }
  function pose(m,o){
    if(o.points)return;
    const rad=Math.PI/180;
    m.rotation.set(o.pitch*rad,o.yaw*rad,o.roll*rad,'YXZ');
    if(o.type==='mountainrock'){   // each of its rocks is fitted to the ground: refit them when it moves or the ground does
      const source=mapModel(o);
      if(source.key!==m.userData.key){m.geometry.dispose();m.geometry=source.geometry;m.userData.key=source.key;}
    }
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
      const ground=land.surfaceY(o.x,o.z);
      const afloat=G.map.boatY?.(o);   // (boats sit in the water, not on the sea bed)
      if(afloat!==undefined)o.y=round(afloat);
      else if(o.type==='lilypad'||o.type==='cattail'){
        const level=Math.max(land.lakeY(o.x,o.z),G.map.pondHeight?.(o.x,o.z)??-Infinity);
        o.y=round(Math.max(ground,level)-(o.type==='cattail'?.065:0));
      }else o.y=round(ground+offset);
    }
    m.position.set(o.x,o.y,o.z);
    m.updateMatrixWorld();
  }
  const rooted=new Set((catalog.Buildings+' lilypad cattail pine deadtree mountainrock boulder fieldstone berrybush speedlimit route90').split(' '));
  let lastRoads=[],lastFences='',lastFields='';
  // Fences that meet share one post, so a change to one can change how its neighbour is drawn.
  function joinFences(){
    const now=items.map((o,i)=>o.type==='fence'&&views[i]?views[i].id:'').join('')+'/'+cutPieces.size;
    if(now===lastFences||views.length!==items.length)return;
    for(const o of G.map.shareFencePosts(items)){const i=items.indexOf(o),seen=views[i].visible;dispose(views[i]);views[i]=model(o);views[i].visible=seen;}
    lastFences=items.map((o,i)=>o.type==='fence'?views[i].id:'').join('')+'/'+cutPieces.size;
  }
  function sync(){
    joinFences();
    const tilled=views.filter(m=>m.geometry.userData?.strip),nowTilled=active?tilled.map(m=>m.id).join():'';
    if(nowTilled!==lastFields){lastFields=nowTilled;G.map.showFields?.(tilled);}   // (no grass through a field while it's being drawn)
    const roads=[...views.filter(m=>m.geometry.userData?.route),...G.map.driveways?.(items,views)||[]];   // (drawn roads, and the driveways that buildings lay to them)
    if(roads.length!==lastRoads.length||roads.some((m,i)=>m!==lastRoads[i])){
      lastRoads=roads;G.map.joinRoads?.(roads);
    }
    startPin.visible=!!hooks.mapSpawn||mode==='spawn';
    const [sx,sz]=hooks.mapSpawn||[0,0];
    startPin.position.set(sx,Math.max(land.surfaceY(sx,sz),land.lakeY(sx,sz))+.15,sz);
    spawnButton.title='Start at '+sx+', '+sz;
    count.textContent=items.length+' added';
    brushPanel.hidden=!tools[mode]&&mode!=='fence';
    worldFields.hidden=!worldPick;if(worldPick)worldControls.forEach(c=>c.refresh());
    spawnButton.classList.toggle('on',mode==='spawn');
    originalActions.hidden=!worldPick||mode==='carry';
    toolButtons.forEach((button,i)=>button.classList.toggle('on',i===0?['surface','paint','fence'].includes(mode):mode===['surface','shape','erase'][i]));
    const drawingNow=mode==='fence', chosen=selected>=0, prop=working && !working.points;
    for(const [button,key] of [[select,'select'],[sample,'sample']])button.classList.toggle('on',mode===key);
    actions.hidden=!chosen||mode==='move';copy.disabled=!prop;
    randomize.hidden=mode!=='place';
    adjust.hidden=!prop;drawing.hidden=!drawingNow;back.disabled=!path.length;finish.disabled=path.length<2;loop.disabled=path.length<3;
    undoBtn.disabled=!undo.length&&!hooks.room?.guest;redoBtn.disabled=!redo.length&&!hooks.room?.guest;
    cancel.hidden=mode==='select'&&!chosen&&!worldPick;
    cancel.textContent=drawingNow&&path.length?'Cancel line':'Cancel';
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
  const tag=()=>{for(const o of items)if(!o.uid)o.uid=crypto.randomUUID();};
  function persist(){
    if(hooks.room?.connected){tag();hooks.room.change();}
    try{if(!hooks.room?.guest){keepDraft();localStorage.setItem(backup,draftText());restore.disabled=!lastDraft();}}catch{}
    sync();
  }
  function rebuild(next){
    idle();
    // Objects that are the same as before keep their models and only settle on the ground again. (Lines are laid along it, so they're made anew.)
    const same=o=>JSON.stringify(o.lock?{...o,y:0}:o),kept=new Map();
    items.forEach((o,i)=>{const k=o.points?null:same(o);if(k===null||kept.has(k))dispose(views[i]);else kept.set(k,views[i]);});
    restoreScene(next);
    views=items.map(o=>{
      const k=o.points?null:same(o),m=kept.get(k);
      if(!m)return model(o);
      kept.delete(k);pose(m,o);return m;
    });
    for(const m of kept.values())dispose(m);
    persist();
  }
  function history(from,to){
    if(hooks.room?.guest){hooks.room.history(from===undo?'undo':'redo');return;}
    if(!from.length)return;
    const keep=mode==='place'?{...working}:null,tool=tools[mode]||mode==='fence'?mode:null;
    const pendingPath=path,scroll=panel.querySelector('.body');
    const top=scroll.scrollTop;
    const was=mode==='select'?{i:selected,type:working?.type,world:worldPick?.id}:null;
    to.push(snapshot());rebuild(JSON.parse(from.pop()));
    if(was?.world&&!changes[was.world]?.deleted&&originals.has(was.world)){worldPick=originals.get(was.world);previewWorld(worldPick);showWorld();sync();}
    else if(was&&was.i>=0&&items[was.i]?.type===was.type)choose(was.i);
    if(keep)begin(null,-1,keep);
    if(tool){mode=tool;path=pendingPath;updateLine();updateBrush();sync();scroll.scrollTop=top;}
  }
  function load(text){
    if(!text)throw Error('No local draft yet.');
    let doc;try{doc=JSON.parse(text);}catch{throw Error('That file isn\'t a Tornado map.');}
    const next=validateExtras(doc);
    remember();rebuild(next);say('Loaded '+items.length+' additions. Undo restores the previous layout.');
  }
  function download(){
    if(mode==='fence' && path.length>=2)finishFence(false);
    if(mode==='carry'||mode==='move'||path.length){say('Place or cancel the preview before saving.');return;}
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
    working=null;selected=-1;mode='select';clearPath();dragStart=null;
    say('Click a model to place it, or select an addition to edit it.');sync();
  }
  function choose(i){
    idle();selected=i;working=items[i];revealType(working.type);showThumb(views[i],working);
    say(label(working.type)+' · #'+(i+1));sync();
  }
  function begin(type,i=-1,source=null){
    idle();selected=i;grip=[0,0];
    working=i>=0?{...items[i]}:source?{...source}:fresh(type);
    revealType(working.type);
    mode=i>=0?'move':'place';
    if(i>=0)views[i].visible=false;
    ghost=model(working,true);ghost.visible=false;showThumb(ghost,working);
    cursor=cursor||[innerWidth*.38,innerHeight*.54];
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
    if(working && !working.points)edit('yaw',(working.yaw+amount+540)%360-180);
  }
  function add(o){
    try{readMap(encodeMap([...items,o]),BOUNDS);}catch(e){say(e.message);return false;}
    remember();delete o.uid;items.push(o);views.push(model(o));persist();return true;
  }
  function snap(target){
    if(mode==='fence'&&target&&isGate(brushSelect.value)&&path.length){   // the other gatepost: on a post within reach, or as wide as a gate goes
      const most=brushSelect.value==='slidegate'?SLIDE.widest:0,[a,b]=path[0],p=snapTo(target),d=Math.hypot(p[0]-a,p[1]-b);
      if(p!==target&&d>=GATE[0]&&d<=(most||GATE[1]))return p;
      const x=target[0]-a,z=target[1]-b,l=Math.hypot(x,z),w=Math.max(GATE[0],Math.min(most||4,l));
      return l?[round(a+x/l*w),round(b+z/l*w)]:[round(a+w),b];
    }
    return snapTo(target);
  }
  function snapTo(target){
    if(mode!=='fence'||!target)return target;
    if(brushSelect.value==='furrow'){
      const p=snapFurrow(target,path.at(-1),items.filter(o=>o.type==='furrow'),+rowsControl.value);
      return p&&inside(...p)?p.map(round):target;
    }
    let best=brushSelect.value==='road'?5:1.6,out=target;
    function test(x,z){const d=Math.hypot(x-target[0],z-target[1]);if(d<best){best=d;out=[x,z]}}
    if(brushSelect.value==='road'){
      for(const mesh of [G.map.highway,...views]){
        const pts=mesh?.geometry.userData?.route;
        if(!pts)continue;
        for(let i=1;i<pts.length;i++){
          const a=pts[i-1],b=pts[i],dx=b.x-a.x,dz=b.z-a.z;
          const t=Math.max(0,Math.min(1,((target[0]-a.x)*dx+(target[1]-a.z)*dz)/(dx*dx+dz*dz||1)));
          test(round(a.x+t*dx),round(a.z+t*dz));
        }
      }
      return out;
    }
    for(const o of items)if(o.type===(brushSelect.value==='road'?'road':'fence')){
      o.points.forEach(([x,z],i)=>{
        test(x,z);if(!i||o.type==='road')return;
        const [a,b]=o.points[i-1],n=o.look==='slide'?1:Math.round(Math.hypot(x-a,z-b)/3.2);
        for(let j=1;j<n;j++)test(a+(x-a)*j/n,b+(z-b)*j/n);
      });
    }
    if(fences.includes(brushSelect.value))for(const s of G.D.structures)if(s.name==='fence')for(const p of s.pieces)if(!p.state&&p.ground&&p.unit)test(p.p.x,p.p.z);
    if(path.length>=3)test(...path[0]);
    return out;
  }
  function clearPath(){
    path=[];previousLine='';line.visible=marker.visible=false;
  }
  function finishFence(closed){
    if(path.length<(closed?3:2))return;
    const points=path.slice();
    if(closed&&points.at(-1)!==points[0])points.push(points[0]);
    const type=['road','furrow'].includes(brushSelect.value)?brushSelect.value:'fence';
    if(!add({type,seed:seed(),...fenceLook[brushSelect.value],...(type==='furrow'&&{rows:+rowsControl.value}),points}))return;
    if(isGate(brushSelect.value)){openFence(points,brushSelect.value==='slidegate'?5:1);persist();}
    clearPath();sync();
    say((type==='road'?'Road':type==='furrow'?'Furrows':fenceName[brushSelect.value])+' added · Click to start another');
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
    let display=v;
    if(brushSelect.value==='furrow'){
      display=[];let last=null;
      for(const [x,z] of rowLines(pts,+rowsControl.value)){   // the rows as they'll lie, following the ground
        const n=last?Math.max(1,Math.ceil(Math.hypot(x-last[0],z-last[1])/4)):1;
        for(let j=last?1:0;j<=n;j++){const px=last?last[0]+(x-last[0])*j/n:x,pz=last?last[1]+(z-last[1])*j/n:z;display.push(new T.Vector3(px,land.surfaceY(px,pz)+.25,pz));if(!last)break;}
        last=[x,z];
      }
    }
    if(brushSelect.value==='road'){
      const curve=new T.CatmullRomCurve3(pts.map(([x,z])=>new T.Vector3(x,0,z)));
      display=curve.getPoints(Math.max(12,v.length*2));
      for(const p of display)p.y=land.surfaceY(p.x,p.z)+.25;
    }
    line.geometry.dispose();line.geometry=new T.BufferGeometry().setFromPoints(display);
  }
  let lastRockRay=null;
  function aim(x,y){
    camera.updateMatrixWorld();
    ray.setFromCamera(pointer.set(2*x/innerWidth-1,1-2*y/innerHeight),camera);
    const p=new T.Vector3();
    // When erasing a tall face, the ground behind it can be tens of
    // metres away. Raycast the face on brush input, not on every frame.
    const height=d=>{ray.ray.at(d,p);return p.y-Math.max(land.surfaceY(p.x,p.z),land.lakeY(p.x,p.z));};
    // Find the first visible hillside, then resolve the intersection to millimetres.
    let a=0;
    if(mode==='erase'){
      const {origin,direction}=ray.ray;
      if(!lastRockRay || !lastRockRay.ray.origin.equals(origin) || !lastRockRay.ray.direction.equals(direction)){
        lastRockRay={ray:ray.ray.clone(),hit:ray.intersectObjects(crags,false)[0]};
      }
      const hit=lastRockRay.hit;
      if(hit){
        const r=rockSlots.get(hit.object)?.get(hit.instanceId);
        const q=hit.point;
        if(r && inside(q.x,q.z) && q.y>=land.surfaceY(q.x,q.z)-.1){
          const o=savedPose(r);
          if(!o.deleted)return [round(o.x),round(o.z)];
        }
      }
    }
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
      const target=held(aim(...cursor));
      ring.visible=false;
      if(!target)return;
      if(mode==='carry'){
        if(target[0]!==carried.x||target[1]!==carried.z){
          carried.x=target[0];carried.z=target[1];transformWorld(worldPick,carried);showWorld();
          say('Click to drop · Scroll to rotate · Esc to cancel.');
        }
      }else{
        outline(target);
        readGround(...target);
        if(stroke?.tool==='ramp'){stroke.to=target;rampLine(stroke.from,target);}
        if(stroke&&stroke.moved){stroke.moved=false;paintTo(target);}
      }
      return;
    }
    if(mode==='spawn'){
      const p=aim(...cursor);marker.visible=!!p;
      if(p){marker.position.set(p[0],Math.max(land.surfaceY(...p),land.lakeY(...p))+.1,p[1]);coords.textContent='Start at '+p.join(', ');}
      return;
    }
    if(!ghost&&mode!=='fence')return;
    const target=held(snap(aim(...cursor)));
    marker.visible=!!target;
    if(ghost)ghost.visible=!!target;
    if(!target)return;
    const [x,z]=target;
    marker.position.set(x,land.surfaceY(x,z)+.04,z);
    if(mode==='fence')readGround(x,z);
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
    const hit=ray.intersectObjects([...meshes,...stands,...crags,...(mode==='sample'?G.map.birdMeshes||[]:[])],true)[0];
    if(hit){
      let root=hit.object;
      while(root.parent && root.parent!==scene)root=root.parent;
      type=G.map.birdMeshes?.includes(root)?'crow':root.userData.type||things.find(o=>o.userData.stand===root && o.userData.slot===hit.instanceId)?.userData.type;
      picked=byObject.get(root)||byObject.get(things.find(o=>o.userData.stand===root&&o.userData.slot===hit.instanceId));
      if(rockSlots.has(root)){
        picked=rockSlots.get(root).get(hit.instanceId);
        type='mountainrock';
      }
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
        worldPick=picked;previewWorld(picked);showWorld();sync();
      }
      return;
    }
    if(mode==='sample'&&picked&&!changes[picked.id]?.deleted){begin(null,-1,copyWorld(picked));return;}
    if(type==='fence'){toolButtons[0].click();brushSelect.value='fence';updateBrush();sync();}
    else if(allowed.has(type))begin(type);
    else say('No supported object here. Click a building, animal or prop.');
  }
  addEventListener('pointermove',e=>{
    if(active && e.target===canvas && !(e.buttons&2)){
      cursor=[e.clientX,e.clientY];if(stroke)stroke.dragged=stroke.moved=true;
    }
  });
  addEventListener('pointerup',e=>{
    dragStart=null;
    if(!stroke||e.pointerId!==stroke.id)return;
    if(stroke.moved||stroke.dragged)paintTo(aim(e.clientX,e.clientY),true);
    endStroke();
  },true);
  addEventListener('pointercancel',endStroke,true);
  addEventListener('blur',endStroke);
  addEventListener('pointerdown',e=>{
    if(!active||e.target!==canvas||e.button!==0||stroke)return;
    e.stopImmediatePropagation();e.preventDefault();
    document.activeElement?.blur();
    cursor=[e.clientX,e.clientY];
    const target=held(snap(aim(...cursor)));
    if(mode==='spawn'&&target){
      const [x,z]=target,b=G.map.BOUNDS;
      if(x<b.x0||z<b.z0||x>b.x1||z>b.z1){say('Choose a point inside the playable map.');return;}
      remember();hooks.mapSpawn=target;idle();persist();say('Start set at '+target.join(', '));return;
    }
    if(tools[mode]&&target){
      if(['lake','stream'].includes(brushSelect.value))rememberColor();
      canvas.setPointerCapture(e.pointerId);
      const type=brushSelect.value,tool=mode==='shape'&&e.shiftKey&&opposite[type]||type;
      stroke={before:snapshot(),id:e.pointerId,tool,from:target,level:round(waterLevel(target))};openStep();
      if(mode==='shape'){
        const ground=round(land.surfaceY(...target));
        // flatten and plateau share the height they start from; the other shapes take a number that tells strokes apart
        if(tool==='flatten'){if(!levelLock.checked)levelValue.value=ground;stroke.level=Math.max(-100,Math.min(800,+levelValue.value||0));}
        else if(tool==='plateau')stroke.level=ground;
        else stroke.level=round(terrain.length%800+Math.random()*.9);
      }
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
        if(mode==='sample'&&!items[i].points)begin(null,-1,items[i]);
        else choose(i);
      }else pickWorld();
      return;
    }
    if(!target){say('Point at terrain inside the map.');return;}
    if(mode==='fence'){
      const near=p=>Math.hypot(target[0]-p[0],target[1]-p[1])<1;
      if(path.length>=4&&path.at(-1)===path[0])return;
      if(path.length>=3&&near(path[0])){path.push(path[0]);updateLine();sync();say('Loop closed · Enter to finish');return;}
      if(path.length && near(path.at(-1)))return;
      if(path.length>=255){say('Finish this line before drawing another.');return;}
      path.push(target);sync();updateLine();
      if(isGate(brushSelect.value)){if(path.length>1)finishFence(false);else say('Click where the other gatepost goes');return;}
      say(path.length+' points · Enter finish · Esc cancel');return;
    }
    preview();
    const o={...working};
    if(mode==='move'){
      remember();items[selected]=o;dispose(views[selected]);views[selected]=model(o);
      choose(selected);persist();
    }else if(add(o))begin(null,-1,{...o,seed:roll.checked?seed():o.seed});
  },true);
  canvas.addEventListener('dblclick',e=>{
    if(!active||mode!=='select'||e.button!==0)return;
    if(worldPick)grabWorld();else if(selected>=0&&!working.points){const {x,z}=working;begin(null,selected);gripAt(x,z);}
  });
  let rolled=0,rolledAt=0;
  addEventListener('wheel',e=>{
    if(!active||e.target!==canvas)return;
    e.preventDefault();e.stopImmediatePropagation();
    // Browsers turn Shift + wheel sideways. A mouse sends whole notches, a trackpad a stream of small moves: add those up.
    const raw=(e.deltaY||e.deltaX)*(e.deltaMode===1?33:e.deltaMode===2?400:1),now=performance.now();
    if(now-rolledAt>250||raw*rolled<0)rolled=0;
    rolledAt=now;rolled+=raw;
    const notch=Math.abs(rolled)>=40?Math.sign(rolled):0;
    if(!notch)return;
    rolled=0;
    if(e.altKey&&(worldPick||working&&!working.points)){
      const d=-notch*(e.shiftKey?.01:.1);
      if(worldPick)updateWorld({lift:round(((carried||savedPose(worldPick)).lift||0)+d)});
      else{if(working.lock)edit('lock',false);edit('y',round(working.y+d));}
    }else if(tools[mode]){
      sizeControl.value=Math.max(+sizeControl.min,radius-notch*(e.shiftKey?5:+sizeControl.step<1&&radius<=4?.25:1));updateBrush();cursor=[e.clientX,e.clientY];
    }else if(mode==='fence'&&brushSelect.value==='furrow'){
      rowsControl.value=+rowsControl.value-notch*(e.shiftKey?5:1);updateBrush();cursor=[e.clientX,e.clientY];previousLine='';preview();
    }else if(worldPick)rotateWorld(notch*(e.shiftKey?1:15));
    else turn(notch*(e.shiftKey?1:15));
  },{capture:true,passive:false});
  addEventListener('keydown',e=>{
    if(!active||hooks.room?.prompting)return;
    if(e.target.closest?.('input[type=search],input[type=text],select,textarea'))return;
    const enter=e.key==='Enter'||e.code==='Enter'||e.code==='NumpadEnter';
    if((enter||e.code==='Escape')&&e.repeat){e.preventDefault();e.stopImmediatePropagation();return;}
    if(e.code==='Escape'&&stroke){
      const prev=stroke.before,tool=mode;stroke=null;line.visible=false;rebuild(JSON.parse(prev));mode=tool;updateBrush();sync();e.preventDefault();e.stopImmediatePropagation();return;
    }
    if(['Digit1','Digit2','Digit3','KeyR','KeyC','KeyI','KeyM','KeyO'].includes(e.code) && !e.ctrlKey && !e.metaKey){
      e.stopImmediatePropagation();return;
    }
    if(stroke)return;
    if((e.ctrlKey||e.metaKey)&&e.code==='KeyZ'){if(path.length&&!e.shiftKey)back.click();else (e.shiftKey?redoBtn:undoBtn).click();}
    else if(e.code==='Delete'){if(e.repeat);else if(selected>=0||worldPick)deleteSelection();else if(mode==='place')cancelAction();}
    else if(enter&&mode==='fence'&&path.length){
      if(path.length>1)finishFence(false);
      else say('Add another point to finish the line');
    }
    else if(enter&&e.target.closest?.('button,summary'))return;
    else if(enter&&mode==='carry'){remember();changes[worldPick.id]={...carried};carried=null;idle();persist();}
    else if(enter&&mode==='move'){remember();items[selected]={...working};dispose(views[selected]);views[selected]=model(working);idle();persist();}
    else if(e.code==='Escape' && (mode!=='select'||selected>=0||worldPick))cancelAction();
    else if(!enter||(!tools[mode]&&mode!=='fence'))return;
    e.preventDefault();e.stopImmediatePropagation();
  },true);
  function open(){
    if(active)return;
    G.map.start();G.map.disarm();
    previous={paused:TUNE.paused,free:TUNE.freeCam};
    setPaused(true);freeCam.set(true);G.keys.clear();
    active=true;
    if(applied||hooks.room?.connected){applied=false;G.resetEnvironment();}
    captureWorld();land.replay(terrain);alignWorld();
    scene.add(stage);
    document.body.classList.add('editing-map');
    panel.hidden=false;hooks.mapFrame=preview;shelf.open=true;queueTiles();
    views=items.map(o=>model(o));idle();
    try{restore.disabled=!lastDraft();}catch{restore.disabled=true;}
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
    lastFields='';G.map.showFields?.([]);
    G.keys.clear();setPaused(previous.paused);freeCam.set(previous.free);
    applied=items.length>0||terrain.length>0||Object.keys(changes).length>0;
    finalizeWorld();
    launch.textContent=applied?'Re-edit map (resets environment)':'Open world builder';
    if(applied)playMap(items);if(hooks.mapSpawn)G.teleport(...hooks.mapSpawn);
  }
  hooks.beforeMapReset=()=>{cutPieces.clear();land.replay([])};
  hooks.reloadMap=()=>{
    if(applied){captureWorld();land.replay(terrain);alignWorld();finalizeWorld();playMap(items);}
  };
  function receive(doc,record=false){
    const next=validateExtras(doc);
    if(!active){
      items=next.items;terrain=next.terrain;changes=next.changes;hooks.mapSpawn=next.spawn;
      applied=true;G.resetEnvironment();return;
    }
    if(record)remember();
    const selectedID=items[selected]?.uid;
    const prior=new Map(items.map((o,i)=>[o.uid,[o,views[i]]]));
    const landscape=setTerrain(next.terrain),moved=JSON.stringify(changes)!==JSON.stringify(next.changes);
    changes=next.changes;hooks.mapSpawn=next.spawn;
    if(landscape||moved)alignWorld();
    items=next.items;
    views=items.map(o=>{
      const old=prior.get(o.uid);
      if(old&&!landscape&&JSON.stringify(old[0])===JSON.stringify(o)){prior.delete(o.uid);return old[1];}
      return model(o);
    });
    for(const [,m] of prior.values())dispose(m);
    if(selected>=0){
      selected=items.findIndex(o=>o.uid===selectedID);
      if(selected<0)idle();
      else if(mode==='move')views[selected].visible=false;
      else {working=items[selected];showThumb(views[selected],working);}
    }
    if(worldPick&&changes[worldPick.id]?.deleted)idle();
    if(ghost)pose(ghost,working);
    persist();
  }
  function presence(){
    if(!active)return null;
    const data={eye:camera.position.toArray()};
    if(ring.visible)data.ring=Array.from(ring.geometry.attributes.position.array,round);
    if(ghost?.visible)data.prop=working;
    if(worldPick&&carried)data.prop={...fresh(worldPick.type),seed:1,x:carried.x,z:carried.z,y:worldPick.obj.origin?.y??worldPick.obj.position.y,yaw:carried.yaw,lock:false};
    if(line.visible)data.line=Array.from(line.geometry.attributes.position.array).slice(0,3000);
    return data;
  }
  // The game's own map (map.js), put on the freshly built world at load. Leaves the player's local draft alone.
  function ship(doc){
    const next=validateExtras(doc);
    items=next.items;terrain=next.terrain;changes=next.changes;hooks.mapSpawn=next.spawn||null;
    applied=true;launch.textContent='Re-edit map (resets environment)';
    if(G.map.started())G.resetEnvironment();else hooks.reloadMap();
    if(hooks.mapSpawn)G.teleport(...hooks.mapSpawn);
  }
  return {launch,leave,open,receive,ship,presence,notice:say,
    finish(){endStroke();if(path.length>=2)finishFence(false);},
    doc(){tag();return JSON.parse(documentText())},
    previewModel(o){const [v]=readMap(encodeMap([o]),BOUNDS);if(v.points)return;const m=model(v,true);stage.remove(m);return m;},
    stack(){return [undo,redo]},stackSet(pair){[undo,redo]=pair;sync()},
    history(dir){if(dir==='undo')history(undo,redo);else history(redo,undo)},
    get busy(){return !!stroke||!!dragStart},get active(){return active;}};

}
