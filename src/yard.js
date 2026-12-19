import * as THREE from 'three';
import { FARM_LAYOUT } from './layout.js';

// Static yard architecture. Repeated parts share geometry and materials so the
// caller can merge them once, rather than draw every stone, peg and roof tile.
export function createYard(height) {
  const group=new THREE.Group();group.name='Farm courtyard, well and open dining pavilion';
  const mat=(color,options={})=>new THREE.MeshStandardMaterial({color,roughness:.91,...options});
  const wood=mat(0x8e7350),paleWood=mat(0xaa9270),darkWood=mat(0x554735);
  const roof=[mat(0x657164),mat(0x748072)];
  const stone=[mat(0x939585),mat(0xa4a28d)];
  const iron=mat(0x40473d,{metalness:.5,roughness:.62});
  const clay=mat(0xa37553),leaf=mat(0x6b8052),cream=mat(0xc9bda0);
  const water=mat(0x23332e,{roughness:.21,metalness:.28});
  const cube=new THREE.BoxGeometry(1,1,1),cylinder=new THREE.CylinderGeometry(1,1,1,10);
  const sphere=new THREE.SphereGeometry(1,7,5),up=new THREE.Vector3(0,1,0);
  function mesh(parent,geo,material,x,y,z,sx=1,sy=1,sz=1){
    const object=new THREE.Mesh(geo,material);object.position.set(x,y,z);object.scale.set(sx,sy,sz);
    object.castShadow=true;object.receiveShadow=true;parent.add(object);return object;
  }
  const box=(parent,material,x,y,z,w,h,d)=>mesh(parent,cube,material,x,y,z,w,h,d);
  function rod(parent,material,a,b,r){
    const start=new THREE.Vector3(...a),delta=new THREE.Vector3(...b).sub(start);
    const object=mesh(parent,cylinder,material,0,0,0,r,delta.length(),r);
    object.position.copy(start).addScaledVector(delta,.5);object.quaternion.setFromUnitVectors(up,delta.normalize());return object;
  }
  function assembly(name,x,z,rotation=0){
    const root=new THREE.Group();root.name=name;root.position.set(x,height(x,z),z);root.rotation.y=rotation;group.add(root);return root;
  }
  function localGround(root,x,z){
    const a=root.rotation.y,c=Math.cos(a),s=Math.sin(a);
    return height(root.position.x+c*x+s*z,root.position.z-s*x+c*z)-root.position.y;
  }
  function post(root,x,z,top,width,material=darkWood){
    const bottom=localGround(root,x,z)-.04;
    box(root,material,x,(bottom+top)*.5,z,width,top-bottom,width);
    box(root,stone[0],x,bottom+.15,z,width*1.7,.25,width*1.7);
  }
  function groundStone(root,x,z,sx,sz,turn=0){
    const object=mesh(root,cylinder,stone[(Math.round(x*3+z*7)&1)],x,localGround(root,x,z)+.025,z,sx,.06,sz);
    object.rotation.y=turn;return object;
  }

  // Open sides and a shallow roof keep the cottage facade visible from the
  // front clearing. A level paved plinth matches the dining furniture's feet.
  const p=FARM_LAYOUT.pavilion;
  const pavilion=assembly('Open cedar dining pavilion',p.x,p.z,p.rotation);
  box(pavilion,stone[0],0,-.065,0,4.48,.37,3.76);
  for(let row=0;row<6;row++)for(let col=0;col<7;col++){
    const x=-1.94+col*.645,z=-1.56+row*.625;
    box(pavilion,stone[(row+col)%2],x,.142,z,.61,.036,.59);
  }
  const eave=2.44,ridge=3.09,halfDepth=2.04,pitch=Math.atan2(ridge-eave,halfDepth),slope=Math.hypot(halfDepth,ridge-eave);
  for(const x of [-1.94,1.94])for(const z of [-1.55,1.55]){
    post(pavilion,x,z,eave,.145);
    box(pavilion,paleWood,x,2.22,z,.21,.075,.21);
    // Each knee brace points into the frame and ends under a supported beam.
    rod(pavilion,wood,[x,1.88,z],[x-Math.sign(x)*.52,eave-.04,z],.043);
    rod(pavilion,wood,[x,1.88,z],[x,eave-.04,z-Math.sign(z)*.39],.039);
  }
  for(const z of [-1.55,1.55])box(pavilion,darkWood,0,eave-.07,z,4.20,.16,.15);
  for(const x of [-1.94,1.94])box(pavilion,darkWood,x,eave-.07,0,.15,.16,3.35);
  box(pavilion,darkWood,0,ridge-.015,0,4.82,.13,.15);
  for(const x of [-2.23,0,2.23]){
    for(const side of [-1,1])rod(pavilion,paleWood,[x,eave-.04,side*2.10],[x,ridge-.03,0],.055);
    if(x!==0){
      box(pavilion,wood,x,eave+.04,0,.09,.10,3.86);
      rod(pavilion,paleWood,[x,eave+.04,-.92],[x,ridge-.06,0],.033);
      rod(pavilion,paleWood,[x,eave+.04,.92],[x,ridge-.06,0],.033);
    }
  }
  for(const side of [-1,1]){
    const base=box(pavilion,darkWood,0,(ridge+eave)*.5,side*halfDepth*.5,4.88,.075,slope);
    base.rotation.x=side*pitch;
    for(let row=0;row<7;row++)for(let col=0;col<14;col++){
      const d=.06+row*slope/7,x=-2.35+col*.36+(row%2)*.16;
      if(x>2.42)continue;
      const tile=box(pavilion,roof[(row*3+col)%2],x,ridge+.063-d*Math.sin(pitch),side*d*Math.cos(pitch),.35,.034,.41);
      tile.rotation.x=side*pitch;
    }
    box(pavilion,darkWood,0,eave-.035,side*2.04,4.93,.12,.12);
  }
  for(let i=0;i<16;i++)box(pavilion,roof[1],-2.34+i*.31,ridge+.073,0,.33,.10,.23);
  // Low rear rails and a narrow lattice, with the entire front left open.
  for(const y of [.68,1.10])box(pavilion,wood,0,y,-1.56,3.85,.065,.065);
  for(let i=0;i<12;i++)box(pavilion,darkWood,-1.78+i*.325,.89,-1.56,.035,.40,.035);
  const sideRailEnd=-.02;
  for(const x of [-1.94,1.94]){
    // The half-side railing terminates at a real newel, leaving the front open.
    box(pavilion,darkWood,x,.66,sideRailEnd,.105,1.0,.105);
    box(pavilion,paleWood,x,1.18,sideRailEnd,.135,.065,.135);
    for(const y of [.65,1.1])box(pavilion,wood,x,y,(-1.55+sideRailEnd)*.5,.06,.065,1.55+sideRailEnd);
    for(const z of [-1.20,-.81,-.42])box(pavilion,darkWood,x,.875,z,.035,.40,.035);
  }
  // Wrought hooks and discreet joinery read clearly without a new light source.
  for(const x of [-1.94,1.94])for(const z of [-1.55,1.55]){
    for(const y of [.28,2.30]){
      box(pavilion,iron,x,y,z+.079,.16,.09,.014);
      for(const dx of [-.046,.046])mesh(pavilion,sphere,iron,x+dx,y,z+.09,.011,.011,.007);
    }
  }

  // True annular masonry, with an inner wall and dark water below the rim.
  function annularBlock(inner,outer,span,h){
    const positions=[],indices=[];
    const corners=[[-span/2,inner,-h/2],[span/2,inner,-h/2],[-span/2,outer,-h/2],[span/2,outer,-h/2],[-span/2,inner,h/2],[span/2,inner,h/2],[-span/2,outer,h/2],[span/2,outer,h/2]];
    const points=corners.map(([a,r,y])=>[Math.cos(a)*r,y,Math.sin(a)*r]);
    const faces=[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]];
    for(const face of faces){const start=positions.length/3;for(const v of face)positions.push(...points[v]);indices.push(start,start+2,start+1,start,start+3,start+2);}
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setIndex(indices);geometry.computeVertexNormals();return geometry;
  }
  const w=FARM_LAYOUT.well,well=assembly('Stone well with winding spindle and rope bucket',w.x,w.z);
  const wallBlock=annularBlock(.64,.93,Math.PI*2/14-.018,.244);
  const capBlock=annularBlock(.59,1.03,Math.PI*2/14-.012,.14);
  const footingBlock=annularBlock(.64,.96,Math.PI*2/14-.008,.42);
  for(let i=0;i<14;i++){
    const block=mesh(well,footingBlock,stone[i%2],0,-.14,0);block.rotation.y=i*Math.PI*2/14;
  }
  for(let i=0;i<18;i++){
    const a=i*Math.PI*2/18,r=1.28;
    groundStone(well,Math.cos(a)*r,Math.sin(a)*r,.25,.18,a);
  }
  for(let row=0;row<4;row++)for(let i=0;i<14;i++){
    const block=mesh(well,wallBlock,stone[(i+row)%2],0,.136+row*.251,0);
    block.rotation.y=i*Math.PI*2/14+(row%2)*Math.PI/14;
  }
  for(let i=0;i<14;i++){
    const block=mesh(well,capBlock,stone[i%2],0,1.075,0);block.rotation.y=i*Math.PI*2/14;
  }
  const waterSurface=mesh(well,new THREE.CircleGeometry(.625,32),water,0,.16,0);waterSurface.rotation.x=-Math.PI/2;waterSurface.castShadow=false;
  // A small open canopy shelters the well rather than hiding its hollow center.
  for(const x of [-1.16,1.16])post(well,x,0,2.23,.13);
  box(well,darkWood,0,2.28,0,2.60,.16,.16);
  const spindle=mesh(well,cylinder,wood,0,1.92,0,.075,2.66,.075);spindle.rotation.z=Math.PI/2;
  for(const x of [-1.16,1.16]){
    const pin=mesh(well,cylinder,iron,x,1.92,0,.12,.045,.12);pin.rotation.z=Math.PI/2;
  }
  rod(well,iron,[1.39,1.92,0],[1.39,1.64,0],.025);
  rod(well,wood,[1.39,1.64,0],[1.66,1.64,0],.039);
  // Coiled hemp and the falling rope remain slender enough to see the water.
  for(let i=0;i<13;i++){
    const loop=mesh(well,new THREE.TorusGeometry(.082,.011,5,14),cream,-.21+i*.028,1.92,0);loop.rotation.y=Math.PI/2;
  }
  rod(well,cream,[-.20,.42,.078],[-.20,1.92,.078],.012);
  for(const side of [-1,1]){
    const panel=box(well,roof[side===-1?0:1],0,2.55,side*.40,2.92,.06,.98);
    panel.rotation.x=side*.34;
    rod(well,paleWood,[-1.46,2.38,side*.87],[-1.46,2.70,0],.035);
    rod(well,paleWood,[1.46,2.38,side*.87],[1.46,2.70,0],.035);
    for(let col=0;col<12;col++){
      const plank=box(well,roof[col%2],-1.38+col*.25,2.587,side*.40,.24,.028,.99);plank.rotation.x=side*.34;
    }
  }
  box(well,darkWood,0,2.72,0,3.02,.075,.11);
  function bucket(root,x,y,z,r=.20){
    const bucketRoot=new THREE.Group();bucketRoot.position.set(x,y,z);root.add(bucketRoot);
    mesh(bucketRoot,new THREE.CylinderGeometry(r,r*.80,.30,12,1,true),wood,0,.15,0);
    mesh(bucketRoot,new THREE.CircleGeometry(r*.79,12),darkWood,0,.018,0).rotation.x=-Math.PI/2;
    for(const yy of [.05,.23]){
      const hoop=mesh(bucketRoot,new THREE.TorusGeometry(r*(.83+yy*.65),.014,5,16),iron,0,yy,0);hoop.rotation.x=Math.PI/2;
    }
    for(let i=0;i<12;i++){
      const a=i*Math.PI*2/12;rod(bucketRoot,darkWood,[Math.cos(a)*r*.81,.02,Math.sin(a)*r*.81],[Math.cos(a)*r,.29,Math.sin(a)*r],.006);
    }
    const handle=mesh(bucketRoot,new THREE.TorusGeometry(r,.012,5,16,Math.PI),iron,0,.29,0);
    handle.rotation.y=Math.PI/2;return bucketRoot;
  }
  bucket(well,-.20,.31,.078,.16);
  bucket(well,.49,1.15,.54,.20).rotation.y=.42;

  // A potting corner, flower box, harvest crate and tools make the structures
  // feel used; all are placed beside, rather than across, the connecting paths.
  function planter(x,z,width=.98,rotation=0){
    const root=assembly('Grounded cedar flower box',x,z,rotation);
    const feet=[-1,1].flatMap(side=>[-1,1].map(edge=>[side*width*.36,edge*.14]));
    const y=Math.max(...feet.map(([dx,dz])=>localGround(root,dx,dz)))+.04;
    for(const [dx,dz] of feet){
      const bottom=localGround(root,dx,dz)-.025,top=y+.025;
      box(root,darkWood,dx,(bottom+top)*.5,dz,.07,top-bottom,.07);
    }
    box(root,darkWood,0,y+.15,0,width,.29,.43);
    box(root,wood,0,y+.16,.225,width+.05,.23,.045);
    box(root,wood,0,y+.16,-.225,width+.05,.23,.045);
    for(const side of [-1,1])box(root,paleWood,side*width*.46,y+.16,0,.045,.33,.48);
    for(let i=0;i<8;i++){
      const dx=(i-3.5)*width/9,h=.20+(i%3)*.065;
      rod(root,leaf,[dx,y+.25,0],[dx+.035,y+.25+h,.03],.007);
      const l=mesh(root,sphere,leaf,dx-.025,y+.30+h*.35,0,.075,.026,.043);l.rotation.z=-.4;
      const flower=mesh(root,sphere,i%3===0?clay:cream,dx+.035,y+.25+h,.03,.065,.027,.064);flower.castShadow=false;
    }
  }
  // Long edges follow the terrace rather than crossing its paving and columns.
  planter(p.x+2.54,p.z+.92,1.10,Math.PI/2);
  planter(p.x+2.54,p.z-1.04,.96,Math.PI/2);
  const tools=assembly('Potting tools and seed supplies',p.x+3.15,p.z-2.90);
  for(const x of [-.32,.32])for(const z of [-.17,.17]){
    const bottom=localGround(tools,x,z)-.02,top=.68;
    box(tools,wood,x,(bottom+top)*.5,z,.055,top-bottom,.055);
  }
  box(tools,paleWood,0,.72,0,.91,.10,.48);
  for(let i=0;i<3;i++){
    mesh(tools,new THREE.CylinderGeometry(.10,.074,.13,9),clay,-.27+i*.25,.835,0);
    mesh(tools,new THREE.CircleGeometry(.084,9),darkWood,-.27+i*.25,.906,0).rotation.x=-Math.PI/2;
  }
  box(tools,wood,0,.20,0,.78,.055,.37);
  for(let i=0;i<3;i++)mesh(tools,sphere,cream,-.22+i*.22,.35,0,.10,.13,.14);
  // Rake and spade lean lightly into a little rack, with grounded metal heads.
  for(const [x,angle] of [[.72,-.12],[1.04,.12]]){
    const base=localGround(tools,x,0);
    rod(tools,paleWood,[x,base+.10,0],[x+angle,base+1.33,-.12],.024);
    if(x<1){
      box(tools,iron,x,base+.10,.015,.30,.085,.06);
      for(let i=0;i<6;i++)box(tools,iron,x-.125+i*.05,base+.06,.055,.012,.08,.085);
    }else{
      const blade=mesh(tools,sphere,iron,x,base+.14,.015,.115,.17,.024);blade.rotation.z=.13;
      const grip=mesh(tools,new THREE.TorusGeometry(.075,.017,5,12),darkWood,x+angle,base+1.36,-.12);grip.scale.y=.70;
    }
  }
  const crate=assembly('Slatted harvest crate',4.55,6.0,.12);
  box(crate,darkWood,0,.055,0,.74,.06,.48);
  for(let row=0;row<3;row++){
    for(const z of [-.255,.255])box(crate,wood,0,.12+row*.10,z,.78,.075,.035);
    for(const x of [-.385,.385])box(crate,paleWood,x,.12+row*.10,0,.035,.075,.51);
  }
  for(const x of [-.35,.35])for(const z of [-.22,.22])box(crate,darkWood,x,.20,z,.045,.40,.045);
  for(let i=0;i<7;i++){
    const x=-.24+(i%3)*.22,z=-.12+Math.floor(i/3)*.12;
    mesh(crate,sphere,i%3?leaf:clay,x,.21+(i%2)*.06,z,.10,.08,.09);
  }
  // The potting fence sits behind the shelf, clear of its pots and tool handles.
  for(let i=0;i<4;i++){
    const x=p.x+2.25+i*.75,z=p.z-3.55,y=height(x,z);
    box(group,darkWood,x,y+.47,z,.095,.93,.095);
    mesh(group,sphere,paleWood,x,y+.96,z,.065,.04,.065);
    if(i<3)for(const level of [.35,.70])rod(group,wood,[x,y+level,z],[x+.75,height(x+.75,z)+level,z],.033);
  }

  const details={pavilion:{center:[p.x,height(p.x,p.z),p.z],footprint:[p.width,p.depth],eaveHeight:eave,ridgeHeight:ridge,sideRailsHaveEndPosts:true,bracesPointInward:true},well:{center:[w.x,height(w.x,w.z),w.z],outerRadius:1.03,innerRadius:.59,rimHeight:1.145,hasWater:true},props:['stone paving','flower boxes','potting bench','rake','spade','seed sacks','slatted harvest crate','rope spindle','two buckets'],planters:{orientation:'parallel to terrace side',terraceGap:.06},pottingCorner:{center:[tools.position.x,tools.position.z],rearFenceGap:.36},materials:12,lights:0,animatedObjects:0};
  group.userData.yardDetails=details;
  const colliders=[{type:'circle',x:w.x,z:w.z,radius:1.2,height:2.75},...[-1.94,1.94].flatMap(x=>[-1.55,1.55].map(z=>({type:'circle',x:p.x+x,z:p.z+z,radius:.20,height:2.5}))),...[-1.94,1.94].map(x=>({type:'circle',x:p.x+x,z:p.z+sideRailEnd,radius:.15,height:1.25}))];
  return {group,details,colliders};
}
