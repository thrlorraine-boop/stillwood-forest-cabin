import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Three small instanced batches share a simulation clock. No lights, textures or
// per-animal draw calls are added; pausing the clock also pauses wing movement.
export function createWildlife(height) {
  const group=new THREE.Group();group.name='Quiet woodland wildlife';
  const clock={value:0},scratch=new THREE.Object3D();
  const palette={fur:0x938574,cream:0xc8baa0,ear:0x957c72,dark:0x242820,bird:0x78857a,breast:0xb5aa8b,wing:0x586b64,beak:0xbca077};

  function part(geometry,color,x,y,z,sx=1,sy=1,sz=1,rz=0,wing=0){
    scratch.position.set(x,y,z);scratch.rotation.set(0,0,rz);scratch.scale.set(sx,sy,sz);scratch.updateMatrix();
    const transformed=geometry.clone().applyMatrix4(scratch.matrix);
    const g=transformed.index?transformed.toNonIndexed():transformed;if(g!==transformed)transformed.dispose();
    g.deleteAttribute('uv');
    // A mirrored wing needs its triangle winding reversed as well as its normal.
    // Otherwise DoubleSide lighting treats its upper surface as the underside.
    if(sx*sy*sz<0){
      for(const attribute of Object.values(g.attributes)){
        for(let i=0;i<attribute.count;i+=3){
          for(let c=0;c<attribute.itemSize;c++){
            const a=(i+1)*attribute.itemSize+c,b=(i+2)*attribute.itemSize+c;
            const value=attribute.array[a];attribute.array[a]=attribute.array[b];attribute.array[b]=value;
          }
        }
      }
    }
    const c=new THREE.Color(color),colors=new Float32Array(g.attributes.position.count*3),flap=new Float32Array(g.attributes.position.count);
    for(let i=0;i<g.attributes.position.count;i++){colors.set([c.r,c.g,c.b],i*3);flap[i]=wing;}
    g.setAttribute('color',new THREE.BufferAttribute(colors,3));g.setAttribute('wildlifeWing',new THREE.BufferAttribute(flap,1));return g;
  }
  function combined(parts){const g=mergeGeometries(parts,false);parts.forEach(p=>p.dispose());return g;}
  const sphere=new THREE.SphereGeometry(1,9,6);
  const rabbitParts=[
    part(sphere,palette.fur,0,.235,-.025,.16,.185,.255),
    part(sphere,palette.cream,0,.375,.18,.128,.14,.13),
    part(sphere,palette.cream,-.071,.588,.18,.035,.185,.048,-.15),
    part(sphere,palette.cream,.071,.588,.18,.035,.185,.048,.14),
    part(sphere,palette.ear,-.071,.594,.216,.017,.13,.011,-.15),
    part(sphere,palette.ear,.071,.594,.216,.017,.13,.011,.14),
    part(sphere,palette.cream,0,.253,-.284,.072,.071,.075),
    part(sphere,palette.fur,-.112,.073,.12,.067,.062,.129),
    part(sphere,palette.fur,.112,.073,.12,.067,.062,.129),
    part(sphere,palette.fur,-.144,.13,-.13,.084,.105,.115),
    part(sphere,palette.fur,.144,.13,-.13,.084,.105,.115),
    part(sphere,palette.dark,-.109,.415,.245,.014,.017,.014),
    part(sphere,palette.dark,.109,.415,.245,.014,.017,.014),
    part(sphere,palette.ear,0,.354,.305,.021,.014,.014)
  ];
  const rabbitGeometry=combined(rabbitParts);

  const birdWing=new THREE.BufferGeometry();
  birdWing.setAttribute('position',new THREE.Float32BufferAttribute([
    0,0,-.04,.12,0,.08,.4,0,-.15,
    0,0,-.04,.4,0,-.15,.11,0,-.13
  ],3));birdWing.computeVertexNormals();
  const birdTail=new THREE.ConeGeometry(1,1,4);birdTail.rotateX(-Math.PI/2);
  const birdBeak=new THREE.ConeGeometry(1,1,6);birdBeak.rotateX(Math.PI/2);
  const birdGeometry=combined([
    part(sphere,palette.bird,0,0,0,.096,.09,.155),
    part(sphere,palette.breast,0,-.035,.025,.079,.062,.115),
    part(sphere,palette.bird,0,.071,.115,.077,.076,.078),
    part(sphere,palette.dark,-.061,.09,.153,.01,.011,.011),
    part(sphere,palette.dark,.061,.09,.153,.01,.011,.011),
    part(birdBeak,palette.beak,0,.061,.215,.027,.027,.082),
    part(birdTail,palette.wing,0,-.01,-.2,.073,.027,.16),
    part(birdWing,palette.wing,0,.025,0,1,1,1,0,1),
    part(birdWing,palette.wing,0,.025,0,-1,1,1,0,1)
  ]);
  // The butterfly wing outline is made of two lobes; the slight asymmetry keeps
  // the distant silhouettes organic without an alpha map or a visible quad.
  const butterflyWing=new THREE.BufferGeometry();
  butterflyWing.setAttribute('position',new THREE.Float32BufferAttribute([
    0,0,.015,.065,0,.17,.18,0,.105,
    0,0,.015,.18,0,.105,.14,0,-.015,
    0,0,.015,.14,0,-.015,.13,0,-.135,
    0,0,.015,.13,0,-.135,.046,0,-.11
  ],3));butterflyWing.computeVertexNormals();
  const butterflyGeometry=combined([
    part(butterflyWing,0xe8dcae,0,0,0,1,1,1,0,1),
    part(butterflyWing,0xe8dcae,0,0,0,-1,1,1,0,1),
    part(sphere,0x44483b,0,0,0,.014,.014,.083),
    part(sphere,0x44483b,0,0,.083,.022,.022,.022)
  ]);
  sphere.dispose();birdWing.dispose();birdTail.dispose();birdBeak.dispose();butterflyWing.dispose();

  function makeBatch(geometry,count,name,flapRate=0){
    const material=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
    if(flapRate){
      material.onBeforeCompile=shader=>{
        shader.uniforms.wildlifeTime=clock;
        shader.vertexShader='attribute float wildlifeWing; uniform float wildlifeTime;\n'+shader.vertexShader;
        shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
          #ifdef USE_INSTANCING
            float phase=instanceMatrix[3].x*.71+instanceMatrix[3].z*.37;
          #else
            float phase=0.;
          #endif
          float fold=sin(wildlifeTime*${flapRate.toFixed(1)}+phase)*.92;
          if(wildlifeWing>.5){transformed.y+=abs(position.x)*sin(fold);transformed.x*=cos(fold);}
        `);
      };
      material.customProgramCacheKey=()=>`woodlandWildlifeWings${flapRate}`;
    }
    const mesh=new THREE.InstancedMesh(geometry,material,count);mesh.name=name;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.frustumCulled=false;
    // Small creatures remain in the cached forest shadow but never invalidate it.
    mesh.castShadow=false;mesh.receiveShadow=true;group.add(mesh);return mesh;
  }
  const rabbits=makeBatch(rabbitGeometry,4,'Cottontails in the fern edges');
  const birds=makeBatch(birdGeometry,8,'Small woodland songbirds',11);
  const butterflies=makeBatch(butterflyGeometry,12,'Cream and ochre woodland butterflies',16);
  for(let i=0;i<12;i++)butterflies.setColorAt(i,new THREE.Color([0xe7d3aa,0xd4b67b,0xc8c0a4][i%3]));

  // Centers keep the activity on dry ground and out of the cabin, dining area,
  // front path and bridge approach. Near and far sites interleave with density.
  const rabbitSites=[[2.2,9],[-4.25,10.6],[-13.8,4.4],[7.5,-4.5]];
  const birdSites=[[-4.7,6.6],[10.9,8],[-12.8,1.5],[9,-4],[-15,13],[14,12],[-6,-6],[2.2,16.8]];
  const butterflySites=[[2.6,7.5],[-4.6,12],[-12.7,7.2],[10.7,5.8],[-3.8,-6],[11,10],[-16,-5],[14,-9],[-5.1,20],[3.8,21],[-18,16],[17,20]];
  let localTime=0,previousRabbitCount=-1,previousBirdCount=-1,previousButterflyCount=-1;
  const stats={rabbits:0,birds:0,butterflies:0,total:0,time:0,drawCalls:0,capacity:24,matrixUploads:0,updatedBatches:0};
  const visibleWildlife={rabbits:0,birds:0,butterflies:0};group.userData.visibleWildlife=visibleWildlife;
  group.userData.wildlife={capacity:{rabbits:4,birds:8,butterflies:12},sites:{rabbits:rabbitSites,birds:birdSites,butterflies:butterflySites}};
  function update(dt,options={}){
    const {enabled=true,density=50,speed=1,reducedMotion=false}=options;
    const amount=THREE.MathUtils.clamp(Number(density)||0,0,100)/100;
    const rabbitCount=enabled&&options.rabbits!==false?Math.round(4*amount):0;
    const birdCount=enabled&&options.birds!==false?Math.round(8*amount):0;
    const butterflyCount=enabled&&options.butterflies!==false?Math.round(12*amount):0;
    const total=rabbitCount+birdCount+butterflyCount;
    const stepTime=enabled&&total&&!reducedMotion?Math.max(0,Math.min(Number(dt)||0,1))*THREE.MathUtils.clamp(Number(speed)||0,0,2):0;
    localTime+=stepTime;
    clock.value=localTime;stats.time=localTime;
    rabbits.count=rabbitCount;birds.count=birdCount;butterflies.count=butterflyCount;
    rabbits.visible=rabbitCount>0;birds.visible=birdCount>0;butterflies.visible=butterflyCount>0;
    const updateRabbits=rabbitCount>0&&(stepTime>0||rabbitCount!==previousRabbitCount);
    const updateBirds=birdCount>0&&(stepTime>0||birdCount!==previousBirdCount);
    const updateButterflies=butterflyCount>0&&(stepTime>0||butterflyCount!==previousButterflyCount);
    for(let i=0;updateRabbits&&i<rabbitCount;i++){
      const site=rabbitSites[i],cx=site[0],cz=site[1],t=localTime*.18+i*.41;
      // Most of the cycle is stillness, followed by one gentle short hop.
      const cycle=t%2,forward=cycle<1,step=cycle%1,p=THREE.MathUtils.smoothstep(step,0,.18);
      const distance=((forward?p:1-p)-.5)*.46,angle=-.7+i*1.83;
      const hop=step<.18?Math.sin(step/.18*Math.PI)*.11:0;
      const x=cx+Math.sin(angle)*distance,z=cz+Math.cos(angle)*distance;
      // Turn gently during the rest before the next hop, without a 180° pop.
      const turn=THREE.MathUtils.smoothstep(step,.65,.95)*Math.PI;
      scratch.position.set(x,height(x,z)+.018+hop,z);scratch.rotation.set(0,angle+(forward?0:Math.PI)+turn,0);
      const scale=.82+(i%2)*.08;scratch.scale.set(scale,scale,scale);scratch.updateMatrix();rabbits.setMatrixAt(i,scratch.matrix);
    }
    for(let i=0;updateBirds&&i<birdCount;i++){
      const site=birdSites[i],cx=site[0],cz=site[1],t=localTime*.31+i*2.16,rx=.88+(i%3)*.28,rz=.62+(i%2)*.34;
      const x=cx+Math.sin(t)*rx,z=cz+Math.cos(t)*rz;
      scratch.position.set(x,height(x,z)+1.6+Math.sin(t*1.8)*.25,z);
      scratch.rotation.set(Math.sin(t)*.05,Math.atan2(Math.cos(t)*rx,-Math.sin(t)*rz),Math.sin(t)*-.12);
      scratch.scale.setScalar(.82+(i%3)*.08);scratch.updateMatrix();birds.setMatrixAt(i,scratch.matrix);
    }
    for(let i=0;updateButterflies&&i<butterflyCount;i++){
      const site=butterflySites[i],cx=site[0],cz=site[1],t=localTime*.43+i*1.96;
      const x=cx+Math.sin(t)*.57,z=cz+Math.cos(t*.81)*.45;
      scratch.position.set(x,height(x,z)+.85+Math.sin(t*1.3)*.22,z);
      scratch.rotation.set(.08,Math.atan2(Math.cos(t),-Math.sin(t*.81)*.81),Math.sin(t*1.7)*.13);
      scratch.scale.setScalar(.72+(i%3)*.1);scratch.updateMatrix();butterflies.setMatrixAt(i,scratch.matrix);
    }
    if(updateRabbits)rabbits.instanceMatrix.needsUpdate=true;
    if(updateBirds)birds.instanceMatrix.needsUpdate=true;
    if(updateButterflies)butterflies.instanceMatrix.needsUpdate=true;
    stats.updatedBatches=Number(updateRabbits)+Number(updateBirds)+Number(updateButterflies);stats.matrixUploads+=stats.updatedBatches;
    stats.rabbits=visibleWildlife.rabbits=rabbitCount;stats.birds=visibleWildlife.birds=birdCount;stats.butterflies=visibleWildlife.butterflies=butterflyCount;
    stats.total=total;stats.drawCalls=Number(rabbitCount>0)+Number(birdCount>0)+Number(butterflyCount>0);
    previousRabbitCount=rabbitCount;previousBirdCount=birdCount;previousButterflyCount=butterflyCount;
    return stats;
  }
  update(0);
  return {group,update,stats};
}
