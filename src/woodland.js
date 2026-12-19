import * as THREE from 'three';
import { createBrookWater } from './water.js';
import { inFarmFootprint, inYardPath } from './layout.js';

// All textures and plant forms are generated here; the scene has no asset requests.
export function createWoodland() {
  const group = new THREE.Group();
  const leafUniforms = { time: {value:0}, wind: {value:.55} };
  const plantRoots = new WeakMap();
  function addWind(material,canopy=false){
    material.userData.forestWind={canopy};
    material.onBeforeCompile=shader=>{
      shader.uniforms.forestTime=leafUniforms.time;shader.uniforms.forestWind=leafUniforms.wind;
      shader.vertexShader='uniform float forestTime; uniform float forestWind;\n#ifdef USE_INSTANCING\nattribute vec4 forestAnchor;\n#endif\n'+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 windPoint=(instanceMatrix*vec4(position,1.)).xyz;
          float phase=forestAnchor.x*.61+forestAnchor.z*.37;
          float breeze=sin(phase+forestTime*1.38)+.32*sin(phase*1.73-forestTime*2.1);
          float crossBreeze=sin(phase*.87+forestTime*1.06+.8);
          float rootedHeight=clamp(windPoint.y-forestAnchor.y,0.,1.6);
          vec3 displacement=vec3(breeze*.30,-abs(breeze)*.018*rootedHeight,crossBreeze*.14)*rootedHeight*forestWind*forestAnchor.w;
          // Convert the shared world-space bend back through the instance basis.
          // A flower's separate batches use one root, so its head stays on its stem.
          transformed+=vec3(dot(displacement,instanceMatrix[0].xyz)/max(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),.00001),
            dot(displacement,instanceMatrix[1].xyz)/max(dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),.00001),
            dot(displacement,instanceMatrix[2].xyz)/max(dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz),.00001));
        #endif
      `);
    };
    material.customProgramCacheKey=()=> 'stillwoodRootedBreezeV2';
  }
  group.name = 'Woodland and winding brook';
  let seed = 78291;
  const random = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
  const range = (a, b) => a + (b - a) * random();
  const up = new THREE.Vector3(0, 1, 0);
  const scratch = new THREE.Object3D();
  const smooth = (a,b,x) => { const t = THREE.MathUtils.clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
  const brookX = z => -8.3 + Math.sin(z * .135) * 1.45 + Math.sin(z*.041)*1.1;
  const pathX = z => -.95 + 3.4*smooth(4.35,27,z) + Math.sin((z-4.35)*.34)*.32*smooth(4.35,7,z)*(1-smooth(23,31,z));
  const pathHalfWidth = z => .86 + Math.sin(z*.44)*.09 + (1-smooth(4.35,7,z))*.16;
  const diningClearing = (x,z) => ((x-5.2)/1.95)**2 + ((z-3.6)/1.9)**2 < 1;
  const bridgeSite = {x:brookX(4.5),z:4.5,length:5.8,angle:-.08};
  const bridgeClearing = (x,z) => {
    const dx=x-bridgeSite.x,dz=z-bridgeSite.z,c=Math.cos(bridgeSite.angle),s=Math.sin(bridgeSite.angle);
    return Math.abs(dx*c-dz*s)<bridgeSite.length*.5+.22&&Math.abs(dx*s+dz*c)<.66;
  };
  const height = (x, z) => {
    const distance = Math.sqrt((x/1.05)**2 + z*z);
    const rolling = (Math.sin(x*.16+z*.07)*.65 + Math.cos(z*.19-x*.04)*.3 + Math.sin(x*.42+z*.3)*.12) * smooth(4.8,14,distance);
    const creek = (1-smooth(1.0,2.5,Math.abs(x-brookX(z)))) * .82;
    return -.02 + rolling*.4 - creek;
  };
  const texture = (w,h,draw) => {
    const canvas = document.createElement('canvas'); canvas.width=w; canvas.height=h;
    draw(canvas.getContext('2d'),w,h);
    const map = new THREE.CanvasTexture(canvas); map.colorSpace=THREE.SRGBColorSpace;
    map.anisotropy=4; return map;
  };
  // Keep the authored woodland distribution stable while replacing the old
  // uniform grey grain with a seamless, layered forest-floor texture.
  for(let i=0;i<22000*6+150*4;i++)random();
  let floorSeed=391875;
  const floorRandom=()=>{floorSeed=(1664525*floorSeed+1013904223)>>>0;return floorSeed/4294967296;};
  const floorHash=(x,y)=>{let n=Math.imul(x+17,374761393)^Math.imul(y+41,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;};
  const floorNoise=(u,v,cells)=>{
    const x=u*cells,y=v*cells,ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;
    const sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);
    const a=floorHash(ix%cells,iy%cells),b=floorHash((ix+1)%cells,iy%cells),c=floorHash(ix%cells,(iy+1)%cells),d=floorHash((ix+1)%cells,(iy+1)%cells);
    return THREE.MathUtils.lerp(THREE.MathUtils.lerp(a,b,sx),THREE.MathUtils.lerp(c,d,sx),sy);
  };
  const soilMap = texture(512,512,(ctx,w,h)=>{
    const pixels=ctx.createImageData(w,h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const u=x/w,v=y/h,broad=floorNoise(u,v,5),clumps=floorNoise(u,v,19),fine=floorNoise(u,v,67),grain=floorHash(x,y);
      const shade=166+broad*24+(clumps-.5)*27+(fine-.5)*21+(grain-.5)*12;
      const mossAmount=THREE.MathUtils.smoothstep(clumps+broad*.4,.6,1.08),i=(y*w+x)*4;
      pixels.data[i]=shade-mossAmount*9;pixels.data[i+1]=shade-3+mossAmount*3;pixels.data[i+2]=shade-18-mossAmount*7;pixels.data[i+3]=255;
    }
    ctx.putImageData(pixels,0,0);
    // Fine roots, dry fibers and short moss threads vary the surface at close range.
    for(let i=0;i<1700;i++){
      const x=floorRandom()*w,y=floorRandom()*h,a=floorRandom()*Math.PI*2,length=1+floorRandom()*5;
      ctx.strokeStyle=i%4===0?'rgba(89,74,49,.17)':'rgba(202,202,159,.14)';ctx.lineWidth=.45+floorRandom()*.65;
      ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+Math.cos(a+.3)*length*.5,y+Math.sin(a+.3)*length*.5,x+Math.cos(a)*length,y+Math.sin(a)*length);ctx.stroke();
    }
  });
  soilMap.wrapS=soilMap.wrapT=THREE.RepeatWrapping;soilMap.repeat.set(45,45);
  const soilBump=new THREE.CanvasTexture(soilMap.image);soilBump.wrapS=soilBump.wrapT=THREE.RepeatWrapping;soilBump.repeat.copy(soilMap.repeat);soilBump.anisotropy=4;
  const terrainGeometry = new THREE.PlaneGeometry(160,160,112,112);
  terrainGeometry.rotateX(-Math.PI/2);
  const terrainPositions = terrainGeometry.attributes.position;
  const terrainColors=[];
  const moss = new THREE.Color('#48543a'), brown = new THREE.Color('#665b43'), pathColor = new THREE.Color('#817259');
  for(let i=0;i<terrainPositions.count;i++){
    const x=terrainPositions.getX(i),z=terrainPositions.getZ(i);
    terrainPositions.setY(i,height(x,z));
    const variation=(Math.sin(x*.51+Math.sin(z*.3))*Math.cos(z*.39)+1)*.5;
    const c=moss.clone().lerp(brown, variation*.65);
    const pd=Math.abs(x-pathX(z));
    if(z>4.35&&z<31)c.lerp(pathColor,(1-smooth(pathHalfWidth(z)*.66,pathHalfWidth(z)+.42,pd))*.65);
    c.multiplyScalar(range(.87,1.1));terrainColors.push(c.r,c.g,c.b);
  }
  terrainGeometry.setAttribute('color',new THREE.Float32BufferAttribute(terrainColors,3));terrainGeometry.computeVertexNormals();
  const terrain = new THREE.Mesh(terrainGeometry,new THREE.MeshStandardMaterial({color:0xd5d4c4,map:soilMap,bumpMap:soilBump,bumpScale:.032,vertexColors:true,roughness:1}));
  terrain.receiveShadow=true;group.add(terrain);

  // Continue the original square boundary into a low, fog-softened forest floor.
  // Square rings share the exact 80 m edge, so no corner gaps or hard cut remain.
  const skirtPositions=[],skirtColors=[],skirtUV=[],skirtIndices=[];
  const skirtRings=[80,100,145,200,260],skirtSides=112;
  for(let ring=0;ring<skirtRings.length;ring++){
    const extent=skirtRings[ring],fade=smooth(80,260,extent);
    for(let i=0;i<skirtSides*4;i++){
      const side=Math.floor(i/skirtSides),t=(i%skirtSides)/skirtSides*2-1;
      const x=side===0?extent:side===1?-t*extent:side===2?-extent:t*extent;
      const z=side===0?t*extent:side===1?extent:side===2?-t*extent:-extent;
      skirtPositions.push(x,THREE.MathUtils.lerp(height(x,z),-2.8,fade)-.004,z);
      const variation=(Math.sin(x*.51+Math.sin(z*.3))*Math.cos(z*.39)+1)*.5;
      const c=moss.clone().lerp(brown,variation*.65).multiplyScalar(.985);
      skirtColors.push(c.r,c.g,c.b);skirtUV.push((x+80)/160,(80-z)/160);
      if(ring<skirtRings.length-1){
        const a=ring*skirtSides*4+i,b=ring*skirtSides*4+(i+1)%(skirtSides*4),c=a+skirtSides*4,d=b+skirtSides*4;
        skirtIndices.push(a,b,c,b,d,c);
      }
    }
  }
  const skirtGeometry=new THREE.BufferGeometry();
  skirtGeometry.setAttribute('position',new THREE.Float32BufferAttribute(skirtPositions,3));
  skirtGeometry.setAttribute('color',new THREE.Float32BufferAttribute(skirtColors,3));
  skirtGeometry.setAttribute('uv',new THREE.Float32BufferAttribute(skirtUV,2));skirtGeometry.setIndex(skirtIndices);skirtGeometry.computeVertexNormals();
  const terrainSkirt=new THREE.Mesh(skirtGeometry,terrain.material);terrainSkirt.name='Continuous distant forest floor';terrainSkirt.receiveShadow=true;group.add(terrainSkirt);

  // A softly frayed earth bed follows the path closely even between terrain vertices.
  const pathPositions=[],pathColors=[],pathUV=[],pathIndices=[];
  const pathEarth=new THREE.Color('#847963'),pathEdge=new THREE.Color('#606248');
  const pathSteps=88,pathAcross=6;
  for(let row=0;row<=pathSteps;row++){
    const z=4.35+row/pathSteps*26.1,center=pathX(z),half=pathHalfWidth(z);
    for(let col=0;col<=pathAcross;col++){
      const t=col/pathAcross,side=t*2-1;
      const edgeJitter=Math.sin(z*3.1+col*.7)*.055*Math.abs(side);
      const x=center+side*half+edgeJitter;
      pathPositions.push(x,height(x,z)+.019,z);
      pathUV.push((x+80)/160,(80-z)/160);
      const edge=Math.pow(Math.abs(side),3.5);
      const c=pathEarth.clone().lerp(pathEdge,edge).multiplyScalar(.91+Math.sin(z*1.8+col*1.5)*.045);
      pathColors.push(c.r,c.g,c.b);
      if(row<pathSteps&&col<pathAcross){const a=row*(pathAcross+1)+col,b=a+pathAcross+1;pathIndices.push(a,b,a+1,a+1,b,b+1);}
    }
  }
  const pathGeometry=new THREE.BufferGeometry();
  pathGeometry.setAttribute('position',new THREE.Float32BufferAttribute(pathPositions,3));
  pathGeometry.setAttribute('color',new THREE.Float32BufferAttribute(pathColors,3));
  pathGeometry.setAttribute('uv',new THREE.Float32BufferAttribute(pathUV,2));pathGeometry.setIndex(pathIndices);pathGeometry.computeVertexNormals();
  const earthPath=new THREE.Mesh(pathGeometry,terrain.material);earthPath.name='Worn earth and moss path bed';earthPath.receiveShadow=true;group.add(earthPath);

  const barkMap = texture(128,512,(ctx,w,h)=>{
    ctx.fillStyle='#9b8e74';ctx.fillRect(0,0,w,h);
    for(let i=0;i<1000;i++){const x=range(0,w);ctx.strokeStyle=`rgba(30,24,16,${range(.06,.36)})`;ctx.lineWidth=range(.3,2.6);ctx.beginPath();ctx.moveTo(x,range(-60,h));ctx.bezierCurveTo(x+range(-4,4),range(0,h),x+range(-5,5),range(0,h),x+range(-3,3),range(0,h+60));ctx.stroke();}
    for(let i=0;i<130;i++){ctx.fillStyle='rgba(204,195,157,.16)';ctx.fillRect(range(0,w),range(0,h),range(1,3),range(2,18));}
  });
  barkMap.wrapS=barkMap.wrapT=THREE.RepeatWrapping;
  const barkMaterial = new THREE.MeshStandardMaterial({color:'#81725b',map:barkMap,roughness:1});
  const branchMaterial = new THREE.MeshStandardMaterial({color:'#74634d',map:barkMap,roughness:1});
  const needleMap = texture(256,256,(ctx,w,h)=>{
    const stem=(x,y,tx,ty,width)=>{ctx.strokeStyle='rgba(232,239,218,.9)';ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(tx,ty);ctx.stroke();};
    stem(128,245,128,22,3);
    for(let level=0;level<13;level++){
      const y=230-level*15;const span=(1-level/15)*105;
      for(const side of [-1,1]){
        const tx=128+side*span,ty=y-range(20,35);stem(128,y,tx,ty,1.8);
        for(let i=0;i<30;i++){
          const t=i/30;const bx=128+(tx-128)*t,by=y+(ty-y)*t;
          const n=range(8,18)*(1-t*.4);
          stem(bx,by,bx+side*range(2,8),by-n,range(.7,1.9));
          stem(bx,by,bx+side*range(1,5),by+n*.8,range(.7,1.6));
        }
      }
    }
    for(let i=0;i<440;i++){
      const y=range(20,242),extent=(y/256)*110;const x=128+range(-extent,extent);
      ctx.strokeStyle=`rgba(235,241,220,${range(.3,.9)})`;ctx.lineWidth=range(.6,1.6);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+range(-8,8),y-range(6,16));ctx.stroke();
    }
    // Dense small sprays survive the alpha test at skyline distance. Their own
    // sequence keeps the established tree and ground distributions unchanged.
    let needleSeed=592381;
    const needleRandom=()=>{needleSeed=(1664525*needleSeed+1013904223)>>>0;return needleSeed/4294967296;};
    for(let level=0;level<14;level++){
      const y=239-level*15,span=102*(1-level/15);
      for(const side of [-1,1])for(let i=0;i<20;i++){
        const t=i/21,bx=128+side*span*t,by=y-26*t;
        const length=7+needleRandom()*8;
        ctx.strokeStyle='rgba(233,241,216,.94)';ctx.lineWidth=2+needleRandom()*1.5;
        ctx.beginPath();ctx.moveTo(bx,by);ctx.lineTo(bx+side*(3+needleRandom()*5),by-length);ctx.stroke();
        ctx.beginPath();ctx.moveTo(bx,by);ctx.lineTo(bx+side*(3+needleRandom()*4),by+length*.65);ctx.stroke();
      }
    }
  });
  const leafMap = texture(256,256,(ctx,w,h)=>{
    function leaf(x,y,s,a){ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.fillStyle=`rgba(235,243,211,${range(.75,1)})`;ctx.beginPath();ctx.moveTo(0,-s);ctx.quadraticCurveTo(s*.9,-s*.3,s*.38,s*.5);ctx.quadraticCurveTo(0,s*.8,-s*.38,s*.5);ctx.quadraticCurveTo(-s*.9,-s*.3,0,-s);ctx.fill();ctx.restore();}
    for(let i=0;i<150;i++){
      const a=random()*Math.PI*2,r=Math.sqrt(random())*106;const x=128+Math.cos(a)*r,y=128+Math.sin(a)*r*.9;
      leaf(x,y,range(7,14),a+range(-1,1));
    }
  });
  const needles = new THREE.MeshStandardMaterial({map:needleMap,color:'#698360',alphaTest:.44,side:THREE.DoubleSide,roughness:1});
  const leaves = new THREE.MeshStandardMaterial({map:leafMap,color:'#778564',alphaTest:.46,side:THREE.DoubleSide,roughness:.94});
  addWind(needles,true);addWind(leaves,true);
  const unitCylinder = new THREE.CylinderGeometry(.48,1,1,8,1);
  const quad = new THREE.PlaneGeometry(1,1);
  const trunkMatrices=[],branchMatrices=[],pineMatrices=[],pineColors=[],leafMatrices=[],leafColors=[];
  function segment(a,b,r,collector){
    const delta = b.clone().sub(a);scratch.position.copy(a).addScaledVector(delta,.5);scratch.quaternion.setFromUnitVectors(up,delta.clone().normalize());scratch.scale.set(r,delta.length(),r);scratch.updateMatrix();collector.push(scratch.matrix.clone());
  }
  function plane(x,y,z,sx,sy,rx,ry,rz,collector,colors,color){
    scratch.position.set(x,y,z);scratch.rotation.set(rx,ry,rz);scratch.scale.set(sx,sy,1);scratch.updateMatrix();collector.push(scratch.matrix.clone());colors.push(color.clone());
  }
  const treeForms=[];
  // Reserve exactly the legacy random draws before rebuilding the silhouettes.
  // Tree placement and every later rock, grass and flower keep their old seed.
  function pine(x,z,h,r){
    const lean=range(-.22,.22);treeForms.push({kind:'pine',x,z,h,r,lean});
    for(let i=0;i<5+Math.floor(h*.6)*21;i++)random();
  }
  function broadleaf(x,z,h,r){
    const lean=range(-.8,.8);treeForms.push({kind:'broadleaf',x,z,h,r,lean});
    for(let i=0;i<7*(1+9*8);i++)random();
  }
  const treePositions=[];
  // A clearing gives the cottage breathing room; the foreground trunks frame it.
  const authored=[[-10.5,9,17,.54],[14,5,18,.55],[-13,-2,18,.48],[11,-5,16,.48],[-7,-10,17,.45],[4,-13,20,.55],[-16,17,19,.65],[19,14,20,.65]];
  authored.forEach(([x,z,h,r],i)=>{(i===0||i===3?broadleaf:pine)(x,z,h,r);treePositions.push([x,z]);});
  for(let i=0;i<155;i++){
    const x=range(-54,54),z=range(-52,36);
    if(Math.abs(x)<7&&z>-7&&z<26)continue;
    if(z>0&&z<23&&Math.abs(x-z*.67)<5.5)continue;
    if(Math.abs(x-brookX(z))<2.1)continue;
    if(treePositions.some(([a,b])=>(x-a)**2+(z-b)**2<7))continue;
    const h=range(11,21),r=range(.22,.46)*(h/14);(random()<.19?broadleaf:pine)(x,z,h,r);treePositions.push([x,z]);
  }
  let treeSeed=618327;
  const treeRandom=()=>{treeSeed=(1664525*treeSeed+1013904223)>>>0;return treeSeed/4294967296;};
  const treeRange=(a,b)=>a+(b-a)*treeRandom();
  function growTree({kind,x,z,h,r,lean}){
    const y=height(x,z),leanZ=treeRange(-.28,.28),bend=treeRange(-.16,.16);
    const axis=t=>new THREE.Vector3(x+lean*t+Math.sin(t*Math.PI)*bend,y+h*t,z+leanZ*t);
    const pineTree=kind==='pine',levels=pineTree?[0,.36,.68,.91]:[0,.31,.56,.77];
    for(let j=0;j<3;j++)segment(axis(levels[j]),axis(levels[j+1]),r*Math.pow(.48,j),trunkMatrices);
    for(let j=0;j<5;j++){
      const a=j*Math.PI*2/5+treeRange(-.3,.3);
      segment(axis(.05),new THREE.Vector3(x+Math.cos(a)*r*2.4,y+.03,z+Math.sin(a)*r*2.4),r*.47,branchMatrices);
    }
    if(pineTree){
      const tiers=Math.floor(h*.72),phase=treeRange(0,Math.PI*2);
      for(let j=0;j<tiers;j++){
        const t=j/(tiers-1),level=.29+t*.66,center=axis(level);
        const width=(Math.pow(1-t,.88)*h*.19+.14)*treeRange(.88,1.09);
        const count=t>.82?3:5,rotation=phase+j*2.399+treeRange(-.3,.3);
        for(let b=0;b<count;b++){
          const a=rotation+b*Math.PI*2/count+treeRange(-.14,.14),reach=width*treeRange(.85,1.12);
          const end=new THREE.Vector3(center.x+Math.cos(a)*reach,center.y-.12-reach*.1+treeRange(-.12,.1),center.z+Math.sin(a)*reach);
          segment(center.clone().add(new THREE.Vector3(0,.10,0)),end,r*.16*(1-t)+.009,branchMatrices);
          const c=new THREE.Color('#75866d').multiplyScalar(treeRange(.73,1.06));
          const foliage=center.clone().lerp(end,.63);foliage.y+=width*.12+.15;
          plane(foliage.x,foliage.y,foliage.z,width*1.40,width*.92+.25,treeRange(-.20,.12),-a,treeRange(-.13,.13),pineMatrices,pineColors,c);
          plane(foliage.x,foliage.y+.04,foliage.z,width*1.20,width*.88+.24,treeRange(-.12,.22),-a+Math.PI/2,treeRange(-.1,.1),pineMatrices,pineColors,c);
        }
        // Overlapping central sprays conceal the leader from every azimuth.
        if(j>tiers-6)for(let k=0;k<3;k++)plane(center.x,center.y+.08,center.z,width*1.05+.12,Math.max(h*.10,width*1.18+.38),.06,k*Math.PI/3+phase,0,pineMatrices,pineColors,new THREE.Color('#71836b'));
      }
      // Several short, overlapping leader sprays taper continuously, instead of
      // ending in one long triangular card detached from the upper whorls.
      for(const [level,width,length] of [[.90,.047,.13],[.94,.030,.105],[.972,.018,.075],[.991,.009,.040]]){
        const tip=axis(level);
        for(let k=0;k<3;k++)plane(tip.x,tip.y,tip.z,h*width,h*length,.025,k*Math.PI/3+phase,treeRange(-.025,.025),pineMatrices,pineColors,new THREE.Color('#798d70'));
      }
    }else{
      function leafClump(center,size,shade){
        const c=new THREE.Color('#8c9777').multiplyScalar(shade),turn=treeRange(0,Math.PI);
        for(let k=0;k<3;k++)plane(center.x,center.y,center.z,size*treeRange(.90,1.08),size*treeRange(.86,1.12),treeRange(-.3,.3),turn+k*Math.PI/3,treeRange(-.25,.25),leafMatrices,leafColors,c);
      }
      for(let j=0;j<7;j++){
        const t=j/6,a=j*2.399+treeRange(-.24,.24),start=axis(.41+t*.29);
        const reach=h*(.20-t*.055)*treeRange(.87,1.10),end=axis(.65+t*.19);
        end.x+=Math.cos(a)*reach;end.z+=Math.sin(a)*reach;
        segment(start,end,r*(.34-t*.15),branchMatrices);
        leafClump(end,h*treeRange(.16,.20),treeRange(.76,1.03));
        for(const side of [-1,1]){
          const fork=end.clone().add(new THREE.Vector3(Math.cos(a+side*.9)*h*.07,h*treeRange(.015,.065),Math.sin(a+side*.9)*h*.07));
          segment(start.clone().lerp(end,.63),fork,r*.10,branchMatrices);
          leafClump(fork,h*treeRange(.13,.17),treeRange(.73,1.03));
        }
      }
      leafClump(axis(.895),h*.19,.95);
      leafClump(axis(.80).add(new THREE.Vector3(h*.07,0,-h*.05)),h*.19,.86);
    }
  }
  treeForms.forEach(growTree);
  // A sparse outer ring closes every viewing direction without moving the
  // established trees, flowers, rocks or their shared random sequence.
  let distantSeed=492687;
  const distantRandom=()=>{distantSeed=(1664525*distantSeed+1013904223)>>>0;return distantSeed/4294967296;};
  const distantRange=(a,b)=>a+(b-a)*distantRandom();
  const distantTreeCount=64;
  for(let i=0;i<distantTreeCount;i++){
    const angle=i/distantTreeCount*Math.PI*2+distantRange(-.035,.035),radius=distantRange(59,84);
    const x=Math.cos(angle)*radius,z=Math.sin(angle)*radius,h=distantRange(15,24),y=height(x,z),r=distantRange(.22,.40);
    segment(new THREE.Vector3(x,y,z),new THREE.Vector3(x+.12,y+h*.91,z),r,trunkMatrices);
    const phase=distantRange(0,Math.PI);
    for(let j=0;j<9;j++){
      const t=j/8,level=.28+t*.68,width=h*(.19*Math.pow(1-t,.86)+.012),yy=y+h*level;
      const c=new THREE.Color('#71816b').multiplyScalar(distantRange(.78,.98));
      for(let k=0;k<3;k++)plane(x,yy,z,width*2,width*1.16+h*.10,.02,phase+k*Math.PI/3+j*.23,0,pineMatrices,pineColors,c);
    }
    for(let k=0;k<3;k++)plane(x+.12,y+h*.99,z,h*.018,h*.06,.02,phase+k*Math.PI/3,0,pineMatrices,pineColors,new THREE.Color('#798a73'));
  }
  group.userData.treeDetails={style:'tapered trunks and continuous layered crowns',trees:treeForms.length,distantTrees:distantTreeCount,pines:treeForms.filter(t=>t.kind==='pine').length,broadleaf:treeForms.filter(t=>t.kind==='broadleaf').length,trunkSegments:trunkMatrices.length,canopyCards:pineMatrices.length+leafMatrices.length,terrainExtent:260};
  // Short fallen branches reuse the tree branch batch and have their own seed.
  let detailSeed=402813;
  const detailRandom=()=>{detailSeed=(1664525*detailSeed+1013904223)>>>0;return detailSeed/4294967296;};
  const detailRange=(a,b)=>a+(b-a)*detailRandom();
  const clearGround=(x,z,padding=1.35)=>!diningClearing(x,z)&&!bridgeClearing(x,z)&&!(Math.abs(x)<4&&z>-3.5&&z<5.25)&&Math.abs(x-brookX(z))>1.48&&!(z>4.35&&Math.abs(x-pathX(z))<padding);
  for(let i=0;i<66;i++){
    const x=detailRange(-15,17),z=detailRange(-10,24);
    if(!clearGround(x,z))continue;
    const angle=detailRange(0,Math.PI*2),length=detailRange(.18,.62);
    const start=new THREE.Vector3(x,height(x,z)+.04,z),end=new THREE.Vector3(x+Math.cos(angle)*length,0,z+Math.sin(angle)*length);
    end.y=height(end.x,end.z)+.04;segment(start,end,detailRange(.012,.025),branchMatrices);
    if(i%3===0){const fork=start.clone().lerp(end,.65);const tip=fork.clone().add(new THREE.Vector3(Math.cos(angle+.7)*length*.45,.018,Math.sin(angle+.7)*length*.45));segment(fork,tip,.011,branchMatrices);}
  }
  function instances(geometry,material,matrices,colors,shadow=false){
    // Clear the authored yard after generation, preserving the random stream
    // everywhere else. Compact matching colors with matrices in one linear pass.
    let keep=0;
    for(let i=0;i<matrices.length;i++){
      const e=matrices[i].elements,x=e[12],z=e[14];
      if(e[13]<height(x,z)+2.2&&(inFarmFootprint(x,z,.20)||inYardPath(x,z,.50)))continue;
      matrices[keep]=matrices[i];if(colors)colors[keep]=colors[i];keep++;
    }
    matrices.length=keep;if(colors)colors.length=keep;
    if(material.userData.forestWind){
      // Every batch needs its own per-instance anchors, even when quads are shared.
      geometry=geometry.clone();
      const anchors=new Float32Array(matrices.length*4);
      const canopy=material.userData.forestWind.canopy;
      matrices.forEach((matrix,i)=>{
        const e=matrix.elements,root=plantRoots.get(matrix);
        const rootY=canopy?e[13]-Math.hypot(e[4],e[5],e[6])*.5:height(e[12],e[14]);
        anchors.set(root?[...root,1]:[e[12],rootY,e[14],canopy?.58:1],i*4);
      });
      geometry.setAttribute('forestAnchor',new THREE.InstancedBufferAttribute(anchors,4));
    }
    const mesh=new THREE.InstancedMesh(geometry,material,matrices.length);
    matrices.forEach((m,i)=>{mesh.setMatrixAt(i,m);if(colors)mesh.setColorAt(i,colors[i]);});
    mesh.castShadow=shadow;mesh.receiveShadow=true;
    if(material.userData.forestWind){mesh.computeBoundingSphere();mesh.boundingSphere.radius+=.65;}
    group.add(mesh);return mesh;
  }
  instances(unitCylinder,barkMaterial,trunkMatrices,null,true).name='Tapered woodland trunks';
  instances(new THREE.CylinderGeometry(.22,1,1,5,1,true),branchMaterial,branchMatrices,null,true).name='Forked woodland branches and roots';
  instances(quad,needles,pineMatrices,pineColors,true).name='Layered evergreen sprays and covered leaders';
  instances(quad,leaves,leafMatrices,leafColors,true).name='Rounded broadleaf canopy clusters';

  const stoneMaterial=new THREE.MeshStandardMaterial({color:'#858574',roughness:1});
  const stoneGeometry=new THREE.IcosahedronGeometry(1,1);
  const rockPositions=stoneGeometry.attributes.position;
  for(let i=0;i<rockPositions.count;i++){
    const x=rockPositions.getX(i),y=rockPositions.getY(i),z=rockPositions.getZ(i);
    const n=1+Math.sin(x*8+y*7+z*4)*.12;
    rockPositions.setXYZ(i,x*n,y*n,z*n);
  }stoneGeometry.computeVertexNormals();
  const rocks=[],rockColors=[];
  function rock(x,z,sx,sy,sz,path=false){
    const y=height(x,z);scratch.position.set(x,y+sy*.25,z);scratch.rotation.set(range(-.1,.1),random()*Math.PI*2,range(-.1,.1));scratch.scale.set(sx,sy,sz);scratch.updateMatrix();rocks.push(scratch.matrix.clone());
    rockColors.push(new THREE.Color(path?'#a7a08a':'#87917b').multiplyScalar(range(.73,1.17)));
  }
  for(let i=0;i<230;i++){
    const z=range(-27,34);let x=brookX(z)+(random()<.5?-1:1)*range(1.25,2.2);
    const s=range(.12,.65);rock(x,z,s*range(.8,1.5),s*.56,s*range(.8,1.5));
  }
  for(let i=0;i<115;i++){
    const x=range(-27,28),z=range(-22,31);
    if(Math.abs(x)<4.1&&z>-3.4&&z<5.2)continue;
    if(diningClearing(x,z))continue;
    if(bridgeClearing(x,z))continue;
    if(z>4.6&&Math.abs(x-pathX(z))<1.5)continue;
    const s=range(.15,.7);rock(x,z,s,range(.08,.4),s*range(.7,1.2));
  }
  // Preserve the legacy sequence; the new trail uses its own stable seed below.
  for(let i=0;i<34*7;i++)random();
  // Thin, irregular flagstones sit into the soil, with gaps rather than a boulder chain.
  let trailSeed=731621;
  const trailRandom=()=>{trailSeed=(1664525*trailSeed+1013904223)>>>0;return trailSeed/4294967296;};
  const trailRange=(a,b)=>a+(b-a)*trailRandom();
  const slabPositions=[],slabColors=[],slabIndices=[];
  for(let i=0;i<36;i++){
    const z=5.02+i*.69+trailRange(-.04,.04),x=pathX(z)+Math.sin(i*2.1)*.19;
    const radiusX=trailRange(.40,.62),radiusZ=trailRange(.24,.33),rotation=trailRange(-.45,.45),count=6+Math.floor(trailRandom()*2);
    const top=.055+trailRandom()*.035,outline=[];
    const base=slabPositions.length/3,c=new THREE.Color('#b2aa93').multiplyScalar(trailRange(.86,1.08));
    slabPositions.push(x,height(x,z)+top,z);slabColors.push(c.r,c.g,c.b);
    for(let j=0;j<count;j++){
      const a=j/count*Math.PI*2,irregular=trailRange(.85,1.12),dx=Math.cos(a)*radiusX*irregular,dz=Math.sin(a)*radiusZ*irregular;
      const px=x+dx*Math.cos(rotation)-dz*Math.sin(rotation),pz=z+dx*Math.sin(rotation)+dz*Math.cos(rotation);
      outline.push([px,pz]);slabPositions.push(px,height(px,pz)+top*trailRange(.8,1),pz);slabColors.push(c.r,c.g,c.b);
    }
    for(let j=0;j<count;j++){
      const next=(j+1)%count;
      slabIndices.push(base,base+next+1,base+j+1);
      const a=outline[j],b=outline[next],wall=slabPositions.length/3;
      slabPositions.push(a[0],height(a[0],a[1])+top*.87,a[1],b[0],height(b[0],b[1])+top*.87,b[1],a[0],height(a[0],a[1])+.005,a[1],b[0],height(b[0],b[1])+.005,b[1]);
      for(let k=0;k<4;k++)slabColors.push(c.r*.69,c.g*.69,c.b*.69);
      slabIndices.push(wall,wall+1,wall+2,wall+1,wall+3,wall+2);
    }
  }
  const slabGeometry=new THREE.BufferGeometry();slabGeometry.setAttribute('position',new THREE.Float32BufferAttribute(slabPositions,3));slabGeometry.setAttribute('color',new THREE.Float32BufferAttribute(slabColors,3));slabGeometry.setIndex(slabIndices);slabGeometry.computeVertexNormals();
  const slabMaterial=new THREE.MeshStandardMaterial({color:'#b6b09c',vertexColors:true,roughness:1,flatShading:true});
  const slabs=new THREE.Mesh(slabGeometry,slabMaterial);slabs.name='Hand laid irregular path flagstones';slabs.castShadow=true;slabs.receiveShadow=true;group.add(slabs);
  // Fine gravel follows both worn edges and some gaps between the flat stones.
  let gravelSeed=91314;
  const gravelRandom=()=>{gravelSeed=(1664525*gravelSeed+1013904223)>>>0;return gravelSeed/4294967296;};
  for(let i=0;i<390;i++){
    const z=4.5+gravelRandom()*25.5,side=gravelRandom()<.5?-1:1;
    const x=pathX(z)+side*(.46+gravelRandom()*.58),s=.018+gravelRandom()*.044;
    scratch.position.set(x,height(x,z)+s*.17,z);scratch.rotation.set(0,gravelRandom()*Math.PI*2,0);scratch.scale.set(s,s*.35,s*.8);scratch.updateMatrix();rocks.push(scratch.matrix.clone());
    rockColors.push(new THREE.Color('#b4ad93').multiplyScalar(.74+gravelRandom()*.3));
  }
  instances(stoneGeometry,stoneMaterial,rocks,rockColors,true);

  // A quiet resting place across the water, low enough to leave the view open.
  const bankWood=new THREE.MeshStandardMaterial({color:'#807359',map:barkMap,roughness:1});
  const bankIron=new THREE.MeshStandardMaterial({color:'#41483b',roughness:.85,metalness:.25});
  const bankBox=new THREE.BoxGeometry(1,1,1);
  const bankDecor=new THREE.Group();bankDecor.name='Far bank resting place';group.add(bankDecor);
  function bankMesh(geometry,material,x,y,z,sx=1,sy=1,sz=1,parent=bankDecor){
    const mesh=new THREE.Mesh(geometry,material);mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
  }
  const bench=new THREE.Group();bench.position.set(-11.6,height(-11.6,.8),.8);bench.rotation.y=Math.PI/2;bankDecor.add(bench);
  for(const x of [-.71,.71])for(const z of [-.2,.2])bankMesh(bankBox,bankIron,x,.25,z,.065,.5,.065,bench);
  for(let i=0;i<4;i++)bankMesh(bankBox,bankWood,0,.51,-.23+i*.15,1.86,.065,.12,bench);
  for(const x of [-.8,.8])bankMesh(bankBox,bankIron,x,.77,-.22,.06,.76,.06,bench);
  for(let i=0;i<2;i++)bankMesh(bankBox,bankWood,0,.83+i*.19,-.22,1.84,.14,.05,bench);
  // One short rail fence suggests a garden boundary without enclosing the forest.
  for(const z of [4.8,6.1,7.4]){
    const x=-12.5,y=height(x,z);
    bankMesh(new THREE.CylinderGeometry(.065,.085,.78,6),bankWood,x,y+.36,z);
    bankMesh(new THREE.ConeGeometry(.085,.09,4),bankWood,x,y+.79,z).rotation.y=Math.PI/4;
  }
  for(const yOffset of [.36,.64])for(let i=0;i<2;i++){
    const az=4.8+i*1.3,bz=az+1.3,ay=height(-12.5,az)+yOffset,by=height(-12.5,bz)+yOffset;
    const rail=bankMesh(bankBox,bankWood,-12.5,(ay+by)*.5,(az+bz)*.5,.055,.055,Math.hypot(1.3,by-ay));rail.rotation.x=-Math.atan2(by-ay,1.3);
  }
  const stumpX=-10.95,stumpZ=1.95,stumpY=height(stumpX,stumpZ);
  bankMesh(new THREE.CylinderGeometry(.23,.29,.38,9),barkMaterial,stumpX,stumpY+.18,stumpZ);
  const stumpTop=bankMesh(new THREE.CircleGeometry(.23,9),bankWood,stumpX,stumpY+.374,stumpZ);stumpTop.rotation.x=-Math.PI/2;
  group.userData.farBankDecor={bench:[-11.6,.8],fence:[-12.5,4.8,7.4],stump:[stumpX,stumpZ]};
  group.userData.pathDetails={flagstones:36,gravel:390,centerAtDoor:[pathX(4.35),4.35]};
  group.userData.diningClearing={x:5.2,z:3.6,radius:1.9};

  // Preserve the previous normal texture's random consumption so the rest of
  // the forest keeps exactly the same generated plants after this water change.
  for(let i=0;i<110*7;i++)random();
  const waterSystem=createBrookWater(brookX,height),water=waterSystem.mesh;
  group.add(water);

  // The previous 32 wide blades formed a serrated wall on each tiny card.
  // Fewer fine, tapering leaves leave air between the stems; a darker root and
  // a restrained pale tip give the tufts depth without an extra shading pass.
  for(let i=0;i<32*7;i++)random();
  let grassSeed=624138;
  const grassRandom=()=>{grassSeed=(1664525*grassSeed+1013904223)>>>0;return grassSeed/4294967296;};
  const grassMap=texture(512,512,(ctx,w,h)=>{
    for(let i=0;i<23;i++){
      const x=w*(.12+grassRandom()*.76),tip=x+(grassRandom()-.5)*w*.41,top=h*(.08+grassRandom()*.48),width=5+grassRandom()*6;
      const gradient=ctx.createLinearGradient(0,top,0,h);
      gradient.addColorStop(0,'rgba(239,241,204,.98)');gradient.addColorStop(.45,'rgba(221,229,191,1)');gradient.addColorStop(1,'rgba(160,177,132,.98)');
      ctx.fillStyle=gradient;ctx.beginPath();ctx.moveTo(x-width*.45,h);
      ctx.bezierCurveTo(x-width,h*.70,tip+(x-tip)*.23,top+h*.18,tip,top);
      ctx.bezierCurveTo(tip+(x-tip)*.38,top+h*.16,x+width,h*.72,x+width*.55,h);ctx.closePath();ctx.fill();
      if(i%4===0){ctx.strokeStyle='rgba(249,244,206,.25)';ctx.lineWidth=.7;ctx.beginPath();ctx.moveTo(x,h*.94);ctx.quadraticCurveTo(x,h*.59,tip,top+h*.05);ctx.stroke();}
    }
  });
  // Color lives in the map and instance tint. A third dark tint crushed shaded stems.
  const grassMaterial=new THREE.MeshStandardMaterial({map:grassMap,color:'#f2f3e8',alphaTest:.25,side:THREE.DoubleSide,roughness:1});
  addWind(grassMaterial);
  const grassGeometry=new THREE.PlaneGeometry(1,1,1,3);
  const grassVertices=grassGeometry.attributes.position;
  for(let i=0;i<grassVertices.count;i++){
    const t=grassVertices.getY(i)+.5;
    grassVertices.setZ(i,t*t*.13);
  }
  grassGeometry.computeVertexNormals();
  const grassMatrices=[],grassColors=[];
  for(let i=0;i<4300;i++){
    const x=range(-29,29),z=range(-22,35);
    if(Math.abs(x)<3.9&&z>-3.2&&z<4.8)continue;
    if(diningClearing(x,z))continue;
    if(bridgeClearing(x,z))continue;
    if(Math.abs(x-brookX(z))<1.28)continue;
    if(z>4.5&&Math.abs(x-pathX(z))<1.15)continue;
    const s=range(.22,.65),color=new THREE.Color('#91a275').multiplyScalar(range(.74,1.12));
    plane(x,height(x,z)+s*.45,z,s*1.25,s,0,random()*Math.PI,0,grassMatrices,grassColors,color);
    if(i%2===0)plane(x,height(x,z)+s*.45,z,s*1.25,s,0,random()*Math.PI,0,grassMatrices,grassColors,color);
  }
  const originalGrassCount=grassMatrices.length;
  // Low grass patches bridge the space between tall tufts. A separate seed keeps
  // every existing tree, flower and prop at its original generated location.
  let understorySeed=915237;
  const understoryRandom=()=>{understorySeed=(1664525*understorySeed+1013904223)>>>0;return understorySeed/4294967296;};
  const grassGroundClear=(x,z)=>!(Math.abs(x)<3.9&&z>-3.2&&z<4.8)&&!diningClearing(x,z)&&!bridgeClearing(x,z)&&Math.abs(x-brookX(z))>1.36&&!(z>4.5&&z<31&&Math.abs(x-pathX(z))<pathHalfWidth(z)+.20);
  for(let patch=0;patch<320;patch++){
    const px=-23+understoryRandom()*47,pz=-15+understoryRandom()*44;
    const patchSize=.42+understoryRandom()*.76;
    for(let tuft=0;tuft<8;tuft++){
      const angle=understoryRandom()*Math.PI*2,radius=Math.sqrt(understoryRandom())*patchSize;
      const x=px+Math.cos(angle)*radius,z=pz+Math.sin(angle)*radius;
      if(!grassGroundClear(x,z))continue;
      const h=.13+understoryRandom()*.18,w=.30+understoryRandom()*.31;
      const c=new THREE.Color('#96a67c').lerp(new THREE.Color('#bdba87'),understoryRandom()*.25).multiplyScalar(.86+understoryRandom()*.25);
      plane(x,height(x,z)+h*.47,z,w,h,0,understoryRandom()*Math.PI,0,grassMatrices,grassColors,c);
    }
  }
  const grass=instances(grassGeometry,grassMaterial,grassMatrices,grassColors);grass.name='Fine curved woodland grass';
  group.userData.grassDetails={tufts:grassMatrices.length,lowTufts:grassMatrices.length-originalGrassCount,textureSize:512,trianglesPerTuft:6,groundTextureSize:512};

  const fernPositions=[],fernColors=[];
  function triangle(a,b,c,color){fernPositions.push(...a,...b,...c);for(let i=0;i<3;i++)fernColors.push(color.r,color.g,color.b);}
  for(let frond=0;frond<8;frond++){
    const angle=frond*Math.PI/4,cos=Math.cos(angle),sin=Math.sin(angle),len=range(.62,1);
    const point=t=>new THREE.Vector3(cos*len*t,Math.sin(t*Math.PI*.72)*len*.63+.04,sin*len*t);
    for(let j=1;j<11;j++){
      const t=j/12,p=point(t),tip=point(t+.11),width=Math.sin(t*Math.PI)*.19*len;
      for(const side of [-1,1]){
        const edge=p.clone().add(new THREE.Vector3(-sin*width*side,.03,cos*width*side));
        const outer=edge.clone().addScaledVector(tip.clone().sub(p),.6);
        const color=new THREE.Color('#6d8550').multiplyScalar(.77+t*.33);
        triangle(p.toArray(),outer.toArray(),tip.toArray(),color);
      }
    }
  }
  const fernGeometry=new THREE.BufferGeometry();fernGeometry.setAttribute('position',new THREE.Float32BufferAttribute(fernPositions,3));fernGeometry.setAttribute('color',new THREE.Float32BufferAttribute(fernColors,3));fernGeometry.computeVertexNormals();
  const fernMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,side:THREE.DoubleSide});
  addWind(fernMaterial);
  const fernMatrices=[];
  for(let i=0;i<160;i++){
    const x=range(-17,18),z=range(-13,24);
    if(Math.abs(x)<4&&z>-3.5&&z<5.2)continue;
    if(diningClearing(x,z))continue;
    if(bridgeClearing(x,z))continue;
    if(Math.abs(x-brookX(z))<1.4)continue;
    if(z>4.5&&Math.abs(x-pathX(z))<1.6)continue;
    const s=range(.6,1.35);scratch.position.set(x,height(x,z)+.03,z);scratch.rotation.set(0,random()*Math.PI*2,0);scratch.scale.setScalar(s);scratch.updateMatrix();fernMatrices.push(scratch.matrix.clone());
  }
  instances(fernGeometry,fernMaterial,fernMatrices);

  // Five silhouettes share a small set of materials: daisies, buttercups,
  // nodding bluebells, tall flower spikes and small woodland stars.
  // Their own seed keeps flower edits independent of the forest layout.
  for(let i=0;i<220;i++){
    const x=range(-10,11),z=range(2.4,19);
    if(Math.abs(x)<3.7&&z<5)continue;if(Math.abs(x-pathX(z))<1.45)continue;if(Math.abs(x-brookX(z))<2)continue;
    // Retain the random sequence used by the previous meadow for later details.
    random();random();random();random();
  }
  let flowerSeed=171081;
  const flowerRandom=()=>{flowerSeed=(1664525*flowerSeed+1013904223)>>>0;return flowerSeed/4294967296;};
  const flowerRange=(a,b)=>a+(b-a)*flowerRandom();
  function petalShape(count,outline,cupping){
    const positions=[],indices=[];
    for(let p=0;p<count;p++){
      const angle=p*Math.PI*2/count,cos=Math.cos(angle),sin=Math.sin(angle),base=positions.length/3;
      outline.forEach(([r,w])=>positions.push(cos*r-sin*w,.005+Math.sin(r*8)*cupping,sin*r+cos*w));
      for(let j=1;j<outline.length-1;j++)indices.push(base,base+j,base+j+1);
    }
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setIndex(indices);geometry.computeVertexNormals();return geometry;
  }
  const petalGeometry=petalShape(7,[[.025,0],[.065,-.037],[.13,-.042],[.165,0],[.13,.042],[.065,.037]],.018);
  const cupGeometry=petalShape(5,[[.012,0],[.045,-.053],[.10,-.065],[.13,0],[.10,.065],[.045,.053]],.065);
  const starGeometry=petalShape(5,[[.008,0],[.049,-.018],[.12,0],[.049,.018]],.015);
  const petalMaterial=new THREE.MeshStandardMaterial({color:'#fff9eb',roughness:.84,side:THREE.DoubleSide});
  const flowerStemGeometry=new THREE.CylinderGeometry(.007,.011,1,4);
  const flowerStemMat=new THREE.MeshStandardMaterial({color:'#63754b',roughness:1});
  const flowerCenterGeometry=new THREE.ConeGeometry(.032,.025,7);flowerCenterGeometry.translate(0,.02,0);
  const flowerCenterMat=new THREE.MeshStandardMaterial({color:'#d6ad5e',roughness:.95});
  const flowerLeafGeometry=new THREE.BufferGeometry();
  flowerLeafGeometry.setAttribute('position',new THREE.Float32BufferAttribute([0,.2,0,-.13,.27,.015,-.21,.38,0,-.08,.32,-.014,0,.35,0,.12,.42,-.016,.17,.55,0,.05,.46,.015],3));
  flowerLeafGeometry.setIndex([0,1,2,0,2,3,4,5,6,4,6,7]);flowerLeafGeometry.computeVertexNormals();
  const flowerLeafMat=new THREE.MeshStandardMaterial({color:'#78854f',roughness:1,side:THREE.DoubleSide});
  [petalMaterial,flowerStemMat,flowerCenterMat,flowerLeafMat].forEach(material=>addWind(material));
  let flowerRoot;
  const plantMatrix=collector=>{
    const matrix=scratch.matrix.clone();plantRoots.set(matrix,flowerRoot);collector.push(matrix);return matrix;
  };
  const stemMatrices=[],flowerMatrices=[],flowerColors=[],leafMatricesFlowers=[];
  const cupMatrices=[],cupColors=[],starMatrices=[],starColors=[],bellMatrices=[],bellColors=[],spikeMatrices=[],spikeColors=[];
  const centerMatrices=[];
  const clusters=[[-2.4,5.4,1.1],[2.8,5.4,1.1],[-1.1,7.1,1.1],[2.9,7.4,1],[-.6,9.6,1.1],[4,10.2,1.2],[.2,12.4,1.1],[4.8,13.6,1.1],[-4.6,4.2,1.1],[4.6,3.3,.9],[-5.2,8.7,.9],[-5.2,12.2,1.1],[-1.4,15.4,1.2],[6.1,16.4,1.4],[6.8,6.4,1.2],[-3.4,12.5,1.1],[4.7,19,1.5],[.7,19.5,1.5]];
  // Sparse pools of flowers continue on both banks and through the woodland.
  // Reusing the existing instance batches adds no draw calls for these patches.
  const woodlandClusters=[[-13,3,1.1],[-11.8,8.8,1.25],[-15.5,12.2,1.7],[-12.3,-3.8,1.4],[-17.5,-9,1.8],[-5.5,-4.8,1.2],[-3.8,-8.6,1.6],[7.6,-3.8,1.4],[11.2,2.6,1.7],[14.6,11.2,1.8],[-18.7,20.5,2.2],[-8.2,23.8,1.7],[10.4,24.6,2],[21,20,2.1],[-25.5,-19,2.3],[-11,-25.5,2.2],[9.5,-23.5,2.3],[24.5,-8.5,2.2],[-30.5,9.2,2.3],[31,29,2.5],[-36,-31,2.7],[34,-35,2.7]];
  const authoredClusterCount=clusters.length;clusters.push(...woodlandClusters);
  const flowerDistribution={near:0,woodland:0,farBank:0,patches:clusters.length,bounds:{minX:Infinity,maxX:-Infinity,minZ:Infinity,maxZ:-Infinity}};
  const petalPalette=['#f3ebcf','#efdfc2','#dca2aa','#cba4ba','#b7a5cf'];
  clusters.forEach(([cx,cz,radius],clusterIndex)=>{
    // Patches mix nearby species while keeping one dominant shape per patch.
    const count=clusterIndex<authoredClusterCount?29:clusterIndex<authoredClusterCount+10?17:13;
    for(let i=0;i<count;i++){
      const angle=flowerRandom()*Math.PI*2,distance=Math.sqrt(flowerRandom())*radius;
      const x=cx+Math.cos(angle)*distance,z=cz+Math.sin(angle)*distance;
      if(Math.abs(x)<3.7&&z>-3.4&&z<4.9)continue;
      if(diningClearing(x,z))continue;
      if(bridgeClearing(x,z))continue;
      if(z>4.5&&Math.abs(x-pathX(z))<1.2)continue;
      if(Math.abs(x-brookX(z))<1.5)continue;
      if(treePositions.some(([tx,tz])=>(x-tx)**2+(z-tz)**2<.58))continue;
      if(clusterIndex<authoredClusterCount)flowerDistribution.near++;else flowerDistribution.woodland++;
      if(x<brookX(z)-1.5)flowerDistribution.farBank++;
      const bounds=flowerDistribution.bounds;bounds.minX=Math.min(bounds.minX,x);bounds.maxX=Math.max(bounds.maxX,x);bounds.minZ=Math.min(bounds.minZ,z);bounds.maxZ=Math.max(bounds.maxZ,z);
      const species=flowerRandom()<.24?(clusterIndex+1)%5:clusterIndex%5;
      const y=height(x,z),h=flowerRange(species===3?.55:.29,species===3?.92:.65),lean=flowerRange(-.075,.075),s=flowerRange(.78,1.25);
      flowerRoot=[x,y,z];
      scratch.position.set(x+lean*.5,y+h*.5,z);scratch.rotation.set(0,0,-Math.atan2(lean,h));scratch.scale.set(1,h,1);scratch.updateMatrix();plantMatrix(stemMatrices);
      const turn=flowerRandom()*Math.PI*2;
      scratch.position.set(x+lean,y+h,z);scratch.rotation.set(flowerRange(-.3,.3),turn,flowerRange(-.25,.25));scratch.scale.setScalar(s);scratch.updateMatrix();
      const matrix=scratch.matrix.clone();plantRoots.set(matrix,flowerRoot);
      if(species===0){
        flowerMatrices.push(matrix);centerMatrices.push(matrix);
        const colorIndex=flowerRandom()<.58?clusterIndex%2:2+clusterIndex%3;
        flowerColors.push(new THREE.Color(petalPalette[colorIndex]).multiplyScalar(flowerRange(.94,1.06)));
      }else if(species===1){
        cupMatrices.push(matrix);centerMatrices.push(matrix);
        cupColors.push(new THREE.Color('#e6c46e').multiplyScalar(flowerRange(.9,1.07)));
      }else if(species===4){
        starMatrices.push(matrix);centerMatrices.push(matrix);
        starColors.push(new THREE.Color(flowerRandom()<.65?'#e4e7d0':'#d3b7c8'));
      }else if(species===2){
        for(let b=0;b<3;b++){
          const a=turn+b*2.399,r=.055+b*.025;
          scratch.position.set(x+lean+Math.cos(a)*r,y+h-b*.075,z+Math.sin(a)*r);
          scratch.rotation.set(Math.cos(a)*.32,a,Math.sin(a)*.32);scratch.scale.set(s*(1-b*.11),s*(1-b*.1),s*(1-b*.11));scratch.updateMatrix();plantMatrix(bellMatrices);
          bellColors.push(new THREE.Color('#ad9fca').multiplyScalar(flowerRange(.83,1.08)));
        }
      }else{
        for(let b=0;b<7;b++){
          const a=turn+b*2.399,t=b/7;
          scratch.position.set(x+lean+Math.cos(a)*.036,y+h-.27+t*.28,z+Math.sin(a)*.036);
          scratch.rotation.set(Math.sin(a)*.5,a,Math.cos(a)*.5);scratch.scale.set(.75-t*.28,.8-t*.28,.75-t*.28);scratch.updateMatrix();plantMatrix(spikeMatrices);
          spikeColors.push(new THREE.Color(flowerRandom()<.7?'#b49abb':'#c4b2ce').multiplyScalar(flowerRange(.9,1.08)));
        }
      }
      scratch.position.set(x,y,z);scratch.rotation.set(0,flowerRandom()*Math.PI*2,-Math.atan2(lean,h));scratch.scale.set(s,h/.64,s);scratch.updateMatrix();plantMatrix(leafMatricesFlowers);
    }
  });
  const flowerPlantCount=stemMatrices.length;
  let seedGrassCount=0;
  for(let i=0;i<46;i++){
    const z=detailRange(-5,22),x=brookX(z)+(detailRandom()<.5?-1:1)*detailRange(1.8,3.2);
    if(!clearGround(x,z,1.5))continue;
    seedGrassCount++;
    for(let blade=0;blade<3;blade++){
      const turn=detailRandom()*Math.PI*2,h=detailRange(.45,.9),lean=detailRange(.06,.18),y=height(x,z);
      flowerRoot=[x,y,z];
      const start=new THREE.Vector3(x,y,z),end=new THREE.Vector3(x+Math.cos(turn)*lean,y+h,z+Math.sin(turn)*lean);
      const delta=end.clone().sub(start);scratch.position.copy(start).addScaledVector(delta,.5);scratch.quaternion.setFromUnitVectors(up,delta.clone().normalize());scratch.scale.set(.7,h,.7);scratch.updateMatrix();plantMatrix(stemMatrices);
      scratch.position.copy(end);scratch.rotation.set(0,turn,Math.cos(turn)*.15);scratch.scale.set(.48,1.7,.48);scratch.updateMatrix();plantMatrix(spikeMatrices);
      spikeColors.push(new THREE.Color('#c2b58e').multiplyScalar(detailRange(.86,1.04)));
    }
  }
  const flowerStems=instances(flowerStemGeometry,flowerStemMat,stemMatrices);
  const flowerPetals=instances(petalGeometry,petalMaterial,flowerMatrices,flowerColors);
  const flowerCenters=instances(flowerCenterGeometry,flowerCenterMat,centerMatrices);
  const flowerLeaves=instances(flowerLeafGeometry,flowerLeafMat,leafMatricesFlowers);
  const cups=instances(cupGeometry,petalMaterial,cupMatrices,cupColors);
  const stars=instances(starGeometry,petalMaterial,starMatrices,starColors);
  const bellGeometry=new THREE.CylinderGeometry(.035,.078,.13,7,1,true);bellGeometry.translate(0,-.04,0);
  const bells=instances(bellGeometry,petalMaterial,bellMatrices,bellColors);
  const budGeometry=new THREE.OctahedronGeometry(.055);budGeometry.scale(1,1.25,.8);
  const spikes=instances(budGeometry,petalMaterial,spikeMatrices,spikeColors);
  flowerStems.name='Meadow flower stems';flowerPetals.name='Cream and blush daisies';flowerCenters.name='Meadow flower centers';flowerLeaves.name='Meadow flower leaves';
  cups.name='Golden buttercups';stars.name='Woodland star flowers';bells.name='Nodding lavender bluebells';spikes.name='Mauve flower spikes';
  group.userData.flowerCount=flowerPlantCount;
  group.userData.flowerDistribution=flowerDistribution;
  group.userData.seedGrassCount=seedGrassCount;
  group.userData.flowerSpecies=['daisy','buttercup','bluebell','flower spike','woodland star'];

  // Rounded basal leaves contrast with the fine grass and existing ferns.
  const broadPositions=[],broadIndices=[];
  for(let leaf=0;leaf<6;leaf++){
    const angle=leaf*2.399,cos=Math.cos(angle),sin=Math.sin(angle),base=broadPositions.length/3;
    const outline=[[0,.025,0],[.13,.10,-.10],[.32,.13,-.12],[.45,.18,0],[.32,.13,.12],[.13,.10,.10]];
    outline.forEach(([r,y,w])=>broadPositions.push(cos*r-sin*w,y,sin*r+cos*w));
    broadIndices.push(base,base+1,base+2,base,base+2,base+3,base,base+3,base+4,base,base+4,base+5);
  }
  const broadGeometry=new THREE.BufferGeometry();broadGeometry.setAttribute('position',new THREE.Float32BufferAttribute(broadPositions,3));broadGeometry.setIndex(broadIndices);broadGeometry.computeVertexNormals();
  const broadMatrices=[],broadColors=[];
  for(let i=0;i<95;i++){
    const x=detailRange(-15,13),z=detailRange(-7,22);
    if(!clearGround(x,z,1.5))continue;
    const s=detailRange(.6,1.15);scratch.position.set(x,height(x,z)+.025,z);scratch.rotation.set(0,detailRandom()*Math.PI*2,0);scratch.scale.setScalar(s);scratch.updateMatrix();broadMatrices.push(scratch.matrix.clone());
    broadColors.push(new THREE.Color('#b6bf93').multiplyScalar(detailRange(.76,1.02)));
  }
  const broadPlants=instances(broadGeometry,flowerLeafMat,broadMatrices,broadColors);broadPlants.name='Rounded woodland groundcover';

  // Fallen trunks, cut ends and scattered autumn leaves add woodland scale.
  const log = new THREE.Mesh(new THREE.CylinderGeometry(.27,.34,4.3,12),barkMaterial);
  log.rotation.z=Math.PI/2;log.rotation.y=-.4;log.position.set(-12.9,height(-12.9,13.5)+.28,13.5);log.castShadow=true;log.receiveShadow=true;group.add(log);
  const endMap=texture(128,128,(ctx,w,h)=>{ctx.fillStyle='#9b8461';ctx.fillRect(0,0,w,h);for(let r=7;r<65;r+=range(3,7)){ctx.strokeStyle='rgba(77,58,34,.5)';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(64,64,r,r*.93,.1,0,Math.PI*2);ctx.stroke();}ctx.strokeStyle='#685337';ctx.beginPath();ctx.moveTo(64,64);ctx.lineTo(98,106);ctx.stroke();});
  const endMat=new THREE.MeshStandardMaterial({map:endMap,color:'#bca581',roughness:1});
  const cap=new THREE.Mesh(new THREE.CircleGeometry(.27,14),endMat);cap.rotation.y=Math.PI/2+.4;cap.position.set(-10.93,height(-12.9,13.5)+.28,14.34);group.add(cap);

  // One broad, flattened fallen trunk connects the banks, with bark below and
  // a weathered cut surface above. Its ends sit on the natural bank height.
  const bridge=new THREE.Group();bridge.name='Single fallen trunk footbridge';
  bridge.position.set(bridgeSite.x,0,bridgeSite.z);bridge.rotation.y=bridgeSite.angle;group.add(bridge);
  const bridgeHalf=bridgeSite.length*.5,bridgeRadius=.48,cutHeight=.19;
  const bridgeWorld=(x,z=0)=>[bridgeSite.x+x*Math.cos(bridgeSite.angle)+z*Math.sin(bridgeSite.angle),bridgeSite.z-x*Math.sin(bridgeSite.angle)+z*Math.cos(bridgeSite.angle)];
  const bridgeEnds=[bridgeWorld(-bridgeHalf),bridgeWorld(bridgeHalf)];
  const bridgeDeckEnds=bridgeEnds.map(([x,z])=>height(x,z)+.13);
  const bridgeCenterY=t=>THREE.MathUtils.lerp(bridgeDeckEnds[0],bridgeDeckEnds[1],t)-cutHeight+Math.sin(t*Math.PI)*.055;
  const bridgeBarkPositions=[],bridgeBarkUV=[],bridgeBarkIndices=[],bridgeTopPositions=[],bridgeTopUV=[],bridgeTopIndices=[];
  const bridgeRings=12,bridgeSides=14,cutAngle=Math.acos(cutHeight/bridgeRadius),topHalf=Math.sin(cutAngle)*bridgeRadius;
  for(let ring=0;ring<=bridgeRings;ring++){
    const t=ring/bridgeRings,x=THREE.MathUtils.lerp(-bridgeHalf,bridgeHalf,t),centerY=bridgeCenterY(t),taper=.94+.06*Math.sin(t*Math.PI);
    for(let side=0;side<=bridgeSides;side++){
      const a=THREE.MathUtils.lerp(cutAngle,Math.PI*2-cutAngle,side/bridgeSides);
      bridgeBarkPositions.push(x,centerY+Math.cos(a)*bridgeRadius*taper,Math.sin(a)*bridgeRadius*taper);bridgeBarkUV.push(side/bridgeSides,t*3.5);
      if(ring<bridgeRings&&side<bridgeSides){const b=ring*(bridgeSides+1)+side;bridgeBarkIndices.push(b,b+1,b+bridgeSides+1,b+1,b+bridgeSides+2,b+bridgeSides+1);}
    }
    for(const side of [-1,1]){bridgeTopPositions.push(x,centerY+cutHeight*taper,side*topHalf*taper);bridgeTopUV.push(t*4,(side+1)*.5);}
    if(ring<bridgeRings){const b=ring*2;bridgeTopIndices.push(b,b+1,b+2,b+1,b+3,b+2);}
  }
  function bridgeSurface(positions,uv,indices,material,name){
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(indices);geometry.computeVertexNormals();
    const mesh=new THREE.Mesh(geometry,material);mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;bridge.add(mesh);return mesh;
  }
  bridgeSurface(bridgeBarkPositions,bridgeBarkUV,bridgeBarkIndices,barkMaterial,'Footbridge bark shell');
  bridgeSurface(bridgeTopPositions,bridgeTopUV,bridgeTopIndices,bankWood,'Flattened footbridge walking surface');
  for(const [end,t] of [[-1,0],[1,1]]){
    const positions=[end*bridgeHalf,bridgeCenterY(t)-.08,0],uv=[.5,.5],indices=[];
    for(let side=0;side<=bridgeSides;side++){
      const a=THREE.MathUtils.lerp(cutAngle,Math.PI*2-cutAngle,side/bridgeSides),y=Math.cos(a)*bridgeRadius*.94,z=Math.sin(a)*bridgeRadius*.94;
      positions.push(end*bridgeHalf,bridgeCenterY(t)+y,z);uv.push(.5+z/(bridgeRadius*2),.5+y/(bridgeRadius*2));
    }
    for(let i=1;i<=bridgeSides;i++)indices.push(0,i+1,i);
    indices.push(0,1,bridgeSides+1);
    // Cut ends use the same annual-ring texture as the nearby fallen trunk.
    const mesh=bridgeSurface(positions,uv,end<0?indices:indices.map((v,i,a)=>i%3===0?v:i%3===1?a[i+1]:a[i-1]),endMat,'Footbridge annual ring end');
    mesh.material=endMat;
  }
  // Narrow grain splits make the broad top read as one old log, not planks.
  const splitGeometry=new THREE.BoxGeometry(1,1,1);
  for(let i=0;i<3;i++){
    const x=-1.7+i*1.55,t=(x+bridgeHalf)/bridgeSite.length;
    const split=new THREE.Mesh(splitGeometry,branchMaterial);split.position.set(x,bridgeCenterY(t)+cutHeight+.001,(i%2?1:-1)*.16);split.scale.set(.76+i*.06,.006,.009);split.rotation.y=(i-1)*.024;bridge.add(split);
  }
  group.userData.bridgeDetails={center:[bridgeSite.x,bridgeSite.z],length:bridgeSite.length,width:topHalf*2,ends:bridgeEnds,deckEnds:bridgeDeckEnds,waterLevel:-.39};
  // A shallow folded leaf catches a little light, unlike a rectangular ground card.
  const litterGeometry=new THREE.BufferGeometry();
  litterGeometry.setAttribute('position',new THREE.Float32BufferAttribute([0,-.115,0,-.055,-.035,0,-.036,.065,0,0,.12,.014,.042,.06,0,.055,-.035,0,0,0,.018],3));
  litterGeometry.setIndex([6,0,1,6,1,2,6,2,3,6,3,4,6,4,5,6,5,0]);litterGeometry.computeVertexNormals();
  const litterMaterial=new THREE.MeshStandardMaterial({color:'#8c7349',side:THREE.DoubleSide,roughness:1});
  const litterMatrices=[],litterColors=[];
  for(let i=0;i<700;i++){
    const x=range(-20,20),z=range(-15,25);
    if(Math.abs(x)<3.6&&z>-3&&z<4.4)continue;if(Math.abs(x-brookX(z))<1.4)continue;
    scratch.position.set(x,height(x,z)+.035,z);scratch.rotation.set(-Math.PI/2,range(-.15,.15),random()*Math.PI*2);scratch.scale.set(range(.6,1.6),range(.7,1.7),1);scratch.updateMatrix();litterMatrices.push(scratch.matrix.clone());litterColors.push(new THREE.Color('#b39561').multiplyScalar(range(.55,1.1)));
  }
  instances(litterGeometry,litterMaterial,litterMatrices,litterColors);

  // A few low, quiet mushroom clusters live beside logs and shaded banks.
  const mushroomStemMatrices=[],mushroomCapMatrices=[],mushroomCapColors=[];
  const mushroomPatches=[[-5.4,6.8],[-5.6,11.8],[5.7,3.6],[7.8,12.4],[-12,4.8]];
  mushroomPatches.forEach(([cx,cz])=>{
    for(let i=0;i<4;i++){
      const x=cx+detailRange(-.3,.3),z=cz+detailRange(-.3,.3);if(!clearGround(x,z))continue;
      const h=detailRange(.10,.24),r=detailRange(.07,.14),y=height(x,z);
      scratch.position.set(x,y+h*.5,z);scratch.rotation.set(0,detailRandom()*Math.PI*2,detailRange(-.15,.15));scratch.scale.set(r*.24,h,r*.24);scratch.updateMatrix();mushroomStemMatrices.push(scratch.matrix.clone());
      scratch.position.set(x,y+h,z);scratch.rotation.set(0,detailRandom()*Math.PI*2,detailRange(-.12,.12));scratch.scale.set(r,r*.6,r);scratch.updateMatrix();mushroomCapMatrices.push(scratch.matrix.clone());
      mushroomCapColors.push(new THREE.Color(detailRandom()<.45?'#bbaa8b':'#997550').multiplyScalar(detailRange(.88,1.1)));
    }
  });
  const mushroomCapGeo=new THREE.SphereGeometry(1,8,4,0,Math.PI*2,0,Math.PI/2);
  const mushroomStemGeo=new THREE.CylinderGeometry(.75,1,1,5);
  const mushroomMat=new THREE.MeshStandardMaterial({color:'#eee1c9',roughness:1,side:THREE.DoubleSide});
  const mushrooms=instances(mushroomCapGeo,mushroomMat,mushroomCapMatrices,mushroomCapColors);
  const mushroomStems=instances(mushroomStemGeo,mushroomMat,mushroomStemMatrices);
  mushrooms.name='Small woodland mushroom caps';mushroomStems.name='Small woodland mushroom stems';
  group.userData.groundDetails={broadleafPlants:broadMatrices.length,mushrooms:mushroomCapMatrices.length,leafLitter:litterMatrices.length};
  group.userData.terrainHeight=height;
  return { group, water, waterSystem, height, brookX, leafUniforms, treeCount: treePositions.length };
}
