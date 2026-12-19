import * as THREE from 'three';

// One downward warm source lights the bank without another shadow map.
export function createBrookLamp(height) {
  const group=new THREE.Group();group.name='Across the brook · lantern post';
  const x=-10.9,z=3.6,y=height(x,z);
  group.position.set(x,y,z);
  const iron=new THREE.MeshStandardMaterial({color:0x393f36,roughness:.8,metalness:.55});
  const bronze=new THREE.MeshStandardMaterial({color:0x89744e,roughness:.72,metalness:.35});
  const stone=new THREE.MeshStandardMaterial({color:0x777c68,roughness:1});
  const glass=new THREE.MeshStandardMaterial({color:0xe6c17f,emissive:0xffbe68,emissiveIntensity:2.8,roughness:.6});
  const cylinder=new THREE.CylinderGeometry(1,1,1,10);
  function add(geometry,material,px,py,pz,sx=1,sy=1,sz=1){
    const mesh=new THREE.Mesh(geometry,material);mesh.position.set(px,py,pz);mesh.scale.set(sx,sy,sz);
    mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);return mesh;
  }
  add(new THREE.CylinderGeometry(.36,.43,.16,7),stone,0,.04,0);
  add(cylinder,iron,0,.25,0,.16,.34,.16);
  add(new THREE.CylinderGeometry(.058,.085,2.62,10),iron,0,1.63,0);
  for(const h of [.47,2.65,2.93])add(cylinder,bronze,0,h,0,.09,.065,.09);
  const arm=add(cylinder,iron,.32,2.92,0,.04,.7,.04);arm.rotation.z=Math.PI/2;
  const brace=add(cylinder,iron,.23,2.72,0,.022,.54,.022);brace.rotation.z=-.75;
  add(cylinder,iron,.63,2.78,0,.025,.27,.025);
  add(new THREE.CylinderGeometry(.25,.19,.08,6),iron,.63,2.63,0);
  add(new THREE.ConeGeometry(.34,.21,6),iron,.63,2.77,0);
  add(new THREE.CylinderGeometry(.205,.17,.38,6),glass,.63,2.39,0);
  for(let i=0;i<6;i++){
    const angle=i*Math.PI/3;
    add(cylinder,iron,.63+Math.cos(angle)*.19,2.4,Math.sin(angle)*.19,.013,.44,.013);
  }
  add(new THREE.CylinderGeometry(.21,.24,.07,6),iron,.63,2.16,0);
  add(new THREE.SphereGeometry(.052,8,5),bronze,.63,2.07,0);

  const light=new THREE.SpotLight(0xffbe76,45,7.5,.96,.85,2);
  light.name='Brook lamp warm pool';light.position.set(.63,2.35,0);
  light.target.position.set(.8,-.25,.2);group.add(light,light.target);
  // A small billboard halo keeps the bulb readable with bloom disabled.
  const haloMaterial=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{strength:{value:.24}},
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);center.xy+=position.xy;gl_Position=projectionMatrix*center;}',
    fragmentShader:'varying vec2 vUv;uniform float strength;void main(){float r=length(vUv-.5)*2.;float glow=pow(max(1.-r,0.),3.);gl_FragColor=vec4(1.,.66,.28,glow*strength);}'
  });
  const halo=new THREE.Mesh(new THREE.PlaneGeometry(.95,.95),haloMaterial);
  halo.position.set(.63,2.39,0);halo.userData.keepSeparate=true;group.add(halo);
  let level=1;
  return {group,update(enabled,dt){
    const goal=enabled?1:0;level=THREE.MathUtils.lerp(level,goal,1-Math.exp(-dt*7));
    if(Math.abs(level-goal)<.001)level=goal;
    // Keep the light in the shader program at zero intensity when off.
    light.intensity=45*level;glass.emissiveIntensity=2.8*level;
    haloMaterial.uniforms.strength.value=.24*level;
    halo.visible=level>0;
    return level;
  }};
}
