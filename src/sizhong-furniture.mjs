// Campus furniture uses the building mesher, depth buffer and metric units.
import {rectangle} from '../public/sizhong-architecture.js';
export function schoolFurniture(campus){
  const furniture=[];
  function feature(id,placeId,x,z,make){
    const parts=[];
    function block(dx,dz,w,d,bottom,eave,material){
      parts.push({id:id+'-'+parts.length,shape:'prism',rings:[rectangle(x+dx,z+dz,w,d)],bottom,eave,
        material,window:'none',floors:1,bay:1,roof:'flat',rise:0,solid:false});
    }
    make(block);
    const xs=parts.flatMap(p=>p.rings[0].map(q=>q[0])),zs=parts.flatMap(p=>p.rings[0].map(q=>q[1]));
    const xmin=Math.min(...xs),zmin=Math.min(...zs),width=Math.max(...xs)-xmin,depth=Math.max(...zs)-zmin;
    furniture.push({id,placeId,centroid:[x,z],height:Math.max(...parts.map(p=>p.eave)),
      rings:[rectangle(xmin,zmin,width,depth)],schoolProfile:{},architecture:{kind:'furniture',frame:{angle:0,width,depth},parts}});
  }
  const bench=(b)=>{
    for(const u of [0,2.2])b(u,0,.23,.78,0,.55,'graphite');
    for(let n=0;n<3;n++)b(-.18,n*.27,2.80,.23,.51,.67,'wood');
    b(0,.77,.16,.15,.58,1.25,'graphite');b(2.22,.77,.16,.15,.58,1.25,'graphite');
    for(const y of [.86,1.11])b(-.18,.76,2.8,.18,y,y+.15,'wood');
  };
  for(const [i,[x,z,place]] of [[-50,-15,'teaching-court'],[-50,-22,'teaching-court'],[-72,25,'reading-garden'],[-81,25,'reading-garden'],[-94,34,'reading-garden'],[-44,71,'main-gate'],[42,32,'basketball-courts'],[92,60,'basketball-courts']].entries())
    feature('bench-'+i,place,x,z,bench);
  const {center:[cx,cz]}=campus.scenery.sportField;
  for(const side of [-1,1])feature('football-goal-'+(side+1),'athletics-field',cx,cz+side*27,b=>{
    for(const x of [-3.35,3.15]){b(x,-.10,.20,.20,0,2.5,'white');b(x,side===1?1.3:-1.45,.13,.15,0,.91,'white');}
    b(-3.35,-.10,6.7,.20,2.3,2.5,'white');b(-3.35,side===1?1.3:-1.45,6.7,.16,.83,.99,'white');
    for(let i=0;i<9;i++)b(-3.16+i*.77,side===1?1.3:-1.42,.055,.055,.08,.90,'ivory');
  });
  for(const [n,[x,z,w,d]] of campus.scenery.courts.entries())for(const side of [-1,1]){
    const mid=x+(side===1?w:0);feature('backboard-'+n+'-'+(side+1),'basketball-courts',mid,z+d/2,b=>{
      b(side*.5,-.15,.25,.30,0,3.35,'graphite');
      b(-.09,-1.0,.18,2.0,2.95,4.28,'white');b(-.14,-.49,.28,.98,3.37,3.44,'orange');
      b(-.14,-.49,.28,.08,3.37,3.75,'orange');b(-.14,.41,.28,.08,3.37,3.75,'orange');b(-.14,-.49,.28,.98,3.75,3.83,'orange');
      b(side===1?-.63:.11,-.31,.52,.11,3.03,3.17,'orange');b(side===1?-.63:.11,.20,.52,.11,3.03,3.17,'orange');b(side===1?-.66:.57,-.30,.12,.6,3.03,3.17,'orange');
    });
  }
  return furniture;
}

