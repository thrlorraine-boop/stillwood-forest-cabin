// One shared plan keeps crops, paths, furniture and vegetation clear of each other.
export const FARM_LAYOUT={
  pavilion:{x:7.5,z:2.8,width:4.5,depth:3.8,rotation:0},
  dining:{x:7.5,z:2.8,rotation:0},
  well:{x:-3.8,z:8.1,radius:1.05},
  garden:{x:6.0,z:11.8,width:5.8,depth:6.8,rotation:-.06},
};

export function inFarmFootprint(x,z,padding=0){
  const {pavilion:p,well:w,garden:g}=FARM_LAYOUT;
  if(Math.abs(x-p.x)<p.width*.5+padding&&Math.abs(z-p.z)<p.depth*.5+padding)return true;
  if((x-w.x)**2+(z-w.z)**2<(w.radius+padding+.25)**2)return true;
  const dx=x-g.x,dz=z-g.z,c=Math.cos(g.rotation),s=Math.sin(g.rotation);
  return Math.abs(dx*c-dz*s)<g.width*.5+padding&&Math.abs(dx*s+dz*c)<g.depth*.5+padding;
}

export const yardPaths=[
  [[-.8,5.0],[1.1,5.6],[3.4,5.5],[5.3,4.4],[7.5,4.4]],
  [[-.5,7.0],[-1.9,7.8],[-2.7,8.1]],
  [[1.3,11.5],[2.2,11.4],[3.1,11.2]],
];

export function inYardPath(x,z,padding=.46){
  for(const path of yardPaths)for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],dx=b[0]-a[0],dz=b[1]-a[1];
    const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));
    if((x-a[0]-t*dx)**2+(z-a[1]-t*dz)**2<padding*padding)return true;
  }
  return false;
}
