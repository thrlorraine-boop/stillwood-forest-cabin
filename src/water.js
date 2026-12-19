import * as THREE from 'three';

// A single shaded ribbon follows the stream. Reflection is analytic: changing
// water detail never adds a reflection camera, render target or scene pass.
export function createBrookWater(brookX,height) {
  const level=-.39,rows=220,columns=12,positions=[],uvs=[],depths=[],indices=[];
  function bankWidth(z,side){
    let low=1,high=2.65;
    for(let i=0;i<14;i++){
      const width=(low+high)*.5;
      if(height(brookX(z)+side*width,z)<level)low=width;else high=width;
    }
    return low;
  }
  let minDepth=Infinity,maxDepth=0;
  for(let row=0;row<=rows;row++){
    const z=-57+row*.48,center=brookX(z),left=bankWidth(z,-1),right=bankWidth(z,1);
    for(let col=0;col<=columns;col++){
      const u=col/columns,x=center+THREE.MathUtils.lerp(-left,right,u);
      const depth=Math.max(0,level-height(x,z));minDepth=Math.min(minDepth,depth);maxDepth=Math.max(maxDepth,depth);
      positions.push(x,level,z);uvs.push(u,z);depths.push(depth);
      if(row<rows&&col<columns){const k=row*(columns+1)+col;indices.push(k,k+columns+1,k+1,k+1,k+columns+1,k+columns+2);}
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geometry.setAttribute('brookDepth',new THREE.Float32BufferAttribute(depths,1));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const uniforms={
    brookTime:{value:0},brookDetail:{value:1},brookSky:{value:new THREE.Color(0x8d9291)},
    brookHorizon:{value:new THREE.Color(0xddbc8e)},brookSun:{value:new THREE.Color(0xffbd76)},
    brookSunDirection:{value:new THREE.Vector3(13,7,-8).normalize()},brookSunPower:{value:3.1}
  };
  const material=new THREE.MeshPhysicalMaterial({color:0x70887c,roughness:.29,metalness:0,clearcoat:.65,clearcoatRoughness:.25});
  const shared=`
    uniform float brookTime;uniform float brookDetail;
    varying vec3 vBrookWorld;varying vec2 vBrookUv;varying float vBrookDepth;
    float brookHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float brookNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(brookHash(i),brookHash(i+vec2(1.,0.)),f.x),mix(brookHash(i+vec2(0.,1.)),brookHash(i+vec2(1.)),f.x),f.y);}
  `;
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader='attribute float brookDepth;\n'+shared+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vBrookUv=uv;vBrookDepth=brookDepth;
      float ripple=sin(position.z*2.3-brookTime*1.2+position.x*1.7)*.006;
      float bankFade=smoothstep(0.,.12,brookDepth);
      if(brookDetail>1.5)transformed.y+=ripple*bankFade;
      vBrookWorld=(modelMatrix*vec4(transformed,1.)).xyz;
    `);
    shader.fragmentShader=shared+`
      uniform vec3 brookSky;uniform vec3 brookHorizon;uniform vec3 brookSun;uniform vec3 brookSunDirection;uniform float brookSunPower;
    `+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      float t=brookTime;
      vec2 flow=vec2(vBrookUv.x*3.,vBrookUv.y*.85-t*.14);
      float bedNoise=brookNoise(vBrookWorld.xz*5.4);
      vec3 deepWater=vec3(.045,.084,.072);
      vec3 shallowWater=mix(vec3(.15,.155,.105),vec3(.24,.235,.17),bedNoise);
      float depthBlend=smoothstep(.025,.47,vBrookDepth);
      diffuseColor.rgb=mix(shallowWater,deepWater,depthBlend);
      if(brookDetail>.5){
        float pebbles=smoothstep(.59,.73,brookNoise(vBrookWorld.xz*14.));
        diffuseColor.rgb+=vec3(.025,.025,.015)*pebbles*(1.-depthBlend);
      }
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      float phase=vBrookWorld.z*3.8-t*1.65+sin(vBrookWorld.x*2.1)*.8;
      vec2 slope=vec2(cos(vBrookWorld.x*4.3+vBrookWorld.z*1.2+t*.63)*.045,cos(phase)*.063);
      if(brookDetail>.5){
        slope+=vec2(cos(vBrookWorld.x*9.1-vBrookWorld.z*2.8+t*1.24)*.035,cos(vBrookWorld.z*9.7-t*2.7+vBrookWorld.x*3.1)*.033);
      }
      if(brookDetail>1.5){
        slope+=vec2(cos(vBrookWorld.x*17.4+vBrookWorld.z*7.5-t*2.2)*.018,cos(vBrookWorld.z*17.1-t*4.1+vBrookWorld.x*6.8)*.02);
      }
      float slopeFade=smoothstep(0.,.08,vBrookDepth);
      vec3 brookNormal=normalize(vec3(slope.x*slopeFade,1.,slope.y*slopeFade));
      normal=normalize(mat3(viewMatrix)*brookNormal);
      nonPerturbedNormal=normal;
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eye=normalize(cameraPosition-vBrookWorld);
      float facing=clamp(dot(eye,brookNormal),0.,1.);
      float fresnel=.035+.65*pow(1.-facing,4.);
      vec3 reflected=reflect(-eye,brookNormal);
      vec3 skyReflect=mix(brookHorizon,brookSky,smoothstep(0.,.65,reflected.y));
      // Dark broken tree forms interrupt the sky rather than making a flat mirror.
      float canopy=brookNoise(vec2(reflected.x*11.+vBrookWorld.x*.09,reflected.z*9.+vBrookWorld.z*.05));
      float treeMask=smoothstep(.28,.63,canopy)*(1.-smoothstep(.18,.86,reflected.y));
      skyReflect=mix(skyReflect*.36,vec3(.026,.044,.032),treeMask*.8);
      float sparkle=pow(max(dot(reflect(-brookSunDirection,brookNormal),eye),0.),brookDetail>1.5?100.:65.);
      vec3 reflection=skyReflect+brookSun*sparkle*min(brookSunPower*.09,.4);
      outgoingLight=mix(outgoingLight,reflection,fresnel);
      if(brookDetail>.5){
        float edge=1.-smoothstep(.005,.065,vBrookDepth);
        float thread=pow(max(sin(vBrookWorld.z*8.6-t*2.+vBrookWorld.x*5.),0.),18.);
        float fleck=smoothstep(.66,.81,brookNoise(vec2(vBrookWorld.x*8.,vBrookWorld.z*3.-t*.5)));
        outgoingLight+=vec3(.05,.055,.045)*edge*thread*fleck;
      }
      #include <opaque_fragment>
    `);
  };
  material.customProgramCacheKey=()=> 'stillwoodBrookV5';
  const mesh=new THREE.Mesh(geometry,material);mesh.name='Flowing woodland brook';mesh.receiveShadow=true;mesh.userData.keepSeparate=true;
  const stats={quality:'balanced',drawCalls:1,triangles:rows*columns*2,waterLevel:level,minDepth,maxDepth,displacement:0};
  mesh.userData.water=stats;
  function setQuality(value){
    const quality=['simple','balanced','high'].includes(value)?value:'balanced';
    uniforms.brookDetail.value={simple:0,balanced:1,high:2}[quality];stats.quality=quality;stats.displacement=quality==='high'?.006:0;
    return quality;
  }
  function update(time,context={}){
    uniforms.brookTime.value=time;
    if(context.skyTop)uniforms.brookSky.value.copy(context.skyTop);
    if(context.horizon)uniforms.brookHorizon.value.copy(context.horizon);
    if(context.sunColor)uniforms.brookSun.value.copy(context.sunColor);
    if(context.sunDirection)uniforms.brookSunDirection.value.copy(context.sunDirection).normalize();
    if(context.sunPower!==undefined)uniforms.brookSunPower.value=context.sunPower;
  }
  return {mesh,update,setQuality,stats,uniforms};
}
