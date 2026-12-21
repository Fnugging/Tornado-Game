// Two peers. The host orders edits and owns the shared undo history.
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function mergeEdit(current,base,next){
  const map=new Map(current.items.map(o=>[o.uid,o])),before=new Map(base.items.map(o=>[o.uid,o]));
  const after=new Map(next.items.map(o=>[o.uid,o]));
  for(const id of before.keys())if(!after.has(id))map.delete(id);
  for(const [id,o] of after)if(!equal(o,before.get(id)))map.set(id,o);
  const changes={...current.changes};
  for(const id of new Set([...Object.keys(base.changes),...Object.keys(next.changes)])){
    if(!equal(base.changes[id],next.changes[id])){
      if(next.changes[id])changes[id]=next.changes[id];else delete changes[id];
    }
  }
  const terrain=equal(base.terrain,next.terrain.slice(0,base.terrain.length))?
    current.terrain.concat(next.terrain.slice(base.terrain.length)):next.terrain;
  return {...current,items:[...map.values()],changes,terrain,spawn:equal(base.spawn,next.spawn)?current.spawn:next.spawn};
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
  let base,pending=null,inbox=[],lastSent=0,lastScan=0,other=null;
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
  let ghost,key='';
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
    other=p;target.fromArray(p.pos);if(!root.visible)orb.position.copy(target);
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
    ghost.position.set(o.x,o.y,o.z);ghost.rotation.set(o.pitch*Math.PI/180,o.yaw*Math.PI/180,o.roll*Math.PI/180,'YXZ');
  }
  function render(dt,now){
    if(!other||!root.visible)return;
    orb.position.lerp(target,1-Math.exp(-18*dt));
    orb.visible=G.camera.position.distanceTo(orb.position)>1;
    orb.scale.setScalar(Math.max(.65,G.camera.position.distanceTo(orb.position)*.013));
    if(!storm.visible)return;
    const [w,height]=network.dimensions(other.level);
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
    const c=conn,p=peer;conn=peer=null;online=false;pending=null;inbox=[];other=null;waiting=null;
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
      base=editor.doc();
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
    if(equal(base,next))return;
    if(host)send('sync',{doc:next,ack:0});
    else send('edit',{base,next,seq:++sent});
    base=next;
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
        ready();send('ready');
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
    if(editor.active){
      if(type==='edit'&&host){
        apply(mergeEdit(editor.doc(),d.base,d.next),true);
        send('sync',{doc:base,ack:d.seq});
      }else if(type==='sync'&&!host){
        ack=Math.max(ack,d.ack);if(ack>=sent)apply(d.doc,false);
      }else if(type==='history'&&host){editor.history(d);send('sync',{doc:editor.doc(),ack:0});}
      return;
    }
    if(type==='activity'&&!host)network.follow(d,gone);
    if(type==='gone')remove(d);
    if(type==='spawn')spawn(d);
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
          ready();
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
    const run=++serial,id='tornado-map-v2-'+slug;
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
      if(now-lastSent>65){
        lastSent=now;
        const edit=editor.presence();
        send('presence',{edit,pos:edit?.eye||[st.p.x,st.base,st.p.z],level:st.vis});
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
  return {panel,request,change,frame,
    removed(id){if(online&&!gone.has(id)){gone.add(id);send('gone',[id]);}},
    reset(all){if(online){resetLog();send('reset',all)}},
    history(dir){send('history',dir)},
    get guest(){return online&&!host||!!solo},get connected(){return online},get prompting(){return !!waiting}
  };
}
