import * as THREE from 'three';
import { FARM_LAYOUT } from './layout.js';

// One shielded, downward lamp covers the beds without another shadow map.
export function createGardenLamp(height){
  const group=new THREE.Group();group.name='Kitchen garden lantern';
  const g=FARM_LAYOUT.garden,baseY=height(g.x,g.z),c=Math.cos(g.rotation),s=Math.sin(g.rotation);
  group.position.set(g.x,baseY,g.z);group.rotation.y=g.rotation;
  const x=0,z=-3.16,ground=height(g.x+c*x+s*z,g.z-s*x+c*z)-baseY;
  const wood=new THREE.MeshStandardMaterial({color:0x746044,roughness:.94});
  const iron=new THREE.MeshStandardMaterial({color:0x3a4038,roughness:.68,metalness:.48});
  const brass=new THREE.MeshStandardMaterial({color:0x9b8254,roughness:.6,metalness:.5});
  const stone=new THREE.MeshStandardMaterial({color:0x888773,roughness:1});
  const bulb=new THREE.MeshStandardMaterial({color:0xe9c58c,emissive:0xffbd70,emissiveIntensity:2.2,roughness:.55});
  const cylinder=new THREE.CylinderGeometry(1,1,1,10),cube=new THREE.BoxGeometry(1,1,1),up=new THREE.Vector3(0,1,0);
  function mesh(geo,mat,px,py,pz,sx=1,sy=1,sz=1){
    const object=new THREE.Mesh(geo,mat);object.position.set(px,py,pz);object.scale.set(sx,sy,sz);object.castShadow=mat!==bulb;object.receiveShadow=mat!==bulb;group.add(object);return object;
  }
  function rod(mat,a,b,r){
    const start=new THREE.Vector3(...a),delta=new THREE.Vector3(...b).sub(start);
    const object=mesh(cylinder,mat,0,0,0,r,delta.length(),r);
    object.position.copy(start).addScaledVector(delta,.5);object.quaternion.setFromUnitVectors(up,delta.normalize());return object;
  }
  mesh(new THREE.CylinderGeometry(.15,.20,.17,8),stone,x,ground+.035,z);
  mesh(cube,wood,x,ground+1.52,z,.105,3.04,.105);
  for(const yy of [.26,2.65])mesh(cube,iron,x,ground+yy,z,.12,.065,.12);
  rod(iron,[x,ground+2.95,z-.06],[x,ground+2.95,z+.53],.027);
  rod(iron,[x,ground+2.62,z],[x,ground+2.95,z+.37],.018);
  rod(brass,[x,ground+2.96,z+.48],[x,ground+2.73,z+.48],.015);
  const lampZ=z+.48,lampY=ground+2.56;
  mesh(new THREE.ConeGeometry(.245,.16,8),iron,x,lampY+.23,lampZ);
  mesh(new THREE.CylinderGeometry(.115,.145,.26,8),bulb,x,lampY,lampZ);
  for(let i=0;i<4;i++){
    const a=Math.PI/4+i*Math.PI/2;
    rod(iron,[x+Math.cos(a)*.14,lampY-.15,lampZ+Math.sin(a)*.14],[x+Math.cos(a)*.12,lampY+.15,lampZ+Math.sin(a)*.12],.011);
  }
  mesh(new THREE.CylinderGeometry(.16,.13,.048,8),iron,x,lampY-.16,lampZ);
  mesh(new THREE.SphereGeometry(.027,8,5),brass,x,lampY-.21,lampZ);

  const light=new THREE.SpotLight(0xffc486,82,9,1.08,.85,2);
  light.name='Garden lantern warm pool';light.position.set(x,lampY-.03,lampZ);light.target.position.set(0,.10,.35);
  light.castShadow=false;group.add(light,light.target);
  const glowMaterial=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{strength:{value:.16}},
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);center.xy+=position.xy;gl_Position=projectionMatrix*center;}',
    fragmentShader:'varying vec2 vUv;uniform float strength;void main(){float r=length(vUv-.5)*2.;float g=pow(max(1.-r,0.),3.);gl_FragColor=vec4(1.,.69,.34,g*strength);}'
  });
  const glow=mesh(new THREE.PlaneGeometry(.68,.68),glowMaterial,x,lampY,lampZ);
  glow.castShadow=glow.receiveShadow=false;glow.userData.keepSeparate=true;
  let level=1;
  const details={position:[g.x+s*z,baseY+ground,g.z+c*z],height:3.04,lightCount:1,castsShadow:false,independentSwitch:true};
  group.userData.gardenLamp=details;
  return {group,light,details,update(enabled,dt,daylight=0){
    const goal=enabled?1:0;
    level=THREE.MathUtils.lerp(level,goal,1-Math.exp(-Math.max(0,dt)*7));
    if(Math.abs(level-goal)<.001)level=goal;
    const brightness=1-THREE.MathUtils.clamp(daylight,0,1)*.72;
    light.intensity=82*level*brightness;bulb.emissiveIntensity=2.2*level;
    glowMaterial.uniforms.strength.value=.16*level*brightness;glow.visible=level>0;
    return level;
  }};
}
