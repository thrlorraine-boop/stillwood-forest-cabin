import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FARM_LAYOUT } from './layout.js';

// All plants are static instance matrices. Their gentle movement shares the
// woodland's GPU clock; the garden has no per-frame traversal or extra light.
export function createGarden(height,leafUniforms={time:{value:0},wind:{value:.2}}){
  const group=new THREE.Group();group.name='Mixed kitchen garden and harvest corner';
  const layout=FARM_LAYOUT.garden,baseY=height(layout.x,layout.z);
  group.position.set(layout.x,baseY,layout.z);group.rotation.y=layout.rotation;
  let seed=728193;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const range=(a,b)=>a+(b-a)*random();
  const scratch=new THREE.Object3D(),up=new THREE.Vector3(0,1,0),buckets=new Map();
  const materials={
    earth:new THREE.MeshStandardMaterial({color:0x5d4936,roughness:1,vertexColors:true}),
    wood:new THREE.MeshStandardMaterial({color:0x9a8057,roughness:.98}),
    pale:new THREE.MeshStandardMaterial({color:0xb5a782,roughness:.95}),
    iron:new THREE.MeshStandardMaterial({color:0x51584e,roughness:.7,metalness:.3}),
    stone:new THREE.MeshStandardMaterial({color:0x8e8b70,roughness:1}),
    leaf:new THREE.MeshStandardMaterial({color:0xffffff,roughness:.96,side:THREE.DoubleSide}),
    stem:new THREE.MeshStandardMaterial({color:0xffffff,roughness:1}),
    produce:new THREE.MeshStandardMaterial({color:0xffffff,roughness:.75}),
    grain:new THREE.MeshStandardMaterial({color:0xffffff,roughness:.97}),
  };
  for(const key of ['blade','broad','frond'])materials[key]=materials.leaf.clone();
  materials.pumpkin=materials.produce.clone();
  const boxGeo=new THREE.BoxGeometry(1,1,1),rodGeo=new THREE.CylinderGeometry(.78,1,1,5,1),sphereGeo=new THREE.SphereGeometry(1,8,5);
  const leafPositions=[],leafIndices=[];
  // A cupped blade with asymmetric, slightly waved edges, rather than flat cards.
  for(let row=0;row<=5;row++)for(let side=0;side<3;side++){
    const t=row/5,w=Math.max(.0005,Math.pow(Math.sin(t*Math.PI),.75)*.42);
    leafPositions.push((side-1)*w*(1+Math.sin(t*17)*.045),t,t*t*.25+Math.abs(side-1)*Math.sin(t*Math.PI)*.075);
    if(row<5&&side<2){const a=row*3+side;leafIndices.push(a,a+1,a+3,a+1,a+4,a+3);}
  }
  const leafGeo=new THREE.BufferGeometry();leafGeo.setAttribute('position',new THREE.Float32BufferAttribute(leafPositions,3));leafGeo.setIndex(leafIndices);leafGeo.computeVertexNormals();
  // Distinct silhouettes do more for crop recognition than uniformly increasing
  // subdivisions. These reusable meshes keep every leaf in an instance batch.
  function ribbonGeometry(rows,columns,point){
    const positions=[],indices=[];
    for(let row=0;row<=rows;row++)for(let col=0;col<columns;col++)positions.push(...point(row/rows,col/(columns-1)*2-1));
    for(let row=0;row<rows;row++)for(let col=0;col<columns-1;col++){
      const a=row*columns+col;indices.push(a,a+1,a+columns,a+1,a+columns+1,a+columns);
    }
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setIndex(indices);geometry.computeVertexNormals();return geometry;
  }
  const bladeGeo=ribbonGeometry(8,3,(t,s)=>[s*Math.max(.0005,Math.sin(Math.PI*t)*.27),t-.22*t**4,.12*Math.sin(Math.PI*t)+.89*t**3+Math.abs(s)*Math.sin(Math.PI*t)*.055]);
  const broadGeo=ribbonGeometry(7,5,(t,s)=>[s*Math.max(.0005,Math.pow(Math.sin(Math.PI*t),.61)*.51)*(1+Math.cos(t*21)*.055),t,.30*t*t+s*s*Math.sin(Math.PI*t)*.17]);
  const frondParts=[];
  // A carrot frond carries paired leaflets and a central rachis in one mesh.
  frondParts.push(rodGeo.clone().applyMatrix4(new THREE.Matrix4().makeScale(.012,1,.012)).translate(0,.5,0));
  for(let pair=0;pair<5;pair++)for(const side of [-1,1]){
    const t=.17+pair*.15,spread=.28*(1-t*.60);
    const positions=[0,t,0,side*spread,t+.09,.025,side*spread*.60,t+.16,.035,0,t+.045,.008];
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setIndex([0,1,2,0,2,3]);geometry.computeVertexNormals();frondParts.push(geometry);
  }
  // Drop UVs so the rachis and leaflets share the same static attribute layout.
  frondParts.forEach(geo=>geo.deleteAttribute('uv'));
  const frondGeo=mergeGeometries(frondParts,false);frondParts.forEach(geo=>geo.dispose());
  const produceGeo=new THREE.SphereGeometry(1,12,7);
  const pumpkinGeo=new THREE.SphereGeometry(1,30,10),pumpkinPositions=pumpkinGeo.attributes.position;
  for(let i=0;i<pumpkinPositions.count;i++){
    const x=pumpkinPositions.getX(i),y=pumpkinPositions.getY(i),z=pumpkinPositions.getZ(i),rib=1+Math.cos(Math.atan2(z,x)*10)*.09;
    pumpkinPositions.setXYZ(i,x*rib,y-Math.sign(y)*Math.pow(Math.abs(y),7)*.13,z*rib);
  }pumpkinGeo.computeVertexNormals();
  // Sphere pole seams contain isolated vertices; give them a stable outward
  // normal instead of allowing zero normals to create dark pinpricks.
  const pumpkinNormals=pumpkinGeo.attributes.normal;
  for(let i=0;i<pumpkinNormals.count;i++)if(Math.hypot(pumpkinNormals.getX(i),pumpkinNormals.getY(i),pumpkinNormals.getZ(i))<.1)pumpkinNormals.setXYZ(i,0,Math.sign(pumpkinPositions.getY(i)),0);
  const plantKeys=['leaf','blade','broad','frond','stem','produce','pumpkin','grain'];
  const plantBuckets=Object.fromEntries(plantKeys.map(key=>[key,[]]));
  const plantColors=Object.fromEntries(plantKeys.map(key=>[key,[]])),plantAnchors=Object.fromEntries(plantKeys.map(key=>[key,[]]));
  const counts={corn:0,tomatoes:0,carrots:0,cabbages:0,wheat:0,pumpkins:0};
  const localHeight=(x,z)=>height(layout.x+Math.cos(layout.rotation)*x+Math.sin(layout.rotation)*z,layout.z-Math.sin(layout.rotation)*x+Math.cos(layout.rotation)*z)-baseY;
  function matrix(x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){scratch.position.set(x,y,z);scratch.rotation.set(rx,ry,rz);scratch.scale.set(sx,sy,sz);scratch.updateMatrix();return scratch.matrix.clone();}
  function add(geo,mat,m){if(!buckets.has(mat))buckets.set(mat,[]);buckets.get(mat).push(geo.clone().applyMatrix4(m));}
  const box=(mat,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>add(boxGeo,mat,matrix(x,y,z,w,h,d,rx,ry,rz));
  function rod(mat,a,b,r){const delta=new THREE.Vector3(...b).sub(new THREE.Vector3(...a));scratch.position.set(...a).addScaledVector(delta,.5);scratch.quaternion.setFromUnitVectors(up,delta.clone().normalize());scratch.scale.set(r,delta.length(),r);scratch.updateMatrix();add(rodGeo,mat,scratch.matrix);}
  function plant(type,geoColor,root,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){
    plantBuckets[type].push(matrix(x,y,z,sx,sy,sz,rx,ry,rz));plantColors[type].push(new THREE.Color(geoColor));plantAnchors[type].push(root);
  }
  function stem(root,a,b,r,color=0x688052){
    const delta=new THREE.Vector3(...b).sub(new THREE.Vector3(...a));scratch.position.set(...a).addScaledVector(delta,.5);scratch.quaternion.setFromUnitVectors(up,delta.clone().normalize());scratch.scale.set(r,delta.length(),r);scratch.updateMatrix();
    plantBuckets.stem.push(scratch.matrix.clone());plantColors.stem.push(new THREE.Color(color));plantAnchors.stem.push(root);
  }
  function leaf(root,x,y,z,len,width,a,spread,color,type='leaf'){plant(type,color,root,x,y,z,len*width,len,len,spread,a,range(-.12,.12));}
  const bedCenters=[[-1.38,-2.18,'corn'],[1.38,-2.18,'tomatoes'],[-1.38,0,'carrots'],[1.38,0,'cabbages'],[-1.38,2.18,'wheat'],[1.38,2.18,'pumpkins']];
  const bedWidth=2.16,bedDepth=1.54;
  for(const [cx,cz,kind] of bedCenters){
    // Small cultivated mounds follow the existing terrain, with shallow furrows.
    const geo=new THREE.PlaneGeometry(bedWidth,bedDepth,10,8);geo.rotateX(-Math.PI/2);
    const pos=geo.attributes.position,colors=[];
    for(let i=0;i<pos.count;i++){
      const x=cx+pos.getX(i),z=cz+pos.getZ(i),edge=Math.sin((pos.getX(i)/bedWidth+.5)*Math.PI)*Math.sin((pos.getZ(i)/bedDepth+.5)*Math.PI);
      pos.setXYZ(i,x,localHeight(x,z)+.075+edge*.08+Math.cos(pos.getX(i)*21)*.012,z);
      const c=new THREE.Color(0xb2a18c).multiplyScalar(range(.8,1.05));colors.push(c.r,c.g,c.b);
    }
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.computeVertexNormals();add(geo,materials.earth,new THREE.Matrix4());geo.dispose();
    for(const s of [-1,1]){
      box(materials.wood,cx,localHeight(cx,cz+s*bedDepth*.5)+.09,cz+s*bedDepth*.5,bedWidth+.16,.17,.075);
      box(materials.wood,cx+s*bedWidth*.5,localHeight(cx+s*bedWidth*.5,cz)+.09,cz,.075,.17,bedDepth);
    }
    for(const x of [cx-bedWidth*.5,cx+bedWidth*.5])for(const z of [cz-bedDepth*.5,cz+bedDepth*.5])box(materials.pale,x,localHeight(x,z)+.15,z,.09,.32,.09);
    // Labels use carved stripe marks, legible as garden tags without tiny text.
    const tagX=cx-.84,tagZ=cz+.63,tagY=localHeight(tagX,tagZ);
    box(materials.wood,tagX,tagY+.22,tagZ,.045,.45,.045);
    box(materials.pale,tagX,tagY+.39,tagZ+.012,.28,.13,.025,0,-.08,.04);
    for(let mark=0;mark<3;mark++)box(materials.iron,tagX-.075+mark*.07,tagY+.39,tagZ+.027,.012,.065,.008,0,0,(mark-1)*.17);
    if(kind==='corn')for(let row=0;row<2;row++)for(let col=0;col<4;col++){
      const x=cx-.78+col*.52+range(-.04,.04),z=cz-.38+row*.70,y=localHeight(x,z)+.13,h=range(1.08,1.38),root=[x,y,z];counts.corn++;
      stem(root,[x,y,z],[x+.025,y+h,z],.018,0x7a8d4e);
      for(let j=0;j<7;j++){
        const a=j*2.399,yy=y+.20+j*.13;
        leaf(root,x,yy,z,.51-j*.026,.46,a,.24,j%3?0x71863e:0x8c9a50,'blade');
      }
      for(let j=0;j<5;j++){
        const a=j*Math.PI*.4,tx=x+Math.cos(a)*.10,tz=z+Math.sin(a)*.10;
        stem(root,[x,y+h-.02,z],[tx,y+h+.14,tz],.004,0xb2a36c);
        plant('grain',0xc1b17b,root,tx,y+h+.13,tz,.014,.045,.014,0,a,.25);
      }
      const earY=y+h*.58;
      plant('grain',0xbda34e,root,x+.075,earY,z,.059,.17,.059,0,0,-.23);
      for(const side of [-1,1])leaf(root,x+.07,earY-.14,z,.31,.48,side*1.3,.08,0x8b9953,'blade');
      for(let silk=0;silk<3;silk++)stem(root,[x+.105,earY+.15,z],[x+.16+silk*.012,earY+.20,z+(silk-1)*.025],.0025,0x9d8050);
    }
    if(kind==='tomatoes')for(let col=0;col<4;col++){
      const x=cx-.76+col*.50,z=cz,y=localHeight(x,z)+.13,h=range(.9,1.10),root=[x,y,z];counts.tomatoes++;
      const stakeY=localHeight(x,z-.09);rod(materials.wood,[x,stakeY,z-.09],[x,stakeY+1.26,z-.09],.022);
      stem(root,[x,y,z],[x+.04,y+h,z],.017,0x5e7843);
      for(let j=0;j<5;j++){
        const a=j*2.399,yy=y+.20+j*.15,dx=Math.sin(a),dz=Math.cos(a),end=[x+dx*.25,yy+.055,z+dz*.25];
        stem(root,[x,yy,z],end,.0045,0x617c43);
        for(const t of [.42,.76])for(const side of [-1,1]){
          leaf(root,x+dx*.25*t,yy+.055*t,z+dz*.25*t,.13,.72,a+side*.9,.95,j%2?0x58783d:0x70904b);
        }
        leaf(root,...end,.16,.74,a,.89,0x648346);
      }
      for(let j=0;j<5;j++){
        const a=j*2.4,px=x+Math.cos(a)*.15,pz=z+Math.sin(a)*.13,py=y+.28+j*.105;
        stem(root,[x,py+.05,z],[px,py,pz],.006);plant('produce',j===4?0x8c9e47:j%2?0xb4482c:0xc55e35,root,px,py,pz,.075,.070,.075);
        for(let k=0;k<5;k++)leaf(root,px,py+.064,pz,.047,.40,k*1.257,1.25,0x607d3c);
      }
      // Two narrow ties keep the staking detail visible in the table view.
      for(const yy of [.40,.77])box(materials.pale,x,stakeY+yy,z-.045,.065,.022,.13);
    }
    if(kind==='carrots')for(let row=0;row<3;row++)for(let col=0;col<6;col++){
      const x=cx-.81+col*.32+range(-.02,.02),z=cz-.47+row*.46,y=localHeight(x,z)+.13,root=[x,y,z];counts.carrots++;
      plant('produce',0xb8793c,root,x,y+.016,z,.039,.075,.039);
      for(let j=0;j<5;j++){
        const a=j*2.399,len=range(.27,.38);
        leaf(root,x,y+.018,z,len,.70,a,.46,j%2?0x678643:0x86a35a,'frond');
      }
    }
    if(kind==='cabbages')for(let row=0;row<2;row++)for(let col=0;col<4;col++){
      const x=cx-.76+col*.50,z=cz-.35+row*.70,y=localHeight(x,z)+.14,root=[x,y,z];counts.cabbages++;
      plant('produce',0xa4b58b,root,x,y+.15,z,.145,.135,.145);
      for(let j=0;j<8;j++){
        const a=j*Math.PI*.25+.11;
        leaf(root,x+Math.sin(a)*.018,y+.005,z+Math.cos(a)*.018,.27,1.24,a,.94,j%3?0x7b9567:0x95aa7b,'broad');
      }
      for(let j=0;j<7;j++)leaf(root,x,y+.035,z,.235,1.02,j*2.399,.39,j%2?0xa0b185:0x8ca478,'broad');
      for(let j=0;j<3;j++)leaf(root,x,y+.10,z,.16,.98,j*2.09,.12,0xb2c095,'broad');
    }
    if(kind==='wheat')for(let row=0;row<3;row++)for(let col=0;col<5;col++){
      const px=cx-.80+col*.39,pz=cz-.44+row*.44,y=localHeight(px,pz)+.12,root=[px,y,pz];counts.wheat++;
      for(let j=0;j<3;j++){
        const x=px+range(-.07,.07),z=pz+range(-.06,.06),h=range(.48,.73);stem(root,[x,y,z],[x+.025,y+h,z],.006,0xa6a26b);
        leaf(root,x,y+.15,z,.24,.16,j*2.4,.63,0x9a9f68);
        for(let k=0;k<6;k++){
          const side=k%2?-1:1,tipY=y+h-.06+k*.026;
          plant('grain',k%2?0xc8b77c:0xb7a46b,root,x+side*.014,tipY,z,.019,.033,.018,0,0,side*.37);
          if(k>2)stem(root,[x+side*.015,tipY+.018,z],[x+side*.033,tipY+.075,z],.0018,0xd0c18b);
        }
      }
    }
    if(kind==='pumpkins')for(let j=0;j<3;j++){
      const x=cx-.62+j*.60,z=cz+range(-.22,.22),y=localHeight(x,z)+.16,root=[x,y,z];counts.pumpkins++;
      plant('pumpkin',j===1?0xb68a43:0xc2944b,root,x,y+.14,z,.235,.19,.235,0,range(0,3),0);
      stem(root,[x,y+.27,z],[x-.018,y+.39,z+.025],.022,0x6c7548);
      let old=[x-.10,y,z];
      for(let k=0;k<5;k++){
        const px=x-.25+k*.18,pz=z+Math.sin(k*1.6)*.29,py=localHeight(px,pz)+.14;
        stem(root,old,[px,py,pz],.012);
        const a=k*2.4,leafX=px+Math.sin(a)*.10,leafZ=pz+Math.cos(a)*.10;
        stem(root,[px,py,pz],[leafX,py+.09,leafZ],.006);
        leaf(root,leafX,py+.09,leafZ,.29,1.36,a,1.15,k%2?0x6a8448:0x7d9354,'broad');old=[px,py,pz];
      }
    }
  }
  // Perimeter fence stays low and leaves a west-facing gate onto the yard path.
  const halfW=layout.width*.5-.12,halfD=layout.depth*.5-.10;
  for(const z of [-halfD,halfD])for(let j=0;j<9;j++){
    const x=-halfW+j*halfW*.25,y=localHeight(x,z);box(materials.wood,x,y+.29,z,.065,.60,.065,0,0,range(-.025,.025));
    if(j<8){const next=x+halfW*.25;for(const yy of [.22,.43])rod(materials.wood,[x,y+yy,z],[next,localHeight(next,z)+yy,z],.025);}
  }
  for(const x of [-halfW,halfW])for(let j=0;j<9;j++){
    const z=-halfD+j*halfD*.25;if(x<0&&Math.abs(z)<.9)continue;
    const y=localHeight(x,z);box(materials.wood,x,y+.29,z,.065,.60,.065);
    const nz=z+halfD*.25;if(j<8&&!(x<0&&z<.95&&nz>-.95))for(const yy of [.22,.43])rod(materials.wood,[x,y+yy,z],[x,localHeight(x,nz)+yy,nz],.025);
  }
  // A harvest basket and tools occupy the gate corner, away from crop rows.
  const bx=-2.52,bz=.99,by=localHeight(bx,bz)+.05;
  for(let j=0;j<12;j++){const a=j*Math.PI/6;box(materials.wood,bx+Math.cos(a)*.19,by+.12,bz+Math.sin(a)*.15,.035,.24,.035,0,a,0);}
  add(new THREE.CylinderGeometry(.18,.14,.035,12),materials.wood,matrix(bx,by+.017,bz,1,1,1));
  for(const yy of [.07,.20])add(new THREE.TorusGeometry(.18,.012,4,12),materials.pale,matrix(bx,by+yy,bz,1,1,.85,Math.PI/2));
  for(let j=0;j<4;j++)add(sphereGeo,materials.pale,matrix(bx+range(-.11,.11),by+.19,bz+range(-.08,.08),.055,.045,.055));
  const toolY=localHeight(-2.48,1.32);
  rod(materials.wood,[-2.48,toolY+.08,1.32],[-2.65,toolY+1.1,1.39],.018);
  box(materials.iron,-2.48,toolY+.14,1.32,.17,.24,.028,0,0,.08);
  rod(materials.wood,[-2.20,toolY+.08,1.36],[-2.02,toolY+.91,1.38],.015);
  box(materials.iron,-2.20,toolY+.07,1.36,.24,.026,.035);
  for(let j=0;j<5;j++)box(materials.iron,-2.29+j*.045,toolY+.06,1.40,.012,.022,.12);
  // Pale stones around the entrance prevent grass from closing the small gate.
  for(let j=0;j<7;j++)add(sphereGeo,materials.stone,matrix(-2.74+range(-.10,.10),localHeight(-2.74,-.70+j*.22)+.025,-.70+j*.22,.13,.035,.10));

  function addWind(mat){
    mat.onBeforeCompile=shader=>{
      shader.uniforms.gardenTime=leafUniforms.time;shader.uniforms.gardenWind=leafUniforms.wind;
      shader.vertexShader='uniform float gardenTime;uniform float gardenWind;attribute vec3 cropRoot;\n'+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        vec3 cropPoint=(instanceMatrix*vec4(position,1.)).xyz;
        float cropHeight=clamp(cropPoint.y-cropRoot.y,0.,1.5);
        float cropPhase=cropRoot.x*.81+cropRoot.z*.49;
        vec3 bend=vec3(sin(gardenTime*1.35+cropPhase)*.12,0.,cos(gardenTime*1.06+cropPhase)*.065)*cropHeight*gardenWind;
        transformed+=vec3(dot(bend,instanceMatrix[0].xyz)/max(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),.00001),dot(bend,instanceMatrix[1].xyz)/max(dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),.00001),dot(bend,instanceMatrix[2].xyz)/max(dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz),.00001));
      `);
    };
    mat.customProgramCacheKey=()=> 'stillwoodKitchenGardenBreezeV1';
  }
  let triangles=0;
  for(const [mat,geos] of buckets){
    const merged=mergeGeometries(geos,false);geos.forEach(g=>g.dispose());
    const object=new THREE.Mesh(merged,mat);object.castShadow=true;object.receiveShadow=true;group.add(object);triangles+=(merged.index?.count??merged.attributes.position.count)/3;
  }
  const grainGeo=new THREE.SphereGeometry(1,6,4);
  const plantGeometries={leaf:leafGeo,blade:bladeGeo,broad:broadGeo,frond:frondGeo,stem:rodGeo,produce:produceGeo,pumpkin:pumpkinGeo,grain:grainGeo};
  for(const [key,geo] of Object.entries(plantGeometries)){
    const matrices=plantBuckets[key],geometry=geo.clone();geometry.setAttribute('cropRoot',new THREE.InstancedBufferAttribute(Float32Array.from(plantAnchors[key].flat()),3));
    addWind(materials[key]);const object=new THREE.InstancedMesh(geometry,materials[key],matrices.length);
    matrices.forEach((m,i)=>{object.setMatrixAt(i,m);object.setColorAt(i,plantColors[key][i]);});
    object.castShadow=key!=='grain';object.receiveShadow=true;object.name=`Kitchen garden ${key}`;object.computeBoundingSphere();object.boundingSphere.radius+=.3;
    group.add(object);triangles+=(geometry.index?.count??geometry.attributes.position.count)/3*matrices.length;
  }
  // Construction templates are no longer referenced after the instance clones.
  for(const geometry of new Set([boxGeo,rodGeo,sphereGeo,...Object.values(plantGeometries)]))geometry.dispose();
  const details={beds:6,species:Object.keys(counts),plants:counts,position:[layout.x,baseY,layout.z],rotation:layout.rotation,footprint:[layout.width,layout.depth],drawCalls:group.children.length,triangles,plantInstances:Object.values(plantBuckets).reduce((sum,a)=>sum+a.length,0),animatedOnGPU:true,modelRevision:2,features:['arching corn blades and husked ears','compound tomato foliage and five-point calyx','paired carrot leaflets','cupped cabbage rosettes','wheat awns','ten-rib pumpkins and creeping vines']};
  group.userData.gardenDetails=details;
  return {group,details};
}
