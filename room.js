// Two peers. The host orders edits and owns the shared undo history.
// (the same values in any key order, a missing key the same as an undefined one)
function equal(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object')return false;
  for(const k of new Set([...Object.keys(a),...Object.keys(b)]))if(!equal(a[k],b[k]))return false;
  return true;
}
// What changed between two maps, so an edit sends only itself. The strokes both share are kept by count.
const sameOp=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
export function diffMap(from,to){
  const d={},had=new Map(from.items.map(o=>[o.uid,o])),has=new Set(to.items.map(o=>o.uid));
  const set=to.items.filter(o=>!had.has(o.uid)||!equal(o,had.get(o.uid))),del=[...had.keys()].filter(id=>!has.has(id));
  if(set.length)d.set=set;
  if(del.length)d.del=del;
  const changes={};
  for(const id of new Set([...Object.keys(from.changes),...Object.keys(to.changes)]))
    if(!equal(from.changes[id],to.changes[id]))changes[id]=to.changes[id]??null;
  if(Object.keys(changes).length)d.changes=changes;
  let keep=0;while(keep<from.terrain.length&&keep<to.terrain.length&&sameOp(from.terrain[keep],to.terrain[keep]))keep++;
  if(keep<from.terrain.length||keep<to.terrain.length){d.keep=keep;d.more=to.terrain.slice(keep);d.cut=keep<from.terrain.length;}
  if(!equal(from.spawn??null,to.spawn??null))d.spawn=[to.spawn??null];
  return Object.keys(d).length?d:null;
}
export function patchMap(map,d){
  if(!d)return map;
  const items=new Map(map.items.map(o=>[o.uid,o])),changes={...map.changes};
  for(const id of d.del||[])items.delete(id);
  for(const o of d.set||[])items.set(o.uid,o);
  for(const [id,o] of Object.entries(d.changes||{}))if(o)changes[id]=o;else delete changes[id];
  // strokes added by one player go after whatever the other has added since
  const terrain=!d.more?map.terrain:d.cut?map.terrain.slice(0,d.keep).concat(d.more):map.terrain.concat(d.more);
  return {...map,items:[...items.values()],changes,terrain,spawn:d.spawn?d.spawn[0]:map.spawn};
}
let library;
function peerLibrary(){
  if(window.Peer)return Promise.resolve(window.Peer);
  if(!library)library=new Promise((ok,fail)=>{
    const s=document.createElement('script');
    s.src='https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js';
    s.onload=()=>ok(window.Peer);s.onerror=()=>{library=null;fail(Error('Unable to load PeerJS. Check internet access.'))};
    document.head.append(s);
  });
  return library;
}
export function createRoom(G,editor,{h,btn,setOpen,setPaused}){
  const {THREE:T,st,network,map,D,hooks}=G;
  let peer,conn,host=false,online=false,solo,serial=0,timer,lastSeen=0,transition=false,waiting=null,applying=false;
  let shared,base,pending=null,inbox=[],lastSent=0,lastScan=0,other=null;
  const name=h('input',{class:'room-name',type:'text',placeholder:'Server name',maxLength:40,autocomplete:'off',spellcheck:false,'aria-label':'Server name'});
  const HINT='Name it to host · Go joins that name';
  const status=h('div',{class:'room-status','aria-live':'polite'},HINT);
  const go=btn('Go',join,{title:'Join whoever is hosting this name'}),stop=btn('Disconnect',()=>disconnect());
  // Naming a server hosts it (Enter, or leaving the field); Go joins the player who already has that name.
  const panel=h('div',{class:'room-bar',title:'Use a unique name and share it privately. Only accept a player you trust. Internet required.'},
    h('div',{class:'room-field'},name,go,stop),status);
  let tried='';   // the last name hosted or joined: leaving the field again doesn't start it over
  function join(){
    if(peer||name.disabled)disconnect(HINT,false);   // was hosting the name itself: give it up first
    connect(false);
  }
  const dialog=h('dialog',{class:'room-invite'}),question=h('div',{});
  dialog.append(question,btn('Yes',()=>answer(true)),btn('No',()=>answer(false)));
  document.body.append(dialog);
  dialog.oncancel=e=>{e.preventDefault();answer(false)};
  function ask(text,fn){
    if(waiting)return;
    G.keys.clear();document.exitPointerLock?.();question.textContent=text;waiting=fn;dialog.showModal();
  }
  function answer(yes){const f=waiting;waiting=null;dialog.close();f?.(yes)}
  go.onpointerdown=e=>e.preventDefault();   // the field keeps its focus, so pressing Go never hosts first
  name.onkeydown=e=>{if(e.key==='Enter'&&!name.disabled){e.preventDefault();connect(true);}};
  name.onblur=e=>{
    if(name.disabled||e.relatedTarget===go||document.activeElement===name)return;   // (still active: only the window lost focus)
    if(name.value.trim()&&name.value.trim()!==tried)connect(true);
  };
  function state(text,busy=true){
    name.disabled=busy;stop.hidden=!busy;
    go.hidden=busy&&!(host&&!online&&!conn);   // while hosting with nobody in yet, Go still switches to joining
    status.textContent=status.title=text;
  }
  state(HINT,false);
  const send=(type,data)=>{if(conn?.open)conn.send({type,data})};
  const root=new T.Group(),mat=new T.MeshBasicMaterial({color:0xff3038,depthTest:false,depthWrite:false});
  const orb=new T.Mesh(new T.SphereGeometry(.52,16,12),mat);
  const ink=new T.LineBasicMaterial({color:0xff3038,depthWrite:false,depthTest:false});
  const ring=new T.LineLoop(new T.BufferGeometry(),ink),line=new T.Line(new T.BufferGeometry(),ink);
  const storm=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial({color:0x786759}),420);
  storm.frustumCulled=false;storm.castShadow=true;
  root.add(orb,ring,line,storm);root.visible=false;map.scene.add(root);
  for(const m of [orb,ring,line]){m.renderOrder=72;m.frustumCulled=false;}
  const dummy=new T.Object3D(),target=new T.Vector3();
  // The other player is drawn a moment in the past, between two reports of where they were, so uneven arrival doesn't show.
  const moves=[],BEHIND=120;
  let delay=0,level=0;
  function follow(now){
    const t=now-delay-BEHIND;
    while(moves.length>2&&moves[1].t<=t)moves.shift();
    const [a,b]=moves;
    if(!a)return;
    if(!b){target.fromArray(a.pos);level=a.level;return;}
    const f=Math.max(0,Math.min(1.6,(t-a.t)/Math.max(1,b.t-a.t)));   // (a little past the last report if the next is late)
    if(Math.hypot(b.pos[0]-a.pos[0],b.pos[2]-a.pos[2])>60){target.fromArray(f<1?a.pos:b.pos);level=b.level;orb.position.copy(target);return;}
    for(const k of [0,1,2])target.setComponent(k,a.pos[k]+(b.pos[k]-a.pos[k])*f);
    level=a.level+(b.level-a.level)*Math.min(1,f);
  }
  let ghost,aimAt=null,key='';
  function clearGhost(){if(ghost){root.remove(ghost);ghost.geometry.dispose();ghost.material.dispose();ghost=null;}key=''}
  function drawPath(m,a){
    m.visible=Array.isArray(a)&&a.length>=6&&a.length<=3000&&a.length%3===0&&a.every(Number.isFinite);
    if(!m.visible)return;
    if(m.geometry.attributes.position?.array.length!==a.length){
      m.geometry.dispose();m.geometry=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(a,3));
    }else{const p=m.geometry.attributes.position;p.array.set(a);p.needsUpdate=true;}
  }
  function presence(p){
    if(!p||!!p.edit!==editor.active||!Array.isArray(p.pos)||p.pos.length!==3||!p.pos.every(Number.isFinite)||!Number.isFinite(p.level))return;
    other=p;target.fromArray(p.pos);
    const now=performance.now(),lag=now-(Number.isFinite(p.at)?p.at:now);
    if(!root.visible){orb.position.copy(target);moves.length=0;delay=lag;}
    delay=lag<delay?lag:delay+(lag-delay)*.01;   // the quickest trip seen lately, letting it drift as the clocks do
    moves.push({t:now-lag,pos:p.pos,level:p.level});
    if(moves.length>40)moves.shift();
    root.visible=true;storm.visible=!p.edit;
    const edit=p.edit||{};
    drawPath(ring,edit.ring);drawPath(line,edit.line);
    const o=edit.prop;
    if(!o){clearGhost();return;}
    if(o.points||![o.x,o.y,o.z,o.pitch,o.yaw,o.roll].every(Number.isFinite))return;
    const id=[o.type,o.seed,o.wear].join('/');
    if(id!==key){
      clearGhost();ghost=editor.previewModel(o);if(!ghost)return;
      key=id;ghost.material=ghost.material.clone();ghost.material.color.setHex(0xff7777);
      ghost.material.opacity=.66;root.add(ghost);
    }
    aimAt=new T.Vector3(o.x,o.y,o.z);if(ghost.userData.fresh!==false){ghost.position.copy(aimAt);ghost.userData.fresh=false;}
    ghost.rotation.set(o.pitch*Math.PI/180,o.yaw*Math.PI/180,o.roll*Math.PI/180,'YXZ');
  }
  function render(dt,now){
    if(!other||!root.visible)return;
    follow(performance.now());orb.position.lerp(target,1-Math.exp(-30*dt));
    if(ghost&&aimAt)ghost.position.lerp(aimAt,1-Math.exp(-18*dt));
    orb.visible=G.camera.position.distanceTo(orb.position)>1;
    orb.scale.setScalar(Math.max(.65,G.camera.position.distanceTo(orb.position)*.013));
    if(!storm.visible)return;
    const [w,height]=network.dimensions(level);
    storm.position.copy(orb.position);
    for(let i=0;i<storm.count;i++){
      const y=i/storm.count,a=i*2.39996+now*.004/(1+y),r=w*(.55+.95*y+3*y**3)*(.84+.16*Math.sin(53*i));
      dummy.position.set(Math.cos(a)*r,y*height,Math.sin(a)*r);
      dummy.rotation.set(a,y,a*2);dummy.scale.setScalar(w*(.33+y*.76));dummy.updateMatrix();storm.setMatrixAt(i,dummy.matrix);
    }
    storm.instanceMatrix.needsUpdate=true;
  }
  function disconnect(reason='Disconnected · Solo',notify=true){
    serial++;clearTimeout(timer);
    if(notify)send('bye');
    const c=conn,p=peer;conn=peer=null;online=false;pending=null;inbox=[];other=null;waiting=null;moves.length=0;
    if(dialog.open)dialog.close();
    root.visible=false;clearGhost();c?.close();p?.destroy();
    transition=true;
    try{
      if(solo){
        const old=solo;solo=null;
        if(editor.active)setOpen(false);
        editor.receive(old.doc);editor.stackSet(old.stack);G.teleport(...old.pos);G.setLevel(old.level);setPaused(old.paused);
      }
    }finally{transition=false;state(reason,false);}
  }
  const gone=new Set(),broken=new Set(),spawns=[];
  function resetLog(){gone.clear();broken.clear();spawns.length=0;}
  function damage(){
    const batch=[];
    D.structures.forEach((s,i)=>s.pieces.forEach((pc,j)=>{
      if(!pc.state)return;
      const id=i+':'+j;if(!broken.has(id)){broken.add(id);batch.push([i,j]);}
    }));
    if(batch.length)send('damage',batch);
  }
  function remove(ids){
    const set=new Set(ids);
    for(const g of [...map.things])if(set.has(g.userData.mapId)){gone.add(g.userData.mapId);network.remove(g);}
  }
  function spawn([type,x,z,seed]){
    if(!Object.hasOwn(G.SPAWNABLE,type)||![x,z,seed].every(Number.isFinite))return;
    spawns.push([type,x,z,seed]);network.spawn(type,x,z,seed);
  }
  function ready(){
    online=true;clearTimeout(timer);lastSeen=Date.now();base=editor.doc();
    state((host?'Hosting ':'Joined ')+name.value+' · 2/2');map.start();
  }
  function switchMode(edit){
    transition=true;other=null;root.visible=false;clearGhost();
    try{
      if(edit&&!editor.active){setOpen(true);editor.open();resetLog();}
      else if(!edit&&editor.active)setOpen(false);
      if(edit&&!host&&diffMap(editor.doc(),shared))apply(shared,false);   // start from what the host has
      base=editor.doc();
      if(host)share(base,0);
    }finally{transition=false;}
  }
  function request(edit){
    if(transition||!online)return false;
    if(!edit&&pending===null)editor.finish?.();
    if(waiting||pending!==null)return true;
    pending=edit;editor.notice?.('Waiting for the other player…');send('invite',edit);state('Waiting for the other player…');
    return true;
  }
  function change(){
    if(!online||applying||!editor.active)return;
    const next=editor.doc();
    if(host)share(next,0);
    else{const edit=diffMap(base,next);if(edit)send('edit',{edit,seq:++sent});}
    base=next;
  }
  // The host tells the other player only what has changed since it last told them.
  function share(doc,ack){
    const patch=diffMap(shared,doc);
    if(patch||ack)send('sync',{patch,ack});
    shared=doc;
  }
  let sent=0,ack=0;
  function apply(doc,record){
    applying=true;
    try{editor.receive(doc,record);base=editor.doc();}finally{applying=false;}
  }
  function message({type,data:d}){
    lastSeen=Date.now();
    if(type==='bye'){disconnect('Other player left · Solo',false);return;}
    if(type==='ping')return;
    if(!online){
      if(type==='world'&&!host){
        solo={doc:editor.doc(),stack:editor.stack(),pos:[st.p.x,st.p.z],level:st.lvl,paused:G.TUNE.paused};
        editor.stackSet([[],[]]);editor.receive(d.doc);G.teleport(d.x+4,d.z);
        for(const s of d.spawns)spawn(s);
        const live=new Set(d.live);
        remove(map.things.map(g=>g.userData.mapId).filter(id=>id&&!live.has(id)));
        ready();shared=base;send('ready');
      }
      return;
    }
    if(type==='ready'&&host){broken.clear();damage();return;}
    if(type==='presence'){presence(d);return;}
    if(type==='invite'&&typeof d==='boolean'){
      const reply=yes=>{
        if(!yes){send('decline');const token=serial;setTimeout(()=>{if(serial===token)disconnect('Left session · Solo',false)},250);return;}
        if(!d)editor.finish?.();send('accept',d);pending=null;switchMode(d);
      };
      if(pending===d)reply(true);
      else ask(d?'Join the other player in World Edit? No leaves the session.':'Finish editing and play together? No leaves the session.',reply);
      return;
    }
    if(type==='decline'||type==='accept'){
      if(pending===null)return;
      const mode=pending;pending=null;
      if(type==='decline')disconnect('Other player declined · Solo',true);
      else state('Connected · 2/2');
      switchMode(mode);return;
    }
    if(type==='sync'&&!host){
      shared=patchMap(shared,d.patch);ack=Math.max(ack,d.ack);
      if(editor.active&&ack>=sent&&diffMap(editor.doc(),shared))apply(shared,false);
      return;
    }
    if(editor.active){
      if(type==='edit'&&host){
        apply(patchMap(editor.doc(),d.edit),true);share(base,d.seq);
      }else if(type==='history'&&host){editor.history(d);base=editor.doc();share(base,0);}
      return;
    }
    if(type==='activity'&&!host)network.follow(d,gone);
    if(type==='gone')remove(d);
    if(type==='spawn')spawn(d);
    if(type==='model'&&G.models.ids.includes(d[0])&&d[2].every(Number.isFinite)&&Number.isInteger(d[3]))network.spawnModel(...d);
    if(type==='reset'){resetLog();if(d)G.resetAll();else G.resetEnvironment();}
    if(type==='damage')for(const [i,j] of d){
      const pc=D.structures[i]?.pieces[j];if(pc){broken.add(i+':'+j);if(!pc.state)D.breakPiece(pc);}
    }
  }
  function wire(c,run){
    if(run!==serial||conn){c.close();return;}
    conn=c;
    c.on('open',()=>{
      if(run!==serial)return;
      if(host){
        if(editor.active){disconnect('Leave the editor before hosting.');return;}
        ask('Someone wants to join '+name.value+'. Accept only if you are expecting your partner.',yes=>{
          if(!yes){disconnect('Join declined');return;}
          ready();shared=base;
          send('world',{doc:base,x:st.p.x,z:st.p.z,spawns,live:map.things.map(g=>g.userData.mapId).filter(Boolean)});
        });
      }else state('Waiting for the host to accept…');
    });
    c.on('data',msg=>{
      if(run!==serial)return;
      try{
        if(msg?.type==='presence'||msg?.type==='ping'||msg?.type==='bye')message(msg);
        else if(editor.busy||inbox.length)inbox.push(msg);
        else message(msg);
      }catch(e){console.warn(e);disconnect('Session data error · Solo');}
    });
    c.on('close',()=>{if(run===serial)disconnect('Connection closed · Solo',false)});
    c.on('error',()=>{if(run===serial)disconnect('Connection failed · Solo',false)});
  }
  async function connect(asHost){
    const slug=name.value.trim().toLowerCase().replace(/\s+/g,'-');
    if(!/^[a-z0-9][a-z0-9-]{2,39}$/.test(slug)){tried=name.value.trim();state('Use 3–40 letters, numbers or hyphens.',false);return;}
    name.value=tried=slug;host=asHost;name.disabled=true;name.blur();sent=ack=0;resetLog();
    const run=++serial,id='tornado-map-v3-'+slug;
    state(host?'Opening server…':'Finding server…');
    timer=setTimeout(()=>{if(run===serial&&!online)disconnect('Connection timed out · Check the server name or network.')},45000);
    try{
      const Peer=await peerLibrary();if(run!==serial)return;
      peer=new Peer(host?id:undefined,{secure:true});
      peer.on('error',e=>{
        if(run!==serial||online&&conn?.open)return;
        disconnect(({'peer-unavailable':'Server not found','unavailable-id':'Name already hosted · Press Go to join it','network':'Signalling unavailable'})[e.type]||'Could not connect · '+e.type);
      });
      peer.on('connection',c=>{if(host)wire(c,run);else c.close()});
      peer.on('open',()=>{
        if(run!==serial)return;
        if(host){clearTimeout(timer);state('Hosting '+slug+' · Waiting for a player');}
        else wire(peer.connect(id,{reliable:true}),run);
      });
    }catch(e){if(run===serial)disconnect(e.message);}
  }
  function frame(dt,now){
    if(!online)return;
    if(Date.now()-lastSeen>60000){disconnect('Connection lost · Solo');return;}
    try{
      while(inbox.length&&!editor.busy&&online)message(inbox.shift());
      if(!online)return;
      render(dt,now);
      if(!editor.active)network.ease(dt);
      if(now-lastSent>=38){
        lastSent=now-lastSent>80?now:lastSent+38;   // about 26 a second, whatever the frame rate
        const edit=editor.presence();
        send('presence',{at:Math.round(now),edit,pos:edit?.eye||[st.p.x,st.base,st.p.z],level:st.vis});
      }
      if(!editor.active&&now-lastScan>400){lastScan=now;damage();if(host&&network.activity)send('activity',network.activity());}
    }catch(e){console.warn(e);disconnect('Connection interrupted · Solo');}
  }
  addEventListener('pagehide',()=>{if(conn)send('bye')});
  const localSpawn=G.spawnAt;
  G.spawnAt=(type,x,z)=>{
    if(!online)return localSpawn(type,x,z);
    const d=[type,x,z,1+Math.floor(Math.random()*1e8)];spawn(d);send('spawn',d);
  };
  const localModel=G.models.spawn;
  G.models.spawn=(id,v)=>{
    if(!online)return localModel(id,v);
    const d=[id,{variant:v?.variant,seed:v?.seed},network.modelSpot(),1+Math.floor(Math.random()*1e8)];
    network.spawnModel(...d);send('model',d);
  };
  return {panel,request,change,frame,
    removed(id){if(online&&!gone.has(id)){gone.add(id);send('gone',[id]);}},
    reset(all){if(online){resetLog();send('reset',all)}},
    history(dir){send('history',dir)},
    get guest(){return online&&!host||!!solo},get connected(){return online},get prompting(){return !!waiting}
  };
}
