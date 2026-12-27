import * as THREE from 'three';

// ---------- Look: the renderer's last steps, and the lighting around them ----------
// The game is drawn small (a few hundred pixels tall), then this pass scales it up with hard pixels, cuts each
// colour to 16 shades and dithers between them. Two looks share that pipeline:
//  - classic: exactly the original pass (4x4 Bayer dither, flat hemisphere light, hard shadows), kept as a
//    baseline to compare against and to fall back to;
//  - enhanced: modern light on the same retro pixels. Ambient occlusion from the depth buffer (dark where things
//    meet the ground and in corners), a thin ink line round silhouettes, aerial perspective (distant things paler
//    and cooler), a colour grade (cool shade, warm light, a soft shoulder for highlights), a lower warmer sun with
//    soft-edged shadows, a sky that glows towards the sun, broken-up ground, and blue-noise dither (no
//    repeating cross-hatch).
// Everything is worked out on the low-resolution image, so it costs little and stays chunky.

// a 64 x 64 blue-noise threshold map (void and cluster), one byte a texel
const BLUE = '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';


// A seamless 32 m detail tile. The channels store changes in brightness,
// never replacement colours. Generate once and let mipmaps filter the tiny
// strokes as the camera rises. This uses no draws from the game RNG.
function terrainDetail() {
  const size=512, mask=size-1, data=new Uint8Array(size*size*4);
  let seed=939173;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const noise=Array.from({length:65536},rand);
  function field(x,y,n){
    x*=n/size; y*=n/size;
    const a=Math.floor(x), b=Math.floor(y);
    const i=a&(n-1), j=b&(n-1), k=(a+1)&(n-1), l=(b+1)&(n-1);
    let u=x-a, v=y-b;
    u*=u*(3-2*u); v*=v*(3-2*v);
    return (noise[i+256*j]*(1-u)+noise[k+256*j]*u)*(1-v)
      +(noise[i+256*l]*(1-u)+noise[k+256*l]*u)*v-.5;
  }
  const clampByte=v=>Math.min(255,Math.max(0,Math.round(v)));
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=4*(x+y*size), band=field(x,y,8), patch=field(x,y,16);
    const fleck=field(x,y,64), grit=rand()-.5;
    const layers=band*.5+patch*.32+fleck*.18;
    const ripple=Math.sin((y*29/size+band*.68+patch*.17)*Math.PI*2);
    const wind=field(x,2*y,32);
    data[i]=clampByte(128+Math.round((layers+.34*wind)*8)*9+grit*7);
    data[i+1]=clampByte(128+layers*51+grit*14+
      (ripple>.77?30:ripple<-.63?-27:0)*Math.max(0,Math.min(1,patch*2+.45)));
    data[i+2]=clampByte(128+layers*78+field(x+patch*9,y+band*8,32)*48+fleck*33+grit*21);
    data[i+3]=clampByte(128+Math.round(layers*10)*11+fleck*37+grit*24);
  }
  function mark(channel,x,y,amount){
    const i=4*((Math.round(x)&mask)+size*(Math.round(y)&mask))+channel;
    data[i]=clampByte(data[i]+amount);
  }
  // Bent grass tufts in uneven colonies. The small dark base connects
  // the split tips and makes the silhouette readable at prairie scale.
  for(let n=0;n<135;n++){
    const cx=rand()*size, cy=rand()*size, lean=rand()*.8-.15;
    for(let k=0;k<9;k++){
      const x=cx+24*(rand()+rand()-1), y=cy+14*(rand()+rand()-1);
      const h=2+rand()*5;
      for(let i=-2;i<=2;i++)mark(0,x+i,y,-51);
      for(let blade=-1;blade<=1;blade++){
        const length=h*(blade===0?1:.74);
        for(let j=1;j<=length;j++){
          const px=x+j*(lean+blade*.51);
          mark(0,px,y-j,-49);
          mark(0,px+1,y-j,j>length*.56?70:23);
        }
      }
    }
  }
  // Paired light and shade on small stones, then broken needles and twigs.
  for(let n=0;n<1950;n++){
    const c=n<400?1:n<900?2:3, x=rand()*size,y=rand()*size;
    const w=1+Math.floor(rand()**3*5);
    for(let j=0;j<w;j++){
      mark(c,x+j,y,59);mark(c,x+j,y+1,-68);
      if(w>3 && j>0 && j<w-1)mark(c,x+j,y-1,34);
    }
  }
  for(let n=0;n<1030;n++){
    const x=rand()*size,y=rand()*size,angle=rand()*Math.PI;
    const dx=Math.cos(angle),dy=Math.sin(angle), len=3+rand()**2*11;
    for(let i=0;i<len;i++){
      mark(3,x+i*dx,y+i*dy,-65);
      if(i<len*.65)mark(3,x+i*dx+dy,y+i*dy-dx,37);
    }
  }
  // Neutral average even when distant mip levels collapse to one texel.
  for(let c=0;c<4;c++){
    let sum=0;
    for(let i=c;i<data.length;i+=4)sum+=data[i];
    const offset=128-Math.round(sum/(size*size));
    for(let i=c;i<data.length;i+=4)data[i]=clampByte(data[i]+offset);
  }
  const tex=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.generateMipmaps=true;
  tex.minFilter=THREE.LinearMipmapLinearFilter;
  tex.magFilter=THREE.NearestFilter;
  tex.needsUpdate=true;
  return tex;
}

// Tileable fans of angular gravel. Red is the stone mask, green the lit
// facet and blue the shadow at its foot. Mipmaps soften it from a distance.
function gravelDetail(){
  const n=512,data=new Uint8Array(n*n*4);
  let seed=140714;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let fan=0;fan<260;fan++){
    const x=rand()*n,z=rand()*n,dir=rand()*6.283;
    for(let k=0;k<26;k++){
      const d=rand(),a=dir+(rand()-.5)*2.9;
      const cx=x+d*32*Math.cos(a),cz=z+d*32*Math.sin(a);
      const r=1+(1-d)*rand()**2*6,tilt=rand()-.5,shade=.48+.49*rand();
      for(let j=-8;j<=9;j++)for(let i=-9;i<=9;i++){
        const u=(i+j*tilt)/r,v=j/(r*.76);
        const q=(Math.round(cx+i)&511)+n*(Math.round(cz+j)&511);
        const edge=Math.max(Math.abs(u),Math.abs(v),.71*Math.abs(u-v),.8*Math.abs(u+v));
        if(edge<1){
          data[q*4]=255;data[q*4+1]=255*shade*(v+.52*u<.13?1:.46);data[q*4+2]=0;
        }else if(edge<1.42 && v>.2 && !data[q*4])data[q*4+2]=178;
      }
    }
  }
  const tex=new THREE.DataTexture(data,n,n,THREE.RGBAFormat);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.generateMipmaps=true;tex.minFilter=THREE.LinearMipmapLinearFilter;
  tex.needsUpdate=true;
  return tex;
}

export function createLook({ renderer, scene, camera, rt, sun, hemi, sky, groundMats, paintWeights, prairie, SUN_DIR, onSun }) {
  const bytes = Uint8Array.from(atob(BLUE), (c) => c.charCodeAt(0));
  const blue = new THREE.DataTexture(bytes, 64, 64, THREE.RedFormat, THREE.UnsignedByteType);
  blue.wrapS = blue.wrapT = THREE.RepeatWrapping;
  blue.minFilter = blue.magFilter = THREE.NearestFilter;
  blue.needsUpdate = true;

  rt.depthTexture = new THREE.DepthTexture(4, 4);
  const aoRT = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = (mat) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat)); return s; };
  const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';

  // hemisphere samples for the occlusion, denser near the middle
  const kernel = [];
  for (let i = 0; i < 12; i++) {
    const a = i * 2.39996, u = 0.2 + 0.8 * ((i * 0.618034) % 1), r = Math.sqrt(1 - u * u);
    const s = 0.25 + 0.75 * ((i + 1) / 12) ** 2;
    kernel.push(new THREE.Vector3(Math.cos(a) * r * s, Math.sin(a) * r * s, u * s));
  }
  const common = { tDepth: { value: rt.depthTexture }, tBlue: { value: blue }, res: { value: new THREE.Vector2(4, 4) }, near: { value: camera.near }, far: { value: camera.far } };
  const aoMat = new THREE.ShaderMaterial({
    uniforms: { ...common, proj: { value: camera.projectionMatrix }, projInv: { value: camera.projectionMatrixInverse }, radius: { value: 1.5 }, kernel: { value: kernel } },
    vertexShader: VS,
    fragmentShader: `
      uniform sampler2D tDepth, tBlue; uniform vec2 res; uniform mat4 proj, projInv; uniform float radius; uniform vec3 kernel[12];
      varying vec2 vUv;
      vec3 viewAt(vec2 uv) { float d = texture2D(tDepth, uv).r; vec4 v = projInv * vec4(uv * 2. - 1., d * 2. - 1., 1.); return v.xyz / v.w; }
      void main() {
        float d = texture2D(tDepth, vUv).r;
        if (d >= 0.99999) { gl_FragColor = vec4(1.); return; }
        vec2 px = 1. / res;
        vec3 P = viewAt(vUv), R = viewAt(vUv + vec2(px.x, 0.)), L = viewAt(vUv - vec2(px.x, 0.)), U = viewAt(vUv + vec2(0., px.y)), D = viewAt(vUv - vec2(0., px.y));
        // the surface's slope from whichever neighbour is on the same surface (so edges don't smear)
        vec3 dx = abs(R.z - P.z) < abs(P.z - L.z) ? R - P : P - L;
        vec3 dy = abs(U.z - P.z) < abs(P.z - D.z) ? U - P : P - D;
        vec3 N = normalize(cross(dx, dy));
        if (dot(N, P) > 0.) N = -N;   // towards the eye, not just the screen: ground sloping away low in the view faces past it
        float a = texture2D(tBlue, gl_FragCoord.xy / 64.).r * 6.2831853;
        vec3 rv = vec3(cos(a), sin(a), 0.);
        vec3 T = normalize(rv - N * dot(rv, N)), B = cross(N, T);
        float occ = 0.;
        for (int i = 0; i < 12; i++) {
          vec3 k = kernel[i], S = P + (T * k.x + B * k.y + N * k.z) * radius;
          vec4 o = proj * vec4(S, 1.);
          vec2 suv = o.xy / o.w * .5 + .5;
          float sz = viewAt(suv).z;
          float near = smoothstep(0., 1., radius / max(abs(P.z - sz), 1e-3));
          occ += step(S.z + radius * 0.04, sz) * near;
        }
        float ao = 1. - occ / 12.;
        gl_FragColor = vec4(ao, ao, ao, 1.);
      }`,
    depthTest: false, depthWrite: false,
  });
  const aoScene = quad(aoMat);

  const post = new THREE.ShaderMaterial({
    uniforms: { ...common, tex: { value: rt.texture }, tAO: { value: aoRT.texture }, dither: { value: 1 }, ditherAmt: { value: 1 }, enh: { value: 1 }, blueOn: { value: 1 }, camD: { value: 40 }, aoAmt: { value: 1 } },
    vertexShader: VS,
    fragmentShader: `
      #include <packing>
      uniform sampler2D tex, tDepth, tAO, tBlue; uniform vec2 res; uniform float dither, ditherAmt, enh, blueOn, near, far, camD, aoAmt;
      varying vec2 vUv;
      float b2(vec2 v){ return fract(v.x*.5 + v.y*v.y*.75); }
      float bayer(vec2 p){ p=floor(p); return b2(mod(floor(p*.5),2.))*.25 + b2(mod(p,2.)); }
      float linZ(vec2 uv) { return -perspectiveDepthToViewZ(texture2D(tDepth, uv).r, near, far); }
      // highlights roll off softly instead of clipping flat (the mid-tones are left as they were)
      vec3 shoulder(vec3 c) { vec3 k = max(c - 0.78, 0.); return min(c, 0.78) + 0.22 * (1. - exp(-k / 0.22)); }
      void main(){
        vec4 shot = texture2D(tex, vUv); vec3 c = max(shot.rgb, 0.);
        float clear = clamp(shot.a, 0., 1.);   // less than 1 behind the tornado's dust (funnel.js): what's drawn from depth mustn't show through it
        if (enh > .5) {
          vec2 px = 1. / res;
          float d = texture2D(tDepth, vUv).r;
          if (d < 0.99999) {
            float z = linZ(vUv);
            // occlusion, smoothed over the neighbours on the same surface
            float s = 0., w = 0.;
            for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
              vec2 o = vec2(float(i), float(j)) * px;
              float ww = step(abs(linZ(vUv + o) - z), z * 0.03 + 0.15);
              s += texture2D(tAO, vUv + o).r * ww; w += ww;
            }
            c *= mix(1., s / max(w, 1.), aoAmt * clear);
            // aerial perspective: further off, paler, cooler, less saturated
            float f = smoothstep(camD * 1.5, camD * 7., z) * clear;
            // a thin dark line round anything standing in front of something much further away (up close only)
            float zf = max(max(linZ(vUv + vec2(px.x, 0.)), linZ(vUv - vec2(px.x, 0.))), max(linZ(vUv + vec2(0., px.y)), linZ(vUv - vec2(0., px.y))));
            c *= 1. - 0.2 * smoothstep(0.1, 0.25, (zf - z) / z) * (1. - f) * clear;
            float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
            c = mix(c, mix(vec3(l), c, 0.6) * vec3(0.94, 0.98, 1.05) + vec3(0.03, 0.035, 0.045), f * 0.28);
          }
          // grade: shade a touch cool, sunlight a touch warm, a little more colour, soft highlights
          float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
          c *= mix(vec3(0.93, 0.97, 1.07), vec3(1.03, 1.0, 0.96), smoothstep(0.03, 0.55, l));
          c = mix(vec3(l), c, 1.03);
          c = shoulder(max(c, 0.));
        }
        c = pow(c, vec3(1./2.2));
        float L = 15.;                                   // 16 shades per channel
        float t = blueOn > .5 ? texture2D(tBlue, gl_FragCoord.xy / 64.).r : bayer(gl_FragCoord.xy);
        // ditherAmt 1 = the original full-step dither; lower leaves flat colours flat and only patterns the edges between shades
        if (dither > .5) c = floor(c*L + .5 + (t - .5) * .9 * ditherAmt) / L;
        gl_FragColor = vec4(c, 1.);
      }`,
    depthTest: false, depthWrite: false,
  });
  const postScene = quad(post);

  // ---- the two lighting rigs ----
  const RIGS = {
    classic: { hemiSky: 0xdfe6f4, hemiGround: 0x8a7448, hemi: 1.5, sunCol: 0xfff2d6, sun: 2.3, dir: [0.6, 1.6, 0.4], shadow: THREE.BasicShadowMap, map: 1024 },
    enhanced: { hemiSky: 0xcddaf0, hemiGround: 0x8e6c42, hemi: 1.0, sunCol: 0xffe4bc, sun: 3.15, dir: [0.85, 1.2, 0.5], shadow: THREE.PCFShadowMap, map: 1024 },
  };

  // the sky: the same bands, plus (enhanced) a warm glow low in the sky towards the sun
  const skyCol = sky.geometry.attributes.color, classicSky = skyCol.array.slice(), glowSky = classicSky.slice();
  {
    const p = sky.geometry.attributes.position, v = new THREE.Vector3(), warm = new THREE.Color(0xfff0d2), c = new THREE.Color();
    const az = new THREE.Vector2(RIGS.enhanced.dir[0], RIGS.enhanced.dir[2]).normalize();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      if (v.y < 0.01) continue;
      const h = Math.hypot(v.x, v.z) || 1, toward = Math.max(0, (v.x * az.x + v.z * az.y) / h);
      const g = toward ** 3 * (1 - v.y) ** 3 * 0.5 + (1 - v.y) ** 6 * 0.12;
      c.fromArray(classicSky, i * 3).lerp(warm, g);
      if (v.y > 0.5) c.multiplyScalar(1 - (v.y - 0.5) * 0.12);   // a deeper blue overhead
      c.toArray(glowSky, i * 3);
    }
  }

  // the ground. The open prairie is painted here from its own palette (world.js): golden grass in a few tones, greener
  // draws and dirt patches as organic shapes with crisp edges, where the classic look has a square to a colour.
  // All the ground is then broken up into broad light and dark patches (posterised, so the edges stay crisp) and,
  // up close, stippled with darker and lighter specks of grass (fading out before they'd turn into pixel noise).
  const detail = { value: 1 }, terrain = terrainDetail(), gravelMap=gravelDetail();
  const glsl = (hex) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
  const [G0, G1, G2, G3] = prairie.grass.slice(0, 4).map(glsl), GREEN = glsl(prairie.green), D0 = glsl(prairie.dirt[0]), D1 = glsl(prairie.dirt[1]);
  groundMats.forEach((m, n) => {
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => {
      prev?.call(m, sh, r);
      sh.uniforms.uPaint=paintWeights;sh.uniforms.uHills=paintWeights.hills;
      sh.uniforms.uDetail = detail;
      sh.uniforms.uTerrain = {value:terrain};
      sh.uniforms.uGravel={value:gravelMap};
      const terrainPosition=m.userData.outcrop
        ? (m.vertexColors?'vWPos=(modelMatrix*vec4(transformed,1.)).xyz; vKind=5.;':'vWPos=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz; vKind=5.;')
        : 'vWPos=(modelMatrix*vec4(transformed,1.)).xyz; vKind=landKind;';
      sh.vertexShader = 'attribute float landKind; varying float vKind; varying vec3 vWPos;\n'
        + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n'+terrainPosition);
      sh.fragmentShader = 'uniform sampler2D uGravel; uniform sampler2D uHills; uniform sampler2D uPaint; uniform float uDetail; uniform sampler2D uTerrain; varying float vKind; varying vec3 vWPos;\n'
        + 'float gHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n'
        + 'float gNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(gHash(i), gHash(i+vec2(1,0)), f.x), mix(gHash(i+vec2(0,1)), gHash(i+vec2(1,1)), f.x), f.y); }\n'
        + sh.fragmentShader.replace('void main() {', `
        vec3 surfaceTint(vec3 tint, float kind){
          if (uDetail > .5) {
            vec2 gp = vWPos.xz;
            float dist = length(cameraPosition - vWPos);
            // Sample in metres so adjoining tiles meet exactly. Mipmaps
            // suppress shimmer at grazing angles and when zooming out.
            vec2 bend = vec2(gNoise(gp/17.+3.),gNoise(gp/17.+41.))-.5;
            vec2 uv = gp + bend*2.8 + vec2(.37,-.48)*vWPos.y*smoothstep(4.5,5.,kind);
            vec4 fine = texture2D(uTerrain,uv/32.) - vec4(128./255.);
            vec4 mid = texture2D(uTerrain,(uv+vec2(7.,vWPos.y*.94))/73.) - vec4(128./255.);
            float grass = fine.r*.96 + mid.r*.51;
            float litter = fine.a*.9 + mid.a*.58;
            float sand = fine.g*.69 + mid.g*.37;
            float relief = litter;
            bool woodland = kind > 3.5 && kind < 5.5;
            vec3 beach = mix(${glsl(0xdfcb9d)}, ${glsl(0xd9c593)}, smoothstep(.3,.7,gNoise(gp/22.)));
            bool dry = kind > 1.5 && kind < 2.5;   // the grass between the prairie and the beach: painted like the prairie, giving way to sand
            if ((kind > .5 && kind < 1.5) || woodland || dry) {
              vec2 q = gp + bend * 14.;
              vec3 g = gNoise(q / 8.) < .5 ? ${G2} : ${G3};   // (two tones: a run of in-between ones drew thin lines along the edges)
              float green = gNoise(q / 34. + 70.) * .7 + gNoise(q / 9. + 90.) * .3;
              float dirt = gNoise(q / 23. + 20.) * .62 + gNoise(q / 6. + 40.) * .38;
              if (green > .78) g = ${GREEN};
              if (dirt > .8) g = dirt > .83 ? ${D0} : ${D1};
              float forest = woodland ? clamp((kind-4.)*2.,0.,1.) : 0.;
              float cover = smoothstep(0.,1.,forest+bend.y*forest*(1.-forest));
              tint = mix(g,tint,cover);
              float floorDetail = mix(grass,litter,smoothstep(-.4,.3,bend.x+.13));
              relief = mix(mix(grass,litter,smoothstep(.76,.82,dirt)),floorDetail,cover);
              if (dry) {
                float coast = smoothstep(${prairie.dryZ.toFixed(1)},${prairie.beachZ.toFixed(1)},gp.y+bend.x*6.);
                tint = mix(g, beach, coast);
                relief = mix(relief,sand,coast);
              }
              if(kind>4.5){
                float stone=clamp(2.*(kind-4.5),0.,1.);
                // Jagged fingers of turf, scree and fine gravel interrupt
                // the rock edge, independent of triangle orientation.
                float fault=gNoise((gp+bend*6.)/4.1)-.5;
                float edge=stone+4.*stone*(1.-stone)*(.45*fault+.72*mid.b+.42*fine.a);
                float exposed=smoothstep(.21,.78,edge);
                float gravel=4.*stone*(1.-stone);
                tint+=(exposed-stone)*vec3(-.078,-.082,.042);
                relief=mix(relief,mid.b*1.48+fine.b*.92,exposed)+gravel*(fine.a+.48*mid.a);
                if(stone<1. && dist<185.){
                  vec3 chips=texture2D(uGravel,(gp+1.4*bend)/24.).rgb;
                  float apron=gravel*(1.-smoothstep(75.,185.,dist))*smoothstep(-.58,.15,fault+mid.a);
                  tint=mix(tint,vec3(.209,.174,.135),apron*(.24+.54*chips.r));
                  relief+=apron*((chips.g-.53*chips.r)*1.36-.42*chips.b+.76*fine.b);
                }
                // Continuous mineral mottling, shared across the hill and its rocks.
                vec2 mineral=gp+vec2(.53,-.71)*vWPos.y;
                float weather=gNoise(mineral/17.+bend)-.5;
                tint*=1.+exposed*(weather*.23+fault*.09);
              }
            } else if(kind > 5.5) {
              relief = sand*.48 + mid.b*.13;

            } else if(kind > 1.5) {
              relief = sand;
              if (kind < 3.5 && gp.y > ${prairie.beachZ.toFixed(1)}) tint = mix(beach, tint, smoothstep(${prairie.beachZ.toFixed(1)},${(prairie.beachZ+14).toFixed(1)},gp.y+bend.x*6.));   // (no line where the sand begins)
            }
            float big = floor(gNoise(gp / 13.) * 5.) / 4. - .5, wide = gNoise(gp / 55. + 7.) - .5;
            float detailLight = clamp(relief,-.38,.34)*(1.-smoothstep(48.,165.,dist));
            tint *= 1. + big * .045 + wide * .08 + detailLight;
          }
          return tint;
        }
        void main() {`).replace('#include <color_fragment>', `#include <color_fragment>
          vec3 natural=surfaceTint(diffuseColor.rgb,vKind);
          diffuseColor.rgb=natural;
          ${m.userData.outcrop?'':`
          vec4 paint=texture2D(uPaint,(vWPos.xz+1000.)/vec2(1536.,2048.));
          vec4 hills=texture2D(uHills,(vWPos.xz+1000.)/vec2(1536.,2048.));
          float coverage=dot(paint,vec4(1.))+hills.a;
          if(coverage>0.){
            vec3 layer=vec3(0.);
            if(hills.a>0.)layer+=hills.a*surfaceTint(hills.rgb,4.5);
            if(paint.r>0.)layer+=paint.r*surfaceTint(vec3(.584,.392,.102),1.);
            if(paint.g>0.)layer+=paint.g*surfaceTint(vec3(.235,.296,.084),4.36);
            if(paint.b>0.)layer+=paint.b*surfaceTint(vec3(.25,.198,.162),5.);
            if(paint.a>0.)layer+=paint.a*surfaceTint(vec3(.84,.862,.924),6.);
            diffuseColor.rgb=mix(natural,layer/coverage,min(1.,coverage));
          }`}`);
    };
    m.customProgramCacheKey = () => 'ground-detail-' + n;   // (one each: the mountains have their own haze)
    m.needsUpdate = true;
  });

  // pixelNear / pixelFar: how big the pixels are next to the original look's, with the camera close in and fully
  // zoomed out (blended in between, so a big storm's wide view stays readable); ditherAmt: dither strength (1 = original)
  const state = { enhanced: true, blue: false, pixelNear: 0.5, pixelFar: 1.1, ditherAmt: 0.7 };
  function apply() {
    const R = state.enhanced ? RIGS.enhanced : RIGS.classic;
    hemi.color.setHex(R.hemiSky); hemi.groundColor.setHex(R.hemiGround); hemi.intensity = R.hemi;
    sun.color.setHex(R.sunCol); sun.intensity = R.sun;
    SUN_DIR.set(...R.dir); onSun?.();
    if (renderer.shadowMap.type !== R.shadow || sun.shadow.mapSize.x !== R.map) {
      renderer.shadowMap.type = R.shadow;
      sun.shadow.mapSize.set(R.map, R.map);
      sun.shadow.map?.dispose(); sun.shadow.map = null;
      scene.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; });
    }
    skyCol.array.set(state.enhanced ? glowSky : classicSky); skyCol.needsUpdate = true;
    detail.value = state.enhanced ? 1 : 0;
    post.uniforms.enh.value = state.enhanced ? 1 : 0;
    post.uniforms.blueOn.value = state.enhanced && state.blue ? 1 : 0;
  }
  apply();

  return {
    state,
    // zt: 0 with the camera close in, 1 fully zoomed out
    pixelScale: (zt) => (state.enhanced ? Math.max(0.5, state.pixelNear + (state.pixelFar - state.pixelNear) * zt) : 1),
    set(opts) { Object.assign(state, opts); apply(); },
    setDither(on) { post.uniforms.dither.value = on ? 1 : 0; },
    resize(w, h) { aoRT.setSize(w, h); common.res.value.set(w, h); },
    render(camD) {
      renderer.setRenderTarget(rt);
      renderer.render(scene, camera);
      if (state.enhanced) {
        aoMat.uniforms.radius.value = Math.min(6, Math.max(1, camD * 0.05));
        post.uniforms.camD.value = camD;
        common.near.value = camera.near; common.far.value = camera.far;
        renderer.setRenderTarget(aoRT);
        renderer.render(aoScene, postCam);
      }
      post.uniforms.ditherAmt.value = state.enhanced ? state.ditherAmt : 1;
      renderer.setRenderTarget(null);
      renderer.render(postScene, postCam);
    },
  };
}
