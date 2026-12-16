// ---------- the first-person hand: a pixel-built arm and held item, animated and drawn in their own pass ----------
// Everything in the hand is built from 1/16-block voxels, so the arm, the tools and the blocks share the world's pixel grid.
// The hand has its own camera with a fixed field of view and is drawn after the world with a cleared depth buffer,
// so it never clips into walls and keeps its size when the FOV setting or sprint zoom changes.
const handScene=new THREE.Scene(),handCam=new THREE.PerspectiveCamera(70,1,.02,8);
const handMat=new THREE.ShaderMaterial({uniforms:{tint:{value:new THREE.Color(1,1,1)},glint:{value:0},time:{value:0}},
  vertexShader:`attribute vec3 hc;varying vec3 vc,vp;varying float vs;
void main(){vc=hc;vp=position;vec3 n=normalize(normalMatrix*normal);
 vs=.58+.42*max(dot(n,normalize(vec3(-.45,.8,.55))),0.)+.08*max(dot(n,vec3(0.,0.,1.)),0.);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform vec3 tint;uniform float glint,time;varying vec3 vc,vp;varying float vs;
void main(){vec3 c=vc*tint*vs;
 if(glint>.5){float g=fract((vp.x*.9+vp.y*.55)*.07-time*.3),h=fract((vp.x*.5-vp.y*.8)*.05+time*.21);
  c+=vec3(.5,.25,.85)*(smoothstep(.0,.08,g)*(1.-smoothstep(.08,.2,g))*.45+smoothstep(.0,.06,h)*(1.-smoothstep(.06,.14,h))*.3+.06);}
 gl_FragColor=vec4(c,1.);}`});
const glintMat=handMat.clone();glintMat.uniforms.glint.value=1;
// a voxel grid to triangles: one quad per exposed voxel face, coloured per face (color returns [r,g,b] or null for none)
const VF=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
function voxGeo(sx,sy,sz,solid,color,ox=0,oy=0,oz=0){const Pp=[],Nn=[],C=[],I=[];
  for(let z=0;z<sz;z++)for(let y=0;y<sy;y++)for(let x=0;x<sx;x++){if(!solid(x,y,z))continue;
    for(let f=0;f<6;f++){const d=VF[f],nx=x+d[0],ny=y+d[1],nz=z+d[2];
      if(nx>=0&&ny>=0&&nz>=0&&nx<sx&&ny<sy&&nz<sz&&solid(nx,ny,nz))continue;
      const c=color(x,y,z,f);if(!c)continue;
      const a=f>>1,s=f&1?0:1,u=(a+1)%3,v=(a+2)%3,b=Pp.length/3;
      for(const[du,dv]of[[0,0],[1,0],[1,1],[0,1]]){const p=[x,y,z];p[a]+=s;p[u]+=du;p[v]+=dv;Pp.push(p[0]-ox,p[1]-oy,p[2]-oz);Nn.push(d[0],d[1],d[2]);C.push(c[0]/255,c[1]/255,c[2]/255)}
      if(s)I.push(b,b+1,b+2,b,b+2,b+3);else I.push(b,b+2,b+1,b,b+3,b+2)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(Pp,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(Nn,3));
  g.setAttribute('hc',new THREE.Float32BufferAttribute(C,3));g.setIndex(I);return g}
// the arm: 4 x 4 x 12 pixels, a skin-toned forearm in the blue campus jersey sleeve with a white cuff stripe. The fist is at z = 0.
const SKIN=[214,158,118],SLEEVE=[52,112,206];
const armGeo=voxGeo(4,4,12,()=>true,(x,y,z,f)=>{const h=h3(x,y,z,f+3);let c=z>=7?SLEEVE:SKIN,k=.95+h*.09;
  if(z===7)c=[236,236,240];if(z>=8&&(x===0||x===3)&&(y===0||y===3))k*=.88;if(z<7&&f===5)k*=.9;if(z<7&&f===3)k*=.86;return[c[0]*k,c[1]*k,c[2]*k]},2,2,0);
// held-item geometry, cached per item id
function cubeItem(name){const it=ITEMS[name]||{},d=it.block&&B[it.block];return!!(d&&![7,14,15,16,17,19,31,26,25].includes(d.shape)&&!d.door&&!/pane$|bars$|^ladder$|^vine$/.test(name))}
const TOOLKIND=new Set(['sword','pickaxe','axe','shovel','hoe']);
const STICKY=/^(stick|blaze_rod|bone|fishing_rod|shears|trident|bow|crossbow|flint_and_steel|carrot_on_a_stick|torch|soul_torch|redstone_torch)$/;
function holdKind(id){if(!id)return'none';const it=ITEMS[id]||{};if(cubeItem(id))return'block';if(TOOLKIND.has(it.kind))return it.kind;if(STICKY.test(id))return'tool';return'item'}
const HGEO=new Map();
function heldGeo(id,centred){const key=centred?id+'|c':id;let g=HGEO.get(key);if(g)return g;const ck=centred?'item':holdKind(id);
  const it=ITEMS[id]||{},d=it.block&&B[it.block];
  if(cubeItem(id)){const hgt=d.slab||d.shape===2?.5:d.shape===4?.12:d.shape===5?.2:d.shape===13?.5:1,sy=Math.max(1,Math.round(16*hgt));
    const T=[texFor(d.name,0),texFor(d.name,1),texFor(d.name,2)];
    const px=(t,x,y)=>{const i=(cl(y,0,15)*16+cl(x,0,15))*4;return t[i+3]<40?null:[t[i],t[i+1],t[i+2]]};
    g=voxGeo(16,sy,16,()=>true,(x,y,z,f)=>f===2?px(T[1],x,z):f===3?px(T[2],x,z):f===0?px(T[0],15-z,15-y-(16-sy)):f===1?px(T[0],z,15-y-(16-sy)):f===4?px(T[0],x,15-y-(16-sy)):px(T[0],15-x,15-y-(16-sy)),8,sy/2,8)}
  else{const t=sprite(id,it,d),A=(x,y)=>x>=0&&y>=0&&x<16&&y<16&&t[((15-y)*16+x)*4+3]>110;
    g=voxGeo(16,16,1,(x,y)=>A(x,y),(x,y,z,f)=>{const i=((15-y)*16+x)*4,k=f<4?.8:1;return[t[i]*k,t[i+1]*k,t[i+2]*k]},ck==='item'?8:2.5,ck==='item'?8:2.5,.5)}
  g.userData.shared=1;HGEO.set(key,g);return g}
// the rig: hand (the shoulder pivot, all arm motion) > arm (reaching forward along -z) and holder (the wrist, at the fist)
const hand=new THREE.Group();hand.rotation.order='YXZ';handScene.add(hand);
const PS=.043,AL=12*PS;                           // arm pixel size in view units, arm length
const armMesh=new THREE.Mesh(armGeo,handMat);armMesh.scale.setScalar(PS);armMesh.position.set(0,0,-AL);armMesh.frustumCulled=false;
const holder=new THREE.Group();holder.rotation.order='YXZ';
const heldMesh=new THREE.Mesh(new THREE.BufferGeometry(),handMat);heldMesh.frustumCulled=false;holder.add(heldMesh);
const wrist=new THREE.Group();wrist.position.set(0,0,-AL);wrist.add(holder);hand.add(armMesh,wrist);
// rest poses: shoulder position and arm rotation (pitch up, yaw toward the middle, roll) in view space, and the item at the wrist
const POSE={
  none:{p:[.56,-.50,-.16],r:[.40,.78,-.30]},
  tool:{p:[.52,-.68,-.22],r:[.58,.30,-.02],hp:[0,.01,-.02],hr:[-.05,Math.PI/2,.05],hs:.028},
  block:{p:[.50,-.58,-.26],r:[.50,.34,-.02],hp:[0,.085,-.05],hr:[-.5,Math.PI/4-.2,0],hs:.016},
  item:{p:[.47,-.53,-.26],r:[.52,.34,-.02],hp:[0,.08,-.03],hr:[-.35,.25,.05],hs:.022}};
// swing shape per kind: [move x, lift y, thrust z, shoulder pitch, shoulder yaw, roll, wrist pitch]
// pitch is the downward chop, yaw the sweep across the body, the wrist turns the tool head into the block
const SWING={
  none:[-.12,.07,-.20,.10,.60,-.22,0],
  pickaxe:[-.14,.06,-.14,-.18,.42,-.22,-.62],
  axe:[-.12,.07,-.15,-.24,.32,-.16,-.72],
  shovel:[-.08,.04,-.26,-.12,.22,-.10,-.38],
  hoe:[-.12,.06,-.13,-.18,.36,-.20,-.58],
  sword:[-.22,.06,-.12,-.16,.85,-.45,-.38],
  tool:[-.12,.06,-.13,-.16,.38,-.22,-.5],
  block:[-.12,.06,-.14,-.16,.40,-.22,-.3],
  item:[-.12,.06,-.14,-.16,.40,-.22,-.3]};
const HS={t:9,shown:undefined,want:undefined,kind:'none',e:1,lower:false,sy:0,sp:0,impact:false};
// the swing length follows Haste and Mining Fatigue, as the attack and mining rhythm do
const swingDur=()=>(6-lvl('haste')+2*lvl('mining_fatigue'))/20;
// start a swing; a swing already past its middle restarts, so held mining keeps a steady rhythm
function swingArm(){const d=swingDur();if(HS.t<d*.5)return false;HS.t=0;HS.impact=false;return true}
function itemUsedDip(){HS.e=Math.min(HS.e,.35)}
const ease=t=>t<0?0:t>1?1:t*t*(3-2*t);
function stepHand(dt){const s=held(),id=s?s.id:null;
  // equip: lower the old item, swap at the bottom, raise the new one
  if(id!==HS.want){if(HS.want!==undefined){P.lastAtk=S.t;if(id)snd('equip')}HS.want=id}   // a new item in hand starts its attack charge from empty
  if(id!==HS.shown){HS.lower=true}
  if(HS.lower){HS.e-=dt/.1;if(HS.e<=0){HS.e=0;HS.lower=false;HS.shown=id;HS.kind=holdKind(id);
      if(id){heldMesh.geometry=heldGeo(id);heldMesh.material=glint(s)?glintMat:handMat}heldMesh.visible=!!id}}
  else HS.e=Math.min(1,HS.e+dt/.15);
  if(HS.shown===id&&s)heldMesh.material=glint(s)?glintMat:handMat;
  hand.visible=!P.third&&!P.dead&&S.on&&!(P.sleeping>0)&&!document.body.classList.contains('clean');
  const k=HS.kind,R=POSE[k==='none'?'none':k==='block'?'block':k==='item'?'item':'tool'],W=SWING[k]||SWING.item;
  // swing progress and its curves: a fast start (sqrt), an impact around a third of the way, and an eased recovery
  const d=swingDur(),t0=HS.t;HS.t+=dt;const p=HS.t<d?HS.t/d:0,sq=Math.sqrt(p);
  if(!HS.impact&&t0<d&&HS.t/d>=.32){HS.impact=true;onSwingImpact()}
  const a1=Math.sin(sq*Math.PI),a2=Math.sin(p*p*Math.PI),a3=Math.sin(p*Math.PI),a4=Math.sin(sq*Math.PI*2);
  // walking bob in step with the camera bob, and a short lag behind fast turns
  const bob=SETTINGS.bob?P.bobAmp:0,bx=Math.sin(P.bob)*.022*bob,by=-Math.abs(Math.cos(P.bob))*.03*bob;
  const kk=Math.min(1,dt*14);HS.sy+=(player.yaw-HS.sy)*kk;HS.sp+=(player.pitch-HS.sp)*kk;
  const lagY=cl(player.yaw-HS.sy,-.25,.25)*.35,lagP=cl(player.pitch-HS.sp,-.25,.25)*.35;
  const eq=1-ease(HS.e);
  let px=R.p[0]+W[0]*a1+bx,py=R.p[1]+W[1]*a4+by-eq*.55,pz=R.p[2]+W[2]*a3;
  let rx=R.r[0]+W[3]*a1+lagP,ry=R.r[1]+W[4]*a1+lagY,rz=R.r[2]+W[5]*a2+Math.sin(P.bob)*.03*bob;
  // using items: eating and drinking bring the item to the mouth, bows and crossbows are drawn, shields raised
  let wr=0;const use=(q,u)=>{px=lerp(px,q[0],u);py=lerp(py,q[1],u);pz=lerp(pz,q[2],u);rx=lerp(rx,q[3],u);ry=lerp(ry,q[4],u);rz=lerp(rz,q[5],u);wr=lerp(wr,q[6]||0,u)};
  if(P.using==='eat'||P.using==='drink'){const u=Math.min(1,P.useT/.25),j=P.useT>.25?Math.abs(Math.cos(P.useT*14))*.03:0;use([.26,-.58+j,-.1,.95,.75,.2,.4],u)}
  else if(P.using==='bow'||P.using==='crossbow'||P.using==='trident'){const u=Math.min(1,P.useT/.2),pull=Math.min(1,P.useT/(P.using==='crossbow'?crossTime():1)),sh=pull>=1?Math.sin(S.t*60)*.004:0;
    use(P.using==='trident'?[.4,-.5+sh,-.05+pull*.1,.9,.2,-.1,-.3]:[.32+sh,-.62+sh,-.12+pull*.08,.62,.62,.7,0],u)}
  else if(P.blocking||P.using==='shield'){const u=Math.min(1,P.useT/.15);use([.34,-.6,-.15,.75,.75,0,0],u)}
  hand.position.set(px,py,pz);hand.rotation.set(rx,ry,rz);
  wrist.rotation.x=W[6]*a1+wr;
  if(R.hp){holder.position.set(R.hp[0],R.hp[1],R.hp[2]);holder.rotation.set(R.hr[0],R.hr[1],R.hr[2]);holder.scale.setScalar(R.hs)}
  armMesh.visible=true;
  const c=entLight,lt=cl(lightAt(fl(player.p.x),fl(player.p.y+1.6),fl(player.p.z))/15,.22,1);
  handMat.uniforms.tint.value.setRGB(c.r*lt,c.g*lt,c.b*lt);glintMat.uniforms.tint.value.copy(handMat.uniforms.tint.value);glintMat.uniforms.time.value=S.t}
// the moment the swing lands: mining hits are timed to it, so the sound and the chips match the arm
function onSwingImpact(){if(mine&&tgt&&lmb&&S.mode!=='creative')digFx(tgt)}
let lastAspect=0;
function drawHand(){if(!S.on||!S.ready||!hand.visible)return;if(camera.aspect!==lastAspect){lastAspect=camera.aspect;handCam.aspect=camera.aspect;handCam.updateProjectionMatrix()}
  const ac=renderer.autoClear;renderer.setRenderTarget(null);renderer.autoClear=false;renderer.clearDepth();renderer.render(handScene,handCam);renderer.autoClear=ac}
