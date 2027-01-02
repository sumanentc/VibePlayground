import * as THREE from 'https://esm.sh/three@0.170.0';
import {GLTFLoader} from 'https://esm.sh/three@0.170.0/examples/jsm/loaders/GLTFLoader.js';
import {RGBELoader} from 'https://esm.sh/three@0.170.0/examples/jsm/loaders/RGBELoader.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
function seeded(seed){let n=seed>>>0;return()=>{n=(n+0x6D2B79F5)|0;let t=Math.imul(n^(n>>>15),1|n);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296}}

export const DEFAULT_WORLD={name:'Living Valley',seed:481207,landscape:'mountain-valley',vegetation:{density:.68,flowers:true},water:{river:true,waterfall:true},weather:'clear',timeOfDay:'morning',wind:.38,wildlife:{birds:true,butterflies:true},sound:false};

export class Valley {
  constructor(canvas,config){
    this.canvas=canvas;this.config=config;this.clock=new THREE.Clock();this.scene=new THREE.Scene();this.scene.fog=new THREE.FogExp2(0xb6cbbf,.0048);
    this.camera=new THREE.PerspectiveCamera(66,innerWidth/innerHeight,.1,700);this.camera.position.set(0,2.25,17);this.cameraYaw=.24;this.pitch=.27;this.keys={};this.runMode=false;this.move={x:0,y:0};this.windObjects=[];this.grassMotion=[];this.grassUniforms={time:{value:0},wind:{value:config.wind},player:{value:new THREE.Vector3()},touch:{value:0}};this.collisionObjects=[];this.snowCaps=[];this.snowMaterial=new THREE.MeshStandardMaterial({color:0xe8f0ef,roughness:.92,side:THREE.DoubleSide});this.birds=[];this.butterflies=[];this.precipitation=null;this.precipitationType=null;this.flowUniforms=[];this.timeTarget=0;this.elapsed=0;this.gaitPhase=0;this.cameraGoal=new THREE.Vector3();this.lookTarget=new THREE.Vector3();
    this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));this.renderer.setSize(innerWidth,innerHeight);this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.12;
    this.actionState='idle';this.jumpHeight=0;this.jumpVelocity=0;this.makeLights();this.makeLandscape();this.makeTrail();this.makeCharacter();this.loadCharacterAsset();this.positionWelcomeCamera();this.makeWater();this.makeVegetation();this.makeWildlife();this.makeAtmosphere();this.loadEnvironmentalAssets();this.applyConfig(config);this.handleResize=()=>this.resize();addEventListener('resize',this.handleResize);this.frame=this.frame.bind(this);this.renderer.setAnimationLoop(this.frame);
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
    const low=new THREE.Color('#737c59'),mid=new THREE.Color('#90916e'),sunlit=new THREE.Color('#b3a982'),rock=new THREE.Color('#887e6c');
    for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),y=this.terrain(x,z);p.setY(i,y);let c=low.clone().lerp(mid,smooth(-1,3,y));c.lerp(sunlit,smooth(2,6,y)*.35);if(y>7)c.lerp(rock,.58);colors.push(c.r,c.g,c.b)}geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setAttribute('uv2',geo.attributes.uv);geo.computeVertexNormals();
    const textureLoader=new THREE.TextureLoader(),groundTexture=(filename,colorSpace)=>{const texture=textureLoader.load(new URL(`../assets/forest_ground_01/textures/forest_ground_01_${filename}_1k.jpg`,import.meta.url).href);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(13,13);if(colorSpace)texture.colorSpace=colorSpace;return texture};
    const mat=new THREE.MeshStandardMaterial({map:groundTexture('diffuse',THREE.SRGBColorSpace),normalMap:groundTexture('normal'),roughnessMap:groundTexture('roughness'),aoMap:groundTexture('ao'),aoMapIntensity:.62,vertexColors:true,roughness:.94});this.ground=new THREE.Mesh(geo,mat);this.ground.receiveShadow=true;this.scene.add(this.ground);
    // Distant mountains use textured, folded terrain volumes instead of flat silhouette cards.
    const mountainTexture=(name,colorSpace)=>{const texture=textureLoader.load(new URL(`../assets/rock_moss_set_01/textures/rock_moss_set_01_${name}_1k.jpg`,import.meta.url).href);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(5,4);if(colorSpace)texture.colorSpace=colorSpace;return texture};
    const mountainMaps={diffuse:mountainTexture('diff',THREE.SRGBColorSpace),normal:mountainTexture('nor_gl'),roughness:mountainTexture('rough')};this.mountainUniforms={snow:{value:0}};this.mountains=[];const peaks=[[-62,10,13],[-41,13,18],[-14,11,25],[15,12,21],[44,10,17],[67,11,22]];
    for(let layer=2;layer>=0;layer--){const nx=100,nz=22,front=-56-layer*12,depth=40+layer*11,verts=[],uvs=[],indices=[];
      for(let iz=0;iz<=nz;iz++){const t=iz/nz,z=front-depth*t,fold=Math.sin(Math.PI*t),depthNoise=Math.sin(t*18+layer*2)*.65;for(let ix=0;ix<=nx;ix++){const x=-96+ix*(192/nx);let ridge=2.2+depthNoise;for(const [center,width,height] of peaks)ridge+=height*Math.exp(-Math.pow((x-center)/width,2));ridge+=Math.sin(x*.22+layer*.8)*1.15+Math.sin(x*.57-layer)*.42;const y=-.8+fold*ridge*(1-layer*.12);verts.push(x,y,z);uvs.push(ix/nx*5,iz/nz*4);if(ix<nx&&iz<nz){const a=iz*(nx+1)+ix,b=a+nx+1;indices.push(a,b,a+1,b,b+1,a+1)}}}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.setIndex(indices);g.computeVertexNormals();
      const m=new THREE.MeshStandardMaterial({color:['#586b60','#718078','#909a91'][layer],map:mountainMaps.diffuse,normalMap:mountainMaps.normal,roughnessMap:mountainMaps.roughness,roughness:.96,side:THREE.DoubleSide});
      m.onBeforeCompile=shader=>{shader.uniforms.uMountainSnow=this.mountainUniforms.snow;shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vMountainWorld;');shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvMountainWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float uMountainSnow;\nvarying vec3 vMountainWorld;');shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float snowRidge = sin(vMountainWorld.x * 0.41 + vMountainWorld.z * 0.17) * 1.1 + sin(vMountainWorld.x * 0.93 - vMountainWorld.z * 0.11) * 0.55;
      float snowLine = 15.0 + snowRidge;
      float snowCover = uMountainSnow * smoothstep(snowLine, snowLine + 3.2, vMountainWorld.y);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.92, 0.91), snowCover);`)};
      m.customProgramCacheKey=()=>`elsewhere-rock-mountain-${layer}-snow-v1`;const mountain=new THREE.Mesh(g,m);mountain.receiveShadow=true;this.scene.add(mountain);this.mountains.push(mountain);
    }
    this.rocks=[];
  }
  makeCharacter(){
    const skin=new THREE.MeshStandardMaterial({color:0xe9bd9b,roughness:.9});const hair=new THREE.MeshStandardMaterial({color:0x493024,roughness:.94});const hairLight=new THREE.MeshStandardMaterial({color:0x62402d,roughness:.94});const coat=new THREE.MeshStandardMaterial({color:0x587b5b,roughness:.92});const coatLight=new THREE.MeshStandardMaterial({color:0x71916b,roughness:.9});const scarf=new THREE.MeshStandardMaterial({color:0xc78c55,roughness:.9});const trousers=new THREE.MeshStandardMaterial({color:0x394d47,roughness:.94});const boots=new THREE.MeshStandardMaterial({color:0x654530,roughness:.92});const white=new THREE.MeshStandardMaterial({color:0xfff7e9,roughness:.75});const iris=new THREE.MeshStandardMaterial({color:0x6b4a32,roughness:.58});const pupil=new THREE.MeshStandardMaterial({color:0x18231e,roughness:.5});const catchlight=new THREE.MeshBasicMaterial({color:0xfff8e9});const cheek=new THREE.MeshStandardMaterial({color:0xd98c7d,roughness:.9});const hat=new THREE.MeshStandardMaterial({color:0x8b5638,roughness:.98});const hatRib=new THREE.MeshStandardMaterial({color:0x70442f,roughness:1});const seam=new THREE.MeshStandardMaterial({color:0xb9c49c,roughness:.9});
    const makePart=(geometry,material,parent,position,scale)=>{const mesh=new THREE.Mesh(geometry,material);mesh.position.set(...position);if(scale)mesh.scale.set(...scale);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh};
    this.player=new THREE.Group();this.player.position.set(this.trailX(32),this.terrain(this.trailX(32),32),32);this.player.scale.setScalar(.82);this.player.visible=false;this.player.rotation.y=0;this.scene.add(this.player);
    const body=new THREE.Group();this.player.add(body);this.avatarBody=body;
    makePart(new THREE.CapsuleGeometry(.245,.34,5,12),coat,body,[0,.82,0]);
    makePart(new THREE.SphereGeometry(.235,18,14),coatLight,body,[0,.9,-.12],[.86,.78,.58]);
    // Short jacket collar, stitched front placket and soft backpack straps give the outfit a lived-in silhouette.
    makePart(new THREE.CapsuleGeometry(.025,.38,3,7),seam,body,[0,.84,-.246]);
    for(let i=0;i<3;i++)makePart(new THREE.SphereGeometry(.018,8,6),scarf,body,[0,.72+i*.115,-.273],[1,1,.55]);
    for(const s of [-1,1]){const strap=makePart(new THREE.CapsuleGeometry(.025,.32,3,7),scarf,body,[s*.155,.9,.155]);strap.rotation.z=s*-.12}
    const head=new THREE.Group();head.position.set(0,1.43,-.01);body.add(head);this.avatarHead=head;this.avatarEyes=[];
    // Gentle cheek fullness and a slightly tapered jaw keep the face soft without the balloon-like toy shape.
    makePart(new THREE.SphereGeometry(.305,24,18),skin,head,[0,0,0],[.91,1.04,.88]);
    makePart(new THREE.SphereGeometry(.16,16,12),skin,head,[0,-.115,-.005],[.86,.68,.83]);
    for(const s of [-1,1]){
      makePart(new THREE.SphereGeometry(.068,14,10),skin,head,[s*.27,.015,-.005],[.9,1,.76]);
      const eye=new THREE.Group();eye.position.set(s*.105,.035,-.257);head.add(eye);this.avatarEyes.push(eye);
      makePart(new THREE.SphereGeometry(.055,16,12),white,eye,[0,0,0],[1,.82,.46]);
      makePart(new THREE.SphereGeometry(.031,14,10),iris,eye,[s*.004,-.003,-.033],[1,.94,.5]);
      makePart(new THREE.SphereGeometry(.019,12,8),pupil,eye,[s*.004,-.003,-.05],[1,1,.5]);
      makePart(new THREE.SphereGeometry(.009,8,6),catchlight,eye,[-.008,.012,-.059]);
      makePart(new THREE.CapsuleGeometry(.009,.045,3,6),hairLight,head,[s*.106,.111,-.27]).rotation.z=s*-.12;
      makePart(new THREE.SphereGeometry(.045,12,8),cheek,head,[s*.184,-.092,-.218],[1,.48,.35]);
    }
    makePart(new THREE.SphereGeometry(.034,12,8),skin,head,[0,-.05,-.287],[.84,.74,.72]);
    const smile=new THREE.Mesh(new THREE.TorusGeometry(.046,.007,6,16,Math.PI),new THREE.MeshStandardMaterial({color:0x754637,roughness:.92}));smile.position.set(0,-.142,-.267);smile.rotation.z=Math.PI;head.add(smile);
    // Hairline, loose curls and a small knit cap are layered instead of a single smooth helmet shape.
    makePart(new THREE.SphereGeometry(.285,20,14),hair,head,[0,.158,.025],[.98,.56,.91]);
    for(let i=0;i<7;i++){const a=(i/6-.5)*Math.PI*.9;const lock=makePart(new THREE.SphereGeometry(.074,12,9),i%2?hair:hairLight,head,[Math.sin(a)*.25,.112,Math.cos(a)*.20],[.8,.72,1.05]);lock.rotation.y=a*.35}
    makePart(new THREE.SphereGeometry(.277,24,16),hat,head,[0,.245,.005],[1,.48,1]);
    makePart(new THREE.CylinderGeometry(.259,.278,.105,24),hatRib,head,[0,.165,.005]);
    // Fine raised knit lines catch the soft scene light without reading as hard plastic.
    for(let i=0;i<12;i++){const a=i*Math.PI/6;const rib=makePart(new THREE.CapsuleGeometry(.006,.055,2,5),hat,head,[Math.sin(a)*.272,.165,Math.cos(a)*.272]);rib.rotation.y=a}
    makePart(new THREE.SphereGeometry(.045,12,8),hat,head,[0,.47,.005],[1,.88,1]);
    const neckRing=new THREE.Mesh(new THREE.TorusGeometry(.135,.042,8,20),scarf);neckRing.rotation.x=Math.PI/2;neckRing.position.set(0,1.17,0);neckRing.castShadow=true;body.add(neckRing);
    const backpack=new THREE.Mesh(new THREE.CapsuleGeometry(.14,.22,4,10),new THREE.MeshStandardMaterial({color:0x8c583c,roughness:.96}));backpack.position.set(0,.84,.235);backpack.scale.set(.82,1,.55);backpack.castShadow=true;body.add(backpack);
    const armGeo=new THREE.CapsuleGeometry(.085,.22,3,7),forearmGeo=new THREE.CapsuleGeometry(.073,.18,3,7),thighGeo=new THREE.CapsuleGeometry(.095,.16,3,7),shinGeo=new THREE.CapsuleGeometry(.085,.17,3,7);this.avatarArms=[];this.avatarElbows=[];this.avatarLegs=[];this.avatarKnees=[];
    for(const s of [-1,1]){
      const arm=new THREE.Group();arm.position.set(s*.29,1.02,0);body.add(arm);makePart(armGeo,coat,arm,[0,-.115,0]);const elbow=new THREE.Group();elbow.position.set(0,-.235,0);arm.add(elbow);makePart(forearmGeo,coat,elbow,[0,-.09,0]);makePart(new THREE.SphereGeometry(.085,8,6),skin,elbow,[0,-.205,-.012]);this.avatarArms.push(arm);this.avatarElbows.push(elbow);
      const leg=new THREE.Group();leg.position.set(s*.125,.51,0);body.add(leg);makePart(thighGeo,trousers,leg,[0,-.115,0]);const knee=new THREE.Group();knee.position.set(0,-.25,0);leg.add(knee);makePart(shinGeo,trousers,knee,[0,-.09,0]);makePart(new THREE.SphereGeometry(.125,9,6),boots,knee,[0,-.17,-.055],[1,.65,1.35]);this.avatarLegs.push(leg);this.avatarKnees.push(knee)
    }
    this.player.userData.bob=body;
  }
  async loadCharacterAsset(){
    try{
      const loader=new GLTFLoader(),assetBase=new URL('../assets/child_character/',import.meta.url).href;
      const files=['male-child-01.glb','idle.glb','walk.glb','run.glb'];
      const [character,...clips]=await Promise.all(files.map(file=>loader.loadAsync(new URL(file,assetBase).href)));
      const model=character.scene,bounds=new THREE.Box3().setFromObject(model),height=bounds.max.y-bounds.min.y;
      const pivot=new THREE.Group();pivot.rotation.y=Math.PI;this.player.add(pivot);model.position.y=-bounds.min.y;model.scale.setScalar(1.45/height);pivot.add(model);
      model.traverse(object=>{if(object.isMesh){object.castShadow=true;object.receiveShadow=true}});
      this.avatarBody.visible=false;this.player.scale.setScalar(1);this.characterPivot=pivot;this.characterRig=model;
      this.characterMixer=new THREE.AnimationMixer(model);this.characterActions={};
      ['idle','walk','run'].forEach((name,index)=>{const clip=clips[index].animations[0];clip.name=name;clip.tracks.forEach(track=>{track.name=track.name.replace(/^Bip01(?=\.| )/,'Bip02')});if(name!=='idle')clip.tracks=clip.tracks.filter(track=>!/^Bip02\.(position|quaternion)$/.test(track.name));this.characterActions[name]=this.characterMixer.clipAction(clip)});
      this.characterActiveAction=null;this.characterGestureWeight=0;
      const bone=name=>model.getObjectByName(`Bip02 ${name}`);
      this.characterBones={spine:bone('Spine'),head:bone('Head'),leftUpper:bone('L UpperArm'),leftForearm:bone('L Forearm'),leftHand:bone('L Hand'),rightUpper:bone('R UpperArm'),rightForearm:bone('R Forearm'),rightHand:bone('R Hand'),leftThigh:bone('L Thigh'),rightThigh:bone('R Thigh'),leftCalf:bone('L Calf'),rightCalf:bone('R Calf')};
      const missing=Object.entries(this.characterBones).filter(([,joint])=>!joint).map(([key])=>key);if(missing.length)console.warn('Child rig is missing expected joints:',missing);
      console.info('Loaded the textured, rigged child explorer.');
    }catch(error){console.warn('Textured child model could not be loaded; using the built-in character:',error)}
  }
  rotateBoneToward(bone,child,target,weight){
    if(!bone||!child||weight<=0)return;
    bone.updateWorldMatrix(true,true);const start=bone.getWorldPosition(new THREE.Vector3()),end=child.getWorldPosition(new THREE.Vector3()),current=end.sub(start).normalize(),desired=target.clone().sub(start).normalize();
    if(current.lengthSq()<.001||desired.lengthSq()<.001)return;
    const delta=new THREE.Quaternion().setFromUnitVectors(current,desired),world=bone.getWorldQuaternion(new THREE.Quaternion()),parent=bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert(),local=parent.multiply(delta.multiply(world));bone.quaternion.slerp(local,weight);bone.updateWorldMatrix(true,true);
  }
  handGoal(side,height,forwardDistance=.34){
    const yaw=this.player.rotation.y,forward=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw)),right=new THREE.Vector3(-Math.cos(yaw),0,Math.sin(yaw));
    return this.player.position.clone().addScaledVector(forward,forwardDistance).addScaledVector(right,side*.36).add(new THREE.Vector3(0,height,0));
  }
  updateCharacterRig(dt,walking,running,pose){
    if(!this.characterMixer)return;
    const name=walking?(running?'run':'walk'):'idle',next=this.characterActions[name];
    if(next&&next!==this.characterActiveAction){if(this.characterActiveAction)this.characterActiveAction.fadeOut(.22);next.reset().fadeIn(.22).play();this.characterActiveAction=next}
    this.characterMixer.update(dt);
    const goal=pose==='idle'?0:1;this.characterGestureWeight+=(goal-this.characterGestureWeight)*Math.min(1,dt*7);const w=this.characterGestureWeight,b=this.characterBones;
    if(!b)return;
    const lean=pose==='touch-grass' ? .16 : pose==='touch-flower' ? .07 : pose==='smell-flowers' ? .22 : pose==='touch-butterfly' ? -.02 : 0;
    if(b.spine)b.spine.rotation.x+=lean*w;
    if(pose==='sit'){if(b.leftThigh)b.leftThigh.rotation.x+=1.05*w;if(b.rightThigh)b.rightThigh.rotation.x+=1.05*w;if(b.leftCalf)b.leftCalf.rotation.x+=.78*w;if(b.rightCalf)b.rightCalf.rotation.x+=.78*w}
    if(pose==='touch-grass'){if(b.leftThigh)b.leftThigh.rotation.x+=.38*w;if(b.rightThigh)b.rightThigh.rotation.x+=.38*w;if(b.leftCalf)b.leftCalf.rotation.x+=.72*w;if(b.rightCalf)b.rightCalf.rotation.x+=.72*w}
    if(pose==='smell-flowers'){if(b.leftThigh)b.leftThigh.rotation.x+=.18*w;if(b.rightThigh)b.rightThigh.rotation.x+=.18*w;if(b.leftCalf)b.leftCalf.rotation.x+=.28*w;if(b.rightCalf)b.rightCalf.rotation.x+=.28*w;if(b.head)b.head.rotation.x+=.2*w}
    const reach=(side,target)=>{const upper=side>0?b.rightUpper:b.leftUpper,forearm=side>0?b.rightForearm:b.leftForearm,hand=side>0?b.rightHand:b.leftHand;if(!upper||!forearm||!hand)return;const shoulder=upper.getWorldPosition(new THREE.Vector3()),elbow=forearm.getWorldPosition(new THREE.Vector3()),upperLength=shoulder.distanceTo(elbow),direction=target.clone().sub(shoulder).normalize(),outward=new THREE.Vector3(-Math.cos(this.player.rotation.y)*side,0,Math.sin(this.player.rotation.y)*side),bend=shoulder.addScaledVector(direction,upperLength*.76).addScaledVector(outward,upperLength*.42);this.rotateBoneToward(upper,forearm,bend,w*.86);this.rotateBoneToward(forearm,hand,target,w*.9)};
    if(pose==='touch-grass'&&this.actionTarget?.isObject3D){const target=this.actionTarget.getWorldPosition(new THREE.Vector3());target.y=this.terrain(target.x,target.z)+.13;reach(1,target)}
    if(pose==='touch-flower'&&this.actionTarget?.bloom){const target=this.actionTarget.bloom.getWorldPosition(new THREE.Vector3());reach(1,target)}
    if(pose==='touch-butterfly')reach(1,this.handGoal(1,.99,.34));
    if(pose==='catch-snow'){reach(-1,this.handGoal(-1,1.3,.24));reach(1,this.handGoal(1,1.3,.24));if(b.head)b.head.rotation.x-=.12*w}
    const pivotX=pose==='sleep'?Math.PI/2:0,pivotY=pose==='sleep' ? .18 : 0;
    this.characterPivot.rotation.x+=(pivotX-this.characterPivot.rotation.x)*Math.min(1,dt*5);
    this.characterPivot.position.y+=(pivotY-this.characterPivot.position.y)*Math.min(1,dt*5);
  }
  trailX(z){return -5.2+1.2*Math.sin((z+4)*.09)}
  makeTrail(){
    const segments=110,start=40,end=-25,width=2.7,positions=[],colors=[],indices=[];const rand=seeded(this.config.seed+31);const soil=[new THREE.Color('#827054'),new THREE.Color('#8c795b'),new THREE.Color('#75674f')];
    for(let i=0;i<=segments;i++){const z=start+(end-start)*i/segments,x=this.trailX(z),slope=1.2*.09*Math.cos((z+4)*.09),sideX=1/Math.sqrt(1+slope*slope),sideZ=-slope*sideX;for(const side of [-1,1]){const px=x+side*width*.5*sideX,pz=z+side*width*.5*sideZ;positions.push(px,this.terrain(px,pz)+.09,pz);const color=soil[Math.floor(rand()*soil.length)].clone().multiplyScalar(.9+rand()*.2);colors.push(color.r,color.g,color.b)}if(i<segments){const q=i*2;indices.push(q,q+1,q+2,q+1,q+3,q+2)}}
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals();const trail=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,side:THREE.DoubleSide}));trail.receiveShadow=true;this.scene.add(trail);
    const pebbleMats=soil.map(color=>new THREE.MeshStandardMaterial({color,roughness:1})),pebbleGeo=new THREE.DodecahedronGeometry(.055,0);for(let i=0;i<290;i++){const z=start-rand()*(start-end),side=(rand()-.5)*(width*.9),x=this.trailX(z)+side;const pebble=new THREE.Mesh(pebbleGeo,pebbleMats[i%pebbleMats.length]);pebble.position.set(x,this.terrain(x,z)+.13,z);pebble.scale.set(.8+rand()*1.7,.55+rand()*.6,.75+rand()*1.5);pebble.rotation.set(rand()*.3,rand()*6,rand()*.3);this.scene.add(pebble)}
  }
  positionWelcomeCamera(){const x=this.trailX(32),y=this.terrain(x,32),z=32;this.camera.position.set(x+Math.sin(this.cameraYaw)*5.7,y+3,z+Math.cos(this.cameraYaw)*5.7);this.lookTarget.set(this.trailX(12),this.terrain(this.trailX(12),12)+1.5,12);this.camera.lookAt(this.lookTarget)}
  beginWalkIn(){this.player.position.set(this.trailX(32),this.terrain(this.trailX(32),32),32);this.player.rotation.y=Math.PI;this.actionState='idle';this.actionSeatY=null;this.actionTarget=null;this.pendingAction=null;this.jumpHeight=0;this.jumpVelocity=0;this.player.visible=true;this.walkInRemaining=2.7}
  resetWalk(){this.keys={};this.move.x=0;this.move.y=0;this.pendingAction=null;this.actionState='idle';this.cameraYaw=.24;this.pitch=.27;this.cameraDistance=5.7;this.beginWalkIn();this.lookTarget.set(this.player.position.x,this.player.position.y+1.12,this.player.position.z);this.camera.position.set(this.player.position.x+Math.sin(this.cameraYaw)*5.7,this.player.position.y+2.15+this.pitch*1.45,this.player.position.z+Math.cos(this.cameraYaw)*5.7);this.camera.lookAt(this.lookTarget)}
  nearest(items,maxDistance){let closest=null,best=maxDistance;for(const item of items){const visible=item.isObject3D?item.visible:item.bloom?item.bloom.visible:true;if(!visible)continue;const p=item.position;const d=Math.hypot(p.x-this.player.position.x,p.z-this.player.position.z);if(d<best){best=d;closest=item}}return closest?{item:closest,distance:best}:null}
  isBlocked(x,z,ignore=null){return this.collisionObjects.some(o=>{if(o.object===ignore)return false;const next=Math.hypot(x-o.x,z-o.z),current=Math.hypot(this.player.position.x-o.x,this.player.position.z-o.z);return next<o.radius&&(current>=o.radius||next<current-.001)})}
  performAction(kind){
    if(!this.player.visible)return 'Step into the valley first.';this.pendingAction=null;this.actionState='idle';this.actionSeatY=null;this.actionTarget=null;
    if(kind==='snow'){if(this.config.weather!=='snow')return 'Choose snowfall in Nature Studio first.';this.actionState='catch-snow';return true}
    let result,position;
    if(kind==='sleep'){
      result=this.nearest(this.grass,10);if(!result)return 'Wander to a grassy patch first.';
      position=result.item.position.clone();position.y=this.terrain(position.x,position.z);
    }
    if(kind==='sit'){
      result=this.nearest(this.rocks,10);if(!result)return 'Wander closer to a rock first.';
      const rock=result.item,bounds=new THREE.Box3().setFromObject(rock);position=rock.position.clone();position.y=bounds.max.y+.03;
    }
    if(kind==='touch-grass'){
      result=this.nearest(this.grass,7);if(!result)return 'Wander closer to grass first.';
      const blade=result.item,dx=this.player.position.x-blade.position.x,dz=this.player.position.z-blade.position.z,distance=Math.hypot(dx,dz)||1;
      position=new THREE.Vector3(blade.position.x+dx/distance*.2,0,blade.position.z+dz/distance*.2);position.y=this.terrain(position.x,position.z);
    }
    if(kind==='touch-flower'||kind==='smell-flowers'){
      result=this.nearest(this.flowerSpots,9);if(!result)return 'Wander closer to some wildflowers first.';
      const flower=result.item,dx=this.player.position.x-flower.position.x,dz=this.player.position.z-flower.position.z,distance=Math.hypot(dx,dz),fallbackX=Math.sin(this.player.rotation.y),fallbackZ=Math.cos(this.player.rotation.y),awayX=distance>.05?dx/distance:fallbackX,awayZ=distance>.05?dz/distance:fallbackZ,offset=kind==='smell-flowers' ? .7 : .55;
      position=new THREE.Vector3(flower.position.x+awayX*offset,0,flower.position.z+awayZ*offset);position.y=this.terrain(position.x,position.z);
    }
    this.pendingAction={kind,position,target:result?.item||null};return true;
  }
  jump(){if(!this.player.visible)return;this.pendingAction=null;this.actionState='idle';this.actionSeatY=null;if(this.jumpHeight===0){this.jumpVelocity=5.7}}
  setRunMode(enabled){this.runMode=Boolean(enabled)}
  stand(){this.pendingAction=null;this.actionState='idle';this.actionSeatY=null;this.actionTarget=null}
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
    const y=this.terrain(x,z),group=new THREE.Group();group.position.set(x,y,z);group.scale.setScalar(scale);group.rotation.y=(x*7+z*3)%6.28;group.userData.treeType=type;group.userData.scale=scale;this.collisionObjects.push({x,z,radius:scale*1.65+.48,object:group});
    const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.12,.25,3.2,7),new THREE.MeshStandardMaterial({color:type?'#544b39':'#64513c',roughness:1}));trunk.position.y=1.55;trunk.castShadow=true;group.add(trunk);
    if(type===0){for(let j=0;j<5;j++){const y=2.1+j*.48,r=1.48-j*.18;const crown=new THREE.Mesh(new THREE.ConeGeometry(r,1.5,8,1),new THREE.MeshStandardMaterial({color:['#344f3d','#3f5c43','#4b6548'][j%3],roughness:.9}));crown.position.y=y;crown.castShadow=true;crown.receiveShadow=true;group.add(crown);const cap=new THREE.Mesh(new THREE.ConeGeometry(r*.27,.42,8),this.snowMaterial);cap.position.y=y+.56;cap.visible=false;group.add(cap);this.snowCaps.push(cap)}}
    else {for(let j=0;j<5;j++){const r=1.2+(j%2)*.2,x=Math.sin(j*18)*.56,y=3.05+(j%3)*.45,z=Math.cos(j*11)*.45,crown=new THREE.Mesh(new THREE.IcosahedronGeometry(r,1),new THREE.MeshStandardMaterial({color:['#4a6343','#5d7148','#6b784c'][j%3],roughness:.95}));crown.position.set(x,y,z);crown.scale.set(1,.85,1);crown.castShadow=true;group.add(crown);const cap=new THREE.Mesh(new THREE.SphereGeometry(r*1.015,12,8,0,Math.PI*2,0,Math.PI/2),this.snowMaterial);cap.position.set(x,y+.03,z);cap.scale.set(1,.85,1);cap.visible=false;group.add(cap);this.snowCaps.push(cap)}}
    group.traverse(o=>{if(o.isMesh)o.userData.sway=(.3+Math.random()*.7)*this.config.wind});this.windObjects.push(group);this.scene.add(group);return group;
  }
  makeVegetation(){
    this.trees=[];const rand=seeded(this.config.seed);for(let i=0;i<205;i++){const angle=rand()*Math.PI*2,r=11+rand()*30;let x=Math.cos(angle)*r,z=Math.sin(angle)*r-8;if(Math.abs(x)<4.6&&z>-29&&z<25) x+=Math.sign(x||1)*(5+rand()*5);if(z>-3&&z<8&&Math.abs(x)<9)continue;if(z>-20&&z<-8&&Math.abs(x)<5)continue;if(Math.abs(x-this.trailX(z))<3.2)continue;const scale=.72+rand()*.72;this.trees.push(this.makeTree(x,z,scale,0))}
    const shrubMats=['#596b47','#6b784f','#778357'].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:1}));this.shrubs=[];for(let i=0;i<150;i++){let x=(rand()-.5)*69,z=(rand()-.5)*77;if(Math.abs(x)<5&&z>-30&&z<25)continue;if(Math.abs(x-this.trailX(z))<2.1)continue;const s=.12+rand()*.2,shrub=new THREE.Mesh(new THREE.IcosahedronGeometry(1,2),shrubMats[i%3]);shrub.position.set(x,this.terrain(x,z)+s*.42,z);shrub.scale.set(s*1.6,s*.78,s*1.34);shrub.rotation.y=rand()*Math.PI*2;shrub.castShadow=i%8===0;this.scene.add(shrub);this.shrubs.push(shrub)}
    this.flowers=[];this.flowerSpots=[];const flowerMat=[0xe6d9a1,0xd5a6a4,0xc6cf9b,0xece4d0].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:.86}));const stemMat=new THREE.MeshStandardMaterial({color:0x596b43,roughness:1}),centerMat=new THREE.MeshStandardMaterial({color:0xd4aa56,roughness:.9}),leafMat=new THREE.MeshStandardMaterial({color:0x617a4d,roughness:.95});
    const petalGeo=new THREE.SphereGeometry(1,9,6),centerGeo=new THREE.SphereGeometry(1,9,6),leafGeo=new THREE.SphereGeometry(1,8,5),buckets=[0,1,2].map(()=>({positions:[],indices:[]}));
    const appendPart=(bucket,source,matrix)=>{const geometry=source.clone();geometry.applyMatrix4(matrix);const p=geometry.attributes.position,offset=bucket.positions.length/3;for(let j=0;j<p.count;j++)bucket.positions.push(p.getX(j),p.getY(j),p.getZ(j));if(geometry.index){for(let j=0;j<geometry.index.count;j++)bucket.indices.push(offset+geometry.index.getX(j))}else for(let j=0;j<p.count;j++)bucket.indices.push(offset+j);geometry.dispose()};
    for(let petal=0;petal<6;petal++){const angle=petal*Math.PI/3,position=new THREE.Vector3(Math.cos(angle)*.035,.22,Math.sin(angle)*.035),rotation=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),-angle),scale=new THREE.Vector3(.04,.014,.026);appendPart(buckets[0],petalGeo,new THREE.Matrix4().compose(position,rotation,scale))}
    appendPart(buckets[1],centerGeo,new THREE.Matrix4().compose(new THREE.Vector3(0,.22,0),new THREE.Quaternion(),new THREE.Vector3(.025,.021,.025)));
    for(const side of [-1,1]){const position=new THREE.Vector3(side*.035,.085,0),rotation=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),side*.7),scale=new THREE.Vector3(.064,.012,.025);appendPart(buckets[2],leafGeo,new THREE.Matrix4().compose(position,rotation,scale))}
    const bloomGeometry=new THREE.BufferGeometry(),bloomPositions=[],bloomIndices=[];let vertexOffset=0,indexOffset=0;for(let materialIndex=0;materialIndex<buckets.length;materialIndex++){const part=buckets[materialIndex];bloomPositions.push(...part.positions);for(const index of part.indices)bloomIndices.push(vertexOffset+index);bloomGeometry.addGroup(indexOffset,part.indices.length,materialIndex);vertexOffset+=part.positions.length/3;indexOffset+=part.indices.length}
    bloomGeometry.setAttribute('position',new THREE.Float32BufferAttribute(bloomPositions,3));bloomGeometry.setIndex(bloomIndices);bloomGeometry.computeVertexNormals();
    for(let i=0;i<700;i++){let x=(rand()-.5)*46,z=(rand()-.5)*49;if(Math.abs(x)<3.5||Math.abs(x-this.trailX(z))<1.65)continue;if(rand()>.43)continue;const y=this.terrain(x,z),flower=new THREE.Group();flower.position.set(x,y,z);flower.scale.setScalar(.82+rand()*.38);const stem=new THREE.Mesh(new THREE.CylinderGeometry(.009,.015,.22,6),stemMat);stem.position.y=.11;stem.rotation.z=(rand()-.5)*.15;const bloom=new THREE.Mesh(bloomGeometry,[flowerMat[i%flowerMat.length],centerMat,leafMat]);bloom.position.y=.04;flower.add(stem,bloom);this.scene.add(flower);this.flowers.push(flower);this.flowerSpots.push({position:flower.position,bloom})}
    this.makeGrass(rand);
    this.setDensity(this.config.vegetation.density);
  }
  makeGrass(rand){
    // Three crossed, tapered blades make each meadow tuft. Instance transforms keep the
    // valley dense without thousands of separate draw calls; the vertex shader bends tips.
    const positions=[],indices=[];const bladeAngles=[0,Math.PI/3,Math.PI*2/3];
    for(const angle of bladeAngles){const start=positions.length/3,co=Math.cos(angle),si=Math.sin(angle),width=.052+Math.sin(angle*3)*.006;const points=[[-width*.5,0,0],[width*.5,0,0],[-width*.29,.29,.012],[width*.29,.29,.012],[0,.62,.04]];for(const [x,y,z] of points)positions.push(x*co+z*si,y,-x*si+z*co);indices.push(start,start+2,start+1,start+1,start+2,start+3,start+2,start+4,start+3,start+3,start+4,start+2)}
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setIndex(indices);geometry.computeVertexNormals();
    const material=new THREE.MeshStandardMaterial({color:'#718251',roughness:.96,side:THREE.DoubleSide});const uniforms=this.grassUniforms;
    material.onBeforeCompile=shader=>{Object.assign(shader.uniforms,{uGrassTime:uniforms.time,uGrassWind:uniforms.wind,uGrassPlayer:uniforms.player,uGrassTouch:uniforms.touch});shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform float uGrassTime;\nuniform float uGrassWind;\nuniform vec3 uGrassPlayer;\nuniform float uGrassTouch;');shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`vec3 transformed = vec3(position);
      vec4 grassRoot = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      float grassTip = clamp(position.y / 0.62, 0.0, 1.0);
      float grassFlex = grassTip * grassTip;
      float grassPhase = uGrassTime * 1.05 + grassRoot.x * 0.21 + grassRoot.z * 0.17;
      float grassDistance = length(grassRoot.xz - uGrassPlayer.xz);
      float grassTouch = uGrassTouch * (1.0 - smoothstep(0.25, 1.85, grassDistance));
      vec3 grassAwayWorld = vec3(grassRoot.x - uGrassPlayer.x, 0.0, grassRoot.z - uGrassPlayer.z);
      vec3 grassAwayLocal = inverse(mat3(modelMatrix * instanceMatrix)) * grassAwayWorld;
      transformed.x += sin(grassPhase) * 0.24 * uGrassWind * grassFlex + grassAwayLocal.x * grassTouch * 0.28 * grassFlex;
      transformed.z += cos(grassPhase * 0.73) * 0.13 * uGrassWind * grassFlex + grassAwayLocal.z * grassTouch * 0.28 * grassFlex;
      transformed.y -= grassTouch * 0.055 * grassFlex;`)};
    material.customProgramCacheKey=()=> 'elsewhere-meadow-wind-v2';
    const total=9200;this.grassMesh=new THREE.InstancedMesh(geometry,material,total);this.grassMesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);this.grassMesh.frustumCulled=false;this.grassMesh.castShadow=false;this.grassMesh.receiveShadow=false;this.grass=[];this.grassAnchorIndices=[];
    const dummy=new THREE.Object3D(),palette=['#52683f','#617448','#71804d','#4d623c','#7c8050'].map(c=>new THREE.Color(c));
    for(let i=0;i<total;i++){
      let x,z,tries=0;do{x=(rand()-.5)*56;z=(rand()-.5)*60;tries++}while(tries<14&&(Math.abs(x)<4.2||Math.abs(x-this.trailX(z))<1.8||this.collisionObjects.some(o=>Math.hypot(x-o.x,z-o.z)<o.radius+.38)));
      const y=this.terrain(x,z),scale=.32+rand()*.26;dummy.position.set(x,y+.018,z);dummy.rotation.set(0,rand()*Math.PI*2,0);dummy.scale.set(scale,scale*(.76+rand()*.48),scale);dummy.updateMatrix();this.grassMesh.setMatrixAt(i,dummy.matrix);this.grassMesh.setColorAt(i,palette[Math.floor(rand()*palette.length)]);
      if(i%8===0){const anchor=new THREE.Object3D();anchor.position.set(x,y,z);anchor.userData.bladeIndex=i;this.grass.push(anchor);this.grassAnchorIndices.push(i)}
    }
    this.grassMesh.count=total;this.grassBladeCount=total;this.scene.add(this.grassMesh);
  }
  loadEnvironmentalAssets(){
    // Photo-scanned CC0 Poly Haven details ground the meadow and waterfall banks in real forms.
    this.assetVegetation=[];const loader=new GLTFLoader();
    new RGBELoader().load(new URL('../assets/lakeside_sunrise_1k.hdr',import.meta.url).href,texture=>{texture.mapping=THREE.EquirectangularReflectionMapping;this.scene.environment=texture;this.scene.environmentIntensity=this.config.timeOfDay==='night' ? .12 : this.config.timeOfDay==='sunset' ? .5 : .72},undefined,error=>console.warn('Poly Haven lakeside environment could not be loaded:',error));
    loader.load(new URL('../assets/grass_medium_02/grass_medium_02_1k.gltf',import.meta.url).href,gltf=>{
      const template=gltf.scene;const rand=seeded(79042);for(let i=0;i<30;i++){const side=i%2?1:-1,z=-27+rand()*48,x=1.7*Math.sin(z*.105)+side*(5.1+rand()*5.2);if(Math.abs(x-this.trailX(z))<2.7)continue;const clump=template.clone(true);clump.position.set(x,this.terrain(x,z),z);const size=.3+rand()*.18;clump.scale.setScalar(size);clump.rotation.y=rand()*Math.PI*2;clump.userData.sway=.65+rand()*.55;this.windObjects.push(clump);this.scene.add(clump);this.assetVegetation.push(clump)}this.setDensity(this.config.vegetation.density);
    },undefined,error=>console.warn('Poly Haven meadow grass could not be loaded:',error));
    loader.load(new URL('../assets/rock_moss_set_01/rock_moss_set_01_1k.gltf',import.meta.url).href,gltf=>{
      const variants=gltf.scene.children.filter(o=>o.isObject3D);
      variants.forEach(rock=>rock.traverse(o=>{if(!o.isMesh)return;const materials=Array.isArray(o.material)?o.material.map(m=>m.clone()):[o.material.clone()];materials.forEach(m=>{m.color?.set('#b9aa92');m.roughness=Math.max(m.roughness??.8,.86)});o.material=Array.isArray(o.material)?materials:materials[0]}));
      const previous=new Set(this.rocks);this.collisionObjects=this.collisionObjects.filter(item=>!previous.has(item.object));
      this.rocks.forEach(rock=>{this.scene.remove(rock);rock.geometry?.dispose();const mats=Array.isArray(rock.material)?rock.material:[rock.material];mats.forEach(mat=>mat?.dispose())});this.rocks=[];
      const rand=seeded(911);for(let i=0;i<58;i++){
        const z=-23+rand()*44,side=rand()>.5?1:-1,x=1.7*Math.sin(z*.105)+side*(2.5+rand()*2.2),source=variants[i%variants.length],bounds=new THREE.Box3().setFromObject(source),size=i%9===0?.34+rand()*.16:.15+rand()*.21,rock=source.clone(true);
        rock.position.set(x,this.terrain(x,z)-bounds.min.y*size,z);rock.scale.setScalar(size);rock.rotation.set((rand()-.5)*.12,rand()*Math.PI*2,(rand()-.5)*.12);rock.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});this.scene.add(rock);this.rocks.push(rock);this.assetVegetation.push(rock);
        const dimensions=bounds.getSize(new THREE.Vector3());this.collisionObjects.push({x,z,radius:Math.max(dimensions.x,dimensions.z)*size*.48+.24,object:rock});
      }this.setDensity(this.config.vegetation.density);
    },undefined,error=>console.warn('Poly Haven riverbank rocks could not be loaded:',error));
    loader.load(new URL('../assets/pine_sapling_small/pine_sapling_small_1k.gltf',import.meta.url).href,gltf=>{
      const variants=gltf.scene.children.filter(o=>o.isObject3D);if(!variants.length)return;
      const candidates=this.trees.map((tree,index)=>({tree,index,gap:Math.abs(tree.position.x-this.trailX(tree.position.z))})).filter(item=>item.tree.userData.treeType===0).sort((a,b)=>a.gap-b.gap);const treeRand=seeded(this.config.seed+151);
      candidates.forEach(({tree,index},i)=>{
        const source=variants[i%variants.length],bounds=new THREE.Box3().setFromObject(source),size=bounds.getSize(new THREE.Vector3()),height=Math.max(.01,size.y),radius=Math.max(size.x,size.z)*.5,targetHeight=4.1+treeRand()*4.2,scale=targetHeight/height;
        const realTree=new THREE.Group();realTree.position.set(tree.position.x,this.terrain(tree.position.x,tree.position.z),tree.position.z);realTree.rotation.set((treeRand()-.5)*.025,tree.rotation.y,(treeRand()-.5)*.035);realTree.scale.setScalar(scale);realTree.visible=tree.visible;realTree.userData.sway=.55+treeRand()*.45;realTree.userData.realAsset=true;
        const model=source.clone(true);model.position.set(0,-bounds.min.y,0);model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});realTree.add(model);
        for(const fraction of [.48,.64,.78,.89]){const r=radius*(1-fraction)*.24;if(r<.018)continue;const cap=new THREE.Mesh(new THREE.SphereGeometry(r,8,5,0,Math.PI*2,0,Math.PI/2),this.snowMaterial);cap.position.y=height*fraction;cap.visible=this.config.weather==='snow';realTree.add(cap);this.snowCaps.push(cap)}
        this.scene.add(realTree);const obstacle=this.collisionObjects.find(o=>o.object===tree);if(obstacle){obstacle.object=realTree;obstacle.radius=Math.max(obstacle.radius,radius*scale+.55)}const windIndex=this.windObjects.indexOf(tree);if(windIndex>=0)this.windObjects[windIndex]=realTree;
        this.snowCaps=this.snowCaps.filter(cap=>cap.parent!==tree);this.scene.remove(tree);tree.traverse(o=>{if(o.isMesh){o.geometry.dispose();const materials=Array.isArray(o.material)?o.material:[o.material];materials.forEach(material=>{if(material!==this.snowMaterial)material.dispose()})}});this.trees[index]=realTree;
      });this.setDensity(this.config.vegetation.density);
    },undefined,error=>console.warn('Poly Haven pine sapling could not be loaded:',error));
  }
  makeWildlife(){
    const birdMat=new THREE.MeshStandardMaterial({color:0x283c35,roughness:1});const wingMat=new THREE.MeshStandardMaterial({color:0x35483e,roughness:1,side:THREE.DoubleSide});const rand=seeded(88214);
    for(let i=0;i<10;i++){const group=new THREE.Group(),wings=[];const body=new THREE.Mesh(new THREE.SphereGeometry(.105,7,5),birdMat);body.scale.set(1.55,.65,.7);group.add(body);for(const side of [-1,1]){const wing=new THREE.Mesh(new THREE.PlaneGeometry(.29,.1),wingMat);wing.position.set(0,.05,side*.15);wing.rotation.y=side*.25;group.add(wing);wings.push(wing)}group.position.set((rand()-.5)*36,13+rand()*9,-15-rand()*36);this.scene.add(group);this.birds.push({group,wings,origin:group.position.clone(),phase:rand()*7,speed:.27+rand()*.34})}
    const gold=new THREE.MeshStandardMaterial({color:0xf1d78b,emissive:0x30200a,roughness:.55});const wingGold=new THREE.MeshBasicMaterial({color:0xdcc990,side:THREE.DoubleSide});for(let i=0;i<12;i++){const b=new THREE.Group(),wings=[];const body=new THREE.Mesh(new THREE.SphereGeometry(.04,6,5),gold);b.add(body);for(const s of [-1,1]){const w=new THREE.Mesh(new THREE.PlaneGeometry(.11,.085),wingGold);w.position.set(s*.045,.025,0);w.rotation.y=s*.25;b.add(w);wings.push(w)}b.position.set((rand()-.5)*19,1+rand()*3,(rand()-.5)*22);this.scene.add(b);this.butterflies.push({group:b,wings,phase:rand()*9,origin:b.position.clone(),speed:.45+rand()*.55})}
  }
  makeAtmosphere(){
    const skyGeo=new THREE.SphereGeometry(280,32,20);this.skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,uniforms:{top:{value:new THREE.Color('#729b9d')},horizon:{value:new THREE.Color('#d6d6b8')},sunDir:{value:new THREE.Vector3(-.55,.7,-.45)},time:{value:0}},vertexShader:`varying vec3 vWorld; void main(){vec4 p=modelMatrix*vec4(position,1.);vWorld=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,fragmentShader:`uniform vec3 top;uniform vec3 horizon;uniform vec3 sunDir;uniform float time;varying vec3 vWorld;void main(){vec3 d=normalize(vWorld-cameraPosition);float h=smoothstep(-.04,.55,d.y);vec3 c=mix(horizon,top,h);float sun=pow(max(dot(d,normalize(sunDir)),0.),48.);c+=vec3(1.,.71,.42)*sun*.75;float haze=exp(-max(d.y,0.)*5.);c=mix(c,horizon,haze*.2);gl_FragColor=vec4(c,1.);}`});this.sky=new THREE.Mesh(skyGeo,this.skyMat);this.scene.add(this.sky);
    // High, translucent cloud streaks are restrained so the mountains stay legible.
    const cloudMat=new THREE.MeshBasicMaterial({color:0xe8e9dc,transparent:true,opacity:.14,depthWrite:false});this.clouds=[];for(let i=0;i<11;i++){const cloud=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),cloudMat);cloud.position.set((i-5)*17,29+(i%4)*2,-48-(i%3)*16);cloud.scale.set(9+(i%3)*3,.75,2.2);this.scene.add(cloud);this.clouds.push(cloud)}this.setWeather(this.config.weather);
  }
  setDensity(value){this.config.vegetation.density=value;const d=value;this.trees.forEach((t,i)=>{t.visible=((i*.618)%1)<.46+d*.59});this.shrubs?.forEach((o,i)=>o.visible=((i*.731)%1)<.25+d*.72);this.flowers?.forEach((o,i)=>o.visible=this.config.vegetation.flowers!==false&&((i*.331)%1)<.13+d*.8);if(this.grassMesh){this.grassMesh.count=Math.floor(this.grassBladeCount*(.18+d*.82));this.grass.forEach((anchor,i)=>anchor.visible=this.grassAnchorIndices[i]<this.grassMesh.count)}this.assetVegetation?.forEach((o,i)=>o.visible=((i*.271)%1)<.14+d*.86)}
  setTime(time){this.config.timeOfDay=time;const looks={morning:{sky:'#788f94',horizon:'#e3d8bf',sun:'#ffdfa9',int:2.5,hemi:1.25,fog:0xb8c2b1,exp:1.08,sunpos:[-38,28,-35]},sunset:{sky:'#526a83',horizon:'#e9a275',sun:'#ff9c63',int:2.25,hemi:1.05,fog:0xc39b87,exp:1.08,sunpos:[-48,12,-31]},night:{sky:'#14283b',horizon:'#344c59',sun:'#a9cbd4',int:.48,hemi:.48,fog:0x354f59,exp:.85,sunpos:[23,32,-27]}};const l=looks[time];this.skyMat.uniforms.top.value.set(l.sky);this.skyMat.uniforms.horizon.value.set(l.horizon);this.skyMat.uniforms.sunDir.value.set(...l.sunpos).normalize();this.sun.color.set(l.sun);this.sun.intensity=l.int;this.sun.position.set(...l.sunpos);this.hemi.intensity=l.hemi;this.scene.environmentIntensity=time==='night' ? .12 : time==='sunset' ? .5 : .72;this.scene.fog.color.set(this.config.weather==='snow'?(time==='night'?0x81909a:0xcbd9d7):l.fog);this.renderer.toneMappingExposure=l.exp;this.timeTarget=time==='night'?1:0;}
  setWeather(weather){this.config.weather=weather;if(this.mountainUniforms)this.mountainUniforms.snow.value=weather==='snow'?1:0;this.snowCaps.forEach(cap=>cap.visible=weather==='snow');const labels={clear:'A clear morning',rain:'Rain in the valley',fog:'A soft valley fog',snow:'Snowfall in the valley'};document.querySelector('#weather-label').textContent=labels[weather];const snowAction=document.querySelector('#snow-action');if(snowAction){snowAction.hidden=false;snowAction.title=weather==='snow'?'Hold your hands out and feel the falling snow':'Start snowfall and feel the snow'}if(weather!=='snow'&&this.actionState==='catch-snow')this.actionState='idle';if(weather==='fog'){this.scene.fog.density=.015;this.scene.fog.color.set(this.config.timeOfDay==='night'?0x455b61:0xc0cfc4)}else if(weather==='snow'){this.scene.fog.density=.006;this.scene.fog.color.set(this.config.timeOfDay==='night'?0x81909a:0xcbd9d7)}else{this.scene.fog.density=weather==='rain'?.008:.0048;}
    if(this.precipitation){this.scene.remove(this.precipitation);this.precipitation.geometry.dispose();this.precipitation.material.dispose();this.precipitation=null;this.precipitationType=null}if(weather==='rain'||weather==='snow'){const isSnow=weather==='snow',n=isSnow?1500:1050,pos=new Float32Array(n*3);for(let i=0;i<n;i++){pos[i*3]=(Math.random()-.5)*62;pos[i*3+1]=Math.random()*25;pos[i*3+2]=(Math.random()-.5)*62}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));this.precipitation=new THREE.Points(g,new THREE.PointsMaterial({color:isSnow?0xf4f8f3:0xd4e0df,size:isSnow ? .13 : .075,transparent:true,opacity:isSnow ? .88 : .58,depthWrite:false}));this.precipitationType=weather;this.scene.add(this.precipitation)} }
  setWind(v){this.config.wind=v;this.windObjects.forEach((o,i)=>o.userData.sway=.4+(i%7)*.08)}
  setWildlife(kind,on){this.config.wildlife[kind]=on;const group=kind==='birds'?this.birds:this.butterflies;group.forEach(item=>item.group.visible=on)}
  applyConfig(config){this.config=config;this.config.vegetation.flowers=this.config.vegetation.flowers!==false;this.setTime(config.timeOfDay);this.setWeather(config.weather);this.setWind(config.wind);this.setDensity(config.vegetation.density);this.setWildlife('birds',config.wildlife.birds!==false);this.setWildlife('butterflies',config.wildlife.butterflies!==false)}
  resize(){this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();this.renderer.setSize(innerWidth,innerHeight)}
  frame(){const dt=Math.min(this.clock.getDelta(),.045);this.elapsed+=dt;const t=this.elapsed;this.sky.position.copy(this.camera.position);this.skyMat.uniforms.time.value=t;
    const forward=new THREE.Vector3(-Math.sin(this.cameraYaw),0,-Math.cos(this.cameraYaw));const right=new THREE.Vector3(Math.cos(this.cameraYaw),0,-Math.sin(this.cameraYaw));const forwardInput=(this.keys.KeyW||this.keys.ArrowUp?1:0)-(this.keys.KeyS||this.keys.ArrowDown?1:0);const sideInput=(this.keys.KeyD||this.keys.ArrowRight?1:0)-(this.keys.KeyA||this.keys.ArrowLeft?1:0);const dir=forward.multiplyScalar(this.move.y+forwardInput).add(right.multiplyScalar(this.move.x+sideInput));const userMoving=dir.lengthSq()>0;if(userMoving){this.pendingAction=null;this.actionState='idle';this.actionSeatY=null;this.actionTarget=null}
    let autoWalking=this.walkInRemaining>0||Boolean(this.pendingAction);if(this.walkInRemaining>0){dir.set(this.trailX(this.player.position.z-1)-this.player.position.x,0,-1);this.walkInRemaining=Math.max(0,this.walkInRemaining-dt)}else if(this.pendingAction){const dx=this.pendingAction.position.x-this.player.position.x,dz=this.pendingAction.position.z-this.player.position.z,distance=Math.hypot(dx,dz);if(distance<.72){const action=this.pendingAction;this.player.position.x=action.position.x;this.player.position.z=action.position.z;this.pendingAction=null;this.actionState=action.kind==='sit-ground'?'sit':action.kind;this.actionTarget=action.target;if(action.kind==='sit'||action.kind==='sit-ground')this.actionSeatY=action.position.y;dir.set(0,0,0);autoWalking=false}else dir.set(dx,0,dz)}
    let walking=false,runningNow=false;
    if(dir.lengthSq()>0){
      dir.normalize();runningNow=!autoWalking&&(this.runMode||this.keys.ShiftLeft||this.keys.ShiftRight);const speed=autoWalking?1.45:(runningNow?3.8:1.55),startX=this.player.position.x,startZ=this.player.position.z,nextX=clamp(startX+dir.x*speed*dt,-17,17),nextZ=clamp(startZ+dir.z*speed*dt,-31,38),ignore=autoWalking&&this.pendingAction?.kind==='sit'?this.pendingAction.target:null;
      if(!this.isBlocked(nextX,nextZ,ignore)){this.player.position.x=nextX;this.player.position.z=nextZ}else{if(!this.isBlocked(nextX,startZ,ignore))this.player.position.x=nextX;if(!this.isBlocked(this.player.position.x,nextZ,ignore))this.player.position.z=nextZ}
      const distance=Math.hypot(this.player.position.x-startX,this.player.position.z-startZ);walking=distance>.0005;if(walking){this.gaitPhase+=distance*(runningNow?4.05:5.15);const targetYaw=Math.atan2(-dir.x,-dir.z);this.player.rotation.y+=Math.atan2(Math.sin(targetYaw-this.player.rotation.y),Math.cos(targetYaw-this.player.rotation.y))*Math.min(1,dt*3.2)}
    }
    let groundY=this.terrain(this.player.position.x,this.player.position.z);if(this.actionState==='sit'&&this.actionSeatY!==null)groundY=this.actionSeatY;else if(this.actionState==='sleep'){const yaw=this.player.rotation.y;for(let along=-.25;along<=1.9;along+=.25){for(const side of [-.32,0,.32]){const x=this.player.position.x+Math.sin(yaw)*along+Math.cos(yaw)*side,z=this.player.position.z+Math.cos(yaw)*along-Math.sin(yaw)*side;groundY=Math.max(groundY,this.terrain(x,z))}}groundY+=.035}if(this.jumpVelocity!==0||this.jumpHeight>0){this.jumpHeight+=this.jumpVelocity*dt;this.jumpVelocity-=14*dt;if(this.jumpHeight<=0){this.jumpHeight=0;this.jumpVelocity=0}}this.player.position.y=groundY+this.jumpHeight;
    const running=walking&&runningNow,step=this.gaitPhase,pose=this.actionState;
    const poseBody=pose==='sleep' ? Math.PI/2 : pose==='sit' ? .16 : pose==='touch-grass' ? -.27 : pose==='touch-flower' ? -.08 : pose==='smell-flowers' ? -.2 : pose==='touch-butterfly' ? -.045 : pose==='catch-snow' ? -.025 : walking ? (running ? -.09 : -.035) : Math.sin(t*.7)*.008;
    this.avatarBody.rotation.x+=(poseBody-this.avatarBody.rotation.x)*Math.min(1,dt*5);
    const bodyY=pose==='sleep' ? .23 : pose==='sit' ? .02 : pose==='touch-grass' ? -.075 : pose==='smell-flowers' ? -.025 : walking ? .025+Math.abs(Math.sin(step*2))*(running ? .052 : .028) : Math.sin(t*1.35)*.012;
    this.avatarBody.position.y+=(bodyY-this.avatarBody.position.y)*Math.min(1,dt*6);
    const sway=walking ? Math.sin(step)*(running ? .035 : .018) : Math.sin(t*.65)*.012;
    this.avatarBody.rotation.z+=(sway-this.avatarBody.rotation.z)*Math.min(1,dt*5);
    const headYaw=pose==='sleep'?0:walking?Math.sin(step*.48)*.045:Math.sin(t*.42)*.028;
    const headTilt=pose==='sleep'?0:walking?Math.sin(step*.5)*.018:Math.sin(t*.61)*.012;
    const headNod=pose==='sleep' ? 0 : pose==='touch-grass' ? -.29 : pose==='touch-flower' ? -.1 : pose==='smell-flowers' ? -.24 : pose==='touch-butterfly' ? .17 : pose==='catch-snow' ? .25 : walking ? (running ? -.045 : -.018) : Math.sin(t*.83)*.009;
    this.avatarHead.rotation.y+=(headYaw-this.avatarHead.rotation.y)*Math.min(1,dt*3.5);
    this.avatarHead.rotation.z+=(headTilt-this.avatarHead.rotation.z)*Math.min(1,dt*3.5);
    this.avatarHead.rotation.x+=(headNod-this.avatarHead.rotation.x)*Math.min(1,dt*3.5);
    const blinkPhase=(t+1.7)%4.8,blink=pose==='sleep'?1:blinkPhase<.15?Math.sin(blinkPhase/.15*Math.PI):0;
    this.avatarEyes.forEach(eye=>{eye.scale.y=1-blink*.9});
    this.avatarLegs.forEach((leg,i)=>{const stride=running ? .72 : .48,target=pose==='sit' ? 1.12 : pose==='sleep' ? 0 : pose==='touch-grass' ? .48 : walking ? Math.sin(step+i*Math.PI)*stride : Math.sin(t*1.2+i)*.012;leg.rotation.x+=(target-leg.rotation.x)*Math.min(1,dt*9)});
    this.avatarKnees.forEach((knee,i)=>{const bend=pose==='sit' ? .8 : pose==='touch-grass' ? .58 : walking ? Math.max(0,Math.sin(step+i*Math.PI+Math.PI*.3))*(running ? .8 : .36) : Math.sin(t*.8+i)*.01;knee.rotation.x+=(bend-knee.rotation.x)*Math.min(1,dt*10)});
    this.avatarArms.forEach((arm,i)=>{const swing=running ? .62 : .38,target=pose==='touch-grass'&&i===0 ? 1.2 : pose==='touch-flower'&&i===0 ? 1.08 : pose==='touch-butterfly'&&i===1 ? .28 : pose==='sleep' ? 0 : walking ? Math.sin(step+i*Math.PI+Math.PI)*swing : pose==='sit' ? .22 : Math.sin(t*.9+i)*.015;arm.rotation.x+=(target-arm.rotation.x)*Math.min(1,dt*8);const spread=pose==='catch-snow'?(i===0?-1.9:1.9):pose==='touch-butterfly'&&i===1?-1.35:0;arm.rotation.z+=(spread-arm.rotation.z)*Math.min(1,dt*7)});
    this.avatarElbows.forEach((elbow,i)=>{const bend=pose==='sit' ? .15 : pose==='catch-snow' ? .34 : pose==='touch-grass'||pose==='touch-flower' ? .24 : walking ? (running ? .32 : .1) : Math.sin(t*.7+i)*.015;elbow.rotation.x+=(bend-elbow.rotation.x)*Math.min(1,dt*8)});
    if(pose==='touch-flower'&&this.actionTarget?.bloom)this.actionTarget.bloom.scale.setScalar(1+Math.sin(t*4)*.13);
    if(pose==='smell-flowers'&&this.actionTarget?.bloom)this.actionTarget.bloom.scale.setScalar(1+Math.sin(t*2.2)*.045);
    this.updateCharacterRig(dt,walking,running,pose);
    if(this.player.visible){
      const followDistance=this.cameraDistance||5.7,target=new THREE.Vector3(this.player.position.x,this.player.position.y+1.12,this.player.position.z),desired=new THREE.Vector3(this.player.position.x+Math.sin(this.cameraYaw)*followDistance,this.player.position.y+2.15+this.pitch*1.45,this.player.position.z+Math.cos(this.cameraYaw)*followDistance).sub(target);let fraction=1;
      for(let sample=1;sample<=20;sample++){const t=sample/20,x=target.x+desired.x*t,z=target.z+desired.z*t,y=target.y+desired.y*t;if(y<this.terrain(x,z)+.72){fraction=Math.max(.04,(sample-1)/20);break}}
      const horizontalLength=Math.hypot(desired.x,desired.z)*fraction,dirX=desired.x/(Math.hypot(desired.x,desired.z)||1),dirZ=desired.z/(Math.hypot(desired.x,desired.z)||1);let safeDistance=horizontalLength;
      for(const obstacle of this.collisionObjects){const dx=obstacle.x-target.x,dz=obstacle.z-target.z,along=dx*dirX+dz*dirZ,radius=obstacle.radius+.3;if(along+radius<0||along-radius>safeDistance)continue;const perpendicularSq=dx*dx+dz*dz-along*along;if(perpendicularSq>=radius*radius)continue;const entry=along-Math.sqrt(radius*radius-perpendicularSq);if(entry<safeDistance)safeDistance=Math.max(.25,entry-.32)}
      const safeFraction=horizontalLength>0?safeDistance/horizontalLength:fraction;this.cameraGoal.set(target.x+dirX*safeDistance,target.y+desired.y*fraction*safeFraction,target.z+dirZ*safeDistance);this.camera.position.lerp(this.cameraGoal,Math.min(1,dt*7));this.lookTarget.copy(target);this.camera.lookAt(this.lookTarget)
    }
    this.grassUniforms.time.value=t;this.grassUniforms.wind.value=this.config.wind;this.grassUniforms.player.value.copy(this.player.position);this.grassUniforms.touch.value=this.player.visible?(pose==='touch-grass'?1:walking ? 0.24:0):0;
    this.windObjects.forEach((o,i)=>{o.rotation.z=Math.sin(t*(.55+o.userData.sway)+i)*.025*o.userData.sway*this.config.wind;o.rotation.x=Math.cos(t*.45+i*.7)*.012*o.userData.sway*this.config.wind});this.flowers.forEach((flower,i)=>{flower.rotation.z=Math.sin(t*.72+i*1.73)*.026*this.config.wind;flower.rotation.x=Math.cos(t*.58+i*1.11)*.016*this.config.wind});this.birds.forEach(b=>{const q=t*b.speed+b.phase;b.group.position.set(b.origin.x+Math.sin(q)*3,b.origin.y+Math.sin(q*1.8)*.62,b.origin.z+Math.cos(q*.67)*3);b.group.rotation.y=Math.atan2(Math.cos(q)*3,-Math.sin(q*.67)*2);b.wings.forEach((wing,i)=>wing.rotation.z=Math.sin(t*11+b.phase)*(i?-.45:.45))});this.butterflies.forEach(b=>{const q=t*b.speed+b.phase;let x=b.origin.x+Math.sin(q)*1.1,y=b.origin.y+Math.sin(q*2.4)*.36,z=b.origin.z+Math.cos(q*.8)*1.1;if(this.player.visible){const dx=x-this.player.position.x,dz=z-this.player.position.z,distance=Math.hypot(dx,dz),space=distance<4.5?Math.pow(1-distance/4.5,2):0;if(space){x+=dx/(distance||1)*space*2.4;y+=space*.7;z+=dz/(distance||1)*space*2.4}}const ease=Math.min(1,dt*2.2);b.group.position.x+=(x-b.group.position.x)*ease;b.group.position.y+=(y-b.group.position.y)*ease;b.group.position.z+=(z-b.group.position.z)*ease;b.group.rotation.y=q;b.wings.forEach((wing,i)=>wing.rotation.y=(i?1:-1)*(.22+Math.abs(Math.sin(t*16+b.phase))*.55))});this.clouds.forEach((c,i)=>{c.position.x+=dt*(.12+this.config.wind*.45);if(c.position.x>100)c.position.x=-100});
    if(pose==='touch-butterfly'&&this.actionTarget){const visitor=this.butterflies.find(b=>b.group===this.actionTarget);if(visitor){const hover=this.handGoal(1,.99,.34).add(new THREE.Vector3(Math.sin(t*1.7)*.1,Math.sin(t*2.1)*.09,Math.cos(t*1.5)*.1));visitor.group.position.lerp(hover,Math.min(1,dt*4));visitor.group.rotation.y=this.player.rotation.y+Math.sin(t)*.12}}
    if(this.precipitation){const a=this.precipitation.geometry.attributes.position,isSnow=this.precipitationType==='snow',fallSpeed=isSnow?2.1:17;for(let i=0;i<a.count;i++){let y=a.getY(i)-dt*fallSpeed,x=a.getX(i),z=a.getZ(i);if(isSnow){x+=Math.sin(t*.8+i)*dt*(.22+this.config.wind*.45);z+=Math.cos(t*.63+i*.4)*dt*.18}if(y<0){y=23+Math.random()*4;x=(Math.random()-.5)*62;z=(Math.random()-.5)*62}a.setXYZ(i,x,y,z)}a.needsUpdate=true}
    const waterPos=this.river.geometry.attributes.position;for(let i=0;i<waterPos.count;i++){const x=this.riverBase[i*3],y=this.riverBase[i*3+1],z=this.riverBase[i*3+2];waterPos.setY(i,y+Math.sin(z*.9+t*1.45+x*.65)*.035+Math.sin(z*.35-t*.8)*.022)}waterPos.needsUpdate=true;this.river.geometry.computeVertexNormals();const pulse=1+Math.sin(t*2.3)*.035;this.foam.scale.set(pulse,1,pulse);this.waterfallGroup.children.forEach((m,i)=>{m.position.y=2.4+Math.sin(t*2.5+i)*.055;m.material.opacity=.64+Math.sin(t*3+i)*.08});this.renderer.render(this.scene,this.camera);
  }
  look(dx,dy){this.cameraYaw-=dx*.0024;this.pitch=clamp(this.pitch+dy*.0016,.05,.65)}
}
