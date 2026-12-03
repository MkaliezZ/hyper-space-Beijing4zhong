import {PixelRaster,rgba,pixelHash} from './pixel-raster.js';
import {campusLandscape} from './campus-landscape.js';
export const PIXEL_CAMPUS_VERSION='sizhong-campus-1';
export const PIXEL_PALETTE={grass:'#a3b98a',path:'#e5d8bb',road:'#d7cbb1',water:'#66a7af',brick:'#aa7060',cream:'#e6d7b7',slate:'#758890'};
const contains=(x,z,ring)=>{let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;};
export const inFootprint=(x,z,rings)=>contains(x,z,rings[0])&&!rings.slice(1).some(r=>contains(x,z,r));

export function pixelTree(kind='ginkgo',seed=1){
  const p=new PixelRaster(21,27),pine=kind==='conifer',gold=kind==='ginkgo',tone=seed%3;
  p.line(10,16,10,25,'#655647',2);p.line(11,17,11,23,'#9b805b');
  p.line(10,21,5,15,'#75624a');p.line(11,18,16,12,'#75624a');
  if(pine){
    for(let n=0;n<3;n++){
      const h=1+n*5,half=4+n*2;
      p.polygon([[10,h],[11,h+3],[10+half,h+10],[10+half-2,h+10],[10+half-1,h+12],[10-half,h+11],[10-half+2,h+8]],['#284f4e','#35635a','#386557'][n]);
      p.polygon([[10,h],[10,h+5],[10+half-1,h+9],[7,h+10],[10-half+1,h+10]],['#799780','#719179','#669076'][n]);
    }
  }else{
    const pal=gold?['#817742','#ab904c','#d4af59','#e6c86c','#f2d889']:['#456850','#64875a','#86a56a','#a7bd78','#c3ce8b'];
    const crown=[[-1,0],[4,1],[4,4],[8,5],[8,9],[10,11],[8,14],[5,14],[5,17],[1,18],[-2,17],[-6,17],[-6,15],[-9,13],[-9,8],[-7,7],[-7,4],[-4,2]];
    p.polygon(crown.map(([x,y])=>[x+10,y+2]),pal[0]);
    for(const [x,y,r] of [[6,10,5],[12,8,6],[15,12,4],[9,14,5]])p.circle(x,y,r,pal[1]);
    for(const [x,y,r] of [[6,8,4],[11,6,4],[15,9,3],[7,12,3]])p.circle(x,y,r,pal[2]);
    for(const [x,y,r] of [[6,6,2],[11,4,2],[13,8,2],[6+tone,11,1]])p.circle(x,y,r,pal[3]);
    p.rect(5,5,2,1,pal[4]);p.rect(10,3,2,1,pal[4]);
  }
  return p;
}

export function createPixelCampusArt(campus,{pixelsPerMetre=2,drawBuildings=true,drawTrees=true}={}){
  const [x0,z0,x1,z1]=campus.bounds,s=pixelsPerMetre,width=Math.ceil((x1-x0)*s),height=Math.ceil((z1-z0)*s),p=new PixelRaster(width,height);
  const xy=(x,z)=>[Math.round((x-x0)*s),Math.round((z-z0)*s)],from=(x,y)=>[x/s+x0,y/s+z0];
  const poly=(ring,c)=>p.polygon(ring.map(q=>xy(...q)),c);
  const line=(a,b,c,w=.5)=>p.line(...xy(...a),...xy(...b),c,Math.max(1,Math.round(w*s)));
  const border=(ring,c,w=.5)=>p.stroke(ring.map(q=>xy(...q)),c,Math.max(1,Math.round(w*s)));
  const rect=(x,z,w,d,c)=>{const [u,v]=xy(x,z);p.rect(u,v,w*s,d*s,c);};
  const box=(x,z,w,d)=>[[x,z],[x+w,z],[x+w,z+d],[x,z+d]];
  const oval=(cx,cz,rx,rz,n=64)=>Array.from({length:n},(_,i)=>[cx+Math.cos(i/n*2*Math.PI)*rx,cz+Math.sin(i/n*2*Math.PI)*rz]);
  const C=PIXEL_PALETTE;
  p.fill('#ced0bf');
  for(let i=0;i<width;i+=13)for(let j=0;j<height;j+=12)if(pixelHash(i,j)%4===0)p.rect(i,j,11,10,'#c6c9b9');
  // The perimeter paving defines the little city block and the cut of the lawn.
  for(const r of campus.walkableAreas){border(r,'#b4b9aa',5.5);poly(r,C.grass);border(r,'#d9d5bd',1.3);}
  for(let y=0;y<height;y+=5)for(let x=0;x<width;x+=5){
    if(p.pixels[y*width+x]===rgba(C.grass)&&pixelHash(x,y)%4===0){p.rect(x+1,y+1,2,1,'#bac795');p.put(x+3,y+2,'#8ca77e');}
  }
  function tiled(x,z,w,d){
    rect(x,z,w,d,'#ded4bd');border(box(x,z,w,d),'#b7ac95',.7);
    for(let a=x+3;a<x+w;a+=3)line([a,z],[a,z+d],'#cfc5ac',.28);
    for(let b=z+3;b<z+d;b+=3)line([x,b],[x+w,b],'#cec4ad',.28);
  }
  tiled(-52,-41,26,46);tiled(-106,21,48,19);tiled(-52,67,46,21);tiled(-22,-9,42,11);
  for(const path of campus.paths){
    const w=path.kind==='road'?7.2:3.3;
    for(let i=1;i<path.points.length;i++){
      const a=path.points[i-1],b=path.points[i],start=[a[0],a[2]],end=[b[0],b[2]];
      line(start,end,'#abaab0',w+1);line(start,end,path.kind==='road'?'#d9cdb4':'#e5dac2',w);
    }
  }
  // Low flowering beds around the teaching court and the reading garden.
  for(const [x,z,w,d] of [[-53,-39,7,13],[-52,-20,6,10],[-102,25,11,3.7],[-81,36,8,3.3],[-54,28,5,7],[0,6,9,5],[15,10,7,6]]){
    rect(x,z,w,d,'#c2b794');rect(x+.5,z+.5,w-1,d-1,'#68845f');
    for(let a=x+1;a<x+w-.5;a+=1.65)for(let b=z+1;b<z+d-.6;b+=1.3)rect(a,b,.7,.55,pixelHash(Math.floor(a),Math.floor(b))%3===0?'#d39c67':'#98a36c');
  }
  const {center:[fx,fz],width:fw,length:fl}=campus.scenery.sportField;
  function track(inset){
    const rx=fw/2-inset,rz=fw/2*.70-inset,straight=fl/2-fw/2*.70;
    return Array.from({length:96},(_,n)=>{const t=Math.PI*2*n/96;return [fx+rx*Math.cos(t),fz+Math.sin(t)*rz+(n<48?straight:-straight)];});
  }
  poly(track(-1),'#c6aa86');poly(track(0),'#b7715c');
  for(let l=0;l<5;l++)border(track(.65+l*.9),'#dfb597',.24);
  poly(track(5.2),'#80a374');
  rect(fx-19,fz-27,38,54,'#76a16d');for(let j=0;j<6;j++)rect(fx-19,fz-27+j*9,38,4.5,'#83ab75');
  const chalk='#e8e3ba';
  border(box(fx-18.8,fz-27,37.6,54),chalk,.45);line([fx-19,fz],[fx+19,fz],chalk,.5);border(oval(fx,fz,5.4,5.4),chalk,.4);
  for(const sign of [-1,1]){
    const z=fz+sign*27,inner=z-sign*7;
    for(const [a,b] of [[[-9,z],[-9,inner]],[[-9,inner],[9,inner]],[[9,inner],[9,z]]])line([a[0]+fx,a[1]],[b[0]+fx,b[1]],chalk,.4);
  }
  for(const [x,z,w,d] of campus.scenery.courts){
    rect(x-1,z-1,w+2,d+2,'#cab99a');rect(x,z,w,d,'#aa775d');rect(x+.8,z+.8,w-1.6,d-1.6,'#ba8261');
    border(box(x+1,z+1,w-2,d-2),'#ede1bd',.43);line([x+w/2,z+1],[x+w/2,z+d-1],chalk,.43);
    border(oval(x+w/2,z+d/2,2.6,2.6),chalk,.43);
    for(const side of [-1,1]){
      const base=x+(side===1?w-1:1),ft=base-side*5.8;
      rect(Math.min(base,ft),z+d/2-2.8,5.8,5.6,'#658d83');border(box(Math.min(base,ft),z+d/2-2.8,5.8,5.6),chalk,.35);
      border(oval(ft,z+d/2,2.6,2.6),chalk,.35);
    }
  }
  const roofs=new Map();
  const roofColors={'gate-brick':'#797b73','gate-trim':'#a7a499','copper-roof':'#779182','oxide-roof':'#a0604d','sea-roof':'#6e9695',glass:'#739897','studio-glass':'#8bb0ac',zinc:'#93a29d',ivory:'#dacaac',limestone:'#cfc7ad','warm-brick':'#ad7964'};
  for(const b of campus.buildings){
    const rings=b.rings.map(r=>r.map(q=>xy(...q)));
    if(drawBuildings)for(const part of [...b.architecture.parts].sort((a,b)=>(a.eave+(a.rise||0))-(b.eave+(b.rise||0)))){
      const r=part.rings[0];poly(r,roofColors[part.roofMaterial||part.material]||'#ad9f81');
      if(part.solid)border(r,'#8b8f81',.35);
    }
    const r=b.rings[0];roofs.set(b.id,{rings,code:b.code,bounds:[Math.min(...r.map(q=>q[0])),Math.min(...r.map(q=>q[1])),Math.max(...r.map(q=>q[0])),Math.max(...r.map(q=>q[1]))]});
  }
  const treePositions=campusLandscape(campus).trees;
  for(const t of treePositions){
    if(![-36,-24].includes(t.x))continue;
    rect(t.x-1.35,t.z-1.35,2.7,2.7,'#c4b798');
    rect(t.x-1.08,t.z-1.08,2.16,2.16,'#877c59');
  }
  if(drawTrees)for(const [i,t] of treePositions.entries()){const [x,y]=xy(t.x,t.z);p.blit(pixelTree(t.kind,i),x-10,y-20);}
  return {raster:p,width,height,pixelsPerMetre:s,toPixel:xy,toWorld:from,roofs,treePositions,fountain:{x:0,y:0,r:0},
    metrics:{style:'sizhong-north-up-pixel',version:PIXEL_CAMPUS_VERSION,buildings:campus.buildings.length,courtyards:2,landmarks:campus.landmarks.length,trees:treePositions.length,cherryTrees:0,sourceGeometryHash:campus.geometryHash,threeDimensionalProjection:false}};
}
