import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { yardPaths } from './layout.js';

// All worn connectors and inset stepping stones share one static draw.
export function createYardPaths(height){
  const pieces=[],scratch=new THREE.Object3D();
  let seed=97121;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  function colored(geometry,color){
    geometry.deleteAttribute('uv');
    const c=new THREE.Color(color),colors=new Float32Array(geometry.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)colors.set([c.r,c.g,c.b],i);
    geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));return geometry;
  }
  let stoneCount=0;
  for(const points of yardPaths){
    const curve=new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(x,0,z)));
    const length=curve.getLength(),steps=Math.ceil(length*5),positions=[],indices=[];
    for(let i=0;i<=steps;i++){
      const t=i/steps,p=curve.getPointAt(t),v=curve.getTangentAt(t),half=.38+Math.sin(i*1.2)*.025;
      for(const side of [-1,1]){
        const x=p.x-v.z*half*side,z=p.z+v.x*half*side;
        positions.push(x,height(x,z)+.021,z);
      }
      if(i<steps){const a=i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
    }
    const soil=new THREE.BufferGeometry();soil.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));soil.setIndex(indices);soil.computeVertexNormals();pieces.push(colored(soil,0x756b50));
    const count=Math.floor(length/.63);
    for(let i=1;i<count;i++){
      const p=curve.getPointAt(i/count),v=curve.getTangentAt(i/count),offset=(random()-.5)*.12;
      const x=p.x-v.z*offset,z=p.z+v.x*offset;
      const stone=new THREE.CylinderGeometry(1,1,1,6,1).toNonIndexed();
      scratch.position.set(x,height(x,z)+.045,z);scratch.rotation.set(0,random()*Math.PI,0);scratch.scale.set(.23+random()*.06,.065,.19+random()*.035);scratch.updateMatrix();stone.applyMatrix4(scratch.matrix);
      pieces.push(colored(stone,new THREE.Color(0xa59b7d).multiplyScalar(.90+random()*.16)));stoneCount++;
    }
  }
  const normalized=pieces.map(g=>g.index?g.toNonIndexed():g);
  const geometry=mergeGeometries(normalized,false);
  new Set([...pieces,...normalized]).forEach(g=>g.dispose());
  const group=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1}));
  group.name='Worn courtyard connectors and inset stones';group.receiveShadow=true;group.castShadow=false;
  return {group,details:{paths:yardPaths.length,steppingStones:stoneCount,drawCalls:1}};
}
