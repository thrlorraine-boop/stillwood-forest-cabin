import * as THREE from 'three';

// A timber and stone cottage with deep windows and individually layered shingles.
// The returned group is static so the viewer can batch it by material.
export function createCabin() {
  const group = new THREE.Group();
  group.name = 'Timber and stone forest cottage';
  const windowMaterials = [];
  const lights = [];
  let seed = 407;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const mat = (color, options = {}) => new THREE.MeshStandardMaterial({ color, roughness: .91, ...options });

  function woodTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 128;
    const c = canvas.getContext('2d');
    c.fillStyle = '#a69b82'; c.fillRect(0, 0, 512, 128);
    for (let i = 0; i < 430; i++) {
      const y = random() * 128;
      c.strokeStyle = `rgba(${random() > .6 ? '224,209,172' : '54,43,26'},${.03 + random() * .15})`;
      c.lineWidth = random() * 1.1 + .15;
      c.beginPath(); c.moveTo(0, y);
      for (let x = 0; x < 520; x += 16) c.lineTo(x, y + Math.sin(x * .018 + y) * (random() * 1.6));
      c.stroke();
    }
    for (let i = 0; i < 8; i++) {
      const x = random() * 512, y = random() * 128;
      for (let r = 2; r < 11; r += 2) {
        c.strokeStyle = 'rgba(48,38,23,.15)'; c.lineWidth = .6;
        c.beginPath(); c.ellipse(x, y, r * 2.8, r * .3, 0, 0, Math.PI * 2); c.stroke();
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    return texture;
  }
  const woodMap = woodTexture();
  const cedar = [0x79583a, 0x8b6540, 0x82603f, 0x936f48, 0x9a7450].map(color => mat(color, { map: woodMap }));
  const beamMat = mat(0x69503a, { map: woodMap });
  const paleWood = mat(0xc0aa7f, { map: woodMap });
  const darkWood = mat(0x3d3223, { map: woodMap });
  const shingles = [0x656c61, 0x75776a, 0x5a655d, 0x7c7c6a, 0x616c66].map(color => mat(color, { map: woodMap, roughness:.86 }));
  const stone = [0x767366, 0x626256, 0x86816e, 0x605f53, 0x9a907a].map(color => mat(color));
  const mortar = mat(0x3d3d33);
  const metal = mat(0x262b27, { metalness: .65, roughness: .53 });
  const black = mat(0x161c17);
  const soil = mat(0x383328);
  const terracotta = mat(0x876249);
  const leaf = mat(0x455b36);
  const sage = mat(0x71825a);
  const flower = mat(0xc6b18e);
  const moss = mat(0x566139);
  const textile = mat(0xb2a18a);
  const doorPaint=mat(0x52685b,{map:woodMap,roughness:.88});
  const basketMat = mat(0x947347, { map: woodMap });
  const curtain = mat(0xb0a079, { emissive: 0x7a5225, emissiveIntensity: .25 });
  const glass = mat(0xf2c276, { emissive: 0xffad45, emissiveIntensity: .75, roughness: .38 });
  const roomWall = mat(0xa88655, { emissive:0xf1a75c, emissiveIntensity:.2 });
  const lanternGlow = mat(0xf7bd63, { emissive: 0xffae43, emissiveIntensity: 1.5, roughness: .35 });
  windowMaterials.push(glass, lanternGlow);
  // Include every luminous surface so extinguishing the cabin leaves no glow.
  const lightMaterials = [
    { material: glass, darkColor: new THREE.Color(0x28332e), emissiveScale: 1 },
    { material: lanternGlow, darkColor: new THREE.Color(0x494b36), emissiveScale: 1 },
    { material: curtain, darkColor: curtain.color.clone(), emissiveScale: .13 },
    { material: roomWall, darkColor: new THREE.Color(0x3a3c30), emissiveScale:.16 },
  ];
  const plasterCanvas=document.createElement('canvas');plasterCanvas.width=256;plasterCanvas.height=256;
  const plasterContext=plasterCanvas.getContext('2d');plasterContext.fillStyle='#d1c6ae';plasterContext.fillRect(0,0,256,256);
  for(let i=0;i<18000;i++){const value=135+Math.floor(random()*90);plasterContext.fillStyle=`rgba(${value},${value-5},${value-15},.13)`;plasterContext.fillRect(random()*256,random()*256,1+random(),1+random());}
  const plasterMap=new THREE.CanvasTexture(plasterCanvas);plasterMap.colorSpace=THREE.SRGBColorSpace;plasterMap.wrapS=plasterMap.wrapT=THREE.RepeatWrapping;plasterMap.anisotropy=4;
  const plaster=mat(0xc8baa0,{map:plasterMap,bumpMap:plasterMap,bumpScale:.012,roughness:1});
  const roomCanvas=document.createElement('canvas');roomCanvas.width=128;roomCanvas.height=128;
  const roomContext=roomCanvas.getContext('2d'),roomGradient=roomContext.createRadialGradient(69,57,3,64,64,84);
  roomGradient.addColorStop(0,'#fff7cc');roomGradient.addColorStop(.55,'#dbc28b');roomGradient.addColorStop(1,'#7a6345');roomContext.fillStyle=roomGradient;roomContext.fillRect(0,0,128,128);
  for(let i=0;i<18;i++){roomContext.fillStyle=`rgba(60,43,24,${.015+random()*.035})`;roomContext.fillRect(random()*128,0,1,128);}
  const roomMap=new THREE.CanvasTexture(roomCanvas);roomMap.colorSpace=THREE.SRGBColorSpace;glass.map=roomMap;glass.emissiveMap=roomMap;
  const pick = array => array[Math.floor(random() * array.length)];
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const cylinderGeo = new THREE.CylinderGeometry(1, 1, 1, 10);

  function mesh(geometry, material, x, y, z, sx = 1, sy = 1, sz = 1, parent = group) {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z); m.scale.set(sx, sy, sz);
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  const box = (material, x, y, z, w, h, d, parent = group) => mesh(boxGeo, material, x, y, z, w, h, d, parent);
  // Keep an assembled prop together when seating it on the porch or soil.
  const lowerAssembly = (start, amount) => {
    for (let i = start; i < group.children.length; i++) group.children[i].position.y -= amount;
  };
  function rod(material, start, end, radius, parent = group) {
    const a = new THREE.Vector3(...start), b = new THREE.Vector3(...end);
    const m = mesh(cylinderGeo, material, 0, 0, 0, radius, a.distanceTo(b), radius, parent);
    m.position.copy(a).add(b).multiplyScalar(.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
    return m;
  }
  function gable(z, material) {
    const s = new THREE.Shape(); s.moveTo(-3, 3.2); s.lineTo(3, 3.2); s.lineTo(0, 5.5); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: .13, bevelEnabled: false });
    return mesh(g, material, 0, 0, z);
  }

  // Deep masonry base with irregular joints and slightly uneven faces.
  box(mortar, 0, .23, 0, 6.02, .48, 4.82);
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 12; i++) {
      const x = -2.79 + i * .5;
      box(pick(stone), x, .08 + row * .24, 2.43, .46 + random() * .035, .205, .17 + random() * .08);
      box(pick(stone), x, .08 + row * .24, -2.43, .46, .205, .19);
    }
    for (const side of [-1, 1]) for (let i = 0; i < 10; i++) {
      box(pick(stone), side * 3.02, .08 + row * .24, -2.2 + i * .48, .2, .205, .44);
    }
  }
  box(darkWood, 0, .46, 0, 6.1, .17, 4.94);
  box(black, 0, 1.9, 0, 5.85, 2.8, 4.72);

  const frontOpenings = [
    { x: -.95, y: 1.62, w: 1.12, h: 2.28 },
    { x: 1.45, y: 2.05, w: 1.42, h: 1.38 },
  ];
  function boardSegments(start, end, y, openings) {
    let ranges = [[start, end]];
    for (const o of openings) if (Math.abs(y - o.y) < o.h / 2 + .085) {
      const a = o.x - o.w / 2, b = o.x + o.w / 2;
      ranges = ranges.flatMap(([l, r]) => b <= l || a >= r ? [[l, r]] : [[l, Math.max(l, a)], [Math.min(r, b), r]].filter(([p, q]) => q - p > .015));
    }
    return ranges;
  }
  for (let row = 0; row < 19; row++) {
    const y = .57 + row * .143;
    for (const [left, right] of boardSegments(-3, 3, y, frontOpenings)) {
      box(y<1.03?pick(stone):plaster, (left + right) / 2, y, 2.43, right - left, y<1.03?.135:.146, .12);
    }
    box(y<1.03?pick(stone):plaster, 0, y, -2.43, 6, y<1.03?.135:.146, .12);
    for (const side of [-1, 1]) {
      const openings = [{ x: .35, y: 2.01, w: 1.62, h: 1.4 }];
      for (const [a, b] of boardSegments(-2.4, 2.4, y, openings)) {
        const m = box(y<1.03?pick(stone):plaster, side * 3.025, y, (a + b) / 2, b - a, y<1.03?.135:.146, .12);
        m.rotation.y = Math.PI / 2;
      }
    }
  }
  // The stone plinth and timber grid give the house a readable structure.
  for(const z of [-2.52,2.52])for(const y of [1.04,3.18])box(beamMat,0,y,z,6.2,.14,.17);
  for(const x of [-2.94,2.94])for(const z of [-2.44,2.44])for(let row=0;row<4;row++){
    box(stone[(row+(x>0?1:0))%stone.length],x,.56+row*.14,z,.31,.13,.30);
  }
  for(const side of [-1,1]){
    for(const y of [1.04,3.18])box(beamMat,side*3.10,y,0,.17,.14,5.06);
    for(const z of [-2.31,-1.12,1.76,2.31])box(beamMat,side*3.11,2.08,z,.17,2.10,.12);
    rod(beamMat,[side*3.125,1.10,-2.22],[side*3.125,2.30,-1.13],.052);
  }
  for(const x of [-2.86,-1.73,-.18,2.88])box(beamMat,x,2.08,2.53,.12,2.10,.18);
  for(let i=0;i<10;i++){
    const x=-2.70+i*.59;
    if(x>-.30&&x<2.43)continue;
    rod(beamMat,[x,.52,2.54],[x,.96,2.54],.017);
  }
  gable(2.43, plaster); gable(-2.56, plaster);
  for (const x of [-2.98, 2.98]) for (const z of [-2.46, 2.46]) box(beamMat, x, 1.9, z, .22, 2.9, .24);
  for (const z of [2.57, -2.65]) {
    box(beamMat, 0, 3.24, z, 6.25, .19, .15);
    rod(beamMat, [-3, 3.24, z], [0, 5.56, z], .1);
    rod(beamMat, [3, 3.24, z], [0, 5.56, z], .1);
    box(beamMat, 0, 4.23, z, .17, 2.02, .18);
    rod(beamMat, [-2.0, 3.3, z], [-.08, 4.88, z], .073);
    rod(beamMat, [2.0, 3.3, z], [.08, 4.88, z], .073);
    for(const side of [-1,1])rod(paleWood,[side*.77,3.29,z+.012],[side*.77,4.74,z+.012],.025);
  }

  function windowAt(x, y, z, w, h, rotate = 0, shutters = true) {
    const windowGroup = new THREE.Group();
    windowGroup.position.set(x, y, z); windowGroup.rotation.y = rotate; group.add(windowGroup);
    box(darkWood, 0, 0, .025, w + .34, h + .34, .14, windowGroup);
    box(roomWall,0,0,.099,w-.06,h-.04,.014,windowGroup);
    box(glass, 0, 0, .112, w-.05, h-.05, .025, windowGroup);
    // A dim room silhouette and curtains read through the warm glass.
    for (const side of [-1, 1]) {
      box(curtain, side * (w / 2 - .12), .015, .134, .22, h - .02, .016, windowGroup);
      for (let i = 0; i < 3; i++) box(paleWood, side * (w / 2 - .05 - i * .065), .04, .145, .016, h - .1, .014, windowGroup);
    }
    box(beamMat, 0, -.19, .153, w * .83, .035, .022, windowGroup);
    box(darkWood, 0, -.34, .157, w * .34, .22, .02, windowGroup);
    for (const a of [-1, 1]) {
      box(paleWood, a * (w / 2 + .045), 0, .16, .09, h + .2, .105, windowGroup);
      box(paleWood, 0, a * (h / 2 + .045), .16, w + .18, .09, .105, windowGroup);
    }
    box(paleWood, 0, 0, .175, .065, h, .085, windowGroup);
    box(paleWood, 0, 0, .175, w, .065, .085, windowGroup);
    box(paleWood, 0, -h / 2 - .12, .23, w + .4, .1, .36, windowGroup);
    box(beamMat,0,h/2+.16,.16,w+.46,.14,.24,windowGroup);
    box(stone[2],0,-h/2-.18,.15,w+.45,.08,.40,windowGroup);
    // Offset lower furniture silhouettes create a room behind the mullions.
    box(darkWood,w*.15,-h*.30,.157,w*.32,.20,.018,windowGroup);
    box(textile,w*.15,-h*.25,.168,w*.33,.027,.018,windowGroup);
    if (shutters) for (const side of [-1, 1]) {
      const sx = side * (w / 2 + .38);
      box(beamMat, sx, 0, .07, .42, h + .13, .08, windowGroup);
      for (let row = 0; row < 9; row++) box(pick(cedar), sx, -h / 2 + .04 + row * h / 9, .13, .37, .083, .07, windowGroup);
      for (const sy of [-1, 1]) box(metal, sx, sy * h * .3, .177, .3, .04, .015, windowGroup);
    }
    return windowGroup;
  }
  windowAt(1.45, 2.05, 2.5, 1.42, 1.38);
  windowAt(3.1, 2.01, .35, 1.62, 1.4, Math.PI / 2);
  windowAt(-3.1, 2.01, .35, 1.62, 1.4, -Math.PI / 2);

  // Small attic light beneath the visible timber truss.
  const attic = new THREE.Group(); attic.position.set(0, 4.26, 2.64); group.add(attic);
  mesh(new THREE.CylinderGeometry(.32, .32, .08, 24), darkWood, 0, 0, 0, 1, 1, 1, attic).rotation.x = Math.PI / 2;
  const atticDisc = mesh(new THREE.CircleGeometry(.25, 24), glass, 0, 0, .049, 1, 1, 1, attic);
  atticDisc.castShadow = false;
  box(paleWood, 0, 0, .075, .035, .5, .025, attic);
  box(paleWood, 0, 0, .075, .5, .035, .025, attic);

  // Door has separate vertical boards, forged hinges, latch and glazed upper panel.
  box(beamMat, -.95, 1.63, 2.51, 1.33, 2.4, .15);
  for (let i = 0; i < 6; i++) {
    const plank = box(pick(cedar), -1.405 + i * .18, 1.62, 2.61, .172, 2.23, .09);
    plank.material = doorPaint;
  }
  for(const y of [.72,1.18]){
    box(beamMat,-.95,y,2.68,.94,.06,.07);
    for(const x of [-1.38,-.52])box(beamMat,x,y+.18,2.68,.055,.36,.07);
    box(doorPaint,-.95,y+.18,2.66,.78,.28,.05);
  }
  for (const x of [-1.58, -.32]) box(paleWood, x, 1.67, 2.65, .1, 2.49, .18);
  box(paleWood, -.95, 2.88, 2.65, 1.36, .12, .18);
  windowAt(-.95, 2.15, 2.7, .6, .6, 0, false);
  for (const y of [.93, 1.7]) {
    box(metal, -1.31, y, 2.73, .31, .065, .026);
    mesh(new THREE.SphereGeometry(.035, 8, 6), metal, -1.46, y, 2.759);
  }
  box(metal, -.55, 1.53, 2.75, .07, .19, .035);
  rod(metal, [-.55, 1.54, 2.77], [-.55, 1.54, 2.86], .032);
  box(paleWood, -.95, .48, 2.76, 1.38, .1, .4);

  // Shingles overlap in staggered courses down both roof pitches.
  const theta = Math.atan2(2.45, 3.43), slope = Math.hypot(3.43, 2.45);
  for (const side of [-1, 1]) {
    const slab = box(darkWood, side * 1.71, 4.365, -.03, slope, .16, 5.84);
    slab.rotation.z = -side * theta;
    for (let row = 0; row < 18; row++) {
      const d = .08 + row * (slope - .08) / 18;
      for (let col = 0; col < 17; col++) {
        let z = -2.94 + col * .37 + (row % 2) * .18;
        if (z > 2.93) continue;
        const tile = box(pick(shingles), side * d * Math.cos(theta), 5.70 - d * Math.sin(theta) + row * .0012, z, .33, .045, .352);
        tile.rotation.z = -side * theta;
      }
    }
    for (const z of [-2.97, 2.98]) rod(beamMat, [0, 5.66, z], [side * 3.54, 3.12, z], .075);
    box(beamMat, side * 3.46, 3.18, 0, .12, .18, 6.08);
    // Irregular small moss islands sit just above the shingles, rather than blocks.
    for (let i = 0; i < 34; i++) {
      const d = .4 + random() * 3.4, z = -2.7 + random() * 5.4;
      const m = mesh(new THREE.SphereGeometry(1,7,3),moss,side*d*Math.cos(theta),5.745-d*Math.sin(theta),z,.075+random()*.09,.012,.06+random()*.14);
      m.rotation.z = -side * theta;m.castShadow=false;
    }
    // Projecting rafter ends and a continuous gutter reveal the roof thickness.
    for(let i=0;i<10;i++){
      const z=-2.72+i*.61;
      rod(beamMat,[side*2.98,3.26,z],[side*3.48,3.03,z],.045);
    }
    rod(metal,[side*3.53,3.12,-2.98],[side*3.53,3.12,2.98],.045);
  }
  for (let i = 0; i < 16; i++) box(pick(shingles), 0, 5.71, -2.9 + i * .39, .32, .13, .43);

  // A small side dormer breaks the broad roof silhouette and shares the house lamp.
  const dormer = new THREE.Group();dormer.name='Framed roof dormer';dormer.position.set(2.70,3.96,-.22);dormer.rotation.y=Math.PI/2;group.add(dormer);
  box(plaster,0,.54,-.035,1.47,1.08,.10,dormer);
  for(const sx of [-.73,.73]){
    box(beamMat,sx,.55,.045,.10,1.15,.14,dormer);
    box(plaster,sx,.56,-.65,.08,1.10,1.22,dormer);
  }
  const dormerShape=new THREE.Shape();dormerShape.moveTo(-.75,1.06);dormerShape.lineTo(.75,1.06);dormerShape.lineTo(0,1.73);dormerShape.closePath();
  const dormerGable=new THREE.ExtrudeGeometry(dormerShape,{depth:.10,bevelEnabled:false});mesh(dormerGable,plaster,0,0,.005,1,1,1,dormer);
  box(beamMat,0,1.08,.09,1.64,.12,.18,dormer);box(beamMat,0,.04,.09,1.62,.13,.19,dormer);
  rod(beamMat,[-.83,1.05,.11],[0,1.79,.11],.057,dormer);rod(beamMat,[.83,1.05,.11],[0,1.79,.11],.057,dormer);
  const dormerPitch=Math.atan2(.74,.85),dormerSlope=Math.hypot(.74,.85);
  for(const side of [-1,1]){
    const dormerRoof=box(darkWood,side*.425,1.42,-.55,dormerSlope,.10,1.63,dormer);dormerRoof.rotation.z=-side*dormerPitch;
    for(let row=0;row<5;row++)for(let col=0;col<5;col++){
      const d=.06+row*.22,z=-1.28+col*.35;
      const tile=box(pick(shingles),side*d*Math.cos(dormerPitch),1.88-d*Math.sin(dormerPitch),z,.30,.04,.34,dormer);tile.rotation.z=-side*dormerPitch;
    }
    rod(paleWood,[0,1.83,.28],[side*.92,1.04,.28],.035,dormer);
  }
  for(let i=0;i<5;i++)box(shingles[2],0,1.85,-1.30+i*.35,.22,.09,.37,dormer);
  windowAt(2.74,4.54,-.22,.94,.86,Math.PI/2,false);

  // Stone chimney. Masonry begins below the roof so it remains coherent in orbit.
  const chimneyX = -1.68, chimneyZ = -1.33;
  box(mortar, chimneyX, 4.7, chimneyZ, .79, 2.8, .8);
  for (let row = 0; row < 12; row++) {
    const y = 3.43 + row * .23;
    for (const side of [-1, 1]) {
      for (let col = 0; col < 2; col++) {
        box(pick(stone), chimneyX - .2 + col * .4, y, chimneyZ + side * .425, .37, .208, .13);
        box(pick(stone), chimneyX + side * .425, y, chimneyZ - .2 + col * .4, .13, .208, .37);
      }
    }
  }
  box(stone[1], chimneyX, 6.19, chimneyZ, 1.02, .17, 1.04);
  box(black, chimneyX, 6.284, chimneyZ, .59, .02, .6);
  for (const side of [-1, 1]) {
    box(stone[0], chimneyX + side * .37, 6.32, chimneyZ, .15, .17, .87);
    box(stone[0], chimneyX, 6.32, chimneyZ + side * .37, .87, .17, .15);
  }

  // Broad front porch with hand-built railing, and a lean-to over the doorway.
  for (let i = 0; i < 30; i++) box(pick(cedar), -3.08 + i * .212, .39, 3.36, .203, .14, 1.85);
  box(beamMat, 0, .26, 4.26, 6.4, .22, .16);
  box(beamMat, 3.15, .26, 3.35, .16, .22, 1.92);
  box(beamMat, -3.15, .26, 3.35, .16, .22, 1.92);
  for (const x of [-2.78, .63]) {
    box(beamMat, x, 1.64, 4.02, .21, 2.48, .21);
    box(stone[1], x, .54, 4.02, .31, .26, .31);
    box(paleWood,x,2.75,4.02,.29,.10,.29);
    rod(beamMat, [x, 2.20, 4.02], [x + (x < 0 ? .64 : -.64), 2.85, 4.02], .074);
    rod(beamMat,[x,2.31,3.99],[x,2.94,3.35],.065);
  }
  box(beamMat, -1.08, 2.91, 4.02, 3.77, .17, .2);
  const porchAngle = Math.atan2(.49, 1.84);
  const porchRoof = box(darkWood, -1.08, 3.15, 3.25, 4.05, .12, 2.14);
  porchRoof.rotation.x = porchAngle;
  for (let row = 0; row < 6; row++) for (let col = 0; col < 9; col++) {
    const z = 2.28 + row * .35;
    const tile = box(pick(shingles), -2.89 + col * .45, 3.49 - (z - 2.28) * .266, z, .43, .055, .43);
    tile.rotation.x = porchAngle;
  }
  for (const x of [-2.99, .84]) rod(beamMat, [x, 3.48, 2.22], [x, 2.94, 4.27], .06);
  box(paleWood,-1.08,2.91,4.13,3.77,.09,.12);
  for(let i=0;i<12;i++)box(beamMat,-2.82+i*.316,2.78,4.11,.085,.18,.075);
  for (const x of [-2.8, .64]) box(beamMat, x, 3.0, 3.25, .095, .12, 1.9).rotation.x = porchAngle;
  // Open entry and low railing on the right keep the facade legible.
  for (const x of [1.13, 3.07]) box(beamMat, x, .99, 4.09, .11, 1.12, .11);
  for (const y of [.64, 1.48]) box(beamMat, 2.1, y, 4.09, 2.09, .075, .09);
  for (let i = 0; i < 10; i++) box(paleWood, 1.22 + i * .192, 1.04, 4.09, .04, .8, .04);
  for (const y of [.64, 1.48]) box(beamMat, 3.07, y, 3.35, .09, .075, 1.57);
  for (let i = 0; i < 7; i++) box(paleWood, 3.07, 1.04, 2.65 + i * .2, .04, .8, .04);
  box(stone[2], -.95, .14, 4.56, 1.76, .26, .58);
  box(stone[0], -.95, .29, 4.25, 1.5, .22, .48);
  box(textile, -.95, .48, 3.25, 1.05, .025, .52);

  function lantern(x, y, z, parent = group, light = false) {
    box(metal, x, y, z, .23, .035, .23, parent);
    box(metal, x, y + .36, z, .29, .045, .29, parent);
    box(lanternGlow, x, y + .17, z, .16, .29, .16, parent);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(metal, x + sx * .095, y + .17, z + sz * .095, .018, .32, .018, parent);
    const hood = mesh(new THREE.ConeGeometry(.22, .14, 4), metal, x, y + .46, z, 1, 1, 1, parent); hood.rotation.y = Math.PI / 4;
    rod(metal, [x, y + .51, z], [x, y + .63, z], .015, parent);
    if (light) {
      const point = new THREE.PointLight(0xffb35c, 2.3, 4.5, 2); point.position.set(x, y + .22, z + .2); point.userData.cabinLightScale=.8; parent.add(point); lights.push(point);
    }
  }
  rod(metal, [-2, 2.58, 2.55], [-2, 2.58, 2.93], .025);
  lantern(-2, 1.92, 2.93, group, true);
  lantern(.25, .4775, 3.64);
  // Window spill is placed at the exterior reveal, beyond the opaque room backing.
  const windowSpill=new THREE.PointLight(0xffc484,1.8,5,2);windowSpill.position.set(3.34,2.0,.35);windowSpill.userData.cabinLightScale=.32;group.add(windowSpill);lights.push(windowSpill);

  // Split log stack, with end grain rings, sheltered against the right wall.
  const logEnd = mat(0xb59967, { map: woodMap });
  const bark = mat(0x4e4430, { map: woodMap });
  const logFaceGeometry = new THREE.CircleGeometry(1, 12);
  const logAssemblyStart = group.children.length;
  for (let row = 0; row < 4; row++) for (let col = 0; col < 5 - Math.floor(row / 2); col++) {
    const radius = .105 + random() * .025;
    const x = 3.35 + row % 2 * .07 + col * .215;
    const y = .21 + row * .207;
    const z = -1.38;
    const log = mesh(new THREE.CylinderGeometry(radius, radius * 1.04, 1.05, 12), bark, x, y, z);
    log.rotation.x = Math.PI / 2;
    const end = mesh(logFaceGeometry, logEnd, x, y, z + .53, radius * .95, radius * .95, 1);
    end.rotation.z = random() * 3;
    const knot = mesh(new THREE.RingGeometry(radius * .32, radius * .36, 12), beamMat, x, y, z + .532);
    knot.castShadow = false;
  }
  box(beamMat, 3.83, .065, -1.38, 1.3, .1, 1.15);
  lowerAssembly(logAssemblyStart, .035);

  function pot(x, y, z, size = 1, flowers = false) {
    const potGroup = new THREE.Group(); potGroup.position.set(x, y, z); potGroup.scale.setScalar(size); group.add(potGroup);
    mesh(new THREE.CylinderGeometry(.19, .125, .31, 12), terracotta, 0, .155, 0, 1, 1, 1, potGroup);
    mesh(new THREE.CylinderGeometry(.21, .21, .06, 12), terracotta, 0, .3, 0, 1, 1, 1, potGroup);
    mesh(new THREE.CircleGeometry(.177, 12), soil, 0, .334, 0, 1, 1, 1, potGroup).rotation.x = -Math.PI / 2;
    for (let i = 0; i < 14; i++) {
      const angle = random() * Math.PI * 2, h = .43 + random() * .38, r = random() * .22;
      const px = Math.cos(angle) * r, pz = Math.sin(angle) * r;
      rod(leaf, [0, .31, 0], [px, h, pz], .009, potGroup);
      const l = mesh(new THREE.SphereGeometry(1, 6, 4), i % 3 ? leaf : sage, px, h - .055, pz, .035, .11, .06, potGroup);
      l.rotation.z = angle;
      if (flowers && i % 3 === 0) {
        for (let petal = 0; petal < 5; petal++) {
          const a = petal / 5 * Math.PI * 2;
          mesh(new THREE.SphereGeometry(1, 6, 4), flower, px + Math.cos(a) * .04, h + Math.sin(a) * .04, pz, .035, .035, .017, potGroup);
        }
      }
    }
  }
  pot(-2.65, .46, 3.58, 1.35, true);
  pot(.7, .46, 3.2, .9, true);
  pot(2.72, .46, 2.89, 1.1);
  // Window herb box with slim slats and little trailing leaves.
  box(darkWood, 1.45, 1.18, 2.85, 1.85, .29, .38);
  for (let i = 0; i < 10; i++) box(paleWood, .61 + i * .187, 1.18, 3.056, .164, .25, .04);
  for (let i = 0; i < 29; i++) {
    const x = .59 + random() * 1.72;
    const l = mesh(new THREE.SphereGeometry(1, 6, 4), i % 3 ? leaf : sage, x, 1.33 + random() * .17, 2.85 + random() * .26, .07, .11, .055);
    l.rotation.z = random() * 2;
    if (i % 5 === 0) mesh(new THREE.SphereGeometry(.046, 7, 5), flower, x, 1.58, 2.98);
  }

  // A modest porch bench, woven seat, cushion and cup on a side table.
  const bench = new THREE.Group(); bench.position.set(1.75, .46, 3.12); bench.rotation.y = -.09; group.add(bench);
  for (const x of [-.64, .64]) for (const z of [-.22, .22]) box(beamMat, x, .27, z, .075, .54, .075, bench);
  for (let i = 0; i < 5; i++) box(paleWood, 0, .55, -.27 + i * .135, 1.57, .06, .115, bench);
  for (const x of [-.7, .7]) box(beamMat, x, .86, -.25, .075, .85, .075, bench);
  for (let i = 0; i < 3; i++) box(paleWood, 0, .85 + i * .14, -.28, 1.5, .102, .055, bench);
  box(textile, .4, .66, -.08, .48, .15, .43, bench);
  box(sage, -.35, .64, -.03, .48, .12, .43, bench);
  for (const x of [-.77, .77]) { box(beamMat, x, .8, .15, .07, .46, .07, bench); box(paleWood, x, 1.01, 0, .12, .06, .66, bench); }
  const tx = -.05, tz = 3.07;
  const teaTableStart = group.children.length;
  for (const dx of [-.19, .19]) for (const dz of [-.17, .17]) box(beamMat, tx + dx, .7, tz + dz, .045, .45, .045);
  box(paleWood, tx, .94, tz, .55, .065, .49);
  const mugMat = mat(0x9ba08a, { roughness: .52 });
  mesh(new THREE.CylinderGeometry(.07, .058, .13, 12), mugMat, tx, 1.045, tz);
  mesh(new THREE.CircleGeometry(.058, 12), darkWood, tx, 1.113, tz).rotation.x = -Math.PI / 2;
  const handle = mesh(new THREE.TorusGeometry(.047, .014, 6, 12), mugMat, tx + .077, 1.05, tz); handle.rotation.y = Math.PI / 2;
  box(darkWood, tx + .15, 1.0, tz - .08, .14, .035, .21).rotation.y = .12;
  box(textile, tx + .15, 1.02, tz - .08, .125, .006, .19).rotation.y = .12;
  lowerAssembly(teaTableStart, .015);

  // Rain barrel and downspout give the right side a rural, lived-in silhouette.
  const barrelX = 3.48, barrelZ = 1.65;
  const barrelStart = group.children.length;
  mesh(new THREE.CylinderGeometry(.38, .33, .91, 16), beamMat, barrelX, .52, barrelZ);
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * Math.PI * 2;
    const stave = box(i % 3 ? cedar[3] : cedar[2], barrelX + Math.cos(a) * .35, .52, barrelZ + Math.sin(a) * .35, .12, .84, .035);
    stave.rotation.y = -a + Math.PI / 2;
  }
  for (const y of [.24, .77]) mesh(new THREE.TorusGeometry(.36, .025, 6, 24), metal, barrelX, y, barrelZ).rotation.x = Math.PI / 2;
  mesh(new THREE.CylinderGeometry(.39, .39, .05, 16), darkWood, barrelX, .99, barrelZ);
  lowerAssembly(barrelStart, .085);
  rod(metal, [3.49, 3.13, 2.45], [3.49, 2.91, 1.65], .045);
  rod(metal, [3.49, 2.91, 1.65], [3.49, 1.04, 1.65], .045);
  // A shovel leaned by the barrel.
  const shovelStart = group.children.length;
  rod(paleWood, [3.98, .47, 1.7], [3.65, 1.7, 1.68], .025);
  box(metal, 4, .28, 1.7, .18, .35, .045).rotation.z = -.2;
  const shovelGrip = mesh(new THREE.TorusGeometry(.065, .016, 6, 12), metal, 3.63, 1.75, 1.68);
  shovelGrip.scale.y = 1.25;
  lowerAssembly(shovelStart, .11);

  // A small enamel watering can rests beside the barrel, clear of the porch.
  const canX = 4.22, canZ = 2.23;
  const wateringCanStart = group.children.length;
  mesh(new THREE.CylinderGeometry(.17, .145, .29, 12), sage, canX, .23, canZ);
  mesh(new THREE.CircleGeometry(.145, 12), darkWood, canX, .378, canZ).rotation.x = -Math.PI / 2;
  mesh(new THREE.TorusGeometry(.162, .014, 5, 16), metal, canX, .38, canZ).rotation.x = Math.PI / 2;
  rod(sage, [canX + .12, .17, canZ], [canX + .44, .43, canZ + .03], .032);
  rod(metal, [canX + .43, .42, canZ + .03], [canX + .46, .445, canZ + .03], .06);
  mesh(new THREE.TorusGeometry(.12, .016, 6, 16), metal, canX - .17, .25, canZ).scale.y = 1.12;
  lowerAssembly(wateringCanStart, .105);

  // A restrained climbing vine softens the rear corner without covering a window.
  const vineLeafGeometry = new THREE.SphereGeometry(1, 6, 4);
  for (let stem = 0; stem < 3; stem++) {
    const vineZ = -2.19 + stem * .11;
    let previous = [3.13, .18, vineZ];
    for (let joint = 0; joint < 6; joint++) {
      const y = .39 + joint * .34 + stem * .07;
      const z = vineZ + Math.sin(joint * 1.3 + stem) * .11;
      const current = [3.14 + Math.sin(joint * .8) * .018, y, z];
      rod(leaf, previous, current, .009);
      const direction = joint % 2 ? 1 : -1;
      const l = mesh(vineLeafGeometry, joint % 3 ? leaf : sage, 3.17, y + .035, z + direction * .085, .028, .105, .062);
      l.rotation.x = direction * .52; l.rotation.z = -.24;
      l.castShadow = false;
      previous = current;
    }
  }

  // Low basket of kindling at the door.
  const kindlingStart = group.children.length;
  mesh(new THREE.CylinderGeometry(.25, .2, .27, 14), basketMat, -1.95, .63, 3.47);
  for (let i = 0; i < 5; i++) {
    const ring = mesh(new THREE.TorusGeometry(.225, .014, 5, 16), paleWood, -1.95, .52 + i * .05, 3.47); ring.rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < 7; i++) rod(paleWood, [-2.11 + random() * .3, .7, 3.36], [-2.12 + random() * .32, .86 + random() * .16, 3.58], .03);
  lowerAssembly(kindlingStart, .035);

  group.userData.cabinDetails={style:'stone and plaster timber cottage',windows:5,dormers:1,lightMaterials:lightMaterials.length,lightSources:lights.length};
  return { group, windowMaterials, lightMaterials, lights, smokeOrigin: new THREE.Vector3(chimneyX, 6.49, chimneyZ) };
}
