import * as THREE from 'https://esm.sh/three@0.170.0';
import {GLTFLoader} from 'https://esm.sh/three@0.170.0/examples/jsm/loaders/GLTFLoader.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
function seeded(seed){let n=seed>>>0;return()=>{n=(n+0x6D2B79F5)|0;let t=Math.imul(n^(n>>>15),1|n);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296}}

export const DEFAULT_WORLD={name:'Living Valley',seed:481207,landscape:'mountain-valley',vegetation:{density:.68},water:{river:true,waterfall:true},weather:'clear',timeOfDay:'morning',wind:.38,wildlife:{birds:true,butterflies:true},sound:false};

export class Valley {
  constructor(canvas,config){
    this.canvas=canvas;this.config=config;this.clock=new THREE.Clock();this.scene=new THREE.Scene();this.scene.fog=new THREE.FogExp2(0xb6cbbf,.0048);
    this.camera=new THREE.PerspectiveCamera(66,innerWidth/innerHeight,.1,700);this.camera.position.set(0,2.25,17);this.cameraYaw=.24;this.pitch=.27;this.keys={};this.move={x:0,y:0};this.windObjects=[];this.birds=[];this.butterflies=[];this.rain=null;this.rainVelocity=null;this.flowUniforms=[];this.timeTarget=0;this.elapsed=0;this.walkInRemaining=0;this.cameraGoal=new THREE.Vector3();this.lookTarget=new THREE.Vector3();
    this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));this.renderer.setSize(innerWidth,innerHeight);this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.12;
    this.makeLights();this.makeLandscape();this.makeTrail();this.makeCharacter();this.positionWelcomeCamera();this.makeWater();this.makeVegetation();this.makeWildlife();this.makeAtmosphere();this.loadEnvironmentalAssets();this.applyConfig(config);this.handleResize=()=>this.resize();addEventListener('resize',this.handleResize);this.frame=this.frame.bind(this);this.renderer.setAnimationLoop(this.frame);
  }
  terrain(x,z){
    // A cupped valley falls toward the stream, with gentle meadow rolls and two enclosing ridges.
    const bowl=Math.max(0,Math.abs(x)-13),ridge=Math.pow(bowl/8,1.6)*5.8;
    const back=Math.max(0,-z-14),front=Math.max(0,z-23);
    const hill=1.35*Math.sin(x*.19+z*.055)+.72*Math.sin(z*.22-x*.1)+.45*Math.sin(x*.48+z*.17);
    const stream=2.2*Math.exp(-Math.pow((x-1.7*Math.sin(z*.105))/2.05,2));
    const farwall=3.6*smooth(11,30,-z);
    return -.45+ridge+Math.pow(back/15,1.7)*6+Math.pow(front/12,1.6)*3.2+hill-stream+farwall;
  }
  makeLights(){
    this.hemi=new THREE.HemisphereLight(0xe6f1e6,0x4c5e48,1.9);this.scene.add(this.hemi);
    this.sun=new THREE.DirectionalLight(0xffe1b0,3.1);this.sun.position.set(-38,62,-35);this.sun.castShadow=true;this.sun.shadow.mapSize.set(2048,2048);this.sun.shadow.camera.left=-55;this.sun.shadow.camera.right=55;this.sun.shadow.camera.top=55;this.sun.shadow.camera.bottom=-55;this.sun.shadow.bias=-.0002;this.scene.add(this.sun);
    this.fill=new THREE.DirectionalLight(0xc3dbe0,.75);this.fill.position.set(35,19,18);this.scene.add(this.fill);
  }
  makeLandscape(){
    const geo=new THREE.PlaneGeometry(100,100,150,150);geo.rotateX(-Math.PI/2);const p=geo.attributes.position;const colors=[];
    const low=new THREE.Color('#344d39'),mid=new THREE.Color('#60724b'),sunlit=new THREE.Color('#869064'),rock=new THREE.Color('#777967');
    for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),y=this.terrain(x,z);p.setY(i,y);let c=low.clone().lerp(mid,smooth(-1,3,y));c.lerp(sunlit,smooth(2,6,y)*.42);const n=.5+.5*Math.sin(x*1.73+z*.92)*Math.sin(z*2.17-x*.41);c.multiplyScalar(.88+n*.22);if(y>7)c.lerp(rock,.58);colors.push(c.r,c.g,c.b)}geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
    const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.93});this.ground=new THREE.Mesh(geo,mat);this.ground.receiveShadow=true;this.scene.add(this.ground);
    // Distant layered mountain silhouettes soften into atmospheric perspective.
    for(let layer=0;layer<3;layer++){
      const count=24,verts=[],idx=[];const z=-49-layer*9;
      for(let i=0;i<=count;i++){const x=-90+i*(180/count);const peak=9+layer*3+Math.sin(i*2.1+layer)*4+Math.sin(i*.77+layer*2)*3;verts.push(x,peak,z, x,-2,z);if(i<count){const q=i*2;idx.push(q,q+1,q+2,q+1,q+3,q+2)}}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));g.setIndex(idx);g.computeVertexNormals();const col=['#687f7a','#58736e','#496763'][layer];const m=new THREE.MeshStandardMaterial({color:col,roughness:1,side:THREE.DoubleSide,transparent:true,opacity:.72-layer*.12});const mountain=new THREE.Mesh(g,m);this.scene.add(mountain);
    }
    // Rock shelves frame the waterfall and distant stream bend.
    for(let i=0;i<30;i++){let z=-10-i*1.13;let center=1.7*Math.sin(z*.105);for(const side of [-1,1]){const x=center+side*(2.4+Math.sin(i*3.6)*.55);const r=.65+(i%4)*.21;const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(r,1),new THREE.MeshStandardMaterial({color:['#656b5e','#747567','#555f56'][i%3],roughness:.95}));rock.position.set(x,this.terrain(x,z)+.38,z);rock.scale.set(1.1,.55,.8);rock.rotation.set(i*.4,i*.7,i*.22);rock.castShadow=true;rock.receiveShadow=true;this.scene.add(rock)}}
  }
  makeCharacter(){
    const skin=new THREE.MeshStandardMaterial({color:0xf4cba8,roughness:.84});const hair=new THREE.MeshStandardMaterial({color:0x78523c,roughness:.9});const coat=new THREE.MeshStandardMaterial({color:0x76966c,roughness:.88});const scarf=new THREE.MeshStandardMaterial({color:0xe4ae67,roughness:.8});const trousers=new THREE.MeshStandardMaterial({color:0x53675d,roughness:.9});const boots=new THREE.MeshStandardMaterial({color:0x72513c,roughness:.9});const white=new THREE.MeshStandardMaterial({color:0xfff8e9,roughness:.7});const pupil=new THREE.MeshStandardMaterial({color:0x32443b,roughness:.55});const cheek=new THREE.MeshStandardMaterial({color:0xe69c87,roughness:.8});const hat=new THREE.MeshStandardMaterial({color:0xd08b55,roughness:.85});
    const makePart=(geometry,material,parent,position,scale)=>{const mesh=new THREE.Mesh(geometry,material);mesh.position.set(...position);if(scale)mesh.scale.set(...scale);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh};
    this.player=new THREE.Group();this.player.position.set(this.trailX(32),this.terrain(this.trailX(32),32),32);this.player.scale.setScalar(.82);this.player.visible=false;this.player.rotation.y=0;this.scene.add(this.player);
    const body=new THREE.Group();this.player.add(body);this.avatarBody=body;
    makePart(new THREE.CapsuleGeometry(.255,.34,4,9),coat,body,[0,.82,0]);
    makePart(new THREE.SphereGeometry(.32,18,14),skin,body,[0,1.45,-.015],[1,.98,.93]);
    makePart(new THREE.SphereGeometry(.3,14,10),hair,body,[0,1.64,.035],[1.02,.62,.98]);
    makePart(new THREE.SphereGeometry(.2,12,8),hair,body,[0,1.43,.205],[.92,.5,.68]);
    makePart(new THREE.SphereGeometry(.22,14,10),hat,body,[0,1.69,-.005],[1,.58,1.04]);makePart(new THREE.SphereGeometry(.065,10,8),scarf,body,[0,1.83,-.005]);
    for(const s of [-1,1]){makePart(new THREE.SphereGeometry(.075,10,8),skin,body,[s*.28,1.44,0]);makePart(new THREE.SphereGeometry(.055,10,8),white,body,[s*.115,1.49,-.258],[1,.92,.55]);makePart(new THREE.SphereGeometry(.026,8,6),pupil,body,[s*.112,1.49,-.287],[1,1,.65]);makePart(new THREE.SphereGeometry(.052,8,6),cheek,body,[s*.19,1.37,-.242],[1,.62,.45])}
    makePart(new THREE.SphereGeometry(.047,8,6),skin,body,[0,1.39,-.3],[.86,.78,.75]);
    const smile=new THREE.Mesh(new THREE.TorusGeometry(.055,.009,5,12,Math.PI),new THREE.MeshStandardMaterial({color:0x805745,roughness:.8}));smile.position.set(0,1.325,-.285);smile.rotation.z=Math.PI;body.add(smile);
    const neckRing=new THREE.Mesh(new THREE.TorusGeometry(.135,.045,7,16),scarf);neckRing.rotation.x=Math.PI/2;neckRing.position.set(0,1.18,0);neckRing.castShadow=true;body.add(neckRing);
    makePart(new THREE.SphereGeometry(.2,12,10),new THREE.MeshStandardMaterial({color:0xc87858,roughness:.94}),body,[0,.85,.225],[.8,1,.58]);
    const armGeo=new THREE.CapsuleGeometry(.085,.28,3,7),legGeo=new THREE.CapsuleGeometry(.095,.32,3,7);this.avatarArms=[];this.avatarLegs=[];
    for(const s of [-1,1]){const arm=new THREE.Group();arm.position.set(s*.29,1.02,0);body.add(arm);makePart(armGeo,coat,arm,[0,-.2,0]);makePart(new THREE.SphereGeometry(.085,8,6),skin,arm,[0,-.4,-.005]);this.avatarArms.push(arm);const leg=new THREE.Group();leg.position.set(s*.125,.51,0);body.add(leg);makePart(legGeo,trousers,leg,[0,-.22,0]);makePart(new THREE.SphereGeometry(.125,9,6),boots,leg,[0,-.43,-.055],[1,.65,1.35]);this.avatarLegs.push(leg)}
    this.player.userData.bob=body;
  }
  trailX(z){return -5.2+1.2*Math.sin((z+4)*.09)}
  makeTrail(){
    const segments=110,start=40,end=-25,width=2.7,positions=[],colors=[],indices=[];const rand=seeded(this.config.seed+31);const soil=[new THREE.Color('#827054'),new THREE.Color('#8c795b'),new THREE.Color('#75674f')];
    for(let i=0;i<=segments;i++){const z=start+(end-start)*i/segments,x=this.trailX(z),slope=1.2*.09*Math.cos((z+4)*.09),sideX=1/Math.sqrt(1+slope*slope),sideZ=-slope*sideX;for(const side of [-1,1]){const px=x+side*width*.5*sideX,pz=z+side*width*.5*sideZ;positions.push(px,this.terrain(px,pz)+.09,pz);const color=soil[Math.floor(rand()*soil.length)].clone().multiplyScalar(.9+rand()*.2);colors.push(color.r,color.g,color.b)}if(i<segments){const q=i*2;indices.push(q,q+1,q+2,q+1,q+3,q+2)}}
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals();const trail=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,side:THREE.DoubleSide}));trail.receiveShadow=true;this.scene.add(trail);
    const pebbleMats=soil.map(color=>new THREE.MeshStandardMaterial({color,roughness:1})),pebbleGeo=new THREE.DodecahedronGeometry(.055,0);for(let i=0;i<290;i++){const z=start-rand()*(start-end),side=(rand()-.5)*(width*.9),x=this.trailX(z)+side;const pebble=new THREE.Mesh(pebbleGeo,pebbleMats[i%pebbleMats.length]);pebble.position.set(x,this.terrain(x,z)+.13,z);pebble.scale.set(.8+rand()*1.7,.55+rand()*.6,.75+rand()*1.5);pebble.rotation.set(rand()*.3,rand()*6,rand()*.3);this.scene.add(pebble)}
  }
  positionWelcomeCamera(){const x=this.trailX(32),y=this.terrain(x,32),z=32;this.camera.position.set(x+Math.sin(this.cameraYaw)*5.7,y+3,z+Math.cos(this.cameraYaw)*5.7);this.lookTarget.set(this.trailX(12),this.terrain(this.trailX(12),12)+1.5,12);this.camera.lookAt(this.lookTarget)}
  beginWalkIn(){this.player.position.set(this.trailX(32),this.terrain(this.trailX(32),32),32);this.player.rotation.y=Math.PI;this.player.visible=true;this.walkInRemaining=2.7}
  resetWalk(){this.keys={};this.move.x=0;this.move.y=0;this.cameraYaw=.24;this.pitch=.27;this.cameraDistance=5.7;this.beginWalkIn();this.lookTarget.set(this.player.position.x,this.player.position.y+1.12,this.player.position.z);this.camera.position.set(this.player.position.x+Math.sin(this.cameraYaw)*5.7,this.player.position.y+2.15+this.pitch*1.45,this.player.position.z+Math.cos(this.cameraYaw)*5.7);this.camera.lookAt(this.lookTarget)}
  returnToWelcome(){this.walkInRemaining=0;this.player.visible=false;this.player.position.set(this.trailX(32),this.terrain(this.trailX(32),32),32);this.cameraYaw=.24;this.pitch=.27;this.positionWelcomeCamera()}
  makeWater(){
    const waterMat=new THREE.MeshPhysicalMaterial({color:0x79aeb0,roughness:.18,metalness:.07,transparent:true,opacity:.85,clearcoat:1,clearcoatRoughness:.12});
    const points=[];for(let i=0;i<=90;i++){const z=22-i*.9;const x=1.7*Math.sin(z*.105);const w=2.25+Math.sin(i*.15)*.3;points.push({x,z,w,y:this.terrain(x,z)+.13})}
    const v=[],uv=[],ix=[];points.forEach((q,i)=>{v.push(q.x-q.w,q.y,q.z,q.x+q.w,q.y+.035,q.z);uv.push(0,i*.12,1,i*.12);if(i<points.length-1){const k=i*2;ix.push(k,k+1,k+2,k+1,k+3,k+2)}});
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();this.river=new THREE.Mesh(g,waterMat);this.riverBase=new Float32Array(g.attributes.position.array);this.scene.add(this.river);
    // Layered translucent ribbons make the falls read as moving water from the overlook.
    const fx=1.7*Math.sin(-14*.105),poolY=this.terrain(fx,-14);this.waterfallGroup=new THREE.Group();this.waterfallGroup.position.set(fx,poolY,-16.2);this.scene.add(this.waterfallGroup);
    const fallMat=new THREE.MeshStandardMaterial({color:0xc0e5dc,transparent:true,opacity:.76,roughness:.12,emissive:0x468b89,emissiveIntensity:.12,side:THREE.DoubleSide});
    for(let i=0;i<4;i++){const ribbon=new THREE.Mesh(new THREE.PlaneGeometry(1.2+i*.18,5.2,8,20),fallMat.clone());ribbon.position.set((i-1.5)*.3,2.4,0.15+i*.04);ribbon.rotation.y=(i-1.5)*.09;this.waterfallGroup.add(ribbon)}
    const pool=new THREE.Mesh(new THREE.CircleGeometry(3.2,48),waterMat);pool.rotation.x=-Math.PI/2;pool.position.set(fx,poolY+.04,-14);this.scene.add(pool);
    const foam=new THREE.Mesh(new THREE.CircleGeometry(2.15,40),new THREE.MeshBasicMaterial({color:0xd0e7dc,transparent:true,opacity:.29}));foam.rotation.x=-Math.PI/2;foam.position.set(fx,pool.position.y+.05,-14);this.scene.add(foam);this.foam=foam;
    this.flowUniforms.push(waterMat);
  }
  makeTree(x,z,scale,type=0){
    const y=this.terrain(x,z),group=new THREE.Group();group.position.set(x,y,z);group.scale.setScalar(scale);group.rotation.y=(x*7+z*3)%6.28;
    const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.12,.25,3.2,7),new THREE.MeshStandardMaterial({color:type?'#544b39':'#64513c',roughness:1}));trunk.position.y=1.55;trunk.castShadow=true;group.add(trunk);
    if(type===0){for(let j=0;j<5;j++){const y=2.1+j*.48,r=1.48-j*.18;const crown=new THREE.Mesh(new THREE.ConeGeometry(r,1.5,8,1),new THREE.MeshStandardMaterial({color:['#344f3d','#3f5c43','#4b6548'][j%3],roughness:.9}));crown.position.y=y;crown.castShadow=true;crown.receiveShadow=true;group.add(crown)}}
    else {for(let j=0;j<5;j++){const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(1.2+(j%2)*.2,1),new THREE.MeshStandardMaterial({color:['#4a6343','#5d7148','#6b784c'][j%3],roughness:.95}));crown.position.set((Math.sin(j*18)*.56),3.05+(j%3)*.45,Math.cos(j*11)*.45);crown.scale.set(1,.85,1);crown.castShadow=true;group.add(crown)}}
    group.traverse(o=>{if(o.isMesh)o.userData.sway=(.3+Math.random()*.7)*this.config.wind});this.windObjects.push(group);this.scene.add(group);return group;
  }
  makeVegetation(){
    this.trees=[];const rand=seeded(this.config.seed);for(let i=0;i<205;i++){const angle=rand()*Math.PI*2,r=11+rand()*30;let x=Math.cos(angle)*r,z=Math.sin(angle)*r-8;if(Math.abs(x)<4.6&&z>-29&&z<25) x+=Math.sign(x||1)*(5+rand()*5);if(z>-3&&z<8&&Math.abs(x)<9)continue;if(z>-20&&z<-8&&Math.abs(x)<5)continue;if(Math.abs(x-this.trailX(z))<3.2)continue;const scale=.72+rand()*.72;this.trees.push(this.makeTree(x,z,scale,rand()>.58?1:0))}
    const shrubMats=['#546a42','#64734a','#788050'].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:1}));this.shrubs=[];for(let i=0;i<340;i++){let x=(rand()-.5)*69,z=(rand()-.5)*77;if(Math.abs(x)<5&&z>-30&&z<25)continue;if(Math.abs(x-this.trailX(z))<2.1)continue;const s=.19+rand()*.33;const shrub=new THREE.Mesh(new THREE.IcosahedronGeometry(1,1),shrubMats[i%3]);shrub.position.set(x,this.terrain(x,z)+s*.55,z);shrub.scale.set(s*1.5,s,s*1.3);shrub.castShadow=i%5===0;this.scene.add(shrub);this.shrubs.push(shrub)}
    this.flowers=[];const flowerMat=[0xe6d9a1,0xd5a6a4,0xc6cf9b,0xece4d0].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:.8}));const stemMat=new THREE.MeshStandardMaterial({color:0x63744a});for(let i=0;i<700;i++){let x=(rand()-.5)*46,z=(rand()-.5)*49;if(Math.abs(x)<3.5||Math.abs(x-this.trailX(z))<1.65)continue;if(rand()>.43)continue;const y=this.terrain(x,z);const stem=new THREE.Mesh(new THREE.CylinderGeometry(.012,.018,.2,4),stemMat);stem.position.set(x,y+.1,z);const bloom=new THREE.Mesh(new THREE.SphereGeometry(.065,6,5),flowerMat[i%flowerMat.length]);bloom.position.set(x,y+.22,z);this.scene.add(stem,bloom);this.flowers.push(stem,bloom)}
    this.grass=[];const grassMat=new THREE.MeshStandardMaterial({color:0x84905c,roughness:1,side:THREE.DoubleSide});const bladeGeo=new THREE.ConeGeometry(.045,.4,3);for(let i=0;i<1100;i++){let x=(rand()-.5)*52,z=(rand()-.5)*48;if(Math.abs(x)<4.5||Math.abs(x-this.trailX(z))<1.55)continue;const y=this.terrain(x,z);const blade=new THREE.Mesh(bladeGeo,grassMat);blade.position.set(x,y+.18,z);blade.rotation.z=(rand()-.5)*.55;blade.rotation.y=rand()*6.28;this.scene.add(blade);this.grass.push(blade)}
    this.setDensity(this.config.vegetation.density);
  }
  loadEnvironmentalAssets(){
    // Photo-scanned CC0 Poly Haven details ground the meadow and waterfall banks in real forms.
    this.assetVegetation=[];const loader=new GLTFLoader();
    loader.load(new URL('../assets/grass_medium_02/grass_medium_02_1k.gltf',import.meta.url).href,gltf=>{
      const template=gltf.scene;const rand=seeded(79042);for(let i=0;i<74;i++){const side=i%2?1:-1,z=-29+rand()*54,x=1.7*Math.sin(z*.105)+side*(4.3+rand()*4.8);if(Math.abs(x-this.trailX(z))<2.1)continue;const clump=template.clone(true);clump.position.set(x,this.terrain(x,z),z);const size=.62+rand()*.7;clump.scale.setScalar(size);clump.rotation.y=rand()*Math.PI*2;this.scene.add(clump);this.assetVegetation.push(clump)}this.setDensity(this.config.vegetation.density);
    },undefined,error=>console.warn('Poly Haven meadow grass could not be loaded:',error));
    loader.load(new URL('../assets/rock_moss_set_01/rock_moss_set_01_1k.gltf',import.meta.url).href,gltf=>{
      const template=gltf.scene;const rand=seeded(911);for(let i=0;i<18;i++){const z=-24+rand()*47,side=rand()>.5?1:-1,x=1.7*Math.sin(z*.105)+side*(3.2+rand()*4.6);if(Math.abs(x-this.trailX(z))<2.1)continue;const rocks=template.clone(true);rocks.position.set(x,this.terrain(x,z)-.12,z);const size=.16+rand()*.13;rocks.scale.setScalar(size);rocks.rotation.y=rand()*Math.PI*2;this.scene.add(rocks);this.assetVegetation.push(rocks)}this.setDensity(this.config.vegetation.density);
    },undefined,error=>console.warn('Poly Haven riverbank rocks could not be loaded:',error));
  }
  makeWildlife(){
    const birdMat=new THREE.MeshStandardMaterial({color:0x283c35,roughness:1});const wingMat=new THREE.MeshStandardMaterial({color:0x35483e,roughness:1,side:THREE.DoubleSide});const rand=seeded(88214);
    for(let i=0;i<10;i++){const group=new THREE.Group();const body=new THREE.Mesh(new THREE.SphereGeometry(.105,7,5),birdMat);body.scale.set(1.55,.65,.7);group.add(body);for(const side of [-1,1]){const wing=new THREE.Mesh(new THREE.PlaneGeometry(.29,.1),wingMat);wing.position.set(0,.05,side*.15);wing.rotation.y=side*.25;group.add(wing)}group.position.set((rand()-.5)*28,5+rand()*5,-18-rand()*25);this.scene.add(group);this.birds.push({group,origin:group.position.clone(),phase:rand()*7,speed:.27+rand()*.34})}
    const gold=new THREE.MeshStandardMaterial({color:0xf1d78b,emissive:0x30200a,roughness:.55});const wingGold=new THREE.MeshBasicMaterial({color:0xdcc990,side:THREE.DoubleSide});for(let i=0;i<12;i++){const b=new THREE.Group();const body=new THREE.Mesh(new THREE.SphereGeometry(.04,6,5),gold);b.add(body);for(const s of [-1,1]){const w=new THREE.Mesh(new THREE.PlaneGeometry(.11,.085),wingGold);w.position.set(s*.045,.025,0);w.rotation.y=s*.25;b.add(w)}b.position.set((rand()-.5)*19,1+rand()*3,(rand()-.5)*22);this.scene.add(b);this.butterflies.push({group:b,phase:rand()*9,origin:b.position.clone(),speed:.45+rand()*.55})}
  }
  makeAtmosphere(){
    const skyGeo=new THREE.SphereGeometry(280,32,20);this.skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,uniforms:{top:{value:new THREE.Color('#729b9d')},horizon:{value:new THREE.Color('#d6d6b8')},sunDir:{value:new THREE.Vector3(-.55,.7,-.45)},time:{value:0}},vertexShader:`varying vec3 vWorld; void main(){vec4 p=modelMatrix*vec4(position,1.);vWorld=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,fragmentShader:`uniform vec3 top;uniform vec3 horizon;uniform vec3 sunDir;uniform float time;varying vec3 vWorld;void main(){vec3 d=normalize(vWorld-cameraPosition);float h=smoothstep(-.04,.55,d.y);vec3 c=mix(horizon,top,h);float sun=pow(max(dot(d,normalize(sunDir)),0.),48.);c+=vec3(1.,.71,.42)*sun*.75;float haze=exp(-max(d.y,0.)*5.);c=mix(c,horizon,haze*.2);gl_FragColor=vec4(c,1.);}`});this.sky=new THREE.Mesh(skyGeo,this.skyMat);this.scene.add(this.sky);
    // High, translucent cloud streaks are restrained so the mountains stay legible.
    const cloudMat=new THREE.MeshBasicMaterial({color:0xe8e9dc,transparent:true,opacity:.14,depthWrite:false});this.clouds=[];for(let i=0;i<11;i++){const cloud=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),cloudMat);cloud.position.set((i-5)*17,29+(i%4)*2,-48-(i%3)*16);cloud.scale.set(9+(i%3)*3,.75,2.2);this.scene.add(cloud);this.clouds.push(cloud)}this.setWeather(this.config.weather);
  }
  setDensity(value){this.config.vegetation.density=value;const d=value;this.trees.forEach((t,i)=>{t.visible=((i*.618)%1)<.46+d*.59});this.shrubs?.forEach((o,i)=>o.visible=((i*.731)%1)<.25+d*.72);this.flowers?.forEach((o,i)=>o.visible=((i*.331)%1)<.13+d*.8);this.grass?.forEach((o,i)=>o.visible=((i*.219)%1)<.08+d*.9);this.assetVegetation?.forEach((o,i)=>o.visible=((i*.271)%1)<.14+d*.86)}
  setTime(time){this.config.timeOfDay=time;const looks={morning:{sky:'#71989b',horizon:'#d6d8bc',sun:'#ffe1ae',int:3.1,hemi:1.9,fog:0xb6cbbf,exp:1.12,sunpos:[-38,62,-35]},sunset:{sky:'#526a83',horizon:'#e9a275',sun:'#ff9c63',int:2.25,hemi:1.05,fog:0xc39b87,exp:1.08,sunpos:[-48,12,-31]},night:{sky:'#14283b',horizon:'#344c59',sun:'#a9cbd4',int:.48,hemi:.48,fog:0x354f59,exp:.85,sunpos:[23,32,-27]}};const l=looks[time];this.skyMat.uniforms.top.value.set(l.sky);this.skyMat.uniforms.horizon.value.set(l.horizon);this.skyMat.uniforms.sunDir.value.set(...l.sunpos).normalize();this.sun.color.set(l.sun);this.sun.intensity=l.int;this.sun.position.set(...l.sunpos);this.hemi.intensity=l.hemi;this.scene.fog.color.set(l.fog);this.renderer.toneMappingExposure=l.exp;this.timeTarget=time==='night'?1:0;}
  setWeather(weather){this.config.weather=weather;const labels={clear:'A clear morning',rain:'Rain in the valley',fog:'A soft valley fog'};document.querySelector('#weather-label').textContent=labels[weather];if(weather==='fog'){this.scene.fog.density=.015;this.scene.fog.color.set(this.config.timeOfDay==='night'?0x455b61:0xc0cfc4)}else{this.scene.fog.density=weather==='rain'?.008:.0048;}
    if(this.rain){this.scene.remove(this.rain);this.rain.geometry.dispose();this.rain.material.dispose();this.rain=null}if(weather==='rain'){const n=1050,pos=new Float32Array(n*3);for(let i=0;i<n;i++){pos[i*3]=(Math.random()-.5)*62;pos[i*3+1]=Math.random()*25;pos[i*3+2]=(Math.random()-.5)*62}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));this.rain=new THREE.Points(g,new THREE.PointsMaterial({color:0xd4e0df,size:.075,transparent:true,opacity:.58}));this.scene.add(this.rain)} }
  setWind(v){this.config.wind=v;this.windObjects.forEach((o,i)=>o.userData.sway=v*(.4+(i%7)*.08))}
  applyConfig(config){this.config=config;this.setTime(config.timeOfDay);this.setWeather(config.weather);this.setWind(config.wind);this.setDensity(config.vegetation.density)}
  resize(){this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();this.renderer.setSize(innerWidth,innerHeight)}
  frame(){const dt=Math.min(this.clock.getDelta(),.045);this.elapsed+=dt;const t=this.elapsed;this.sky.position.copy(this.camera.position);this.skyMat.uniforms.time.value=t;
    const forward=new THREE.Vector3(-Math.sin(this.cameraYaw),0,-Math.cos(this.cameraYaw));const right=new THREE.Vector3(Math.cos(this.cameraYaw),0,-Math.sin(this.cameraYaw));const forwardInput=(this.keys.KeyW||this.keys.ArrowUp?1:0)-(this.keys.KeyS||this.keys.ArrowDown?1:0);const sideInput=(this.keys.KeyD||this.keys.ArrowRight?1:0)-(this.keys.KeyA||this.keys.ArrowLeft?1:0);const autoWalking=this.walkInRemaining>0;const dir=forward.multiplyScalar(this.move.y+forwardInput).add(right.multiplyScalar(this.move.x+sideInput));if(autoWalking)dir.set(this.trailX(this.player.position.z-1)-this.player.position.x,0,-1);const walking=dir.lengthSq()>0||autoWalking;
    if(autoWalking)this.walkInRemaining=Math.max(0,this.walkInRemaining-dt);
    if(dir.lengthSq()>0){dir.normalize();const speed=autoWalking?2.05:((this.keys.ShiftLeft||this.keys.ShiftRight)?5.1:3.25);this.player.position.addScaledVector(dir,speed*dt);this.player.position.x=clamp(this.player.position.x,-17,17);this.player.position.z=clamp(this.player.position.z,-31,34);const targetYaw=Math.atan2(-dir.x,-dir.z);this.player.rotation.y+=Math.atan2(Math.sin(targetYaw-this.player.rotation.y),Math.cos(targetYaw-this.player.rotation.y))*Math.min(1,dt*3.2)}
    this.player.position.y=this.terrain(this.player.position.x,this.player.position.z);const step=t*9.2;this.avatarBody.position.y=walking ? .035+Math.abs(Math.sin(step))*.045+Math.sin(t*1.4)*.014 : Math.sin(t*1.35)*.016;this.avatarLegs.forEach((leg,i)=>{leg.rotation.x=walking?Math.sin(step+i*Math.PI)*.62:Math.sin(t*1.2+i)*.025});this.avatarArms.forEach((arm,i)=>{arm.rotation.x=walking?Math.sin(step+i*Math.PI+Math.PI)*.52:Math.sin(t*.9+i)*.02});
    if(this.player.visible){const followDistance=this.cameraDistance||5.7;this.cameraGoal.set(this.player.position.x+Math.sin(this.cameraYaw)*followDistance,this.player.position.y+2.15+this.pitch*1.45,this.player.position.z+Math.cos(this.cameraYaw)*followDistance);this.camera.position.lerp(this.cameraGoal,Math.min(1,dt*5));this.lookTarget.set(this.player.position.x,this.player.position.y+1.12,this.player.position.z);this.camera.lookAt(this.lookTarget)}
    this.windObjects.forEach((o,i)=>{o.rotation.z=Math.sin(t*(.55+o.userData.sway)+i)*.018*o.userData.sway;o.rotation.x=Math.cos(t*.45+i*.7)*.009*o.userData.sway});this.birds.forEach(b=>{const q=t*b.speed+b.phase;b.group.position.set(b.origin.x+Math.sin(q)*3,b.origin.y+Math.sin(q*1.8)*.62,b.origin.z+Math.cos(q*.67)*3);b.group.rotation.y=Math.atan2(Math.cos(q)*3,-Math.sin(q*.67)*2)});this.butterflies.forEach(b=>{const q=t*b.speed+b.phase;b.group.position.set(b.origin.x+Math.sin(q)*1.1,b.origin.y+Math.sin(q*2.4)*.36,b.origin.z+Math.cos(q*.8)*1.1);b.group.rotation.y=q});this.clouds.forEach((c,i)=>{c.position.x+=dt*(.12+this.config.wind*.45);if(c.position.x>100)c.position.x=-100});
    if(this.rain){const a=this.rain.geometry.attributes.position;for(let i=0;i<a.count;i++){let y=a.getY(i)-dt*17;if(y<0){y=23+Math.random()*4;a.setX(i,(Math.random()-.5)*62);a.setZ(i,(Math.random()-.5)*62)}a.setY(i,y)}a.needsUpdate=true}
    const waterPos=this.river.geometry.attributes.position;for(let i=0;i<waterPos.count;i++){const x=this.riverBase[i*3],y=this.riverBase[i*3+1],z=this.riverBase[i*3+2];waterPos.setY(i,y+Math.sin(z*.9+t*1.45+x*.65)*.035+Math.sin(z*.35-t*.8)*.022)}waterPos.needsUpdate=true;this.river.geometry.computeVertexNormals();const pulse=1+Math.sin(t*2.3)*.035;this.foam.scale.set(pulse,1,pulse);this.waterfallGroup.children.forEach((m,i)=>{m.position.y=2.4+Math.sin(t*2.5+i)*.055;m.material.opacity=.64+Math.sin(t*3+i)*.08});this.renderer.render(this.scene,this.camera);
  }
  look(dx,dy){this.cameraYaw-=dx*.0024;this.pitch=clamp(this.pitch+dy*.0016,.05,.65)}
}
