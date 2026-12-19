import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { createCabin } from './cabin.js';
import { createWoodland } from './woodland.js';
import { createBrookLamp } from './lamppost.js';
import { createDiningArea } from './dining.js';
import { createWildlife } from './wildlife.js';
import { createSky } from './sky.js';
import { createGarden } from './garden.js';
import { createGardenLamp } from './garden-lamp.js';
import { createYard } from './yard.js';
import { createYardPaths } from './yard-paths.js';
import { FARM_LAYOUT } from './layout.js';

const elementCache=new Map();
const $ = s=>{if(!elementCache.has(s))elementCache.set(s,document.querySelector(s));return elementCache.get(s);};
const canvas = $('#scene');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const DEFAULT_ATMOSPHERE={fog:60,wind:20,fireflies:true,moteCount:520,moteSpeed:1,cabinLamp:true,brookLamp:true,diningLamp:true,gardenLamp:true,wildlife:{enabled:true,density:50,speed:1,rabbits:false,birds:false,butterflies:true}};
let audioEngine;
let toastTimeout;
function toast(message){$('#toast').textContent=message;$('#toast').classList.add('visible');clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>$('#toast').classList.remove('visible'),3000);}
function randomSeed(seed){return()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};}

// Materials that differ only in palette color can share one shader and draw.
// Bake linear colors into vertices, retaining their roughness and lighting.
function shareStaticPalette(root){
  const materials=new Map(),profiles=new Map(),retiredGeometry=new Set();
  root.traverse(object=>{
    const material=object.material;
    if(!object.isMesh||object.isInstancedMesh||!material?.isMeshStandardMaterial||material.map||material.transparent||(material.emissive.getHex()!==0&&material.emissiveIntensity>0)||material.vertexColors)return;
    const key=[material.roughness,material.metalness,material.side,material.flatShading,material.depthWrite].join('|');
    if(!materials.has(key)){const shared=material.clone();shared.color.set(0xffffff);shared.vertexColors=true;materials.set(key,shared);}
    const geometry=object.geometry.clone(),color=new Float32Array(geometry.attributes.position.count*3);
    for(let i=0;i<color.length;i+=3)color.set([material.color.r,material.color.g,material.color.b],i);
    geometry.setAttribute('color',new THREE.BufferAttribute(color,3));retiredGeometry.add(object.geometry);object.geometry=geometry;object.material=materials.get(key);profiles.set(material,true);
  });
  profiles.forEach((_,material)=>material.dispose());
  const liveGeometry=new Set();root.traverse(object=>{if(object.geometry)liveGeometry.add(object.geometry);});
  retiredGeometry.forEach(geometry=>{if(!liveGeometry.has(geometry))geometry.dispose();});
}

// Static objects are merged by material, preserving instanced foliage and lights.
function batch(root){
  root.updateMatrixWorld(true);
  const rootInverse=new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets=new Map(),retiredGeometry=new Set();
  root.traverse(o=>{
    if(!o.isMesh||o.isInstancedMesh||Array.isArray(o.material)||o.material.transparent||o.userData.keepSeparate)return;
    const key=o.material.uuid+'|'+o.castShadow+'|'+o.receiveShadow;
    if(!buckets.has(key))buckets.set(key,[]);
    buckets.get(key).push(o);
  });
  for(const meshes of buckets.values()){
    if(meshes.length<2)continue;
    const groups=new Map();
    for(const m of meshes){
      const signature=Object.keys(m.geometry.attributes).filter(key=>key!=='uv'||m.material.map||m.material.normalMap||m.material.bumpMap).sort().join(',');
      if(!groups.has(signature))groups.set(signature,[]);
      groups.get(signature).push(m);
    }
    for(const list of groups.values()){
      if(list.length<2)continue;
      const indexed=list.every(m=>!!m.geometry.index);
      const geometries=list.map(m=>{
        let geometry=m.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(rootInverse,m.matrixWorld));
        if(!m.material.map&&!m.material.normalMap&&!m.material.bumpMap)geometry.deleteAttribute('uv');
        if(!indexed&&geometry.index){const unindexed=geometry.toNonIndexed();geometry.dispose();geometry=unindexed;}
        return geometry;
      });
      const geo=mergeGeometries(geometries,false);
      geometries.forEach(g=>g.dispose());
      if(!geo)continue;
      const merged=new THREE.Mesh(geo,list[0].material);
      merged.castShadow=list[0].castShadow;merged.receiveShadow=list[0].receiveShadow;
      list.forEach(m=>{retiredGeometry.add(m.geometry);m.removeFromParent();});root.add(merged);
    }
  }
  const liveGeometry=new Set();root.traverse(object=>{if(object.geometry)liveGeometry.add(object.geometry);});
  retiredGeometry.forEach(geometry=>{if(!liveGeometry.has(geometry))geometry.dispose();});
}

function atmosphere(scene,smokeOrigin,groundHeight){
  const random=randomSeed(4812);
  const smokeGeometry=new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1,1));
  smokeGeometry.instanceCount=18;
  smokeGeometry.setAttribute('smokePhase',new THREE.InstancedBufferAttribute(Float32Array.from({length:18},(_,i)=>i/18),1));
  smokeGeometry.setAttribute('smokeJitter',new THREE.InstancedBufferAttribute(Float32Array.from({length:18},()=>random()),1));
  const smokeUniforms={time:{value:0},wind:{value:.35},origin:{value:smokeOrigin},fogColor:{value:scene.fog.color},fogDensity:{value:scene.fog.density}};
  const smokeMaterial=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:smokeUniforms,
    vertexShader:`attribute float smokePhase;attribute float smokeJitter;uniform float time;uniform float wind;uniform vec3 origin;varying vec2 vUv;varying float vAlpha;varying float vDepth;void main(){float age=fract(time*.035+smokePhase);vec3 center=origin+vec3(age*(1.5+wind*3.)+sin(age*8.+smokeJitter)*age*.5,age*5.8,sin(age*5.+smokeJitter)*age*.35);vec4 viewCenter=modelViewMatrix*vec4(center,1.);float angle=age+smokeJitter;vec2 p=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*position.xy*(.48+age*2.5);viewCenter.xy+=p*vec2(1.,1.1);gl_Position=projectionMatrix*viewCenter;vUv=uv;vAlpha=sin(age*3.14159)*.19;vDepth=-viewCenter.z;}`,
    fragmentShader:`uniform vec3 fogColor;uniform float fogDensity;varying vec2 vUv;varying float vAlpha;varying float vDepth;void main(){float d=length(vUv-.5)*2.;float a=pow(max(1.-d,0.),2.)*.35*vAlpha;float fog=1.-exp(-fogDensity*fogDensity*vDepth*vDepth);gl_FragColor=vec4(mix(vec3(.55,.55,.46),fogColor,fog),a);}`
  });
  const smoke=new THREE.Mesh(smokeGeometry,smokeMaterial);smoke.frustumCulled=false;smoke.renderOrder=2;scene.add(smoke);
  // Every prefix reaches the clearing, both banks and the distant woodland.
  // Interleaving the regions keeps low count settings from emptying the forest.
  const capacity=1200,positions=new Float32Array(capacity*3),phases=new Float32Array(capacity);
  const zones=[[-24,24,-20,30],[-44,44,-44,38],[-59,59,-57,47]];
  const bounds={minX:Infinity,maxX:-Infinity,minZ:Infinity,maxZ:-Infinity};
  for(let i=0;i<capacity;i++){
    const zone=zones[i%3],n=Math.floor(i/3)+1;
    const u=(n*.754877666+random()*.08)%1,v=(n*.56984029+random()*.08)%1;
    const x=THREE.MathUtils.lerp(zone[0],zone[1],u);let z=THREE.MathUtils.lerp(zone[2],zone[3],v);
    if(Math.abs(x)<3.6&&z>-3&&z<4.4)z+=8;
    const h=.3+Math.pow(random(),1.5)*5.7;
    positions.set([x,groundHeight(x,z)+h,z],i*3);phases[i]=random()*Math.PI*2;
    bounds.minX=Math.min(bounds.minX,x);bounds.maxX=Math.max(bounds.maxX,x);bounds.minZ=Math.min(bounds.minZ,z);bounds.maxZ=Math.max(bounds.maxZ,z);
  }
  canvas.dataset.moteBounds=[bounds.minX,bounds.maxX,bounds.minZ,bounds.maxZ].map(v=>v.toFixed(1)).join(',');
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
  geometry.setAttribute('phase',new THREE.BufferAttribute(phases,1));geometry.setDrawRange(0,DEFAULT_ATMOSPHERE.moteCount);
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{time:{value:0},driftTime:{value:0},strength:{value:.8},pixelRatio:{value:Math.min(devicePixelRatio,1.5)},fogDensity:{value:scene.fog.density}},
    vertexShader:`attribute float phase;uniform float time;uniform float driftTime;uniform float pixelRatio;varying float vPulse;varying float vDepth;void main(){vec3 drift=vec3(sin(driftTime*.36+phase)*.8,sin(driftTime*.51+phase)*.42,cos(driftTime*.29+phase)*.65);vec4 p=modelViewMatrix*vec4(position+drift,1.);vDepth=-p.z;vPulse=.4+.6*pow(sin(phase+time*.6)*.5+.5,4.);gl_PointSize=clamp(58./-p.z,1.5,4.5)*pixelRatio;gl_Position=projectionMatrix*p;}`,
    fragmentShader:`uniform float strength;uniform float fogDensity;varying float vPulse;varying float vDepth;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;float a=pow(1.-d,2.);float haze=exp(-fogDensity*fogDensity*vDepth*vDepth*.45);gl_FragColor=vec4(1.,.82,.38,a*vPulse*strength*haze);}`
  });
  const points=new THREE.Points(geometry,material);points.frustumCulled=false;scene.add(points);
  // Soft shafts cross the clearing behind the cottage, occluded by solid geometry.
  const shaftMaterial=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
    uniforms:{strength:{value:.055}},
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 vUv;uniform float strength;void main(){float edge=exp(-pow((vUv.x-.5)*4.6,2.));float along=pow(sin(vUv.y*3.14159),.8);gl_FragColor=vec4(1.,.88,.61,edge*along*strength);}'
  });
  const shafts=new THREE.Group();
  [[-10,18,-8,-3,0,-5,.7],[-9,18,-13,3,0,-9,1.0],[-14,20,-15,-5,0,-10,.4]].forEach(([x,y,z,ex,ey,ez,w])=>{
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([x-w*.1,y,z,x+w*.1,y,z,ex-w,ey,ez,ex+w,ey,ez],3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,1,1,1,0,0,1,0],2));g.setIndex([0,2,1,1,2,3]);const mesh=new THREE.Mesh(g,shaftMaterial);mesh.renderOrder=1;shafts.add(mesh);
  });scene.add(shafts);
  return {material,points,shaftMaterial,shafts,update(time,wind,dt,moteCount,moteSpeed){
    smokeUniforms.time.value=time;smokeUniforms.wind.value=wind;smokeUniforms.fogDensity.value=scene.fog.density;
    const visibleCount=THREE.MathUtils.clamp(moteCount,0,capacity);if(geometry.drawRange.count!==visibleCount)geometry.setDrawRange(0,visibleCount);
    material.uniforms.driftTime.value+=dt*moteSpeed;material.uniforms.time.value=time;material.uniforms.fogDensity.value=scene.fog.density;
  }};
}

async function start(){
  const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));
  const gl=renderer.getContext(),debugInfo=gl.getExtension('WEBGL_debug_renderer_info');
  const gpuName=debugInfo?gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
  const softwareRenderer=/swiftshader|llvmpipe|softpipe|software|basic render|\bwarp\b/i.test(gpuName);
  canvas.dataset.gpu=gpuName;canvas.dataset.softwareRenderer=String(softwareRenderer);
  $('#gpu-name').textContent=gpuName;
  $('#gpu-note').textContent=softwareRenderer?'检测到软件渲染。建议开启浏览器硬件加速，并重启浏览器。':!debugInfo?'浏览器隐藏了设备名称，无法仅据此确认是否使用硬件加速。':'这是当前页面的 WebGL 渲染器；低帧率还可能受分辨率、电源模式与场景复杂度影响。';
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  renderer.info.autoReset=false;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x8c9b82);scene.fog=new THREE.FogExp2(0x8c9b82,.0164);
  const camera=new THREE.PerspectiveCamera(52,1,.15,240);
  const home=new THREE.Vector3(10,10,25.5),target=new THREE.Vector3(1,2.1,6.2);
  const cameraViews={
    home:{position:home,target,fov:52,offset:-.1,zoom:1},
    brook:{position:new THREE.Vector3(-5.4,6.6,16),target:new THREE.Vector3(-3.5,1,3.7),fov:52,offset:0,zoom:1.2},
    table:{position:new THREE.Vector3(10.8,3.1,9.5),target:new THREE.Vector3(7.5,1.25,2.8),fov:48,offset:0,zoom:1.2},
    canopy:{position:new THREE.Vector3(7,14,22),target:new THREE.Vector3(-1,1,1.8),fov:48,offset:0,zoom:1},
    rear:{position:new THREE.Vector3(-5.6,3.8,-6.4),target:new THREE.Vector3(0,2.8,0),fov:58,offset:0,zoom:1},
    sky:{position:new THREE.Vector3(4,3.8,16),target:new THREE.Vector3(-1,13,-4),fov:62,offset:0,zoom:1},
    garden:{position:new THREE.Vector3(11.5,8.5,23.5),target:new THREE.Vector3(4.5,1.3,10.0),fov:52,offset:0,zoom:1}
  };
  let cameraView='home',cameraFov=52,cameraOffset=-.1,cameraZoom=1,cameraTween=null,orbitAnchor=0;
  const cameraFrom=new THREE.Vector3(),targetFrom=new THREE.Vector3();
  const cameraArcFrom=new THREE.Spherical(),cameraArcTo=new THREE.Spherical(),cameraArc=new THREE.Spherical(),cameraOffsetVector=new THREE.Vector3();
  camera.position.copy(home);
  const controls=new OrbitControls(camera,canvas);controls.target.copy(target);
  controls.enableDamping=true;controls.dampingFactor=.055;controls.enablePan=false;
  controls.minDistance=7.5;controls.maxDistance=44;controls.minPolarAngle=.12;controls.maxPolarAngle=3.02;
  controls.rotateSpeed=.45;controls.zoomSpeed=.7;controls.autoRotateSpeed=.25;
  controls.minAzimuthAngle=-Infinity;controls.maxAzimuthAngle=Infinity;controls.update();
  const hemi=new THREE.HemisphereLight(0xe5e8d5,0x525340,1.45);scene.add(hemi);
  const sun=new THREE.DirectionalLight(0xffc481,3.1);sun.position.set(13,8,-8);sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-20,right:20,top:22,bottom:-18,near:1,far:70});
  sun.shadow.bias=-.00015;sun.shadow.normalBias=.035;sun.shadow.radius=3;sun.target.position.set(0,1,0);scene.add(sun,sun.target);
  const coolFill=new THREE.DirectionalLight(0xb9d6d0,.7);coolFill.position.set(10,8,-12);scene.add(coolFill);

  const cabin=createCabin();const woodland=createWoodland();const brookLamp=createBrookLamp(woodland.height);
  canvas.dataset.cabinDetails=JSON.stringify(cabin.group.userData.cabinDetails);
  const dining=createDiningArea(woodland.height);
  const garden=createGarden(woodland.height,woodland.leafUniforms),yard=createYard(woodland.height),yardPaths=createYardPaths(woodland.height);
  const gardenLamp=createGardenLamp(woodland.height);
  const farmBefore={draws:0,triangles:0};
  for(const root of [garden.group,yard.group,yardPaths.group,gardenLamp.group])root.traverse(object=>{if(object.isMesh){farmBefore.draws++;farmBefore.triangles+=(object.geometry.index?.count??object.geometry.attributes.position.count)/3*(object.isInstancedMesh?object.count:1);}});
  const staticRoots=[cabin.group,woodland.group,brookLamp.group,dining.group,garden.group,yard.group,yardPaths.group,gardenLamp.group];
  scene.add(...staticRoots);
  shareStaticPalette(yard.group);
  shareStaticPalette(gardenLamp.group);
  staticRoots.forEach(batch);
  const farmAfter={draws:0,triangles:0};
  for(const root of [garden.group,yard.group,yardPaths.group,gardenLamp.group])root.traverse(object=>{if(object.isMesh){farmAfter.draws++;farmAfter.triangles+=(object.geometry.index?.count??object.geometry.attributes.position.count)/3*(object.isInstancedMesh?object.count:1);}});
  canvas.dataset.farmOptimization=JSON.stringify({before:farmBefore,after:farmAfter,newLights:gardenLamp.details.lightCount});
  Object.assign(canvas.dataset,{gardenDetails:JSON.stringify(garden.details),gardenLampDetails:JSON.stringify(gardenLamp.details),yardDetails:JSON.stringify(yard.details),yardPaths:JSON.stringify(yardPaths.details),diningCenter:JSON.stringify(dining.group.userData.center)});
  // Static transforms are already baked; animated flames and wildlife stay live.
  for(const root of staticRoots){
    root.updateMatrixWorld(true);
    root.traverse(object=>{
      if(object.isMesh&&!object.userData.keepSeparate){object.matrixAutoUpdate=false;object.matrixWorldAutoUpdate=false;}
      else if(object.isGroup){object.matrixAutoUpdate=false;object.matrixWorldAutoUpdate=false;}
    });
  }
  const wildlife=createWildlife(woodland.height);scene.add(wildlife.group);
  Object.assign(canvas.dataset,{flowerCount:String(woodland.group.userData.flowerCount),flowerDistribution:JSON.stringify(woodland.group.userData.flowerDistribution),bridge:JSON.stringify(woodland.group.userData.bridgeDetails),grassDetails:JSON.stringify(woodland.group.userData.grassDetails)});
  const air=atmosphere(scene,cabin.smokeOrigin||new THREE.Vector3(-1.9,6,-1),woodland.height);
  const sky=createSky(THREE);scene.add(sky.group);
  canvas.dataset.skyDetails=JSON.stringify(sky.diagnostics);
  canvas.dataset.treeDetails=JSON.stringify(woodland.group.userData.treeDetails||{});
  canvas.dataset.cameraLimits=JSON.stringify({horizontal:360,minimumDistance:7.5,maximumDistance:44,minimumPolarAngle:.12,maximumPolarAngle:3.02});

  const composer=new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene,camera));
  const bloom=new UnrealBloomPass(new THREE.Vector2(1,1),.16,.55,1.15);bloom.enabled=false;composer.addPass(bloom);
  const grade=new ShaderPass({
    uniforms:{tDiffuse:{value:null},time:{value:0},amount:{value:.16}},
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform sampler2D tDiffuse;uniform float time;uniform float amount;varying vec2 vUv;float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}void main(){vec3 c=texture2D(tDiffuse,vUv).rgb;vec2 p=(vUv-.5)*vec2(1.,.86);float vignette=1.-smoothstep(.16,.75,length(p))*amount;c*=vignette;float grain=(hash(vUv*1900.+floor(time*12.))-.5)*.004;c+=grain;gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  });composer.addPass(grade);

  const modes={
    golden:{sky:0x9b8b74,skyTop:0x8d9291,horizon:0xddbc8e,sun:0xffbd76,sunPower:3.1,ambient:1.12,hemi:0xdcc9ad,ground:0x50493e,fillColor:0xa6b5c2,fill:.44,exposure:1.05,window:2.1,motes:.85,shaft:.065,discOpacity:1,night:0,label:'LATE AFTERNOON · 17:42',mood:'Warm sunlight · Long shadows'},
    morning:{sky:0xb5c6ba,skyTop:0x99b3b1,horizon:0xd3d9ca,sun:0xfff0cf,sunPower:2.6,ambient:1.9,hemi:0xe1ece0,ground:0x69705a,fillColor:0xb9d6d0,fill:.8,exposure:1.04,window:.6,motes:.15,shaft:.035,discOpacity:1,night:0,label:'MORNING · 06:18',mood:'Cool daylight · Morning fog'},
    noon:{sky:0xafc6bf,skyTop:0x87b4c6,horizon:0xd8dfcd,sun:0xfff4db,sunPower:4.1,ambient:2.1,hemi:0xe7eee0,ground:0x72745b,fillColor:0xc7e3df,fill:.75,exposure:1.01,window:.3,motes:.035,shaft:.018,discOpacity:1,night:0,label:'NOON · 12:12',mood:'Direct sunlight · Short shadows'},
    sunset:{sky:0xb99e99,skyTop:0x8e8498,horizon:0xebc09f,sun:0xffc27b,sunPower:2.5,ambient:1.65,hemi:0xf1ccc0,ground:0x63534d,fillColor:0xe4b9a5,fill:1.1,exposure:1.12,window:2,motes:1.05,shaft:.055,discOpacity:1,night:0,label:'SUNSET · 18:08',mood:'Low sunlight · Soft orange sky'},
    blue:{sky:0x384f61,skyTop:0x263c58,horizon:0x63717e,sun:0xa0bdd3,sunPower:0,ambient:.95,hemi:0x8ba8cb,ground:0x283b37,fillColor:0x9dbad8,fill:.65,exposure:.98,window:3.6,motes:1.6,shaft:0,discOpacity:0,night:1,label:'DUSK · 20:32',mood:'Moonlight · Cool ambient light'}
  };
  let mode='golden',fogAmount=DEFAULT_ATMOSPHERE.fog/100,wind=DEFAULT_ATMOSPHERE.wind/100,fireflies=DEFAULT_ATMOSPHERE.fireflies,moteCount=DEFAULT_ATMOSPHERE.moteCount,moteSpeed=DEFAULT_ATMOSPHERE.moteSpeed,cabinLampOn=DEFAULT_ATMOSPHERE.cabinLamp,cabinLevel=1,diningLampOn=DEFAULT_ATMOSPHERE.diningLamp,gardenLampOn=DEFAULT_ATMOSPHERE.gardenLamp,virtualTime=0;
  const wildlifeOptions={...DEFAULT_ATMOSPHERE.wildlife,reducedMotion};
  const current={...modes.golden};
  const colorKeys=['sky','skyTop','horizon','sun','hemi','ground','fillColor'];
  const scalarKeys=['sunPower','ambient','fill','exposure','window','motes','shaft','discOpacity','night'];
  const colors={},modeColors={};for(const k of colorKeys)colors[k]=new THREE.Color(current[k]);
  for(const key of Object.keys(modes)){modeColors[key]={};for(const k of colorKeys)modeColors[key][k]=new THREE.Color(modes[key][k]);}
  let environmentBlend=1;
  const sunTarget=sun.position.clone();
  const waterContext={skyTop:colors.skyTop,horizon:colors.horizon,sunColor:colors.sun,sunDirection:new THREE.Vector3(),sunPower:current.sunPower};
  let waterQuality='high';
  woodland.waterSystem.setQuality(waterQuality);canvas.dataset.waterQuality=waterQuality;
  $('#water-quality').addEventListener('change',e=>{waterQuality=woodland.waterSystem.setQuality(e.target.value);canvas.dataset.waterQuality=waterQuality;});
  // Both bodies follow one east -> high sky -> west arc. Rewinding a preset
  // retraces that arc, rather than taking a shorter turn through the north.
  const skyEast=new THREE.Vector3(-13,0,8).normalize(),skySouth=new THREE.Vector3(-8,0,-13).normalize();
  const sunPaths={
    morning:{phase:.40,shaft:0,side:'east'},
    noon:{phase:1.53,shaft:-.9,side:'high'},
    golden:{phase:2.65,shaft:-1.9,side:'west'},
    sunset:{phase:2.92,shaft:-1.9,side:'west'},
    blue:{phase:3.70,shaft:-1.9,side:'west'}
  };
  const celestialDirection=(phase,out)=>out.copy(skyEast).multiplyScalar(Math.cos(phase)).addScaledVector(skySouth,Math.sin(phase)*.3).setY(Math.sin(phase)*Math.sqrt(.91)).normalize();
  let solarPhase=sunPaths.golden.phase,solarPhaseTarget=solarPhase;
  const sunDirection=new THREE.Vector3(),moonDirection=new THREE.Vector3(),moonLightPosition=new THREE.Vector3(),dayFillPosition=coolFill.position.clone();
  celestialDirection(solarPhase,sunDirection);sun.position.copy(sunDirection).multiplyScalar(30).add(sun.target.position);sunTarget.copy(sun.position);
  let shadowRevision=0,brookLampOn=DEFAULT_ATMOSPHERE.brookLamp,lastSunMotion=0;
  current.cabinLight=7;
  const cabinLightProfiles=(cabin.lightMaterials||cabin.windowMaterials.map(material=>({material,darkColor:0x253029,emissiveScale:1})))
    .map(profile=>({...profile,litColor:profile.material.color.clone(),darkColor:new THREE.Color(profile.darkColor)}));
  const foliageProfiles=[];const lambertCache=new Map();
  for(const root of [woodland.group,garden.group])root.traverse(object=>{
    if(!object.isInstancedMesh||!object.material.isMeshStandardMaterial)return;
    const original=object.material;
    if(!lambertCache.has(original)){
      const lightMaterial=new THREE.MeshLambertMaterial({color:original.color,map:original.map,vertexColors:original.vertexColors,alphaTest:original.alphaTest,side:original.side,flatShading:original.flatShading});
      lightMaterial.onBeforeCompile=original.onBeforeCompile;lightMaterial.customProgramCacheKey=original.customProgramCacheKey;
      lambertCache.set(original,lightMaterial);
    }
    foliageProfiles.push({object,original,lightMaterial:lambertCache.get(original),receiveShadow:object.receiveShadow});
  });
  let quality='cinematic',lastQualityChange=performance.now(),slowSamples=0,fastSamples=0;
  function setResolution(ratio){
    renderer.setPixelRatio(ratio);composer.setPixelRatio(ratio);
    canvas.dataset.pixelRatio=ratio.toFixed(2);lastQualityChange=performance.now();slowSamples=0;fastSamples=0;
  }
  function setQuality(value){
    quality=value;bloom.enabled=value==='cinematic';
    foliageProfiles.forEach(({object,original,lightMaterial,receiveShadow})=>{
      object.material=value==='cinematic'?original:lightMaterial;
      object.receiveShadow=value==='performance'&&original.alphaTest>0?false:receiveShadow;
    });
    setResolution(value==='performance'?.75:Math.min(devicePixelRatio,value==='cinematic'?1.5:1.25));
    canvas.dataset.quality=value;
  }
  $('#quality').addEventListener('change',e=>{setQuality(e.target.value);toast({auto:'自动平衡画面与流畅度',performance:'已降低渲染分辨率，保留场景与光照',cinematic:'已开启精细画面和柔光后期'}[quality]);});
  document.querySelectorAll('[data-mode]').forEach(button=>button.addEventListener('click',()=>{
    mode=button.dataset.mode;document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b===button);b.setAttribute('aria-pressed',String(b===button));});
    $('#time-label').textContent=modes[mode].label;$('#mood-label').textContent=modes[mode].mood;
    $('.scene-index span').textContent={morning:'01 / 05',noon:'02 / 05',golden:'03 / 05',sunset:'04 / 05',blue:'05 / 05'}[mode];
    canvas.dataset.mode=mode;environmentBlend=1;
    solarPhaseTarget=sunPaths[mode].phase;
    celestialDirection(solarPhaseTarget,sunDirection);sunTarget.copy(sunDirection).multiplyScalar(30).add(sun.target.position);
  }));
  $('.scene-index span').textContent='03 / 05';
  $('#fog').addEventListener('input',e=>{fogAmount=+e.target.value/100;$('#fog-value').textContent=e.target.value+'%';canvas.dataset.fog=String(fogAmount);environmentBlend=1;});
  $('#wind').addEventListener('input',e=>{wind=+e.target.value/100;$('#wind-value').textContent=e.target.value+'%';canvas.dataset.wind=String(wind);});
  $('#fireflies').addEventListener('click',()=>{fireflies=!fireflies;$('#fireflies').setAttribute('aria-checked',String(fireflies));canvas.dataset.fireflies=String(fireflies);});
  $('#mote-count').addEventListener('input',e=>{moteCount=+e.target.value;$('#mote-count-value').textContent=moteCount+' 点';canvas.dataset.moteCount=String(moteCount);});
  $('#mote-speed').addEventListener('input',e=>{moteSpeed=+e.target.value/100;$('#mote-speed-value').textContent=moteSpeed.toFixed(1)+'×';canvas.dataset.moteSpeed=String(moteSpeed);});
  $('#cabin-lamp').addEventListener('click',()=>{cabinLampOn=!cabinLampOn;$('#cabin-lamp').setAttribute('aria-checked',String(cabinLampOn));canvas.dataset.cabinLamp=String(cabinLampOn);});
  $('#brook-lamp').addEventListener('click',()=>{brookLampOn=!brookLampOn;$('#brook-lamp').setAttribute('aria-checked',String(brookLampOn));canvas.dataset.brookLamp=String(brookLampOn);});
  $('#dining-lamp').addEventListener('click',()=>{diningLampOn=!diningLampOn;$('#dining-lamp').setAttribute('aria-checked',String(diningLampOn));canvas.dataset.diningLamp=String(diningLampOn);});
  $('#garden-lamp').addEventListener('click',()=>{gardenLampOn=!gardenLampOn;$('#garden-lamp').setAttribute('aria-checked',String(gardenLampOn));canvas.dataset.gardenLamp=String(gardenLampOn);});
  function syncWildlife(){
    $('#wildlife-enabled').setAttribute('aria-checked',String(wildlifeOptions.enabled));
    $('#wildlife-density-value').textContent=wildlifeOptions.density+'%';
    $('#wildlife-speed-value').textContent=wildlifeOptions.speed.toFixed(1)+'×';
    for(const key of ['rabbits','birds','butterflies'])$('#wildlife-'+key).setAttribute('aria-pressed',String(wildlifeOptions[key]));
    canvas.dataset.wildlife=JSON.stringify(wildlifeOptions);
  }
  $('#wildlife-enabled').addEventListener('click',()=>{wildlifeOptions.enabled=!wildlifeOptions.enabled;syncWildlife();});
  $('#wildlife-density').addEventListener('input',e=>{wildlifeOptions.density=+e.target.value;syncWildlife();});
  $('#wildlife-speed').addEventListener('input',e=>{wildlifeOptions.speed=+e.target.value/100;syncWildlife();});
  for(const key of ['rabbits','birds','butterflies'])$('#wildlife-'+key).addEventListener('click',()=>{wildlifeOptions[key]=!wildlifeOptions[key];syncWildlife();});
  // Restore atmosphere and highest rendering quality while keeping the current time and camera.
  function applyAtmosphereDefaults(){
    const d=DEFAULT_ATMOSPHERE;
    setQuality('cinematic');$('#quality').value=quality;
    waterQuality=woodland.waterSystem.setQuality('high');$('#water-quality').value=waterQuality;canvas.dataset.waterQuality=waterQuality;
    fogAmount=d.fog/100;wind=d.wind/100;fireflies=d.fireflies;moteCount=d.moteCount;moteSpeed=d.moteSpeed;
    cabinLampOn=d.cabinLamp;brookLampOn=d.brookLamp;diningLampOn=d.diningLamp;gardenLampOn=d.gardenLamp;
    for(const [id,value,suffix] of [['fog',d.fog,'%'],['wind',d.wind,'%'],['mote-count',d.moteCount,' 点'],['mote-speed',d.moteSpeed*100,null]]){
      $('#'+id).value=value;$('#'+id+'-value').textContent=suffix===null?d.moteSpeed.toFixed(1)+'×':value+suffix;
    }
    for(const [id,on] of [['fireflies',fireflies],['cabin-lamp',cabinLampOn],['brook-lamp',brookLampOn],['dining-lamp',diningLampOn],['garden-lamp',gardenLampOn]])$('#'+id).setAttribute('aria-checked',String(on));
    Object.assign(wildlifeOptions,d.wildlife);$('#wildlife-density').value=wildlifeOptions.density;$('#wildlife-speed').value=wildlifeOptions.speed*100;syncWildlife();
    Object.assign(canvas.dataset,{fog:String(fogAmount),wind:String(wind),fireflies:String(fireflies),moteCount:String(moteCount),moteSpeed:String(moteSpeed),cabinLamp:String(cabinLampOn),brookLamp:String(brookLampOn),diningLamp:String(diningLampOn),gardenLamp:String(gardenLampOn)});
    environmentBlend=1;
  }
  applyAtmosphereDefaults();
  $('#atmosphere-defaults').addEventListener('click',()=>{applyAtmosphereDefaults();toast('已应用默认氛围配置');});
  $('#orbit').addEventListener('click',()=>{cameraTween=null;controls.autoRotate=!controls.autoRotate;orbitAnchor=controls.getAzimuthalAngle();$('#orbit').setAttribute('aria-pressed',String(controls.autoRotate));if(controls.autoRotate)toast('自动环绕已开启，拖动画面可停止');});
  controls.addEventListener('start',()=>{cameraTween=null;controls.autoRotate=false;$('#orbit').setAttribute('aria-pressed','false');});
  function setCameraPanel(open){
    const restoreFocus=!open&&$('#camera-panel').contains(document.activeElement);
    $('#camera-panel').hidden=!open;$('#camera-open').setAttribute('aria-expanded',String(open));
    document.body.classList.toggle('cameras-open',open);if(open)setSettings(false);
    if(open)$('#camera-close').focus({preventScroll:true});else if(restoreFocus)$('#camera-open').focus({preventScroll:true});
  }
  function chooseCamera(key){
    let view=cameraViews[key];
    if(key==='sky'){
      const lookDirection=celestialDirection(solarPhaseTarget-(mode==='blue'?Math.PI:0),new THREE.Vector3());
      lookDirection.y=Math.max(lookDirection.y,.38);lookDirection.normalize();
      const position=new THREE.Vector3(0,19,5);
      view={...view,position,target:position.clone().addScaledVector(lookDirection,18)};
    }
    cameraView=key;cameraFrom.copy(camera.position);targetFrom.copy(controls.target);
    cameraArcFrom.setFromVector3(cameraOffsetVector.copy(cameraFrom).sub(targetFrom));
    cameraArcTo.setFromVector3(cameraOffsetVector.copy(view.position).sub(view.target));
    cameraArcTo.theta=cameraArcFrom.theta+Math.atan2(Math.sin(cameraArcTo.theta-cameraArcFrom.theta),Math.cos(cameraArcTo.theta-cameraArcFrom.theta));
    cameraTween={start:performance.now(),fov:cameraFov,offset:cameraOffset,zoom:cameraZoom,view};
    controls.autoRotate=false;$('#orbit').setAttribute('aria-pressed','false');
    document.body.classList.toggle('detail-view',key!=='home');
    document.querySelectorAll('[data-camera]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.camera===key)));
    canvas.dataset.cameraView=key;setCameraPanel(false);canvas.focus({preventScroll:true});
  }
  document.querySelectorAll('[data-camera]').forEach(button=>button.addEventListener('click',()=>chooseCamera(button.dataset.camera)));
  $('#camera-open').addEventListener('click',()=>setCameraPanel($('#camera-panel').hidden));
  $('#camera-close').addEventListener('click',()=>setCameraPanel(false));
  function reset(){chooseCamera('home');}
  $('#reset').addEventListener('click',reset);
  function setSettings(open){
    const restoreFocus=!open&&$('#settings-panel').contains(document.activeElement);
    $('#settings-panel').hidden=!open;$('#settings-open').setAttribute('aria-expanded',String(open));
    document.body.classList.toggle('settings-open',open);
    if(open)setCameraPanel(false);
    if(open)$('#settings-close').focus({preventScroll:true});else if(restoreFocus)$('#settings-open').focus({preventScroll:true});
  }
  $('#settings-open').addEventListener('click',()=>setSettings($('#settings-panel').hidden));$('#settings-close').addEventListener('click',()=>setSettings(false));
  function hideUI(hide){
    document.body.classList.toggle('ui-hidden',hide);canvas.dataset.cleanView=String(hide);
    document.querySelectorAll('.interface').forEach(el=>{el.inert=hide;el.setAttribute('aria-hidden',String(hide));});
    // No recovery icon is left on screen; H, Escape or a double tap brings it back.
    $('#reveal-ui').hidden=true;$('#toast').classList.remove('visible');clearTimeout(toastTimeout);
    canvas.focus({preventScroll:true});if(hide){setSettings(false);setCameraPanel(false);$('#about-dialog').close();}
  }
  $('#reveal-ui').addEventListener('click',()=>hideUI(false));
  $('#clean-view').addEventListener('click',()=>hideUI(true));
  $('#panel-clean-view')?.addEventListener('click',()=>hideUI(true));
  canvas.addEventListener('dblclick',()=>{if(document.body.classList.contains('ui-hidden'))hideUI(false);});
  let lastTap=0;
  canvas.addEventListener('pointerup',e=>{
    if(e.pointerType!=='touch'||!document.body.classList.contains('ui-hidden'))return;
    const now=performance.now();if(now-lastTap<330){hideUI(false);lastTap=0;}else lastTap=now;
  });
  $('#fullscreen').addEventListener('click',async()=>{try{if(!document.fullscreenElement){await document.documentElement.requestFullscreen();}else{await document.exitFullscreen();}}catch{toast('此预览窗口不支持全屏，可在浏览器中打开网页');}});
  document.addEventListener('fullscreenchange',()=>$('#fullscreen').setAttribute('aria-label',document.fullscreenElement?'退出全屏':'进入全屏'));
  const about=$('#about-dialog');$('#about-open').addEventListener('click',()=>{about.showModal();$('.guide-scroll').scrollTop=0;});$('#about-close').addEventListener('click',()=>about.close());
  about.addEventListener('click',e=>{const r=about.getBoundingClientRect();if(e.target===about&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))about.close();});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      if(document.body.classList.contains('ui-hidden')){hideUI(false);return;}
      setSettings(false);setCameraPanel(false);
    }
    if(e.target.matches('input,select,textarea')||about.open)return;
    if(e.key.toLowerCase()==='h'){hideUI(!document.body.classList.contains('ui-hidden'));return;}
    if(e.key.toLowerCase()==='r'){reset();return;}
    if(e.target.matches('button')||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-'].includes(e.key))return;
    e.preventDefault();cameraTween=null;const offset=camera.position.clone().sub(controls.target),s=new THREE.Spherical().setFromVector3(offset);
    if(e.key==='ArrowLeft')s.theta-=.08;if(e.key==='ArrowRight')s.theta+=.08;if(e.key==='ArrowUp')s.phi-=.06;if(e.key==='ArrowDown')s.phi+=.06;
    if(e.key==='+'||e.key==='=')s.radius*=.92;if(e.key==='-')s.radius*=1.08;
    s.radius=THREE.MathUtils.clamp(s.radius,controls.minDistance,controls.maxDistance);s.phi=THREE.MathUtils.clamp(s.phi,controls.minPolarAngle,controls.maxPolarAngle);s.theta=THREE.MathUtils.clamp(s.theta,controls.minAzimuthAngle,controls.maxAzimuthAngle);
    camera.position.copy(new THREE.Vector3().setFromSpherical(s).add(controls.target));controls.update();
  });
  $('#sound').addEventListener('click',async()=>{
    try{
      if(!audioEngine)audioEngine=makeForestAudio();
      const enabled=$('#sound').getAttribute('aria-pressed')!=='true';await audioEngine.context.resume();audioEngine.set(enabled);
      const soundLabel=enabled?'Turn off forest ambience':'Turn on forest ambience';
      $('#sound').setAttribute('aria-pressed',String(enabled));$('#sound').setAttribute('aria-label',soundLabel);$('#sound').title=soundLabel;toast(enabled?'Forest ambience on · Wind and distant birds':'Forest ambience off');
    }catch{toast('Audio could not start. Please try again in your browser.');}
  });
  document.addEventListener('visibilitychange',()=>{last=performance.now();stamp=last;frames=0;frameIntervals.length=0;if(audioEngine)audioEngine.visibility(!document.hidden);});
  // UI panels overlay the scene; only viewport or deliberate camera changes affect the lens.
  function updateCameraLens(){const w=innerWidth,h=innerHeight;camera.fov=w<700?cameraFov+17:cameraFov;camera.zoom=cameraZoom;camera.setViewOffset(w,h,w<700?0:w*cameraOffset,0,w,h);camera.updateProjectionMatrix();}
  function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);composer.setSize(w,h);camera.aspect=w/h;updateCameraLens();}
  addEventListener('resize',resize);resize();setQuality('cinematic');$('#quality').value=quality;
  let last=performance.now(),frames=0,stamp=last,loaded=false;
  const frameIntervals=[];
  let diagnosticStamp=-Infinity,lampLevel=1,diningLampLevel=1,gardenLampLevel=1,lastCabinLevel=NaN,lastWindow=NaN,lastCabinIntensity=NaN;
  canvas.dataset.mode=mode;canvas.dataset.status='rendering';canvas.dataset.brookLamp='true';
  $('#mood-label').textContent=modes[mode].mood;
  Object.assign(canvas.dataset,{cabinLamp:'true',diningLamp:'true',gardenLamp:'true',wind:String(wind),fireflies:'true',moteCount:String(moteCount),moteSpeed:String(moteSpeed),cleanView:'false',cameraView:'home'});
  function animate(now){
    requestAnimationFrame(animate);const elapsed=Math.min((now-last)/1000,1),dt=Math.min(elapsed,.04);last=now;if(document.hidden)return;
    const motionDt=reducedMotion?0:elapsed;virtualTime+=motionDt;
    const wildlifeStats=wildlife.update(motionDt,wildlifeOptions);
    const m=modes[mode],a=1-Math.exp(-elapsed*2.5);
    // Move the shadow camera with the same easing as the light and sky.
    // Once settled, leave the expensive shadow map cached until the next move.
    const movingSun=Math.abs(solarPhase-solarPhaseTarget)>.000001;
    if(movingSun){
      lastSunMotion=now;slowSamples=0;fastSamples=0;
      solarPhase=THREE.MathUtils.lerp(solarPhase,solarPhaseTarget,a);
      if(Math.abs(solarPhase-solarPhaseTarget)<.00001)solarPhase=solarPhaseTarget;
      celestialDirection(solarPhase,sunDirection);sun.position.copy(sunDirection).multiplyScalar(30).add(sun.target.position);
      renderer.shadowMap.needsUpdate=true;
    }
    if(renderer.shadowMap.needsUpdate)shadowRevision++;
    if(environmentBlend>0){
    environmentBlend*=1-a;const settled=environmentBlend<.0001;if(settled)environmentBlend=0;
    for(const k of scalarKeys)current[k]=settled?m[k]:THREE.MathUtils.lerp(current[k],m[k],a);
    for(const k of colorKeys){if(settled)colors[k].copy(modeColors[mode][k]);else colors[k].lerp(modeColors[mode][k],a);}
    scene.background.copy(colors.sky);scene.fog.color.copy(colors.sky);scene.fog.density=THREE.MathUtils.lerp(scene.fog.density,(mode==='morning'?.014:mode==='noon'?.0045:.008)+fogAmount*(mode==='morning'?.025:mode==='blue'?.021:mode==='noon'?.009:.014),a);
    sun.color.copy(colors.sun);sun.intensity=current.sunPower;hemi.color.copy(colors.hemi);hemi.groundColor.copy(colors.ground);hemi.intensity=current.ambient;
    coolFill.intensity=current.fill;coolFill.color.copy(colors.fillColor);renderer.toneMappingExposure=current.exposure;
    air.shafts.rotation.y=THREE.MathUtils.lerp(air.shafts.rotation.y,sunPaths[mode].shaft,a);
    current.cabinLight=settled?(mode==='blue'?15:mode==='morning'?1.8:mode==='noon'?.8:7):THREE.MathUtils.lerp(current.cabinLight,mode==='blue'?15:mode==='morning'?1.8:mode==='noon'?.8:7,a);
    }
    celestialDirection(solarPhase,sunDirection);celestialDirection(solarPhase-Math.PI,moonDirection);
    sun.intensity=current.sunPower*THREE.MathUtils.smoothstep(sunDirection.y,-.02,.08);
    moonLightPosition.copy(moonDirection).multiplyScalar(30);
    coolFill.position.copy(dayFillPosition).lerp(moonLightPosition,current.night);
    cabinLevel=THREE.MathUtils.lerp(cabinLevel,cabinLampOn?1:0,1-Math.exp(-elapsed*7));
    if(Math.abs(cabinLevel-(cabinLampOn?1:0))<.001)cabinLevel=cabinLampOn?1:0;
    if(cabinLevel!==lastCabinLevel||current.window!==lastWindow||current.cabinLight!==lastCabinIntensity){
      for(const {material,litColor,darkColor,emissiveScale} of cabinLightProfiles){
        material.emissiveIntensity=current.window*emissiveScale*cabinLevel;
        material.color.copy(darkColor).lerp(litColor,cabinLevel);
      }
      cabin.lights?.forEach((light,i)=>light.intensity=current.cabinLight*cabinLevel*(light.userData.cabinLightScale??(i===0?1:.65)));
      lastCabinLevel=cabinLevel;lastWindow=current.window;lastCabinIntensity=current.cabinLight;
    }
    lampLevel=brookLamp.update(brookLampOn,elapsed);
    diningLampLevel=dining.update(diningLampOn,elapsed,THREE.MathUtils.clamp((current.ambient-.95)/1.15,0,1));
    gardenLampLevel=gardenLamp.update(gardenLampOn,elapsed,THREE.MathUtils.clamp((current.ambient-.95)/1.15,0,1));
    air.material.uniforms.strength.value=fireflies?current.motes:0;air.update(virtualTime,wind,motionDt,fireflies?moteCount:0,moteSpeed);
    air.shaftMaterial.uniforms.strength.value=current.shaft;
    air.shafts.visible=current.shaft>.0001;
    waterContext.sunDirection.copy(sun.position).sub(sun.target.position);waterContext.sunPower=sun.intensity;
    woodland.waterSystem.update(virtualTime,waterContext);
    if(woodland.leafUniforms?.time)woodland.leafUniforms.time.value=virtualTime;
    if(woodland.leafUniforms?.wind)woodland.leafUniforms.wind.value=wind;
    grade.uniforms.time.value=virtualTime;
    if(cameraTween){
      const p=Math.min((now-cameraTween.start)/(reducedMotion?1:1500),1),e=1-Math.pow(1-p,3),view=cameraTween.view;
      controls.target.lerpVectors(targetFrom,view.target,e);
      cameraArc.set(THREE.MathUtils.lerp(cameraArcFrom.radius,cameraArcTo.radius,e),THREE.MathUtils.lerp(cameraArcFrom.phi,cameraArcTo.phi,e),THREE.MathUtils.lerp(cameraArcFrom.theta,cameraArcTo.theta,e));
      camera.position.setFromSpherical(cameraArc).add(controls.target);
      cameraFov=THREE.MathUtils.lerp(cameraTween.fov,view.fov,e);cameraOffset=THREE.MathUtils.lerp(cameraTween.offset,view.offset,e);cameraZoom=THREE.MathUtils.lerp(cameraTween.zoom,view.zoom,e);updateCameraLens();
      if(p===1)cameraTween=null;
    }
    if(controls.autoRotate){const delta=Math.atan2(Math.sin(controls.getAzimuthalAngle()-orbitAnchor),Math.cos(controls.getAzimuthalAngle()-orbitAnchor));if(delta<=-.128)controls.autoRotateSpeed=-Math.abs(controls.autoRotateSpeed);if(delta>=.128)controls.autoRotateSpeed=Math.abs(controls.autoRotateSpeed);}
    controls.update(dt);
    // Wider pitch freedom must not put the camera under the terrain.
    const cabinHalfX=3.75,cabinHalfZ=5.0;
    if(Math.abs(camera.position.x)<cabinHalfX&&Math.abs(camera.position.z)<cabinHalfZ&&camera.position.y<6.9){
      if(cabinHalfX-Math.abs(camera.position.x)<cabinHalfZ-Math.abs(camera.position.z))camera.position.x=(camera.position.x<0?-1:1)*cabinHalfX;
      else camera.position.z=(camera.position.z<0?-1:1)*cabinHalfZ;
      camera.lookAt(controls.target);
    }
    for(const obstacle of yard.colliders){
      const floor=woodland.height(obstacle.x,obstacle.z);
      if(camera.position.y>floor+obstacle.height+.2)continue;
      const dx=camera.position.x-obstacle.x,dz=camera.position.z-obstacle.z,distance=Math.hypot(dx,dz),radius=obstacle.radius+.2;
      if(distance<radius){const inv=radius/Math.max(distance,.0001);camera.position.x=obstacle.x+(distance?dx*inv:radius);camera.position.z=obstacle.z+dz*inv;camera.lookAt(controls.target);}
    }
    const cameraFloor=woodland.height(camera.position.x,camera.position.z)+.85;
    if(camera.position.y<cameraFloor){camera.position.y=cameraFloor;camera.lookAt(controls.target);}
    sky.update({time:virtualTime,top:colors.skyTop,horizon:colors.horizon,sunDirection,sunColor:colors.sun,sunOpacity:current.discOpacity,sunSize:.014+current.night*.001,moonDirection,moonOpacity:current.night,night:current.night,cameraPosition:camera.position});
    renderer.info.reset();composer.render();
    // Inspection metadata is sampled at 5 Hz, outside the visual update work.
    if(now-diagnosticStamp>=200){
      diagnosticStamp=now;
      Object.assign(canvas.dataset,{
        wildlifeCounts:[wildlifeStats.rabbits,wildlifeStats.birds,wildlifeStats.butterflies].join(','),wildlifeTime:wildlifeStats.time.toFixed(3),
        shadowTransition:String(sun.position.distanceToSquared(sunTarget)>0),shadowRevision:String(shadowRevision),
        sunPosition:sun.position.toArray().map(n=>n.toFixed(4)).join(','),sunSide:sunPaths[mode].side,sunOpacity:current.discOpacity.toFixed(3),sunDirection:sunDirection.toArray().map(n=>n.toFixed(4)).join(','),solarPhase:solarPhase.toFixed(5),solarPhaseTarget:solarPhaseTarget.toFixed(5),moonDirection:moonDirection.toArray().map(n=>n.toFixed(4)).join(','),moonOpacity:current.night.toFixed(3),cloudTime:virtualTime.toFixed(3),
        cabinLampLevel:cabinLevel.toFixed(3),cabinLightIntensities:cabin.lights.map(light=>light.intensity.toFixed(3)).join(','),cabinEmissiveLevels:cabinLightProfiles.map(({material})=>material.emissiveIntensity.toFixed(3)).join(','),brookLampLevel:lampLevel.toFixed(3),diningLampLevel:diningLampLevel.toFixed(3),gardenLampLevel:gardenLampLevel.toFixed(3),gardenLampIntensity:gardenLamp.light.intensity.toFixed(3),
        moteVisibleCount:String(air.points.geometry.drawRange.count),moteDriftTime:air.material.uniforms.driftTime.value.toFixed(3),plantTime:virtualTime.toFixed(3),
        camera:camera.position.toArray().map(n=>n.toFixed(2)).join(','),cameraTarget:controls.target.toArray().map(n=>n.toFixed(2)).join(','),cameraFov:camera.fov.toFixed(4),cameraZoom:camera.zoom.toFixed(4),cameraOffset:cameraOffset.toFixed(4),cameraProjection:camera.projectionMatrix.toArray().map(n=>n.toFixed(5)).join(','),cameraTransition:String(!!cameraTween),environmentTransition:String(environmentBlend>0)
      });
      canvas.dataset.waterTime=virtualTime.toFixed(3);canvas.dataset.wildlifeUploads=String(wildlifeStats.matrixUploads);canvas.dataset.wildlifeUpdatedBatches=String(wildlifeStats.updatedBatches);
    }
    if(!loaded){loaded=true;canvas.dataset.status='ready';$('#loader').classList.add('loaded');$('#loader').setAttribute('aria-hidden','true');}
    frames++;if(elapsed>0)frameIntervals.push(elapsed*1000);
    if(now-stamp>1800){
      const fps=frames*1000/(now-stamp),sorted=frameIntervals.slice().sort((a,b)=>a-b),median=sorted[Math.floor(sorted.length/2)]||1000;
      const throttled=median>900;
      canvas.dataset.fps=fps.toFixed(0);canvas.dataset.frameMs=median.toFixed(1);canvas.dataset.throttled=String(throttled);canvas.dataset.drawCalls=renderer.info.render.calls;canvas.dataset.triangles=renderer.info.render.triangles;canvas.dataset.camera=camera.position.toArray().map(n=>n.toFixed(2)).join(',');
      $('#live-fps').textContent=throttled?'约 1 FPS · 可能被限帧':fps.toFixed(0)+' FPS';
      frames=0;stamp=now;frameIntervals.length=0;
      if(quality==='auto'&&!throttled&&now-lastQualityChange>7000&&now-lastSunMotion>2200){
        slowSamples=fps<38?slowSamples+1:0;fastSamples=fps>57?fastSamples+1:0;
        if(slowSamples>=2&&renderer.getPixelRatio()>.65)setResolution(Math.max(.65,renderer.getPixelRatio()-.15));
        if(fastSamples>=6&&renderer.getPixelRatio()<Math.min(devicePixelRatio,1.25))setResolution(Math.min(devicePixelRatio,1.25,renderer.getPixelRatio()+.1));
      }
    }
  }
  requestAnimationFrame(animate);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();$('#error').hidden=false;canvas.dataset.status='context-lost';});
}

// Local synthesis: no sound files, tracking, or network permissions are needed.
function makeForestAudio(){
  const context=new (window.AudioContext||window.webkitAudioContext)();
  const master=context.createGain();master.gain.value=0;master.connect(context.destination);
  const length=context.sampleRate*5,buffer=context.createBuffer(2,length,context.sampleRate);
  for(let channel=0;channel<2;channel++){const data=buffer.getChannelData(channel);let brown=0;for(let i=0;i<length;i++){brown=(brown+(Math.random()*2-1)*.015)/1.015;data[i]=brown*5;}}
  const noise=context.createBufferSource();noise.buffer=buffer;noise.loop=true;
  const filter=context.createBiquadFilter();filter.type='lowpass';filter.frequency.value=1000;
  const gain=context.createGain();gain.gain.value=.28;noise.connect(filter);filter.connect(gain);gain.connect(master);noise.start();
  const lfo=context.createOscillator();lfo.frequency.value=.07;const lfoGain=context.createGain();lfoGain.gain.value=.08;lfo.connect(lfoGain);lfoGain.connect(gain.gain);lfo.start();
  let enabled=false,visible=true;
  function bird(){
    if(!enabled||!visible)return;
    const t=context.currentTime+.05,osc=context.createOscillator(),g=context.createGain(),pan=context.createStereoPanner();
    osc.type='sine';osc.frequency.setValueAtTime(1800+Math.random()*1000,t);osc.frequency.exponentialRampToValueAtTime(3500,t+.12);osc.frequency.exponentialRampToValueAtTime(2200,t+.24);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.018,t+.03);g.gain.exponentialRampToValueAtTime(.0001,t+.3);pan.pan.value=Math.random()*1.6-.8;osc.connect(g);g.connect(pan);pan.connect(master);osc.start(t);osc.stop(t+.32);osc.onended=()=>{osc.disconnect();g.disconnect();pan.disconnect();};
  }
  const chirp=setInterval(bird,4600);
  function update(){master.gain.setTargetAtTime(enabled&&visible?.65:0,context.currentTime,.6);}
  addEventListener('pagehide',()=>{clearInterval(chirp);context.close();},{once:true});
  return {context,set(v){enabled=v;update();},visibility(v){visible=v;update();}};
}
$('#retry').addEventListener('click',()=>location.reload());
try{start().catch(e=>{console.error(e);$('#error').hidden=false;$('#loader').classList.add('loaded');canvas.dataset.status='error';});}catch(e){console.error(e);$('#error').hidden=false;$('#loader').classList.add('loaded');}
