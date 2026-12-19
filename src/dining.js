import * as THREE from 'three';
import { FARM_LAYOUT } from './layout.js';

// A small supper table is kept separate from the cabin so all feet can follow
// the woodland terrain. Static tableware shares the scene's material batches.
export function createDiningArea(height) {
  const group=new THREE.Group();group.name='A quiet table beside the cabin';
  const {x:cx,z:cz,rotation:turn}=FARM_LAYOUT.dining,baseY=height(cx,cz)+.16;
  group.position.set(cx,baseY,cz);group.rotation.y=turn;
  const material=(color,options={})=>new THREE.MeshStandardMaterial({color,roughness:.9,...options});
  const wood=material(0x90714b),paleWood=material(0xa48a61),darkWood=material(0x5a4934);
  const iron=material(0x3d4239,{metalness:.45,roughness:.62});
  const linen=material(0xb7b09a,{side:THREE.DoubleSide});
  const cream=material(0xd1c4a4,{roughness:.48}),sage=material(0x7e907b,{roughness:.5});
  const fruit=material(0xb18a58),leaf=material(0x65734c);
  const boxGeometry=new THREE.BoxGeometry(1,1,1),cylinder=new THREE.CylinderGeometry(1,1,1,10);
  const up=new THREE.Vector3(0,1,0);
  function mesh(geometry,mat,x,y,z,sx=1,sy=1,sz=1){
    const object=new THREE.Mesh(geometry,mat);object.position.set(x,y,z);object.scale.set(sx,sy,sz);
    object.castShadow=true;object.receiveShadow=true;group.add(object);return object;
  }
  const box=(mat,x,y,z,w,h,d)=>mesh(boxGeometry,mat,x,y,z,w,h,d);
  function rod(mat,a,b,r){
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),delta=end.clone().sub(start);
    const object=mesh(cylinder,mat,0,0,0,r,delta.length(),r);
    object.position.copy(start).addScaledVector(delta,.5);object.quaternion.setFromUnitVectors(up,delta.normalize());return object;
  }
  function groundAt(x,z){
    // The pavilion deck is level; feet rest on its top rather than the soil below.
    return 0;
  }
  function leg(x,z,top,width,mat=darkWood){
    const bottom=groundAt(x,z)-.025;
    box(mat,x,(top+bottom)*.5,z,width,top-bottom,width);
  }

  // Broad cedar planks, rounded bolt heads and simple mortise-like stretchers.
  for(let plank=0;plank<7;plank++){
    const z=-.402+plank*.134;
    box(plank%3===0?paleWood:wood,0,.832,z,2.04,.075,.126);
    for(const x of [-.81,.81]){
      const bolt=mesh(new THREE.SphereGeometry(1,6,4),iron,x,.872,z,.011,.004,.011);bolt.castShadow=false;
    }
  }
  for(const x of [-.76,.76]){
    box(darkWood,x,.752,0,.12,.12,.82);
    for(const z of [-.29,.29])leg(x,z,.78,.085);
    box(wood,x,.18,0,.075,.075,.66);
  }
  for(const z of [-.31,.31])box(darkWood,0,.7,z,1.56,.12,.06);
  box(wood,0,.25,0,1.55,.065,.065);

  // Two low benches leave the sight line to the porch and windows open.
  for(const side of [-1,1]){
    const z=side*.82;
    for(let plank=0;plank<3;plank++)box(plank===1?paleWood:wood,0,.462,z-.128+plank*.128,2.12,.066,.12);
    for(const x of [-.77,.77]){
      box(darkWood,x,.396,z,.095,.075,.35);
      for(const offset of [-.115,.115])leg(x,z+offset,.42,.07);
    }
    box(darkWood,0,.29,z,1.6,.055,.055);
  }

  // A narrow linen runner falls softly over the near table edge.
  const clothPositions=[],clothIndices=[];
  const clothRows=[[-.47,.882],[-.28,.89],[0,.884],[.27,.89],[.46,.882],[.49,.77],[.5,.65]];
  clothRows.forEach(([z,y],row)=>{
    clothPositions.push(-.25,y,z,.25,y+(row%2?.005:-.003),z);
    if(row<clothRows.length-1){const i=row*2;clothIndices.push(i,i+2,i+1,i+1,i+2,i+3);}
  });
  const clothGeometry=new THREE.BufferGeometry();clothGeometry.setAttribute('position',new THREE.Float32BufferAttribute(clothPositions,3));clothGeometry.setIndex(clothIndices);clothGeometry.computeVertexNormals();
  mesh(clothGeometry,linen,-.12,0,0);
  for(let i=0;i<6;i++)rod(linen,[-.34+i*.085,.652,.501],[-.34+i*.085,.616,.501],.004);

  // Stoneware tea service: lidded pot, two cups with dark interiors and a plate.
  const teapotX=-.56,teapotZ=-.05;
  mesh(new THREE.SphereGeometry(1,12,8),sage,teapotX,.993,teapotZ,.133,.12,.12);
  mesh(new THREE.CylinderGeometry(.097,.11,.035,12),sage,teapotX,1.1,teapotZ);
  mesh(new THREE.SphereGeometry(.025,8,5),darkWood,teapotX,1.133,teapotZ);
  const spout=mesh(new THREE.CylinderGeometry(.025,.041,.18,9),sage,teapotX+.15,1.035,teapotZ);spout.rotation.z=-.73;
  const handle=mesh(new THREE.TorusGeometry(.096,.018,6,14,Math.PI*1.7),sage,teapotX-.12,1.018,teapotZ);handle.rotation.z=.46;
  function cup(x,z){
    mesh(new THREE.CylinderGeometry(.064,.05,.105,12,1,true),cream,x,.938,z);
    mesh(new THREE.CircleGeometry(.052,12),darkWood,x,.98,z).rotation.x=-Math.PI/2;
    mesh(new THREE.TorusGeometry(.061,.007,5,12),cream,x,.991,z).rotation.x=Math.PI/2;
    mesh(new THREE.TorusGeometry(.034,.01,5,10),cream,x+.068,.943,z);
    mesh(new THREE.CylinderGeometry(.093,.09,.012,12),cream,x,.883,z);
  }
  cup(.16,-.23);cup(.63,.25);
  mesh(new THREE.CylinderGeometry(.2,.165,.026,14),cream,.56,.886,-.11);
  for(const [dx,dz,s] of [[-.075,-.04,.052],[.045,-.025,.056],[-.005,.07,.05]]){
    mesh(new THREE.SphereGeometry(1,8,6),fruit,.56+dx,.947,-.11+dz,s,s*.9,s);
    rod(darkWood,[.56+dx,.985,-.11+dz],[.565+dx,1.005,-.11+dz],.006);
  }

  // Three small meadow stems in a narrow ceramic bottle.
  mesh(new THREE.CylinderGeometry(.045,.06,.13,10),cream,-.1,.952,.17);
  mesh(new THREE.CylinderGeometry(.027,.045,.075,10),cream,-.1,1.052,.17);
  const flowerGeometry=new THREE.SphereGeometry(1,6,4);
  for(let i=0;i<3;i++){
    const x=-.1+(i-1)*.035,z=.17+(i%2)*.035,y=1.26+(i%2)*.055;
    rod(leaf,[-.1,1.065,.17],[x,y,z],.0045);
    const blade=mesh(flowerGeometry,leaf,x-.02,y-.09,z,.014,.045,.009);blade.rotation.z=-.7;
    for(let p=0;p<5;p++){
      const a=p*Math.PI*2/5;
      mesh(flowerGeometry,cream,x+Math.cos(a)*.026,y,z+Math.sin(a)*.026,.026,.009,.016);
    }
    mesh(flowerGeometry,fruit,x,y+.007,z,.014,.008,.014);
  }

  // A small hurricane lamp sits on the free corner, clear of the tea service.
  const lampX=-.84,lampZ=.29;
  const brass=material(0x8f7853,{metalness:.65,roughness:.48});
  const glass=material(0xc6ccba,{transparent:true,opacity:.19,roughness:.18,side:THREE.DoubleSide,
    emissive:0xffbc65,emissiveIntensity:.12,depthWrite:false});
  mesh(new THREE.CylinderGeometry(.106,.12,.027,12),iron,lampX,.889,lampZ);
  mesh(new THREE.SphereGeometry(1,12,8),iron,lampX,.93,lampZ,.106,.049,.106);
  mesh(new THREE.CylinderGeometry(.061,.075,.023,12),brass,lampX,.975,lampZ);
  mesh(new THREE.CylinderGeometry(.025,.031,.026,10),brass,lampX,.999,lampZ);
  mesh(new THREE.CylinderGeometry(.009,.009,.022,6),darkWood,lampX,1.02,lampZ);
  const chimneyProfile=[
    [.052,-.128],[.078,-.112],[.089,-.067],[.084,.028],[.066,.096],[.057,.132]
  ].map(([r,y])=>new THREE.Vector2(r,y));
  const chimney=mesh(new THREE.LatheGeometry(chimneyProfile,12),glass,lampX,1.128,lampZ);
  chimney.castShadow=false;chimney.receiveShadow=false;chimney.userData.keepSeparate=true;
  mesh(new THREE.CylinderGeometry(.072,.064,.023,12),iron,lampX,1.269,lampZ);
  mesh(new THREE.ConeGeometry(.095,.059,12),iron,lampX,1.306,lampZ);
  mesh(new THREE.CylinderGeometry(.037,.047,.025,10),brass,lampX,1.343,lampZ);
  for(const side of [-1,1]){
    rod(brass,[lampX+side*.103,.957,lampZ],[lampX+side*.117,1.219,lampZ],.011);
    rod(brass,[lampX+side*.117,1.219,lampZ],[lampX+side*.061,1.283,lampZ],.011);
  }
  const bail=mesh(new THREE.TorusGeometry(.133,.007,5,16,Math.PI),iron,lampX,1.289,lampZ);
  bail.castShadow=false;
  // The fuel cap and wick wheel make the tiny silhouette read as an oil lamp.
  mesh(new THREE.CylinderGeometry(.022,.022,.014,8),brass,lampX+.073,.967,lampZ+.033);
  const wickWheel=mesh(new THREE.CylinderGeometry(.021,.021,.011,8),brass,lampX+.047,1.005,lampZ);
  wickWheel.rotation.z=Math.PI/2;

  const flameMaterial=new THREE.MeshBasicMaterial({color:0xffc271,toneMapped:false});
  const coreMaterial=new THREE.MeshBasicMaterial({color:0xfff0bd,toneMapped:false});
  const flame=mesh(new THREE.SphereGeometry(1,8,6),flameMaterial,lampX,1.071,lampZ,.022,.055,.019);
  const core=mesh(new THREE.SphereGeometry(1,8,6),coreMaterial,lampX,1.049,lampZ,.012,.027,.011);
  for(const part of [flame,core]){
    part.userData.keepSeparate=true;part.castShadow=false;part.receiveShadow=false;
  }
  const lampLight=new THREE.PointLight(0xffba6a,2.4,3.1,2);
  lampLight.name='Table oil lamp warm pool';lampLight.position.set(lampX,1.12,lampZ);
  lampLight.castShadow=false;group.add(lampLight);
  const glowMaterial=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{strength:{value:.15}},
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);center.xy+=position.xy;gl_Position=projectionMatrix*center;}',
    fragmentShader:'varying vec2 vUv;uniform float strength;void main(){float r=length(vUv-.5)*2.;float glow=pow(max(1.-r,0.),3.);gl_FragColor=vec4(1.,.62,.25,glow*strength);}'
  });
  const glow=new THREE.Mesh(new THREE.PlaneGeometry(.52,.62),glowMaterial);
  glow.position.set(lampX,1.075,lampZ);glow.userData.keepSeparate=true;group.add(glow);
  let lampLevel=1,lampTime=0;
  group.userData.center=[cx,baseY,cz];
  group.userData.footprint={width:2.2,depth:2.1};
  group.userData.oilLamp={position:[lampX,1.12,lampZ],lightCount:1,castsShadow:false};
  return {group,update(enabled,dt,daylight=0){
    const goal=enabled?1:0;
    lampLevel=THREE.MathUtils.lerp(lampLevel,goal,1-Math.exp(-Math.max(dt,0)*7));
    if(Math.abs(lampLevel-goal)<.001)lampLevel=goal;
    if(lampLevel===0){
      lampLight.intensity=glass.emissiveIntensity=glowMaterial.uniforms.strength.value=0;
      flame.visible=core.visible=glow.visible=false;
      return 0;
    }
    glow.visible=true;
    lampTime+=Math.max(dt,0);
    const flicker=1+Math.sin(lampTime*5.1)*.025+Math.sin(lampTime*8.7+1.4)*.012;
    const dusk=1-THREE.MathUtils.clamp(daylight,0,1)*.6;
    lampLight.intensity=2.4*lampLevel*flicker*dusk;
    glass.emissiveIntensity=.12*lampLevel*flicker;
    glowMaterial.uniforms.strength.value=.15*lampLevel*flicker*dusk;
    flame.visible=core.visible=lampLevel>0;
    flameMaterial.color.setRGB(1,.54,.19).multiplyScalar(lampLevel);
    coreMaterial.color.setRGB(1,.88,.5).multiplyScalar(lampLevel);
    flame.scale.y=.055*flicker;flame.rotation.z=Math.sin(lampTime*3.4)*.055;
    return lampLevel;
  }};
}
